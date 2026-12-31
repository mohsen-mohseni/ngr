# syntax=docker/dockerfile:1.7

# Optional mirrors (set in .env, passed by compose.yaml): IMAGE_PREFIX for Docker Hub images,
# NPM_REGISTRY for npm packages. Empty = the public defaults.
ARG IMAGE_PREFIX=""
FROM ${IMAGE_PREFIX}library/node:22-alpine AS base
ARG NPM_REGISTRY=""
ENV NEXT_TELEMETRY_DISABLED=1 \
    NPM_CONFIG_REGISTRY=${NPM_REGISTRY:-https://registry.npmjs.org/}
WORKDIR /app

# ---- dependencies ----
FROM base AS deps
COPY package.json package-lock.json* ./
RUN if [ -f package-lock.json ]; then npm ci; else npm install; fi

# ---- development (used by docker-compose for hot reload) ----
FROM deps AS dev
ENV NODE_ENV=development
COPY . .
EXPOSE 3000
CMD ["sh", "-c", "exec npm run dev -- --hostname \"${BIND_HOST:-0.0.0.0}\""]

# ---- build ----
FROM deps AS build
ENV NODE_ENV=production
ARG NEXT_PUBLIC_SITE_URL
ARG NEXT_PUBLIC_DEFAULT_LOCALE=fa
# Rewrites (/api -> backend) are resolved at build time, so the backend URL must be known here too.
ARG API_INTERNAL_URL=http://backend:8000
ENV NEXT_PUBLIC_SITE_URL=$NEXT_PUBLIC_SITE_URL \
    NEXT_PUBLIC_DEFAULT_LOCALE=$NEXT_PUBLIC_DEFAULT_LOCALE \
    API_INTERNAL_URL=$API_INTERNAL_URL
COPY . .
RUN npm run build

# ---- production runtime ----
FROM base AS runner
ENV NODE_ENV=production \
    PORT=3000 \
    HOSTNAME=0.0.0.0
RUN addgroup -S -g 1001 nodejs && adduser -S -u 1001 -G nodejs nextjs
COPY --from=build --chown=nextjs:nodejs /app/public ./public
COPY --from=build --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=build --chown=nextjs:nodejs /app/.next/static ./.next/static
USER nextjs
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --retries=3 CMD wget -qO- http://127.0.0.1:3000/fa >/dev/null || exit 1
CMD ["node", "server.js"]
