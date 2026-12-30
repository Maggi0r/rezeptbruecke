FROM node:26-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends poppler-utils gosu ca-certificates sane-utils sane-airscan avahi-daemon dbus passwd python3-pil && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json ./
COPY LICENSE ./
LABEL org.opencontainers.image.title="Rezeptbruecke" org.opencontainers.image.licenses="MIT" org.opencontainers.image.source="https://github.com/Maggi0r/rezeptbruecke"
COPY src ./src
COPY public ./public
COPY docker-entrypoint.sh /usr/local/bin/rezeptbruecke-entrypoint
RUN chmod 755 /usr/local/bin/rezeptbruecke-entrypoint
ENV NODE_ENV=production HOST=0.0.0.0 PORT=8080 DATA_DIR=/data SCAN_DIR=/scans PUID=99 PGID=100 SCAN_STABLE_SECONDS=30
EXPOSE 8080
VOLUME ["/data", "/scans"]
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||8080)+'/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
ENTRYPOINT ["rezeptbruecke-entrypoint"]
CMD ["node", "src/server.js"]
