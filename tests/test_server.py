"""Kiểm thử máy chủ và phần cập nhật. Chạy: python -m unittest discover tests   (không cần mạng, không cần video)"""
import gzip, hashlib, http.client, io, json, os, sys, tarfile, tempfile, threading, unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path[:0] = [os.path.join(ROOT, "app"), os.path.join(ROOT, "app", "tools")]
import get_media, server, updater


class FakeResponse(io.BytesIO):
    status = 200


def release(tag, assets=()):
    return {"tag_name": tag, "body": "ghi chú", "published_at": "2026-01-01T00:00:00Z", "assets": list(assets)}


def asset(version, data=b"x", **kw):
    name = f"LA-English-Update-{version}.exe"
    return {"name": name, "size": len(data), "digest": "sha256:" + hashlib.sha256(data).hexdigest(),
            "browser_download_url": updater.ASSET_PREFIX + f"v{version}/{name}", **kw}


class ServerTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.srv = server.Server(("127.0.0.1", 0), server.Handler)
        cls.port = cls.srv.server_address[1]
        threading.Thread(target=cls.srv.serve_forever, daemon=True).start()

    @classmethod
    def tearDownClass(cls):
        cls.srv.shutdown()
        cls.srv.server_close()

    def req(self, path, method="GET", host="localhost", **headers):
        c = http.client.HTTPConnection("127.0.0.1", self.port, timeout=5)
        c.request(method, path, headers={"Host": f"{host}:{self.port}", **{k.replace("_", "-"): v for k, v in headers.items()}})
        r = c.getresponse()
        body = r.read()
        c.close()
        return r, body

    def test_allow_list(self):
        for p in ("/", "/index.html", "/app.js", "/manifest.webmanifest", "/data/lessons.js", "/assets/logo.png"):
            self.assertEqual(self.req(p)[0].status, 200, p)
        for p in ("/server.py", "/updater.py", "/tools/common.py", "/data/quiz.json", "/assets/", "/media/", "/../README.md",
                  "/assets/..%2fserver.py", "/%2e%2e/README.md", "/HUONG_DAN.txt", "/nope"):
            self.assertEqual(self.req(p)[0].status, 404, p)

    def test_gzip_roundtrip_and_304(self):
        r, body = self.req("/data/lessons.js", Accept_Encoding="gzip")
        with open(os.path.join(ROOT, "app", "data", "lessons.js"), "rb") as f:
            self.assertEqual(gzip.decompress(body), f.read())
        self.assertEqual(r.getheader("Content-Encoding"), "gzip")
        r2, b2 = self.req("/data/lessons.js", Accept_Encoding="gzip", If_None_Match=r.getheader("ETag"))
        self.assertEqual((r2.status, b2), (304, b""))
        self.assertIsNone(self.req("/data/lessons.js")[0].getheader("Content-Encoding"))

    def test_range(self):
        r, body = self.req("/assets/logo.png", Range="bytes=0-9")
        self.assertEqual((r.status, len(body)), (206, 10))
        self.assertEqual(self.req("/assets/logo.png", Range="bytes=99999999-")[0].status, 416)

    def test_many_connections_at_once(self):
        got, gate = [], threading.Barrier(60)

        def one():
            gate.wait()
            try:
                got.append(self.req("/index.html")[0].status)
            except OSError as e:
                got.append(repr(e))
        threads = [threading.Thread(target=one) for _ in range(60)]
        [t.start() for t in threads], [t.join() for t in threads]
        self.assertEqual(got, [200] * 60)

    def test_missing_media_is_not_cached(self):
        r, _ = self.req("/media/999.mp4")
        self.assertEqual((r.status, r.getheader("Cache-Control")), (404, "no-cache"))

    def test_foreign_host_rejected(self):
        for h in ("evil.com", "192.168.1.5"):
            self.assertEqual(self.req("/", host=h)[0].status, 403, h)

    def test_lan_hosts(self):
        ok = lambda h: server.host_allowed(h, lan=True, extra={"hoc.example.com"})
        for h in ("localhost", "192.168.1.5", "[::1]", "nas", "nas.local", "hoc.example.com"):
            self.assertTrue(ok(h), h)
        for h in ("evil.com", "192.168.1.5.evil.com", ""):
            self.assertFalse(ok(h), h)

    def test_install_needs_own_page(self):
        u = server.updater = updater.Updater(server.ROOT, "windows", True)
        started = []
        u.start_install = lambda: started.append(1) or True
        try:
            self.assertEqual(self.req("/__update/install", "POST")[0].status, 403)
            self.assertEqual(self.req("/__update/install", "POST", X_LA_English="1", Origin="http://evil.com")[0].status, 403)
            self.assertEqual(self.req("/__update/install", "POST", host="evil.com", X_LA_English="1")[0].status, 403)
            self.assertEqual(started, [])
            self.assertEqual(self.req("/__update/install", "POST", X_LA_English="1", Origin=f"http://localhost:{self.port}")[0].status, 202)
            self.assertEqual(self.req("/index.html", "POST")[0].status, 404)
        finally:
            server.updater = None


