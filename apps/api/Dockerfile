# ==========================================================
# Stage 1: Base dependencies
# ==========================================================
FROM node:20-alpine AS base
RUN apk add --no-cache libc6-compat openssl
WORKDIR /app

# ==========================================================
# Stage 2: Install dependencies
# ==========================================================
FROM base AS deps

# Copy root configs (monorepo)
COPY package.json package-lock.json turbo.json ./
COPY apps/api/package.json ./apps/api/package.json
COPY apps/web/package.json ./apps/web/package.json
COPY packages/shared/package.json ./packages/shared/package.json

# Install all workspace dependencies
RUN npm ci --prefer-offline --no-audit --no-fund

# ==========================================================
# Stage 3: Build using Turborepo
# ==========================================================
FROM base AS builder

# Copy dependencies
COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/package.json ./package.json
COPY --from=deps /app/package-lock.json ./package-lock.json

# Copy all source
COPY turbo.json ./
COPY packages ./packages
COPY apps ./apps

# Generate Prisma client (ensure schema available)
WORKDIR /app/apps/api
RUN npx prisma generate

# Build only the API (Turbo will handle workspace deps)
WORKDIR /app
RUN npx turbo run build --filter=api --force

# ==========================================================
# Stage 4: Runner (production)
# ==========================================================
FROM node:20-alpine AS runner
RUN apk add --no-cache openssl
WORKDIR /app

ENV NODE_ENV=production

# Create non-root user
RUN addgroup --system --gid 1001 apiuser && \
    adduser --system --uid 1001 apiuser

# Copy compiled output & minimal files
COPY --from=builder --chown=apiuser:apiuser /app/apps/api/dist ./dist
COPY --from=builder --chown=apiuser:apiuser /app/node_modules ./node_modules
COPY --from=builder --chown=apiuser:apiuser /app/apps/api/package.json ./package.json
COPY --from=builder --chown=apiuser:apiuser /app/apps/api/prisma ./prisma

# Create runtime folders with proper structure and permissions
# /app/public/qrcodes will be mounted as volume (persistent)
# But we need to ensure the structure exists for first run
RUN mkdir -p /app/logs /app/public/qrcodes && \
    chown -R apiuser:apiuser /app/logs /app/public

USER apiuser

EXPOSE 3003
ENV PORT=3003

CMD ["node", "dist/server.js"]
