# syntax=docker/dockerfile:1
#
# The hosted version of LazienkaXD: the page and the multiplayer server in one. Run it with `docker compose up -d` (see compose.yaml).
# Only the HTTPS certificate is stored, in the /data volume.
FROM node:24-alpine

# The image's non-root user owns /data, so a new named volume mounted there is writable.
RUN mkdir /data && chown node:node /data && chmod 700 /data

WORKDIR /app
# Packages first, so that changes of the game do not invalidate this layer.
COPY server/package.json server/package-lock.json server/
RUN cd server && npm ci --omit=dev --omit=optional --no-audit --no-fund && npm cache clean --force

COPY index.html ./
COPY css css
COPY vendor vendor
COPY js js
COPY server server

ENV NODE_ENV=production LXD_DATA=/data LXD_LISTEN=8443 LXD_LISTEN_GAME=8444
USER node
VOLUME /data
EXPOSE 8443 8444
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --start-interval=2s CMD wget -q --no-check-certificate -O /dev/null https://127.0.0.1:8443/health && wget -q --no-check-certificate -O /dev/null https://127.0.0.1:8444/health
CMD ["node", "server/main.js"]