class UpdaterTest(unittest.TestCase):
    def make(self, rel, mode="windows", can=True):
        u = updater.Updater(server.ROOT, mode, can)
        u.current, u.calls = "1.6.0", 0

        def opener(url, timeout):
            u.calls += 1
            if isinstance(rel, Exception):
                raise rel
            return FakeResponse(json.dumps(rel).encode())
        u._open = opener
        return u

    def test_versions(self):
        self.assertEqual(updater.parse_version("v1.10.2"), (1, 10, 2))
        for bad in ("media-v1", "1.6", "", None, "1.6.0-beta"):
            self.assertIsNone(updater.parse_version(bad))
        self.assertRegex(updater.read_version(server.ROOT), r"^\d+\.\d+\.\d+$")

    def test_status(self):
        for tag, has in (("v1.6.0", False), ("v1.5.9", False), ("v1.10.0", True)):
            self.assertEqual(self.make(release(tag)).status()["hasUpdate"], has, tag)
        self.assertTrue(self.make(release("v1.7.0", [asset("1.7.0")])).status()["canInstall"])
        self.assertFalse(self.make(release("v1.7.0", [asset("1.7.0")]), "docker", False).status()["canInstall"])

    def test_untrusted_assets(self):
        for kw in ({"browser_download_url": "https://evil.com/LA-English-Update-1.7.0.exe"}, {"digest": ""}, {"digest": None},
                   {"size": 0}, {"size": updater.MAX_ASSET + 1}, {"name": "x.exe"}):
            self.assertFalse(self.make(release("v1.7.0", [asset("1.7.0", **kw)])).status()["canInstall"], kw)

    def test_cache_and_offline(self):
        u = self.make(release("v1.7.0"))
        u.status(), u.status(), u.status(force=True)
        self.assertEqual(u.calls, 1)
        s = self.make(OSError("mất mạng")).status()
        self.assertFalse(s["hasUpdate"])
        self.assertIn("Không kiểm tra được", s["error"])

    def test_download_checks_hash(self):
        u = updater.Updater(server.ROOT, "windows", True)
        a = updater.pick_asset(release("v1.7.0", [asset("1.7.0", b"dung" * 10)]), "1.7.0")
        with tempfile.TemporaryDirectory() as d:
            u._open = lambda url, timeout: FakeResponse(b"dung" * 10)
            self.assertTrue(os.path.exists(u.download(a, d)))
            for bad in (b"sai!" * 10, b"dung" * 5, b"dung" * 20):
                u._open = lambda url, timeout, bad=bad: FakeResponse(bad)
                with self.assertRaises(ValueError):
                    u.download(a, d)


class MediaTest(unittest.TestCase):
    def test_unpack_only_known_names(self):
        with tempfile.TemporaryDirectory() as d:
            tar, dest = os.path.join(d, "m.tar"), os.path.join(d, "media")
            os.mkdir(dest)
            with tarfile.open(tar, "w") as t:
                for n in ("media/001.mp4", "../../002.jpg", "media/evil.sh", "/etc/passwd"):
                    i = tarfile.TarInfo(n)
                    i.size = 1
                    t.addfile(i, io.BytesIO(b"x"))
            self.assertEqual(get_media.unpack(tar, dest), 2)
            self.assertEqual(sorted(os.listdir(dest)), ["001.mp4", "002.jpg"])


if __name__ == "__main__":
    unittest.main()
