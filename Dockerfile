FROM python:3.12-alpine
WORKDIR /app
COPY app/index.html app/app.js app/style.css app/manifest.webmanifest app/server.py app/updater.py ./
COPY app/assets ./assets
COPY app/data/lessons.js ./data/
COPY app/tools/get_media.py ./tools/
COPY docker/entrypoint.sh /entrypoint.sh
RUN adduser -D -u 1000 la && mkdir media && chown la:la media && chmod 755 /entrypoint.sh
ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1 PYTHONIOENCODING=utf-8 LAE_LAN=1 LAE_MODE=docker
USER la
VOLUME /app/media
EXPOSE 8765
HEALTHCHECK --interval=60s --timeout=5s --start-period=10s CMD wget -q -O /dev/null http://127.0.0.1:8765/__ping || exit 1
ENTRYPOINT ["/entrypoint.sh"]
