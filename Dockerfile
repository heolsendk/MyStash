# ---------- 1. build the web app ----------
FROM oven/bun:1 AS web
WORKDIR /app
COPY server/src/types.ts server/src/types.ts
COPY web/package.json web/bun.lock* web/
RUN cd web && bun install --frozen-lockfile
COPY web web
RUN cd web && bun run build

# ---------- 2. server dependencies ----------
FROM oven/bun:1 AS deps
WORKDIR /app/server
COPY server/package.json server/bun.lock* ./
RUN bun install --frozen-lockfile --production

# ---------- 3. final image ----------
FROM oven/bun:1-slim
WORKDIR /app/server
ENV NODE_ENV=production \
    PORT=3000 \
    DATABASE_PATH=/data/mystash.db \
    STATIC_DIR=/app/web/dist
COPY --from=deps /app/server/node_modules ./node_modules
COPY server/package.json ./
COPY server/src ./src
COPY server/scripts ./scripts
COPY --from=web /app/web/dist /app/web/dist
RUN mkdir -p /data && chown -R bun:bun /data
USER bun
VOLUME ["/data"]
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s \
  CMD bun -e "fetch('http://localhost:3000/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"
CMD ["bun", "run", "src/index.ts"]
