# The server. Build from the root of the repo: docker build -f deploy/Dockerfile -t etch-server .
# Bun 1.4.5 or later: 1.3.1 can loop forever on a large chunked request body.
FROM oven/bun:1.4.5-slim
WORKDIR /app
COPY packages/btc/package.json packages/btc/bun.lock packages/btc/
RUN cd packages/btc && bun install --frozen-lockfile --production
COPY apps/server/package.json apps/server/bun.lock apps/server/
RUN cd apps/server && bun install --frozen-lockfile --production
COPY packages/btc/src packages/btc/src
COPY apps/server/tsconfig.json apps/server/
COPY apps/server/src apps/server/src
COPY apps/server/fonts apps/server/fonts
# Build the site first. Without it the API still works. (The licence file is there because COPY needs one match.)
COPY apps/server/fonts/OFL-IBMPlexMono.txt apps/web/dis[t] apps/web/dist/
ENV HOST=0.0.0.0 PORT=8787 DATA_DIR=/data SHARED_DIR=/shared NODE_ENV=production
USER 10001:10001
WORKDIR /app/apps/server
EXPOSE 8787
CMD ["bun", "--smol", "src/main.ts"]
