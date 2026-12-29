/* LA English — ứng dụng học tiếng Anh qua video hội thoại
 * Dữ liệu: window.LESSONS (data/lessons.js), video: media/<id>.mp4
 * Tiến độ, sổ tay, chỉnh sửa lời thoại được lưu trong trình duyệt (localStorage). */
(() => {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const LESSONS = window.LESSONS || [];

  // ---------- Lưu trữ ----------
  const store = {
    get(k, d) { try { const v = localStorage.getItem("hta." + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
    frozen: false,
    set(k, v) {
      if (this.frozen) return;
      try { localStorage.setItem("hta." + k, JSON.stringify(v)); }
      catch (e) { if (!store.warned) { store.warned = true; setTimeout(() => toast("⚠ Không lưu được tiến độ (bộ nhớ trình duyệt đầy hoặc bị chặn) — hãy Sao lưu ngay"), 0); } }
    },
  };
  // ---------- Kiểm tra dữ liệu người dùng ----------
  // Dữ liệu trong localStorage / file sao lưu được coi là không tin cậy: chỉ giữ mục đúng dạng, bỏ mục hỏng.
  const isObj = v => v !== null && typeof v === "object" && !Array.isArray(v);
  const okKey = k => typeof k === "string" && k.length <= 80 && k !== "__proto__" && k !== "constructor" && k !== "prototype";
  const isInt = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
  const isStr = (v, max = 5000) => typeof v === "string" && v.length <= max;
  function mapOf(v, okVal) {                   // object → object mới chỉ gồm các cặp hợp lệ
    const out = {};
    if (isObj(v)) for (const k of Object.keys(v)) if (okKey(k) && okVal(v[k])) out[k] = v[k];
    return out;
  }
  const VALID = {
    done: v => mapOf(v, x => x === true),
    pos: v => mapOf(v, x => typeof x === "number" && Number.isFinite(x) && x >= 0 && x < 86400),
    quizBest: v => mapOf(v, x => isInt(x, 0, 50)),
    dictStats: v => { const o = mapOf(v, isObj); for (const k in o) o[k] = mapOf(o[k], x => isInt(x, 0, 100)); return o; },
    cov: v => mapOf(v, x => isStr(x, 20000) && /^[01]*$/.test(x)),
    edits: v => { const o = mapOf(v, isObj); for (const k in o) o[k] = mapOf(o[k], x => isStr(x, 1000)); return o; },
    viEdits: v => { const o = mapOf(v, isObj); for (const k in o) o[k] = mapOf(o[k], x => isStr(x, 1000)); return o; },
    srs: v => mapOf(v, x => isObj(x) && isInt(x.box, 0, 7) && typeof x.due === "number" && Number.isFinite(x.due)),
    sentences: v => Array.isArray(v) ? v.filter(x => isObj(x) && isStr(x.id, 10) && isInt(x.i, 0, 10000) && isStr(x.t, 1000) && (x.vi == null || isStr(x.vi, 1000))).slice(0, 5000) : [],
    words: v => Array.isArray(v) ? v.filter(x => isObj(x) && isStr(x.w, 100) && x.w.trim() && isStr(x.id, 10) && isInt(x.i, 0, 10000) && (x.ctx == null || isStr(x.ctx, 1000))).slice(0, 5000) : [],
    last: v => isStr(v, 10) ? v : undefined,
  };
  const loadValid = (k, def) => { const v = VALID[k](store.get(k, def)); return v === undefined ? def : v; };

  /** Đọc cài đặt: chỉ nhận khoá đã biết và đúng kiểu (tránh dữ liệu hỏng / prototype pollution). */
  function loadSettings(def) {
    const saved = store.get("settings", {}), out = { ...def };
    if (saved && typeof saved === "object" && !Array.isArray(saved))
      for (const k of Object.keys(def))
        if (Object.prototype.hasOwnProperty.call(saved, k) && (def[k] === null ? saved[k] === null || typeof saved[k] === "string" : typeof saved[k] === typeof def[k])) out[k] = saved[k];
    if (![0.5, 0.75, 0.9, 1, 1.25].includes(out.speed)) out.speed = 1;
    if (![0, 2, 3, 5, 999].includes(out.loopN)) out.loopN = 0;
    if (!["light", "dark", null].includes(out.theme)) out.theme = null;
    if (!["en", "vi"].includes(out.flDir)) out.flDir = "en";
    if (!["lesson", "due", "learned", "notebook", "all"].includes(out.flDeck)) out.flDeck = "lesson";
    return out;
  }
  const state = {
    done: loadValid("done", {}),            // {lessonId: true}
    pos: loadValid("pos", {}),              // {lessonId: seconds}
    edits: loadValid("edits", {}),          // {lessonId: {lineIdx: text}}
    viEdits: loadValid("viEdits", {}),      // {lessonId: {lineIdx: bản dịch}}
    quizBest: loadValid("quizBest", {}),    // {lessonId: số câu đúng cao nhất}
    sentences: loadValid("sentences", []),  // [{id, i, t, vi}]
    words: loadValid("words", []),          // [{w, id, i, ctx}]
    dictStats: loadValid("dictStats", {}),  // {lessonId: {lineIdx: score}}
    cov: loadValid("cov", {}),              // {lessonId: "0101…"} — giây nào của video đã được xem
    srs: loadValid("srs", {}),              // {cardKey: {box, due, seen, lapses}} — lịch ôn flashcard
    settings: loadSettings({ speed: 1, loopN: 0, autoPause: false, showCap: false, showVi: true, blurText: false, coverSub: false, autoRec: false, theme: null, autoUpd: true,
                             collapsed: false, flDeck: "lesson", flDir: "en" }),
    lesson: null, lines: [], cur: -1, mode: "watch", seg: null,
  };
  const saveSettings = () => store.set("settings", state.settings);

  // ---------- Phần tử ----------
  const video = $("#video"), script = $("#script"), caption = $("#caption"), practice = $("#practice");

  // Màn hình nhỏ (điện thoại dọc hoặc ngang) — phải trùng điều kiện @media trong style.css
  const small = matchMedia("(max-width: 760px), (max-height: 500px) and (orientation: landscape)");
  const touch = matchMedia("(hover: none), (pointer: coarse)");

  // ---------- Tiện ích ----------
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fmt = t => { t = Math.max(0, Math.floor(t)); return Math.floor(t / 60) + ":" + String(t % 60).padStart(2, "0"); };
  const norm = w => w.toLowerCase().replace(/[’‘]/g, "'").replace(/[^a-z0-9']/g, "").replace(/^'+|'+$/g, "");
  const tokenize = s => s.split(/\s+/).map(norm).filter(Boolean);
  let toastTimer;
  function toast(msg) { const el = $("#toast"); el.textContent = msg; el.classList.add("show"); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove("show"), Math.max(1800, msg.length * 55)); }

  /** So khớp từ (LCS). Trả về danh sách {w, type: ok|miss|extra} theo thứ tự câu mẫu, kèm điểm 0..100 */
  function diffWords(target, said) {
    const A = target.split(/\s+/).filter(w => norm(w)), B = tokenize(said);
    const a = A.map(norm), n = a.length, m = B.length;
    const dp = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--)
      dp[i][j] = a[i] === B[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    const out = []; let i = 0, j = 0;
    while (i < n || j < m) {
      if (i < n && j < m && a[i] === B[j]) { out.push({ w: A[i], type: "ok" }); i++; j++; }
      else if (j < m && (i >= n || dp[i][j + 1] >= dp[i + 1][j])) { out.push({ w: B[j], type: "extra" }); j++; }
      else { out.push({ w: A[i], type: "miss" }); i++; }
    }
    // điểm = số từ khớp / max(số từ đáp án, số từ đã gõ) → gõ thừa từ cũng bị trừ điểm
    return { parts: out, score: n ? Math.round(dp[0][0] / Math.max(n, m) * 100) : 0 };
  }
  const renderDiff = parts => parts.map(p => `<span class="${p.type === "ok" ? "w-ok" : p.type === "miss" ? "w-miss" : "w-bad"}">${esc(p.w)}</span>`).join(" ");
  const scoreClass = s => s >= 85 ? "good" : s >= 60 ? "mid" : "low";

  function speak(text, rate = 0.9) {
    if (!("speechSynthesis" in window)) return toast("Trình duyệt không hỗ trợ đọc");
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text); u.lang = "en-US"; u.rate = rate;
    const v = speechSynthesis.getVoices().find(v => /^en[-_]US/i.test(v.lang)) || speechSynthesis.getVoices().find(v => /^en/i.test(v.lang));
    if (v) u.voice = v;
    speechSynthesis.speak(u);
  }

  const lessonName = L => L.titleEn || L.title || "Hội thoại " + L.no;
  const CLOCK = `<svg class="ic-clock" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.3" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M8 4.6V8l2.4 1.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>`;

  // ---------- Danh sách bài ----------
  function renderLessonList() {
    const q = $("#search").value.trim().toLowerCase();
    const html = [];
    for (const L of LESSONS) {
      let match = "";
      if (q) {
        const inTitle = [`bài ${L.no}`, L.title, L.titleEn, L.titleVi, (L.grammar || {}).topic].join(" ").toLowerCase().includes(q);
        const ln = L.lines.findIndex(l => l.t.toLowerCase().includes(q) || (l.vi || "").toLowerCase().includes(q));
        if (!inTitle && ln < 0) continue;
        if (ln >= 0) match = `<div class="match" data-line="${ln}">“${esc(L.lines[ln].t)}”</div>`;
      }
      const pct = covPct(L), done = state.done[L.id], part = !done && pct > 0.02;
      const remT = fmt(L.duration * (1 - pct));
      // nhãn thời lượng nằm trên ảnh thu nhỏ
      const dur = done ? `<span class="dur done" title="Đã học xong">✓ ${fmt(L.duration)}</span>`
        : part ? `<span class="dur part" title="Thời lượng còn lại chưa xem">${CLOCK}còn ${remT}</span>`
        : `<span class="dur" title="Thời lượng bài">${CLOCK}${fmt(L.duration)}</span>`;
      // ô số bài + thời lượng (chỉ hiện khi thu gọn danh sách)
      const chip = `<div class="cnum ${done ? "done" : part ? "part" : ""}"><b>${L.no}</b><small>${done ? "✓" : part ? remT : fmt(L.duration)}</small></div>`;
      html.push(`<div class="lesson ${state.lesson && state.lesson.id === L.id ? "active" : ""}" data-id="${L.id}" title="Bài ${L.no}: ${esc(lessonName(L))}${L.titleVi ? " — " + esc(L.titleVi) : ""}">
        <div class="thumb"><img loading="lazy" src="media/${L.id}.jpg" alt="">${dur}${part ? `<i class="thumb-bar" style="width:${Math.round(pct * 100)}%"></i>` : ""}</div>${chip}
        <div class="meta"><div class="no">Bài ${L.no}${state.quizBest[L.id] != null ? ` <span class="qbadge ${scoreClass(state.quizBest[L.id] / ((L.quiz || []).length || 8) * 100)}" title="Điểm trắc nghiệm cao nhất">📝${Number(state.quizBest[L.id])}/${(L.quiz || []).length}</span>` : ""}</div>
        <div class="t">${esc(lessonName(L))}</div>${L.titleVi ? `<div class="topic">${esc(L.titleVi)}</div>` : L.grammar && L.grammar.topic ? `<div class="topic">📘 ${esc(L.grammar.topic)}</div>` : ""}${match}</div></div>`);
    }
    $("#lessonList").innerHTML = html.join("") || `<div class="nb-empty">Không tìm thấy bài nào.</div>`;
    const n = Object.keys(state.done).filter(id => LESSONS.some(l => l.id === id)).length;
    $("#overall").textContent = `${n} / ${LESSONS.length} bài đã học`;
    $("#overallBar").style.width = (LESSONS.length ? n / LESSONS.length * 100 : 0) + "%";
  }
  /** Đang phát: chỉ cập nhật nhãn thời lượng của bài hiện tại, không dựng lại cả 84 bài (gây giật, nháy ảnh). */
  function refreshLessonTime() {
    const L = state.lesson, el = L && $(`.lesson[data-id="${L.id}"]`);
    if (!el || state.done[L.id]) return;
    const pct = covPct(L); if (pct <= 0.02) return;
    const remT = fmt(L.duration * (1 - pct)), thumb = el.querySelector(".thumb"), chip = el.querySelector(".cnum");
    const dur = thumb.querySelector(".dur"); dur.className = "dur part"; dur.title = "Thời lượng còn lại chưa xem"; dur.innerHTML = `${CLOCK}còn ${remT}`;
    let bar = thumb.querySelector(".thumb-bar");
    if (!bar) { bar = document.createElement("i"); bar.className = "thumb-bar"; thumb.appendChild(bar); }
    bar.style.width = Math.round(pct * 100) + "%";
    chip.classList.add("part"); chip.querySelector("small").textContent = remT;
  }
  const closeMenu = () => $("#sidebar").classList.remove("open");
  $("#lessonList").addEventListener("click", e => {
    const el = e.target.closest(".lesson"); if (!el) return;
    const m = e.target.closest(".match") || el.querySelector(".match");
    openLesson(el.dataset.id, m && $("#search").value.trim() ? +m.dataset.line : null);
    closeMenu();
  });
  let searchTimer;
  $("#search").addEventListener("input", () => { clearTimeout(searchTimer); searchTimer = setTimeout(renderLessonList, 150); });

  // ---------- Sổ tay ----------
  function renderNotebook() {
    $("#nbCount").textContent = state.sentences.length + state.words.length;
    const lessonNo = id => (LESSONS.find(l => l.id === id) || {}).no || "?";
    let h = `<div class="nb-sec">Câu đã lưu (${state.sentences.length})</div>`;
    h += state.sentences.length ? state.sentences.map((s, k) => `<div class="nb-item" data-kind="s" data-k="${k}">
        <div><div>${esc(s.t)}</div>${s.vi ? `<div class="vi">${esc(s.vi)}</div>` : ""}<small>Bài ${lessonNo(s.id)} · câu ${Number(s.i) + 1}</small></div><button class="x" title="Xoá">✕</button></div>`).join("")
      : `<div class="nb-empty">Bấm ☆ cạnh câu thoại để lưu câu hay.</div>`;
    h += `<div class="nb-sec">Từ vựng (${state.words.length})</div>`;
    h += state.words.length ? state.words.map((w, k) => `<div class="nb-item" data-kind="w" data-k="${k}">
        <div><div><b>${esc(w.w)}</b></div><small>${esc(w.ctx)}</small></div><button class="x" title="Xoá">✕</button></div>`).join("")
      : `<div class="nb-empty">Bấm vào một từ trong lời thoại rồi chọn “Lưu từ”.</div>`;
    $("#notebook").innerHTML = h;
  }
  $("#notebook").addEventListener("click", e => {
    const it = e.target.closest(".nb-item"); if (!it) return;
    const list = it.dataset.kind === "s" ? state.sentences : state.words, item = list[+it.dataset.k];
    if (e.target.closest(".x")) {
      const removed = list.splice(+it.dataset.k, 1)[0];
      if (it.dataset.kind === "w" && removed) { delete state.srs["nb|" + removed.w.toLowerCase()]; store.set("srs", state.srs); updateDueBadge(); }
      store.set(it.dataset.kind === "s" ? "sentences" : "words", list);
      renderNotebook(); renderScript(); return;
    }
    if (it.dataset.kind === "w") speak(item.w);
    openLesson(item.id, item.i);
    closeMenu();
  });
  $$(".side-tab[data-side]").forEach(b => b.addEventListener("click", () => {     // nút "Ôn từ" không phải tab
    $$(".side-tab[data-side]").forEach(x => x.classList.toggle("active", x === b));
    $("#lessonList").classList.toggle("hidden", b.dataset.side !== "lessons");
    $("#search").classList.toggle("hidden", b.dataset.side !== "lessons");
    $("#notebook").classList.toggle("hidden", b.dataset.side !== "notebook");
    if (b.dataset.side === "notebook") renderNotebook();
  }));

  // ---------- Mở bài ----------
  let pendingStart = null;
  function openLesson(id, lineIdx = null) {
    const L = LESSONS.find(l => l.id === id) || LESSONS[0]; if (!L) return;
    const same = state.lesson && state.lesson.id === L.id;
    if (state.lesson && !same) {                 // lưu tiến độ + vị trí của bài CŨ trước khi đổi bài
      saveCov();
      state.pos[state.lesson.id] = video.currentTime || 0; store.set("pos", state.pos);
    }
    state.lesson = L;
    const ed = state.edits[L.id] || {}, ve = state.viEdits[L.id] || {};
    state.lines = L.lines.map((l, i) => {
      if (ed[i] != null) l = { ...l, t: ed[i], words: [], edited: true };
      if (ve[i] != null) l = { ...l, vi: ve[i] };
      return l;
    });
    store.set("last", L.id);
    if (!same) loadCov(L);
    const g = L.grammar || {};
    $("#lessonNo").innerHTML = `<b>Bài ${L.no}</b> / ${LESSONS.length} · ⏱ ${fmt(L.duration)} · ${state.lines.length} câu${g.level ? ` · ${esc(g.level)}` : ""}${g.topic ? ` · <span class="lh-topic">📘 ${esc(g.topic)}</span>` : ""}`;
    $("#lessonTitle").innerHTML = `${esc(lessonName(L))}${L.titleVi ? ` <span class="title-vi">${esc(L.titleVi)}</span>` : ""}`;
    $("#lessonTitle").title = lessonName(L) + (L.titleVi ? " — " + L.titleVi : "");
    $("#lineCount").textContent = state.lines.length;
    updateDoneBtn();
    state.cur = -1; state.seg = null; state.hold = null;
    renderScript(); renderGrammar(); renderVocab(); renderLessonList(); drawTimeline(true);
    const start = () => {
      pendingStart = null;
      if (state.lesson !== L) return;            // người dùng đã chuyển sang bài khác trong lúc tải
      video.playbackRate = state.settings.speed;
      if (lineIdx != null) playLine(lineIdx);
      else { const p = Number(state.pos[L.id]); video.currentTime = Number.isFinite(p) && p > 0 ? p : 0; update(true); renderPractice(); }
    };
    if (pendingStart) video.removeEventListener("loadedmetadata", pendingStart);
    if (same) start();
    else { pendingStart = start; video.src = `media/${L.id}.mp4`; video.addEventListener("loadedmetadata", start, { once: true }); }
    const act = $(`.lesson[data-id="${L.id}"]`); if (act) act.scrollIntoView({ block: "nearest" });
  }

  // ---------- Lời thoại ----------
  function lineHTML(l, i) {
    const words = l.words && l.words.length && !l.edited
      ? l.words.map((w, k) => `<span class="w" data-k="${k}">${esc(w.w)}</span>`).join(" ")
      : l.t.split(/\s+/).map(w => `<span class="w">${esc(w)}</span>`).join(" ");
    const saved = state.sentences.some(s => s.id === state.lesson.id && s.i === i);
    const sc = (state.dictStats[state.lesson.id] || {})[i];
    return `<li data-i="${i}"><span class="num">${i + 1}</span><span class="body"><span class="txt">${words}</span>${l.vi ? `<span class="vi">${esc(l.vi)}</span>` : ""}</span>
      <span class="acts">
        ${sc != null ? `<span class="score ${scoreClass(sc)}" style="font-size:12px;padding:3px" title="Điểm nghe chép">${Number(sc)}</span>` : ""}
        <button data-act="save" class="${saved ? "saved" : ""}" title="Lưu câu vào sổ tay">${saved ? "★" : "☆"}</button>
        <button data-act="tts" title="Đọc chậm bằng giọng máy">🔊</button>
        <button data-act="tr" title="Dịch câu (Google Dịch)">🌐</button>
        <button data-act="edit" title="Sửa lời thoại / bản dịch">✎</button>
      </span></li>`;
  }
  function renderScript() {
    if (!state.lesson) return;
    script.innerHTML = state.lines.map(lineHTML).join("");
    highlight(state.cur, true);
  }
  script.addEventListener("click", e => {
    const li = e.target.closest("li"); if (!li) return;
    const i = +li.dataset.i, line = state.lines[i];
    if (e.target.closest(".edit-input")) return;
    const act = e.target.closest("button") && e.target.closest("button").dataset.act;
    if (act === "save") return toggleSentence(i);
    if (act === "tts") return speak(line.t, 0.8);
    if (act === "tr") return window.open("https://translate.google.com/?sl=en&tl=vi&op=translate&text=" + encodeURIComponent(line.t), "_blank", "noopener,noreferrer");
    if (act === "edit") return editLine(li, i);
    const w = e.target.closest(".w");
    // cảm ứng: chạm câu khác → nghe câu đó; chạm từ trong câu ĐANG chọn → tra từ (ngón tay khó tránh trúng chữ)
    if (w && state.mode === "watch" && !(touch.matches && i !== state.cur)) { showWordPop(w, i); return; }
    closeSheet();
    playLine(i);
  });
  function toggleSentence(i) {
    const id = state.lesson.id, k = state.sentences.findIndex(s => s.id === id && s.i === i);
    if (k >= 0) { state.sentences.splice(k, 1); toast("Đã bỏ lưu câu"); }
    else { state.sentences.unshift({ id, i, t: state.lines[i].t, vi: state.lines[i].vi || "" }); toast("Đã lưu câu vào sổ tay ★"); }
    store.set("sentences", state.sentences); renderNotebook(); renderScript();
  }
  function editLine(li, i) {
    const body = li.querySelector(".body");
    body.innerHTML = `<input class="edit-input" data-f="en" value="${esc(state.lines[i].t)}" placeholder="Câu tiếng Anh">
      <input class="edit-input" data-f="vi" value="${esc(state.lines[i].vi || "")}" placeholder="Nghĩa tiếng Việt">`;
    const en = body.querySelector('[data-f="en"]'), vi = body.querySelector('[data-f="vi"]');
    en.focus(); en.select();
    let closed = false;
    const finish = ok => {
      if (closed) return; closed = true;
      const id = state.lesson.id, l = state.lines[i], t = en.value.trim(), v = vi.value.trim();
      let changed = false;
      if (ok && t && t !== l.t) {
        (state.edits[id] = state.edits[id] || {})[i] = t; store.set("edits", state.edits);
        state.lines[i] = { ...state.lines[i], t, words: [], edited: true }; changed = true;
      }
      if (ok && v !== (l.vi || "")) {
        (state.viEdits[id] = state.viEdits[id] || {})[i] = v; store.set("viEdits", state.viEdits);
        state.lines[i] = { ...state.lines[i], vi: v }; changed = true;
      }
      if (changed) toast("Đã lưu chỉnh sửa");
      renderScript(); renderPractice();
    };
    [en, vi].forEach(inp => inp.addEventListener("keydown", e => { if (e.key === "Enter") finish(true); if (e.key === "Escape") finish(false); e.stopPropagation(); }));
    body.addEventListener("focusout", e => { if (!body.contains(e.relatedTarget)) finish(true); });
  }

  // ---------- Ngữ pháp ----------
  const grammarEl = $("#grammar");
  $$(".col-tab").forEach(b => b.addEventListener("click", () => {
    $$(".col-tab").forEach(x => x.classList.toggle("active", x === b));
    script.classList.toggle("hidden", b.dataset.col !== "script");
    grammarEl.classList.toggle("hidden", b.dataset.col !== "grammar");
    $("#vocab").classList.toggle("hidden", b.dataset.col !== "vocab");
    $(".script-col").classList.add("sheet-open");      // chỉ có tác dụng trên điện thoại khi đang luyện tập
    if (b.dataset.col === "script") highlight(state.cur);
  }));
  // Điện thoại, chế độ luyện tập: Lời thoại / Ngữ pháp / Từ vựng là ngăn kéo từ dưới lên
  const closeSheet = () => $(".script-col").classList.remove("sheet-open");
  $("#sheetClose").onclick = closeSheet;
  $(".player-col").addEventListener("click", e => { if (!e.target.closest('[data-q="grammar"]')) closeSheet(); });
  const normLine = t => tokenize(t).join(" ");
  function renderGrammar() {
    const g = state.lesson && state.lesson.grammar;
    if (!g) { grammarEl.innerHTML = `<div class="g-empty">Bài này chưa có phần giải thích ngữ pháp.</div>`; return; }
    const ttsEx = (en, vi) => `<div class="g-ex tts" data-say="${esc(en)}" title="Bấm để nghe giọng máy đọc"><span class="ic">🔊</span>
        <div><div class="en">${esc(en)}</div>${vi ? `<div class="vi">${esc(vi)}</div>` : ""}</div></div>`;
    const lineEx = (idx, fallback) => {
      const l = state.lines[idx];
      if (!l) return fallback ? ttsEx(fallback, "") : "";
      return `<div class="g-ex" data-line="${idx}" title="Bấm để nghe câu này trong video"><span class="ic">▶</span>
        <div><div class="en">${esc(l.t)}<span class="tag">câu ${idx + 1}</span></div>${l.vi ? `<div class="vi">${esc(l.vi)}</div>` : ""}</div></div>`;
    };
    let h = `<h3 class="g-topic">${esc(g.topic || "")}${g.level ? `<span class="g-level">${esc(g.level)}</span>` : ""}</h3>`;
    if (g.summary) h += `<p class="g-summary">${esc(g.summary)}</p>`;
    (g.points || []).forEach((p, k) => {
      h += `<div class="g-card"><h4><span class="n">${k + 1}.</span>${esc(p.title || "")}</h4>
        ${p.formula ? `<div class="g-formula">${esc(p.formula)}</div>` : ""}
        ${p.explain ? `<p class="g-explain">${esc(p.explain)}</p>` : ""}
        ${(p.examples || []).map(e => lineEx(e.line, e.en)).join("")}
        ${(p.extra || []).map(e => ttsEx(e.en, e.vi)).join("")}</div>`;
    });
    if ((g.phrases || []).length) {
      h += `<div class="g-sec">Mẫu câu hữu ích</div>`;
      h += g.phrases.map(p => {
        const key = normLine(p.en);
        const idx = key ? state.lines.findIndex(l => normLine(l.t).includes(key)) : -1;
        return `<div class="g-phrase" ${idx >= 0 ? `data-line="${idx}"` : `data-say="${esc(p.en)}"`}>
          <div class="en">${idx >= 0 ? "▶" : "🔊"} ${esc(p.en)}</div>${p.vi ? `<div class="vi">${esc(p.vi)}</div>` : ""}${p.use ? `<div class="use">${esc(p.use)}</div>` : ""}</div>`;
      }).join("");
    }
    if ((g.mistakes || []).length)
      h += `<div class="g-sec">Lỗi thường gặp</div>` + g.mistakes.map(m => `<div class="g-mistake">${esc(m)}</div>`).join("");
    if ((state.lesson.quiz || []).length)
      h += `<button class="btn primary g-quiz-btn" data-goquiz="1">📝 Làm ${state.lesson.quiz.length} câu trắc nghiệm của bài này</button>`;
    grammarEl.innerHTML = h;
    grammarEl.scrollTop = 0;
  }
  grammarEl.addEventListener("click", e => {
    if (e.target.closest("[data-goquiz]")) { setMode("quiz"); practice.scrollIntoView({ block: "nearest", behavior: "smooth" }); return; }
    const el = e.target.closest("[data-line],[data-say]"); if (!el) return;
    if (el.dataset.line != null) { closeSheet(); playLine(+el.dataset.line); } else speak(el.dataset.say, 0.85);
  });

  // ---------- Tra từ ----------
  const pop = $("#wordPop");
  function showWordPop(el, i) {
    const word = norm(el.textContent).replace(/'s$/, "") || el.textContent;
    const r = el.getBoundingClientRect();
    pop.innerHTML = `<div class="wp-word">${esc(word)}</div>
      <div class="wp-acts">
        <button data-a="say">🔊 Phát âm</button>
        <button data-a="save">⭐ Lưu từ</button>
        <a target="_blank" rel="noopener noreferrer" href="https://translate.google.com/?sl=en&tl=vi&op=translate&text=${encodeURIComponent(word)}">Google Dịch</a>
        <a target="_blank" rel="noopener noreferrer" href="https://dictionary.cambridge.org/dictionary/english-vietnamese/${encodeURIComponent(word)}">Cambridge Anh–Việt</a>
      </div>`;
    pop.classList.remove("hidden");
    const x = Math.min(window.innerWidth - pop.offsetWidth - 10, Math.max(10, r.left));
    const y = r.bottom + 8 + pop.offsetHeight > window.innerHeight ? r.top - pop.offsetHeight - 8 : r.bottom + 8;
    pop.style.left = x + "px"; pop.style.top = y + "px";
    pop.onclick = e => {
      const a = e.target.dataset.a;
      if (a === "say") speak(word, 0.8);
      if (a === "save") {
        if (!state.words.some(w => w.w === word)) { state.words.unshift({ w: word, id: state.lesson.id, i, ctx: state.lines[i].t }); store.set("words", state.words); renderNotebook(); }
        toast(`Đã lưu “${word}”`); pop.classList.add("hidden");
      }
    };
    speak(word, 0.8);
  }
  document.addEventListener("pointerdown", e => { if (!pop.contains(e.target) && !e.target.closest(".w")) pop.classList.add("hidden"); });

  // ---------- Phát theo câu ----------
  function segEnd(i) {
    const l = state.lines[i], nx = state.lines[i + 1];
    let end = Math.max(l.e + 0.25, l.s + 0.2);
    if (nx) end = Math.min(end, Math.max(nx.s - 0.15, Math.min(l.s + 0.2, nx.s - 0.07)));
    const d = video.duration;
    if (Number.isFinite(d) && d > 0) end = Math.min(end, d - 0.05);   // câu cuối: không vượt quá độ dài video
    return end;
  }
  function makeSeg(i) {
    const s = state.settings, forcePause = state.mode !== "watch";
    if (!forcePause && !s.autoPause && !s.loopN) return null;
    return { i, start: state.lines[i].s, end: segEnd(i), left: s.loopN ? (s.loopN >= 999 ? Infinity : s.loopN - 1) : 0, pause: forcePause || s.autoPause };
  }
  function playLine(i) {
    if (!state.lines.length) return;
    i = Math.max(0, Math.min(state.lines.length - 1, i));
    state.cur = i; state.hold = null; state.seg = makeSeg(i);
    if (state.mode !== "watch" && !state.seg) state.seg = { i, start: state.lines[i].s, end: segEnd(i), left: 0, pause: true };
    video.playbackRate = state.settings.speed;   // huỷ chế độ "nghe chậm" nếu đang dở
    video.currentTime = Math.max(0, state.lines[i].s - 0.02);
    highlight(i); renderPractice();
    video.play().catch(() => {});
  }
  function lineAt(t) {
    let lo = 0, hi = state.lines.length - 1, ans = -1;
    while (lo <= hi) { const mid = (lo + hi) >> 1; if (state.lines[mid].s <= t + 0.06) { ans = mid; lo = mid + 1; } else hi = mid - 1; }
    return ans;
  }
  let onSegDone = null;
  function update(force) {
    const t = video.currentTime, seg = state.seg;
    if (seg && t >= seg.end && !video.paused) {
      if (seg.left > 0) { seg.left--; video.currentTime = seg.start; return; }
      if (seg.pause) {
        video.pause(); video.currentTime = seg.end - 0.04; state.seg = null; state.hold = seg.i;
        if (onSegDone) onSegDone(seg.i);
        return;
      }
      state.seg = null;
    }
    // Khi đang phát 1 câu (hoặc vừa dừng ở cuối câu) thì giữ nguyên câu đó, kể cả khi câu sau bắt đầu sát ngay
    const i = state.seg ? state.seg.i : state.hold != null ? state.hold : lineAt(t);
    if (i !== state.cur || force) {
      const changed = i !== state.cur;
      state.cur = i; highlight(i);
      if (changed && i >= 0 && !video.paused) { state.seg = makeSeg(i); renderPractice(); }
    }
    // karaoke từng từ
    const li = script.children[state.cur];
    if (li) {
      const ws = state.lines[state.cur].words || [];
      li.querySelectorAll(".w[data-k]").forEach(el => { const w = ws[+el.dataset.k]; el.classList.toggle("speaking", !!w && t >= w.s && t < w.e + 0.05); });
    }
  }
  /** Đưa câu đang phát lên ĐẦU khung lời thoại — chỉ cuộn trong khung, không kéo cả trang (video luôn đứng yên). */
  function scrollLineTop(li) {
    if (script.classList.contains("hidden")) return;
    const top = li.offsetTop - 6;              // .script có position:relative nên offsetTop tính theo khung lời thoại
    script.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
  }
  function highlight(i, noScroll) {
    $$(".script li.cur").forEach(li => li.classList.remove("cur"));
    $$(".script .w.speaking").forEach(w => w.classList.remove("speaking"));
    $$(".script li").forEach((li, k) => li.classList.toggle("passed", k < i));
    const li = script.children[i];
    if (li) { li.classList.add("cur"); if (!noScroll) scrollLineTop(li); }
    const showCap = state.settings.showCap && state.mode === "watch" && i >= 0;
    const cl = state.lines[i];
    caption.innerHTML = showCap && cl ? `<span>${esc(cl.t)}</span>${state.settings.showVi && cl.vi ? `<br><span class="cap-vi">${esc(cl.vi)}</span>` : ""}` : "";
  }
  let raf = 0;
  function loop() {                              // chỉ chạy khi video đang phát → đỡ tốn pin lúc dừng
    raf = 0;
    if (video.paused) return;
    if (state.lesson) { update(); tickCov(); drawTimeline(); }
    if (!raf) raf = requestAnimationFrame(loop);
  }
  video.addEventListener("play", () => { $("#videoErr").classList.add("hidden"); if (!raf) raf = requestAnimationFrame(loop); });
  video.addEventListener("loadedmetadata", () => $("#videoErr").classList.add("hidden"));
  video.addEventListener("error", () => {
    if (!video.getAttribute("src")) return;
    $("#videoErr").classList.remove("hidden");
    $("#videoErr").innerHTML = navigator.onLine === false || !video.error || video.error.code === 2
      ? "<b>Mất kết nối tới LA English</b><span>Hãy mở lại phần mềm rồi tải lại trang.</span>"
      : "<b>Chưa có video của bài này</b><span>Nếu vừa cài đặt, video có thể đang được tải về. Hãy thử lại sau ít phút.</span>";
  });
  video.addEventListener("seeked", () => { update(); drawTimeline(); });
  video.addEventListener("play", () => $("#playBtn").textContent = "❚❚");
  video.addEventListener("pause", () => {
    $("#playBtn").textContent = "▶";
    if (state.lesson) { state.pos[state.lesson.id] = video.currentTime; store.set("pos", state.pos); }
    saveCov(); drawTimeline();
  });

  // ---------- Tiến độ đã học (độ phủ thời lượng video) ----------
  // Mỗi giây của video là 1 ký tự "0"/"1" — giây nào đã phát qua thì đánh dấu là đã học.
  let cov = null, covDirty = false, covCount = 0, covSavedAt = 0;
  const covCache = {};
  function covPct(L) {
    if (state.lesson && L.id === state.lesson.id && cov) return covCount / cov.length;
    const s = state.cov[L.id]; if (!s) return 0;
    if (!covCache[L.id] || covCache[L.id].s !== s) covCache[L.id] = { s, n: (s.match(/1/g) || []).length };
    return covCache[L.id].n / Math.max(1, Math.ceil(L.duration));
  }
  function loadCov(L) {
    const n = Math.max(1, Math.ceil(L.duration)), s = state.cov[L.id] || "";
    cov = new Uint8Array(n); covCount = 0;
    for (let k = 0; k < n && k < s.length; k++) if (s[k] === "1") { cov[k] = 1; covCount++; }
  }
  function saveCov() {
    if (!cov || !covDirty || !state.lesson) return;
    state.cov[state.lesson.id] = Array.from(cov).join("").replace(/0+$/, "");
    store.set("cov", state.cov); covDirty = false; covSavedAt = Date.now();
  }
  function tickCov() {
    if (!cov) return;
    const k = Math.floor(video.currentTime);
    if (k >= 0 && k < cov.length && !cov[k]) {
      cov[k] = 1; covCount++; covDirty = true; drawTimeline(true);
      if (Date.now() - covSavedAt > 5000) { saveCov(); refreshLessonTime(); }
      if (covCount / cov.length >= 0.9 && !state.done[state.lesson.id]) setDone(state.lesson.id, true);
    }
  }
  // Điện thoại không bắn "beforeunload" khi vuốt tắt trình duyệt → lưu ngay lúc trang bị ẩn
  function saveProgress() {
    saveCov();
    if (state.lesson && !pendingStart) { state.pos[state.lesson.id] = video.currentTime || 0; store.set("pos", state.pos); }
  }
  window.addEventListener("pagehide", saveProgress);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") saveProgress(); });

  // ---------- Thanh thời lượng ----------
  const tlTrack = $("#tlTrack"), tlCanvas = $("#tlCanvas");
  function drawTimeline(full) {
    if (!state.lesson) return;
    const dur = video.duration || state.lesson.duration, t = video.currentTime || 0, p = Math.min(1, t / dur);
    $("#tlFill").style.width = p * 100 + "%";
    $("#tlThumb").style.left = p * 100 + "%";
    const pct = cov ? covCount / cov.length : 0;
    $("#tlTime").textContent = `${fmt(t)} / ${fmt(dur)}`;
    $("#tlLearned").textContent = state.done[state.lesson.id] && pct < 0.9
      ? `Đã học xong (đã xem ${Math.round(pct * 100)}%)`
      : `Đã học ${Math.round(pct * 100)}% · còn ${fmt(dur * (1 - pct))}`;
    if (!full || !cov) return;
    const w = tlTrack.clientWidth, h = tlTrack.clientHeight, dpr = window.devicePixelRatio || 1;
    if (!w) return;
    tlCanvas.width = w * dpr; tlCanvas.height = h * dpr;
    const ctx = tlCanvas.getContext("2d");
    ctx.clearRect(0, 0, tlCanvas.width, tlCanvas.height);
    ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue("--cov").trim() || "#9cc0ff";
    const n = cov.length, sx = tlCanvas.width / n;
    for (let k = 0; k < n; k++) {
      if (!cov[k]) continue;
      let j = k; while (j < n && cov[j]) j++;
      ctx.fillRect(Math.floor(k * sx), 0, Math.ceil((j - k) * sx), tlCanvas.height);
      k = j;
    }
  }
  function seekFromEvent(e) {
    const r = tlTrack.getBoundingClientRect(), dur = video.duration || state.lesson.duration;
    const p = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
    state.seg = null; state.hold = null; video.playbackRate = S.speed;
    video.currentTime = p * dur; drawTimeline();
  }
  tlTrack.addEventListener("pointerdown", e => {
    if (!state.lesson) return;
    tlTrack.setPointerCapture(e.pointerId); tlTrack.classList.add("drag"); seekFromEvent(e);
    const move = ev => seekFromEvent(ev);
    const up = () => { tlTrack.classList.remove("drag"); tlTrack.removeEventListener("pointermove", move); tlTrack.removeEventListener("pointerup", up); tlTrack.removeEventListener("pointercancel", up); };
    tlTrack.addEventListener("pointermove", move); tlTrack.addEventListener("pointerup", up); tlTrack.addEventListener("pointercancel", up);
  });
  window.addEventListener("resize", () => drawTimeline(true));
  video.addEventListener("ended", () => {
    const seg = state.seg;
    if (seg) {                                   // câu cuối kết thúc cùng lúc với video
      if (seg.left > 0) { seg.left--; video.currentTime = seg.start; video.play().catch(() => {}); return; }
      state.seg = null; state.hold = seg.i;
      if (seg.pause && onSegDone) onSegDone(seg.i);
    }
    if (state.mode === "watch" && state.lesson && !state.settings.autoPause) setDone(state.lesson.id, true);
  });
  video.addEventListener("click", togglePlay);

  function togglePlay() {
    if (video.paused) {
      // đang dừng ở cuối câu (chế độ dừng) → bấm phát thì sang câu tiếp
      if (state.mode !== "watch" || state.settings.autoPause) {
        const i = state.cur, l = state.lines[i];
        if (l && video.currentTime >= segEnd(i) - 0.1) return playLine(i + 1);
        if (i >= 0) state.seg = makeSeg(i) || state.seg;
      }
      state.hold = null;
      video.play().catch(() => {});
    } else video.pause();
  }
  $("#playBtn").onclick = togglePlay;
  $("#prevBtn").onclick = () => playLine(state.cur <= 0 ? 0 : state.cur - 1);
  $("#nextBtn").onclick = () => playLine(state.cur + 1);
  $("#replayBtn").onclick = () => playLine(Math.max(0, state.cur));

  function setDone(id, v) {
    if (v) state.done[id] = true; else delete state.done[id];
    store.set("done", state.done);
    updateDoneBtn(); renderLessonList(); drawTimeline();
    if (v) toast("Hoàn thành bài học! 🎉");
  }
  function updateDoneBtn() {
    const v = !!(state.lesson && state.done[state.lesson.id]);
    const b = $("#markDone");
    b.classList.toggle("on", v);
    b.setAttribute("aria-pressed", v);
    b.innerHTML = `<svg class="done-ic" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8.2" fill="none" stroke="currentColor" stroke-width="1.8"/>` +
      `<path class="done-tick" d="M6.2 10.4l2.5 2.5 5.2-5.6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>` +
      `<span>${v ? "Đã xong" : "Hoàn thành"}</span>`;
    b.title = v ? "Bài đã học xong — bấm để bỏ đánh dấu" : "Đánh dấu đã học xong bài này";
  }
  $("#markDone").onclick = () => setDone(state.lesson.id, !state.done[state.lesson.id]);

  // ---------- Cài đặt ----------
  const S = state.settings;
  $("#speed").value = String(S.speed); $("#loopN").value = String(S.loopN);
  $("#autoPause").checked = S.autoPause; $("#showCap").checked = S.showCap; $("#blurText").checked = S.blurText; $("#coverSub").checked = S.coverSub; $("#showVi").checked = S.showVi;
  $("#speed").onchange = e => { S.speed = +e.target.value; video.playbackRate = S.speed; saveSettings(); };
  $("#loopN").onchange = e => { S.loopN = +e.target.value; if (state.cur >= 0) state.seg = makeSeg(state.cur); saveSettings(); };
  $("#autoPause").onchange = e => { S.autoPause = e.target.checked; if (state.cur >= 0) state.seg = makeSeg(state.cur); saveSettings(); };
  $("#showCap").onchange = e => { S.showCap = e.target.checked; highlight(state.cur, true); saveSettings(); };
  $("#showVi").onchange = e => { S.showVi = e.target.checked; applyBlur(); highlight(state.cur, true); renderPractice(true); saveSettings(); };
  $("#blurText").onchange = e => { S.blurText = e.target.checked; applyBlur(); saveSettings(); };
  $("#coverSub").onchange = e => { S.coverSub = e.target.checked; applyBlur(); saveSettings(); };
  function applyBlur() {
    document.body.classList.toggle("blurred", S.blurText || state.mode === "dictation" || state.mode === "quiz");
    document.body.classList.toggle("quiz-mode", state.mode === "quiz");
    document.body.classList.toggle("no-vi", !S.showVi);
    $("#cover").classList.toggle("hidden", !(S.coverSub || state.mode === "dictation"));
  }
  function applyTheme() {
    const dark = S.theme ? S.theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
    document.documentElement.dataset.theme = dark ? "dark" : "light";
  }
  $("#themeBtn").onclick = () => { S.theme = document.documentElement.dataset.theme === "dark" ? "light" : "dark"; applyTheme(); saveSettings(); };
  $("#optsBtn").onclick = () => {
    const open = $("#opts").classList.toggle("open");
    $("#optsBtn").classList.toggle("on", open);
    $("#optsBtn").setAttribute("aria-expanded", open);
  };
  $("#menuBtn").onclick = () => $("#sidebar").classList.toggle("open");
  $("#menuClose").onclick = closeMenu;
  $("#backdrop").onclick = closeMenu;            // điện thoại: chạm ra ngoài danh sách bài thì đóng lại

  // ---------- Chế độ luyện tập ----------
  $$(".mode").forEach(b => b.addEventListener("click", () => setMode(b.dataset.mode)));
  function setMode(m) {
    state.mode = m;
    document.body.classList.toggle("practicing", m !== "watch");
    closeSheet();
    $$(".mode").forEach(b => b.classList.toggle("active", b.dataset.mode === m));
    video.pause(); stopRecording(true);
    applyBlur(); highlight(state.cur, true);
    if (m !== "watch" && state.cur < 0 && state.lines.length) state.cur = 0, highlight(0);
    renderPractice();
    if (m !== "watch") setTimeout(() => practice.scrollIntoView({ block: "nearest", behavior: "smooth" }), 50);
    setTimeout(() => drawTimeline(true), 300);
  }

  // Ghi âm + nhận dạng giọng nói
  let rec = null, recChunks = [], recUrl = null, recog = null, heard = "";
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  let recToken = 0;
  async function startRecording() {
    stopRecording(); heard = "";
    const token = ++recToken;                    // bỏ qua kết quả trễ nếu người dùng bấm lại / đổi chế độ
    let stream;
    // trình duyệt chỉ cho dùng micro ở https:// hoặc localhost (điện thoại vào bằng http://192.168… sẽ bị chặn)
    if (!navigator.mediaDevices || !window.MediaRecorder)
      return toast(window.isSecureContext ? "Trình duyệt này không hỗ trợ ghi âm" : "Muốn ghi âm trên điện thoại cần mở LA English bằng địa chỉ https:// (xem mục Điện thoại trong README)");
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (err) { toast("Không mở được micro: " + err.message); return; }
    if (token !== recToken || state.mode !== "shadow") { stream.getTracks().forEach(t => t.stop()); return; }
    const r = new MediaRecorder(stream), chunks = [];
    rec = r; recChunks = chunks;
    r.ondataavailable = e => chunks.push(e.data);
    r.onstop = () => {
      stream.getTracks().forEach(t => t.stop());          // luôn tắt micro
      if (rec === r) rec = null;
      if (token !== recToken) return;
      if (recUrl) URL.revokeObjectURL(recUrl);
      recUrl = URL.createObjectURL(new Blob(chunks, { type: r.mimeType }));
      renderPractice(true);
    };
    r.start();
    if (SR) {
      try {
        recog = new SR(); recog.lang = "en-US"; recog.interimResults = true; recog.continuous = true;
        recog.onresult = e => { heard = [...e.results].map(r => r[0].transcript).join(" "); const h = $("#heardLive"); if (h) h.textContent = heard; };
        recog.onerror = () => {};
        recog.start();
      } catch {}
    }
    // tự dừng sau thời lượng câu ×2 + 2 giây
    const l = state.lines[state.cur];
    const ms = l ? Math.min(15000, ((l.e - l.s) * 2 + 2) * 1000) : 6000;
    clearTimeout(startRecording.timer); startRecording.timer = setTimeout(stopRecording, ms);
    renderPractice(true);
  }
  function stopRecording(cancel) {
    if (cancel === true) recToken++;             // huỷ hẳn (đổi chế độ): yêu cầu micro đang chờ sẽ bị bỏ
    clearTimeout(startRecording.timer);
    if (recog) { try { recog.stop(); } catch {} recog = null; }
    if (rec && rec.state !== "inactive") rec.stop();
  }

  function renderPractice(keepRec) {
    // chỉ bỏ bản ghi âm khi đã sang câu/bài/chế độ khác; "Nghe mẫu" và "So sánh" phát lại cùng câu nên phải giữ
    const recFor = state.lesson ? `${state.mode}|${state.lesson.id}|${Math.max(0, state.cur)}` : "", sameLine = recFor === renderPractice.key;
    renderPractice.key = recFor;
    if (!keepRec && !rec && !sameLine) { if (recUrl) URL.revokeObjectURL(recUrl); recUrl = null; heard = ""; }
    onSegDone = null;
    if (state.mode === "watch" || !state.lesson) { practice.classList.add("hidden"); return; }
    practice.classList.remove("hidden");
    if (state.mode === "quiz") return renderQuiz();
    const i = Math.max(0, state.cur), l = state.lines[i];
    if (!l) { practice.innerHTML = "<p>Bài này chưa có lời thoại.</p>"; return; }
    const nav = `<button class="btn" data-p="prev">⏮ Câu trước</button><button class="btn" data-p="next">Câu sau ⏭</button>`;

    if (state.mode === "shadow") {
      let res = "";
      if (!rec && heard) {
        const d = diffWords(l.t, heard);
        res = `<div class="row" style="margin-top:12px"><span class="score ${scoreClass(d.score)}">${d.score}%</span><span class="muted">độ khớp</span></div>
               <div class="result">${renderDiff(d.parts.filter(p => p.type !== "extra"))}</div><div class="heard">Máy nghe được: “${esc(heard)}”</div>`;
      } else if (!rec && recUrl && !SR) res = `<div class="heard">Trình duyệt này không chấm điểm được — hãy tự nghe và so sánh với giọng mẫu.</div>`;
      practice.innerHTML = `<h3>🎤 Luyện nói (Shadowing) — câu ${i + 1}/${state.lines.length}</h3>
        <div class="sub">Nghe câu mẫu → bấm Ghi âm và nói lại theo → nghe lại để so sánh.</div>
        <div class="target">${esc(l.t)}</div>${S.showVi && l.vi ? `<div class="target-vi">${esc(l.vi)}</div>` : ""}
        <div class="row">
          <button class="btn primary" data-p="model">▶ Nghe mẫu</button>
          <button class="btn rec ${rec ? "on" : ""}" data-p="rec">${rec ? "■ Dừng ghi" : "🎤 Ghi âm"}</button>
          <button class="btn" data-p="mine" ${recUrl ? "" : "disabled"}>🔈 Giọng của tôi</button>
          <button class="btn" data-p="both" ${recUrl ? "" : "disabled"}>⇄ So sánh</button>
        </div>
        ${rec ? `<div class="heard" id="heardLive">${esc(heard) || "Đang nghe…"}</div>` : ""}
        ${res}
        <div class="row" style="margin-top:12px">${nav}<span class="spacer"></span>
          <label class="chk"><input type="checkbox" data-p="autoRec" ${S.autoRec ? "checked" : ""}> Tự ghi âm sau khi nghe mẫu</label></div>`;
      onSegDone = () => { if (S.autoRec) startRecording(); };
    } else {
      const st = (state.dictStats[state.lesson.id] || {});
      const doneCount = Object.keys(st).length;
      const old = sameLine && $("#dictIn"), draft = old ? old.value : "", oldRes = old ? $("#dictRes").innerHTML : "", oldSolved = old ? dictSolved : null;
      practice.innerHTML = `<h3>✍️ Nghe chép chính tả — câu ${i + 1}/${state.lines.length}</h3>
        <div class="sub">Nghe rồi gõ lại câu bạn nghe được, nhấn Enter để kiểm tra.<span class="kb"> Ctrl+Space hoặc nút ↺ để nghe lại.</span> Đã làm ${doneCount}/${state.lines.length} câu.</div>
        ${S.showVi && l.vi ? `<div class="target-vi">Nghĩa: ${esc(l.vi)}</div>` : ""}
        <input class="dict-input" id="dictIn" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done" placeholder="Gõ câu bạn nghe được…">
        <div class="row">
          <button class="btn primary" data-p="check">Kiểm tra<span class="kb"> (Enter)</span></button>
          <button class="btn" data-p="model">↺ Nghe lại</button>
          <button class="btn" data-p="slow">🐢 Nghe chậm</button>
          <button class="btn" data-p="hint">💡 Gợi ý</button>
          <button class="btn" data-p="show">👁 Xem đáp án</button>
          <span class="spacer"></span>${nav}
        </div>
        <div class="result" id="dictRes"></div>`;
      const inp = $("#dictIn");
      dictLine = i; dictSolved = oldSolved;
      inp.value = draft; $("#dictRes").innerHTML = oldRes;      // nghe lại cùng câu: giữ chữ đang gõ
      if (!touch.matches) setTimeout(() => inp.focus(), 50);    // cảm ứng: không tự bật bàn phím che màn hình
      inp.addEventListener("keydown", e => {
        e.stopPropagation();
        if (e.key === "Enter") {
          e.preventDefault();
          // đã làm đúng 100% và chưa sửa gì thêm → Enter để sang câu tiếp
          if (dictSolved !== null && dictSolved === inp.value) playLine(dictLine + 1); else checkDictation();
        }
        if (e.key === " " && e.ctrlKey) { e.preventDefault(); playLine(dictLine); }
      });
    }
  }
  let dictLine = 0, dictSolved = null;
  function checkDictation() {
    const i = dictLine, l = state.lines[i], inp = $("#dictIn");
    if (!l || !inp) return;
    if (!inp.value.trim()) return toast("Hãy gõ câu bạn nghe được");
    const d = diffWords(l.t, inp.value);
    const id = state.lesson.id; (state.dictStats[id] = state.dictStats[id] || {})[i] = Math.max(d.score, state.dictStats[id][i] || 0);
    store.set("dictStats", state.dictStats);
    $("#dictRes").innerHTML = `<div class="row"><span class="score ${scoreClass(d.score)}">${d.score}%</span>
      <span class="muted">${d.score === 100 ? "Chính xác! Nhấn Enter để sang câu tiếp." : "Xanh = đúng · đỏ gạch = thừa/sai · đỏ gạch chân = còn thiếu"}</span></div>
      <div>${renderDiff(d.parts)}</div><div class="heard">Đáp án: ${esc(l.t)}</div>`;
    const li = script.children[i]; if (li) li.classList.add("reveal");
    dictSolved = d.score === 100 ? inp.value : null;
  }
  practice.addEventListener("click", e => {
    const p = e.target.closest("[data-p]"); if (!p) return;
    const i = Math.max(0, state.cur), l = state.lines[i];
    switch (p.dataset.p) {
      case "prev": playLine(i - 1); break;
      case "next": playLine(i + 1); break;
      case "model": playLine(i); break;
      case "slow": playLine(i); video.playbackRate = 0.6; onSegDone = () => { video.playbackRate = S.speed; }; break;
      case "rec": rec ? stopRecording() : startRecording(); break;
      case "mine": if (recUrl) new Audio(recUrl).play(); break;
      case "both": {
        playLine(i);
        onSegDone = () => { onSegDone = null; setTimeout(() => recUrl && new Audio(recUrl).play(), 300); };
        break;
      }
      case "autoRec": S.autoRec = p.checked; saveSettings(); break;
      case "hint": {
        const inp = $("#dictIn");
        inp.value = l.t.split(/\s+/).map(w => w.replace(/[A-Za-z0-9]/g, (c, k) => k === 0 ? c : "_")).join(" ");
        inp.focus(); break;
      }
      case "show": $("#dictRes").innerHTML = `<div class="heard">Đáp án: <b>${esc(l.t)}</b></div>`; break;
      case "check": checkDictation(); break;
    }
  });

  // ---------- Trắc nghiệm ngữ pháp ----------
  const QTYPE = { fill: "Điền vào chỗ trống", correct: "Chọn câu đúng ngữ pháp", error: "Tìm lỗi sai",
                  meaning: "Chọn câu đúng nghĩa", response: "Chọn câu đáp phù hợp" };
  let quiz = null;   // {id, items: [{q, opts:[{t, ok}], picked}], idx}
  function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  function newQuiz() {
    const L = state.lesson;
    quiz = { id: L.id, idx: 0, items: (L.quiz || []).map(q => ({ ...q, picked: null,
      opts: shuffle(q.options.map((t, k) => ({ t, ok: k === q.answer }))) })) };
  }
  const qText = s => esc(s).replace(/_{2,}/g, '<span class="q-blank">&nbsp;?&nbsp;</span>');
  function renderQuiz() {
    const L = state.lesson;
    if (!(L.quiz || []).length) { practice.innerHTML = `<h3>📝 Trắc nghiệm ngữ pháp</h3><p class="muted">Bài này chưa có bài tập.</p>`; return; }
    if (!quiz || quiz.id !== L.id) newQuiz();
    const n = quiz.items.length, best = state.quizBest[L.id];
    const dots = quiz.items.map((it, k) => `<span class="q-dot ${it.picked == null ? "" : it.opts[it.picked].ok ? "ok" : "bad"} ${k === quiz.idx ? "cur" : ""}"></span>`).join("");
    if (quiz.idx >= n) {                                     // kết quả
      const right = quiz.items.filter(it => it.opts[it.picked].ok).length;
      const pct = Math.round(right / n * 100);
      const wrong = quiz.items.filter(it => !it.opts[it.picked].ok);
      practice.innerHTML = `<h3>📝 Kết quả trắc nghiệm</h3><div class="q-dots">${dots}</div>
        <div class="row" style="margin:10px 0"><span class="score ${scoreClass(pct)}">${right}/${n}</span>
          <span class="muted">${pct === 100 ? "Xuất sắc! Bạn đã nắm vững ngữ pháp bài này 🎉" : pct >= 75 ? "Tốt lắm! Xem lại các câu sai bên dưới." : "Hãy xem lại phần 📘 Ngữ pháp rồi làm lại nhé."}
          ${best != null ? ` · Điểm cao nhất: ${Number(best)}/${n}` : ""}</span></div>
        ${wrong.map(it => `<div class="q-review"><div class="q-q">${qText(it.q)}</div>
          <div>✗ <span class="w-bad">${esc(it.opts[it.picked].t)}</span> → ✓ <span class="w-ok">${esc(it.opts.find(o => o.ok).t)}</span></div>
          <div class="q-explain">${esc(it.explain || "")}</div></div>`).join("")}
        <div class="row" style="margin-top:12px"><button class="btn primary" data-q="retry">↺ Làm lại</button>
          ${wrong.length ? `<button class="btn" data-q="grammar">📘 Xem ngữ pháp</button>` : ""}
          <span class="spacer"></span><button class="btn" data-q="nextLesson">Bài tiếp theo ⏭</button></div>`;
      return;
    }
    const it = quiz.items[quiz.idx], answered = it.picked != null;
    const line = it.line != null && it.line >= 0 ? state.lines[it.line] : null;
    practice.innerHTML = `<h3>📝 Trắc nghiệm ngữ pháp — câu ${quiz.idx + 1}/${n}</h3>
      <div class="q-dots">${dots}</div>
      <div class="q-type">${QTYPE[it.type] || "Chọn đáp án đúng"}</div>
      <div class="q-q">${qText(it.q)}</div>
      <div class="q-opts">${it.opts.map((o, k) => `<button class="q-opt ${answered ? (o.ok ? "ok" : k === it.picked ? "bad" : "dim") : ""}" data-opt="${k}" ${answered ? "disabled" : ""}>
        <span class="q-key">${"ABCD"[k]}</span><span>${esc(o.t)}</span></button>`).join("")}</div>
      ${answered ? `<div class="q-feedback ${it.opts[it.picked].ok ? "ok" : "bad"}"><b>${it.opts[it.picked].ok ? "✓ Chính xác!" : "✗ Chưa đúng."}</b> ${esc(it.explain || "")}</div>
        <div class="row" style="margin-top:10px">
          ${line ? `<button class="btn" data-q="line">▶ Nghe câu trong bài</button>` : ""}
          ${it.point ? `<button class="btn" data-q="grammar">📘 Xem ngữ pháp</button>` : ""}
          <span class="spacer"></span><button class="btn primary" data-q="next">${quiz.idx + 1 < n ? "Câu tiếp →" : "Xem kết quả"}<span class="kb"> (Enter)</span></button></div>`
      : `<div class="sub kb" style="margin:8px 0 0">Bấm đáp án hoặc nhấn phím A–D / 1–4.</div>`}`;
  }
  function pickQuiz(k) {
    const it = quiz && quiz.items[quiz.idx]; if (!it || it.picked != null || !it.opts[k]) return;
    it.picked = k;
    if (!it.opts[k].ok && !small.matches) setTimeout(() => {                                      // sai → mở phần ngữ pháp liên quan
      showGrammar(it.point, true);
      setTimeout(revealNext, 450);   // cuộn lại tới nút "Câu tiếp" (trình duyệt có thể hủy lượt cuộn trước)
    }, 350);
    if (quiz.items.every(x => x.picked != null)) {
      const right = quiz.items.filter(x => x.opts[x.picked].ok).length, id = quiz.id;
      if (state.quizBest[id] == null || right > state.quizBest[id]) { state.quizBest[id] = right; store.set("quizBest", state.quizBest); renderLessonList(); }
    }
    renderQuiz();
    // cuộn tới nút "Câu tiếp"; trả lời đúng thì nút nhấp nháy để mời bấm tiếp
    const nb = practice.querySelector('[data-q="next"]');
    if (nb) {
      requestAnimationFrame(revealNext);
      if (it.opts[k].ok) nb.classList.add("pulse-next");
    }
  }
  function revealNext() {
    const nb = practice.querySelector('[data-q="next"]');
    if (nb) nb.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }
  function nextQuiz() { if (quiz && quiz.items[quiz.idx] && quiz.items[quiz.idx].picked != null) { quiz.idx++; renderQuiz(); } }
  function showGrammar(point, fromWrong) {
    $('.col-tab[data-col="grammar"]').click();                 // trên điện thoại: mở luôn ngăn Ngữ pháp
    const col = $(".script-col");
    // không có điểm cụ thể → làm nổi tiêu đề chủ đề
    const card = (point && $$(".g-card")[point - 1]) || $(".g-topic");
    $$(".g-attn").forEach(x => x.classList.remove("g-attn"));
    $$(".g-callout").forEach(x => x.remove());
    if (!card) return;
    if (fromWrong) {
      const tip = document.createElement("div");
      tip.className = "g-callout";
      tip.innerHTML = `💡 Bạn vừa trả lời sai — xem lại ${point ? "điểm ngữ pháp này" : "ngữ pháp của bài"}`;
      card.before(tip);
      col.classList.remove("col-attn"); void col.offsetWidth; col.classList.add("col-attn");
    }
    void card.offsetWidth; card.classList.add("g-attn");
    // chỉ cuộn trong khung Ngữ pháp (không kéo cả trang, để nút "Câu tiếp" vẫn trong tầm nhìn)
    const target = fromWrong ? card.previousElementSibling : card;
    grammarEl.scrollTo({ top: target.getBoundingClientRect().top - grammarEl.getBoundingClientRect().top + grammarEl.scrollTop - 8, behavior: "smooth" });
    clearTimeout(showGrammar.t);
    showGrammar.t = setTimeout(() => { card.classList.remove("g-attn"); col.classList.remove("col-attn"); }, 4200);
  }
  practice.addEventListener("click", e => {
    if (state.mode !== "quiz") return;
    const opt = e.target.closest("[data-opt]"); if (opt) return pickQuiz(+opt.dataset.opt);
    const b = e.target.closest("[data-q]"); if (!b) return;
    const it = quiz.items[quiz.idx];
    switch (b.dataset.q) {
      case "next": nextQuiz(); break;
      case "retry": newQuiz(); renderQuiz(); break;
      case "line": playLine(it.line); break;
      case "grammar": {
        const w = quiz.items.find(x => x.picked != null && !x.opts[x.picked].ok);
        showGrammar(it ? it.point : w && w.point); break;
      }
      case "nextLesson": {
        const k = LESSONS.findIndex(l => l.id === state.lesson.id);
        if (LESSONS[k + 1]) openLesson(LESSONS[k + 1].id);
        break;
      }
    }
  });

  // ---------- Từ vựng & Flashcard (lặp lại ngắt quãng) ----------
  const DAY = 86400000, INTERVALS = [0, 1, 2, 4, 8, 16, 32, 64];   // số ngày theo "hộp" ghi nhớ
  const cardKey = (id, w) => id + "|" + w.toLowerCase();
  const lessonCards = L => (L.vocab || []).map(v => ({ ...v, id: L.id, key: cardKey(L.id, v.w) }));
  const allCards = () => LESSONS.flatMap(lessonCards);
  function cardStatus(key) {
    const s = state.srs[key];
    if (!s) return { cls: "new", label: "Mới" };
    if (s.box >= 4) return { cls: "known", label: "Đã thuộc" };
    return { cls: "learning", label: s.due <= Date.now() ? "Cần ôn" : "Đang học" };
  }
  const isDue = c => { const s = state.srs[c.key]; return !s || s.due <= Date.now(); };
  function dueCount() { return deckCards("due").length; }   // chỉ đếm thẻ còn tồn tại
  function updateDueBadge() { const n = dueCount(), el = $("#dueCount"); el.textContent = n; el.classList.toggle("hidden", !n); }
  function notebookCards() {
    const idx = {}; allCards().forEach(c => { idx[c.w.toLowerCase()] = idx[c.w.toLowerCase()] || c; });
    return state.words.map(w => {
      const m = idx[w.w.toLowerCase()];
      return m ? { ...m, key: "nb|" + w.w.toLowerCase() } : { w: w.w, vi: "", pos: "", ipa: "", ex: w.ctx, exvi: "", id: w.id, line: w.i, key: "nb|" + w.w.toLowerCase(), nb: true };
    });
  }

  function renderVocab() {
    const el = $("#vocab"), cards = state.lesson ? lessonCards(state.lesson) : [];
    if (!cards.length) { el.innerHTML = `<div class="g-empty">Bài này chưa có danh sách từ vựng.</div>`; return; }
    const known = cards.filter(c => cardStatus(c.key).cls === "known").length;
    el.innerHTML = `<div class="v-head"><div><div class="g-topic" style="font-size:17px">${cards.length} từ vựng của bài</div>
        <div class="muted" style="font-size:13px">Đã thuộc ${known}/${cards.length} · bấm từ để nghe, bấm câu ví dụ để xem trong video</div></div>
        <button class="btn primary" data-flash="lesson">🃏 Ôn bằng flashcard</button></div>
      ${cards.map(c => { const st = cardStatus(c.key); return `<div class="v-item">
        <div class="v-top"><button class="v-word" data-say="${esc(c.w)}">🔊 ${esc(c.w)}</button>
          <span class="v-ipa">${esc(c.ipa || "")}</span><span class="v-pos">${esc(c.pos || "")}</span>
          <span class="v-st ${st.cls}">${st.label}</span></div>
        <div class="v-vi">${esc(c.vi)}</div>
        <div class="v-ex" ${c.line != null && c.line >= 0 ? `data-line="${c.line}"` : `data-say="${esc(c.ex)}"`}>${c.line != null && c.line >= 0 ? "▶" : "🔊"} ${esc(c.ex)}${c.exvi ? `<div class="vi">${esc(c.exvi)}</div>` : ""}</div>
      </div>`; }).join("")}`;
  }
  $("#vocab").addEventListener("click", e => {
    if (e.target.closest("[data-flash]")) return openFlash("lesson");
    const el = e.target.closest("[data-line],[data-say]"); if (!el) return;
    if (el.dataset.line != null) { closeSheet(); playLine(+el.dataset.line); } else speak(el.dataset.say, 0.85);
  });

  // Cửa sổ flashcard
  const flash = $("#flash"), flBody = $("#flBody");
  let fl = null;   // {queue, i, flipped, done, deck}
  const DECKS = {
    lesson: { name: "Bài đang học", get: () => state.lesson ? lessonCards(state.lesson) : [], all: true },
    due: { name: "Từ cần ôn hôm nay", get: () => allCards().concat(notebookCards()).filter(c => state.srs[c.key] && isDue(c)) },
    learned: { name: "Các bài đã học", get: () => LESSONS.filter(L => state.done[L.id] || covPct(L) > 0.3).flatMap(lessonCards) },
    notebook: { name: "Sổ tay của tôi", get: notebookCards, all: true },
    all: { name: "Tất cả 84 bài", get: allCards },
  };
  function deckCards(k) {
    const cards = DECKS[k].get(), seen = new Set();
    return cards.filter(c => !seen.has(c.key) && seen.add(c.key));
  }
  function fillDeckSelect() {
    $("#flDeck").innerHTML = Object.entries(DECKS).map(([k, d]) => {
      const cs = deckCards(k), due = cs.filter(c => state.srs[c.key] && isDue(c)).length, nw = cs.filter(c => !state.srs[c.key]).length;
      return `<option value="${k}">${d.name} — ${cs.length} thẻ${due ? ` · ${due} cần ôn` : ""}${nw && k !== "due" ? ` · ${nw} mới` : ""}</option>`;
    }).join("");
    $("#flDeck").value = S.flDeck; $("#flDir").value = S.flDir;
  }
  function buildQueue(k, cram) {
    const cs = deckCards(k);
    const due = cs.filter(c => state.srs[c.key] && isDue(c)).sort((a, b) => state.srs[a.key].due - state.srs[b.key].due);
    const nw = shuffle(cs.filter(c => !state.srs[c.key])).slice(0, 20);
    let q = due.concat(nw);
    if (!q.length && (cram || DECKS[k].all)) q = shuffle(cs.slice());   // ôn lại toàn bộ khi không còn thẻ đến hạn
    return q;
  }
  function openFlash(deck) {
    if (deck) S.flDeck = deck;
    if (!Object.prototype.hasOwnProperty.call(DECKS, S.flDeck)) S.flDeck = "lesson";
    saveSettings(); video.pause();
    fillDeckSelect();
    fl = { queue: buildQueue(S.flDeck), i: 0, flipped: false, stats: { again: 0, ok: 0 } };
    flash.classList.remove("hidden");
    renderFlash();
  }
  function closeFlash() { flash.classList.add("hidden"); fl = null; if ("speechSynthesis" in window) speechSynthesis.cancel(); updateDueBadge(); renderVocab(); }
  function flStatsLine() {
    const cs = deckCards(S.flDeck);
    const n = { new: 0, learning: 0, known: 0 }; cs.forEach(c => n[cardStatus(c.key).cls]++);
    $("#flStats").innerHTML = `<span class="v-st new">Mới ${n.new}</span><span class="v-st learning">Đang học ${n.learning}</span><span class="v-st known">Đã thuộc ${n.known}</span>
      ${fl && fl.queue.length ? `<span class="spacer"></span><span class="muted">Thẻ ${Math.min(fl.i + 1, fl.queue.length)} / ${fl.queue.length}</span>` : ""}`;
  }
  const ivLabel = d => d < 1 ? (d * 24 >= 1 ? Math.round(d * 24) + " giờ" : "1 phút") : Math.round(d) + " ngày";
  function nextBox(s, r) {      // r: 1 Quên, 2 Khó, 3 Nhớ, 4 Dễ → {box, days}
    const b = s ? s.box : 0;
    if (r === 1) return { box: 0, days: 1 / 1440 };
    if (r === 2) { const nb = Math.max(1, b); return { box: nb, days: Math.max(0.5, INTERVALS[nb] / 2) }; }
    const nb = Math.min(INTERVALS.length - 1, b + (r === 4 ? 2 : 1));
    return { box: nb, days: INTERVALS[nb] };
  }
  function renderFlash() {
    flStatsLine();
    if (!fl.queue.length) {
      const total = deckCards(S.flDeck).length;
      flBody.innerHTML = `<div class="fl-empty">${total ? "🎉 Không còn thẻ nào cần ôn trong bộ này lúc này." : S.flDeck === "notebook" ? "Sổ tay chưa có từ nào. Bấm vào một từ trong lời thoại → “Lưu từ”." : "Bộ thẻ này chưa có từ nào."}
        ${total ? `<div class="row" style="justify-content:center;margin-top:14px"><button class="btn primary" data-fl="cram">↺ Ôn lại toàn bộ ${total} thẻ</button></div>` : ""}</div>`;
      return;
    }
    if (fl.i >= fl.queue.length) {
      flBody.innerHTML = `<div class="fl-empty"><div style="font-size:40px">🏁</div><b>Hoàn thành lượt ôn!</b>
        <div class="muted" style="margin-top:6px">${fl.stats.ok} thẻ nhớ · ${fl.stats.again} lần quên. Thẻ sẽ được nhắc lại đúng lúc theo lịch ôn.</div>
        <div class="row" style="justify-content:center;margin-top:14px"><button class="btn primary" data-fl="again">Ôn tiếp</button><button class="btn" data-fl="close">Đóng</button></div></div>`;
      updateDueBadge(); return;
    }
    const c = fl.queue[fl.i], s = state.srs[c.key], vi2en = S.flDir === "vi";
    const enSide = `<div class="fc-word">${esc(c.w)}</div><div class="fc-ipa">${esc(c.ipa || "")} ${c.pos ? `<span class="v-pos">${esc(c.pos)}</span>` : ""}</div>
      <button class="btn fc-say" data-fl="say">🔊 Nghe</button>`;
    const viSide = `<div class="fc-vi">${c.vi ? esc(c.vi) : `<span class="muted">(chưa có nghĩa)</span> <a target="_blank" rel="noopener noreferrer" href="https://translate.google.com/?sl=en&tl=vi&op=translate&text=${encodeURIComponent(c.w)}">Tra Google Dịch</a>`}</div>
      ${vi2en && c.pos ? `<div class="fc-ipa"><span class="v-pos">${esc(c.pos)}</span></div>` : ""}`;
    const ex = c.ex ? `<div class="fc-ex"><div>${esc(c.ex).replace(new RegExp("\\b(" + c.w.split(/\s+/)[0].replace(/(\w{3})[ey]$/i, "$1").replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\w*)", "i"), "<mark>$1</mark>")}</div>${c.exvi ? `<div class="vi">${esc(c.exvi)}</div>` : ""}
      <div class="row" style="justify-content:center;margin-top:8px"><button class="btn" data-fl="sayex">🔊 Nghe câu</button>${c.line != null && c.line >= 0 ? `<button class="btn" data-fl="open">🎬 Xem trong bài ${(LESSONS.find(l => l.id === c.id) || {}).no || ""}</button>` : ""}</div></div>` : "";
    const recap = vi2en ? "" : `<div class="fc-recap">${esc(c.w)} <span>${esc(c.ipa || "")}</span></div>`;
    const front = vi2en ? viSide : enSide, back = recap + (vi2en ? enSide : viSide) + ex;
    const rate = [1, 2, 3, 4].map(r => { const nb = nextBox(s, r); return `<button class="fr fr${r}" data-rate="${r}"><b>${["", "Quên", "Khó", "Nhớ", "Dễ"][r]}</b><small>${ivLabel(nb.days)}</small><kbd>${r}</kbd></button>`; }).join("");
    flBody.innerHTML = `<div class="fc ${fl.flipped ? "flipped" : ""}" data-fl="flip" title="Bấm để lật thẻ (Space)">
        <div class="fc-inner"><div class="fc-face fc-front">${front}<div class="fc-hint">Bấm<span class="kb"> hoặc nhấn Space</span> để lật</div></div>
        <div class="fc-face fc-back">${back}</div></div></div>
      <div class="fl-rate">${fl.flipped ? rate : `<button class="btn primary fl-flip" data-fl="flip">Lật thẻ<span class="kb"> (Space)</span></button>`}</div>`;
    if (!fl.flipped && !vi2en) speak(c.w, 0.85);
  }
  function flip() { if (!fl || fl.i >= fl.queue.length || !fl.queue.length) return; fl.flipped = !fl.flipped; renderFlash(); if (fl.flipped && S.flDir === "vi") speak(fl.queue[fl.i].w, 0.85); }
  function rateCard(r) {
    if (!fl || !fl.flipped) return;
    const c = fl.queue[fl.i], s = state.srs[c.key], nb = nextBox(s, r);
    state.srs[c.key] = { box: nb.box, due: Date.now() + nb.days * DAY, seen: ((s && s.seen) || 0) + 1, lapses: ((s && s.lapses) || 0) + (r === 1 ? 1 : 0) };
    store.set("srs", state.srs);
    if (r === 1) { fl.stats.again++; fl.queue.splice(Math.min(fl.queue.length, fl.i + 4), 0, c); } else fl.stats.ok++;
    fl.i++; fl.flipped = false; renderFlash();
  }
  flash.addEventListener("click", e => {
    if (e.target === flash) return closeFlash();
    const rb = e.target.closest("[data-rate]"); if (rb) return rateCard(+rb.dataset.rate);
    const b = e.target.closest("[data-fl]"); if (!b || e.target.closest("a")) return;
    const c = fl && fl.queue[fl.i];
    switch (b.dataset.fl) {
      case "flip": if (!e.target.closest("button") || b.classList.contains("fl-flip")) flip(); break;
      case "say": e.stopPropagation(); speak(c.w, 0.85); break;
      case "sayex": speak(c.ex, 0.9); break;
      case "open": closeFlash(); openLesson(c.id, c.line); break;
      case "cram": fl = { queue: buildQueue(S.flDeck, true), i: 0, flipped: false, stats: { again: 0, ok: 0 } }; renderFlash(); break;
      case "again": openFlash(); break;
      case "close": closeFlash(); break;
    }
  });
  $("#flClose").onclick = closeFlash;
  $("#flDeck").onchange = e => openFlash(e.target.value);
  $("#flDir").onchange = e => { S.flDir = e.target.value; saveSettings(); if (fl) { fl.flipped = false; renderFlash(); } };
  $("#openFlash").onclick = () => { closeMenu(); openFlash(dueCount() ? "due" : S.flDeck); };

  // ---------- Giới thiệu phần mềm ----------
  const APP_VERSION = "1.6.0";
  const about = $("#about");
  function openAbout() {
    video.pause();
    $("#appVer").textContent = APP_VERSION;
    const lines = LESSONS.reduce((n, L) => n + L.lines.length, 0);
    const hours = LESSONS.reduce((n, L) => n + L.duration, 0) / 3600;
    const vocab = LESSONS.reduce((n, L) => n + (L.vocab || []).length, 0);
    const quizN = LESSONS.reduce((n, L) => n + (L.quiz || []).length, 0);
    const done = LESSONS.filter(L => state.done[L.id]).length;
    const known = Object.values(state.srs).filter(s => s.box >= 4).length;
    const stat = (n, t) => `<div><b>${n}</b><span>${t}</span></div>`;
    updateBackupInfo();
    $("#aboutStats").innerHTML = stat(LESSONS.length, "bài hội thoại") + stat(hours.toFixed(1) + " giờ", "video") +
      stat(lines.toLocaleString("vi-VN"), "câu song ngữ") + stat(vocab, "thẻ từ vựng") + stat(quizN, "câu trắc nghiệm") +
      stat(`${done}/${LESSONS.length}`, "bài bạn đã học") + stat(known, "từ bạn đã thuộc");
    about.classList.remove("hidden");
    renderUpdate();
    about.firstElementChild.scrollTop = 0;
    $("#aboutClose").focus({ preventScroll: true });
  }
  // ---------- Cập nhật phần mềm ----------
  // Máy chủ cục bộ hỏi GitHub Releases giúp (/__update); trang không kết nối ra ngoài.
  const upd = { info: null, busy: false };
  const plainNotes = s => String(s).replace(/\r/g, "").replace(/^#+\s*/gm, "").replace(/\*\*|`/g, "").replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").trim();
  function renderUpdate() {
    const i = upd.info, has = !!(i && i.hasUpdate), job = (i && i.job) || {}, busy = job.state === "downloading" || job.state === "installing";
    $("#updBanner").classList.toggle("hidden", !has);
    $("#aboutBtn").classList.toggle("has-update", has);
    if (has) $("#updBanner").textContent = `⬆ Có bản mới ${i.latest} — xem và cập nhật`;
    $("#updStatus").textContent = upd.busy ? "Đang kiểm tra…"
      : job.state === "downloading" ? `Đang tải bản ${i.latest}… ${Number(job.percent)}%`
      : job.state === "installing" ? "Đang cài đặt, ứng dụng sẽ tự mở lại sau ít giây…"
      : job.state === "error" ? job.error
      : !i ? `Bạn đang dùng bản ${APP_VERSION}.`
      : i.disabled ? "Kiểm tra cập nhật đã được tắt trên máy chủ này."
      : has ? `Đã có bản ${i.latest}. Bạn đang dùng bản ${i.current}.`
      : i.error ? i.error
      : `Bạn đang dùng bản mới nhất (${i.current}).`;
    $("#updStatus").classList.toggle("new", has && !busy && job.state !== "error");
    $("#updBar").classList.toggle("hidden", !busy); $("#updBar > div").style.width = (busy ? Number(job.percent) : 0) + "%";
    $("#updNotes").classList.toggle("hidden", !has || !i.notes); $("#updNotes").textContent = has ? plainNotes(i.notes) : "";
    $("#updInstall").classList.toggle("hidden", !has || !i.canInstall || busy);
    $("#updPage").classList.toggle("hidden", !has || busy || !!i.command);
    const cmd = has && i.command;
    $("#updCmdBox").classList.toggle("hidden", !cmd); $("#updCmd").textContent = cmd || "";
    $("#updCheck").classList.toggle("hidden", busy || !!(i && i.disabled)); $("#updCheck").disabled = upd.busy;
  }
  async function checkUpdate(force) {
    if (upd.busy) return;
    if (location.protocol === "file:") { $("#updStatus").textContent = "Mở bằng LA English (không phải mở thẳng file) để kiểm tra bản mới."; return; }
    upd.busy = true; renderUpdate();
    try {
      const r = await fetch("__update" + (force ? "?force=1" : ""), { cache: "no-store" });
      if (!r.ok) throw new Error();
      upd.info = await r.json();
    } catch { upd.info = { current: APP_VERSION, error: "Không kiểm tra được bản mới. Hãy xem kết nối mạng rồi thử lại." }; }
    upd.busy = false; renderUpdate();
    if (["downloading", "installing"].includes((upd.info.job || {}).state)) watchInstall();
  }
  let installTimer;
  function watchInstall() {                      // theo dõi tới khi máy chủ mới lên thì tải lại trang
    clearInterval(installTimer);
    const until = Date.now() + 15 * 60000, target = upd.info.latest;
    installTimer = setInterval(async () => {
      if (Date.now() > until) { clearInterval(installTimer); upd.info.job = { state: "error", error: "Cập nhật quá lâu chưa xong. Hãy mở lại LA English rồi thử lại." }; return renderUpdate(); }
      try {
        if (upd.info.job.state === "installing") {
          const s = await (await fetch("__update", { cache: "no-store" })).json();
          if (s.current === target) { clearInterval(installTimer); location.reload(); }
        } else { upd.info.job = await (await fetch("__update/job", { cache: "no-store" })).json(); renderUpdate(); }
      } catch { /* máy chủ đang được thay thế — chờ lượt sau */ upd.info.job = { state: "installing", percent: 100 }; renderUpdate(); }
      if (upd.info.job.state === "error") clearInterval(installTimer);
    }, 1000);
  }
  $("#updInstall").onclick = async () => {
    video.pause(); saveProgress();
    try {
      const r = await fetch("__update/install", { method: "POST", headers: { "X-LA-English": "1" } });
      const j = await r.json();
      if (!j.ok) throw new Error();
      upd.info.job = j.job; renderUpdate(); watchInstall();
    } catch { upd.info.job = { state: "error", error: "Không bắt đầu cập nhật được. Hãy thử lại." }; renderUpdate(); }
  };
  $("#updCheck").onclick = () => checkUpdate(true);
  $("#updBanner").onclick = () => { closeMenu(); openAbout(); $("#updBox").scrollIntoView({ block: "center" }); };
  $("#updCopy").onclick = async () => {
    const text = $("#updCmd").textContent;
    try { await navigator.clipboard.writeText(text); toast("Đã chép lệnh"); }
    catch { getSelection().selectAllChildren($("#updCmd")); toast("Hãy nhấn giữ để chép lệnh"); }
  };
  $("#updAuto").checked = S.autoUpd;
  $("#updAuto").onchange = e => { S.autoUpd = e.target.checked; saveSettings(); if (S.autoUpd) checkUpdate(); };

  const closeAbout = () => about.classList.add("hidden");
  $("#aboutBtn").onclick = openAbout;
  $("#logoBtn").onclick = openAbout;
  $("#aboutClose").onclick = closeAbout;
  about.addEventListener("click", e => { if (e.target === about) closeAbout(); });

  // ---------- Sao lưu & khôi phục tiến độ ----------
  // Chỉ nhận đúng các khoá đã biết, đúng kiểu dữ liệu; mọi giá trị khi hiển thị đều đi qua esc().
  const BACKUP_KEYS = { done: "object", pos: "object", edits: "object", viEdits: "object", quizBest: "object",
    sentences: "array", words: "array", dictStats: "object", cov: "object", srs: "object", settings: "object", last: "string" };
  const isPlainObj = v => v !== null && typeof v === "object" && !Array.isArray(v);
  const SAFE_KEY = k => k !== "__proto__" && k !== "constructor" && k !== "prototype";
  function cleanJSON(v, depth = 0) {            // chép sâu, bỏ khoá nguy hiểm, giới hạn độ sâu
    if (depth > 6) return undefined;
    if (Array.isArray(v)) return v.slice(0, 20000).map(x => cleanJSON(x, depth + 1)).filter(x => x !== undefined);
    if (isPlainObj(v)) {
      const o = Object.create(null);
      for (const k of Object.keys(v).slice(0, 20000)) if (SAFE_KEY(k)) { const c = cleanJSON(v[k], depth + 1); if (c !== undefined) o[k] = c; }
      return Object.assign({}, o);
    }
    if (typeof v === "string") return v.slice(0, 5000);
    if (typeof v === "number") return Number.isFinite(v) ? v : undefined;
    if (typeof v === "boolean") return v;
    return undefined;
  }
  function backupSummary(d) {
    const n = o => isPlainObj(o) ? Object.keys(o).length : Array.isArray(o) ? o.length : 0;
    return `${n(d.done)} bài đã học · ${n(d.quizBest)} bài có điểm trắc nghiệm · ${n(d.srs)} thẻ flashcard · ${n(d.sentences)} câu và ${n(d.words)} từ trong sổ tay`;
  }
  function exportBackup() {
    saveCov();
    const data = {};
    for (const k of Object.keys(BACKUP_KEYS)) { const v = store.get(k, undefined); if (v !== undefined) data[k] = v; }
    const payload = { app: "LA English", format: 1, version: APP_VERSION, exportedAt: new Date().toISOString(), data };
    const blob = new Blob([JSON.stringify(payload, null, 1)], { type: "application/json" });
    const a = document.createElement("a");
    const d = new Date(), pad = x => String(x).padStart(2, "0");
    a.href = URL.createObjectURL(blob);
    a.download = `LA-English-sao-luu-${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}.json`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    store.set("lastBackup", Date.now()); updateBackupInfo();
    toast("Đã tạo file sao lưu — hãy cất file ở nơi an toàn");
  }
  function parseBackup(text) {
    let j;
    try { j = JSON.parse(text); } catch { throw new Error("File không phải JSON hợp lệ."); }
    if (!isPlainObj(j) || j.app !== "LA English" || !isPlainObj(j.data)) throw new Error("Đây không phải file sao lưu của LA English.");
    const out = {};
    for (const [k, type] of Object.entries(BACKUP_KEYS)) {
      if (!Object.prototype.hasOwnProperty.call(j.data, k)) continue;
      let v = cleanJSON(j.data[k]);
      if (VALID[k]) v = VALID[k](v);                // kiểm tra từng mục bên trong, bỏ mục sai dạng
      const ok = type === "array" ? Array.isArray(v) && v.length : type === "string" ? typeof v === "string" : isPlainObj(v) && Object.keys(v).length;
      if (ok) out[k] = v;
    }
    if (!Object.keys(out).length) throw new Error("File sao lưu không có dữ liệu tiến độ nào.");
    return { data: out, exportedAt: j.exportedAt };
  }
  function importBackup(file) {
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) return toast("File quá lớn (tối đa 10 MB)");
    const r = new FileReader();
    r.onload = () => {
      let b;
      try { b = parseBackup(String(r.result)); } catch (err) { return alert("Không khôi phục được: " + err.message); }
      const when = b.exportedAt && !isNaN(Date.parse(b.exportedAt)) ? new Date(b.exportedAt).toLocaleString("vi-VN") : "không rõ";
      const msg = `Khôi phục tiến độ từ file sao lưu (tạo lúc ${when})?\n\nFile có: ${backupSummary(b.data)}.\n\n` +
                  `Tiến độ hiện tại trên máy này sẽ được THAY THẾ. Nên sao lưu tiến độ hiện tại trước nếu cần.`;
      if (!confirm(msg)) return;
      video.pause();
      for (const k of Object.keys(BACKUP_KEYS)) { try { localStorage.removeItem("hta." + k); } catch {} }
      for (const [k, v] of Object.entries(b.data)) store.set(k, v);
      store.frozen = true;                        // từ giờ tới lúc tải lại: không ghi gì nữa (tránh ghi đè bằng dữ liệu cũ)
      location.reload();
    };
    r.onerror = () => toast("Không đọc được file");
    r.readAsText(file);
  }
  function updateBackupInfo() {
    const t = store.get("lastBackup", 0), el = $("#backupInfo");
    if (el) el.textContent = (t ? `Lần sao lưu gần nhất: ${new Date(t).toLocaleString("vi-VN")}. ` : "Bạn chưa sao lưu lần nào. ") +
      "Tiến độ chỉ lưu trong trình duyệt của máy này — hãy sao lưu định kỳ, khi đổi máy/trình duyệt hãy dùng Khôi phục.";
    // nhắc nhẹ: có tiến độ mà >7 ngày chưa sao lưu
    const has = Object.keys(state.done).length || Object.keys(state.srs).length || Object.keys(state.cov).length;
    $("#backupBtn").classList.toggle("remind", !!has && Date.now() - t > 7 * DAY);
  }
  const pickFile = () => { const f = $("#restoreFile"); f.value = ""; f.click(); };
  $("#backupBtn").onclick = exportBackup; $("#backupBtn2").onclick = exportBackup;
  $("#restoreBtn").onclick = pickFile; $("#restoreBtn2").onclick = pickFile;
  $("#restoreFile").onchange = e => importBackup(e.target.files[0]);

  // ---------- Thu gọn thanh bên ----------
  function applyCollapsed() {
    $("#app").classList.toggle("collapsed", !!S.collapsed && !small.matches);
    $("#collapseBtn").textContent = S.collapsed ? "»" : "«";
    $("#collapseBtn").title = S.collapsed ? "Mở rộng danh sách bài ([)" : "Thu gọn danh sách bài ([)";
    setTimeout(() => drawTimeline(true), 260);
  }
  $("#collapseBtn").onclick = () => { S.collapsed = !S.collapsed; saveSettings(); applyCollapsed(); };
  if (small.addEventListener) small.addEventListener("change", applyCollapsed);

  // ---------- Phím tắt ----------
  document.addEventListener("keydown", e => {
    // chỉ bỏ qua khi đang gõ chữ; ô tích/nút vẫn dùng được phím tắt (Space = phát/dừng)
    if (e.target.matches && e.target.matches("textarea, select, input:not([type=checkbox]):not([type=radio]):not([type=button]):not([type=file])")) return;
    if (e.key === " " && e.target.matches && e.target.matches("button, input[type=checkbox]")) { e.preventDefault(); e.target.blur(); }
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    if (!about.classList.contains("hidden")) { if (e.key === "Escape") closeAbout(); return; }
    if (fl) {                                               // đang mở flashcard
      if (e.key === "Escape") closeFlash();
      else if (e.key === " " || e.key === "Enter") { e.preventDefault(); if (fl.flipped && e.key === "Enter") rateCard(3); else flip(); }
      else if ("1234".includes(e.key) && e.key.length === 1) { e.preventDefault(); rateCard(+e.key); }
      return;
    }
    if (e.key === "Escape") { closeMenu(); closeSheet(); }
    if (e.key.toLowerCase() === "f") { e.preventDefault(); return $("#openFlash").click(); }
    if (e.key === "[") { e.preventDefault(); return $("#collapseBtn").click(); }
    if (state.mode === "quiz") {
      const k = "abcd".indexOf(e.key.toLowerCase()), d = "1234".indexOf(e.key);
      if (k >= 0 || d >= 0) { e.preventDefault(); return pickQuiz(k >= 0 ? k : d); }
      if (e.key === "Enter") { e.preventDefault(); return nextQuiz(); }
    }
    if (e.key === " ") { e.preventDefault(); togglePlay(); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); playLine(state.cur <= 0 ? 0 : state.cur - 1); }
    else if (e.key === "ArrowRight") { e.preventDefault(); playLine(state.cur + 1); }
    else if (e.key.toLowerCase() === "r") playLine(Math.max(0, state.cur));
    else if (e.key.toLowerCase() === "h") { $("#blurText").click(); }
    else if (e.key.toLowerCase() === "v") { $("#showVi").click(); }
  });

  // ---------- Khởi động ----------
  applyTheme(); applyBlur(); applyCollapsed(); renderNotebook(); updateDueBadge(); updateBackupInfo();
  // Báo cho máy chủ cục bộ biết ứng dụng vẫn đang mở (bản cài đặt .exe tự tắt khi đóng hết tab)
  if (location.protocol === "http:") {
    const ping = () => fetch("__ping", { cache: "no-store" }).catch(() => {});
    ping(); setInterval(ping, 30000);
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") ping(); });
    if (S.autoUpd) { setTimeout(checkUpdate, 3000); setInterval(() => S.autoUpd && checkUpdate(), 86400000); }
  }
  if (!LESSONS.length) {
    $("#lessonTitle").textContent = "Chưa có dữ liệu bài học";
    script.innerHTML = `<li>Hãy chạy công cụ chuẩn bị dữ liệu (xem HUONG_DAN.txt).</li>`;
  } else {
    openLesson(store.get("last", LESSONS[0].id));
  }
})();
