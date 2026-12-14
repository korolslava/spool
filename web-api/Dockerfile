FROM node:22-slim

RUN apt-get update && \
    apt-get install -y --no-install-recommends ca-certificates curl ffmpeg python3 && \
    curl -fsSL https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp -o /usr/local/bin/yt-dlp && \
    chmod a+rx /usr/local/bin/yt-dlp && \
    rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY --chown=node:node package.json core.mjs server.mjs ./

ENV NODE_ENV=production
ENV PORT=8787
ENV ALLOWED_ORIGINS=https://korolslava.github.io

USER node
EXPOSE 8787

CMD ["node", "server.mjs"]
