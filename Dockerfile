# syntax=docker/dockerfile:1

FROM node:22-bookworm-slim AS deps
WORKDIR /app
RUN apt-get update \
  && apt-get install -y --no-install-recommends python3 make g++ \
  && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json ./
# The repo-level preinstall guard blocks npm on developer machines; the image
# deliberately uses npm for a self-contained Linux build.
COPY scripts/ensure-pnpm.mjs ./scripts/
ENV OPTRA_ALLOW_NPM=1
RUN npm ci

FROM deps AS builder
WORKDIR /app
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1 \
    IRISOPS_STANDALONE=1
RUN npm run build

FROM node:22-bookworm-slim AS runner
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3100 \
    HOSTNAME=0.0.0.0 \
    IRISOPS_DATA_DIR=/app/data

RUN groupadd --system irisops \
  && useradd --system --gid irisops --home-dir /app irisops \
  && mkdir -p /app/data \
  && chown irisops:irisops /app/data

COPY --from=builder --chown=irisops:irisops /app/.next/standalone ./
COPY --from=builder --chown=irisops:irisops /app/.next/static ./.next/static
COPY --from=builder --chown=irisops:irisops /app/public ./public
COPY --from=builder --chown=irisops:irisops /app/db ./db

USER irisops
EXPOSE 3100

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3100)+'/api/health').then((r)=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "server.js"]
