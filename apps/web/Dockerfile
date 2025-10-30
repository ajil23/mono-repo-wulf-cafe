# ==========================================================
# Stage 1: Base dependencies
# ==========================================================
FROM node:20-alpine AS base
RUN apk add --no-cache libc6-compat
WORKDIR /app

# ==========================================================
# Stage 2: Install all workspace dependencies
# ==========================================================
FROM base AS deps

# Copy root configs
COPY package.json package-lock.json turbo.json ./
COPY apps/web/package.json ./apps/web/package.json
COPY apps/api/package.json ./apps/api/package.json
COPY packages/shared/package.json ./packages/shared/package.json

# Install dependencies for the whole monorepo
RUN npm ci --prefer-offline --no-audit --no-fund

# ==========================================================
# Stage 3: Builder (Turborepo + Next.js)
# ==========================================================
FROM base AS builder

# Copy installed deps
COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/package.json ./package.json
COPY --from=deps /app/package-lock.json ./package-lock.json

# Copy all workspace source
COPY turbo.json ./
COPY packages ./packages
COPY apps ./apps

# Environment for build
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1

# Build only web app (Turbo filters the workspace)
RUN npx turbo run build --filter=web

# ==========================================================
# Stage 4: Runner (Production Image)
# ==========================================================
FROM node:20-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3004
ENV HOSTNAME="0.0.0.0"

# Create non-root user
RUN addgroup --system --gid 1001 nodejs \
    && adduser --system --uid 1001 nextjs

# Copy only standalone output from builder
COPY --from=builder --chown=nextjs:nodejs /app/apps/web/public ./apps/web/public
COPY --from=builder --chown=nextjs:nodejs /app/apps/web/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/apps/web/.next/static ./apps/web/.next/static

USER nextjs

EXPOSE 3004

CMD ["node", "apps/web/server.js"]
