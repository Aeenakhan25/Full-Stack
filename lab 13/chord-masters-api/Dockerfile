# ==========================================
# Stage 1: Build React SPA & NestJS Backend
# ==========================================
FROM node:20-alpine AS builder

WORKDIR /app

# Install all dependencies (including devDependencies for Vite & Nest CLI)
COPY package*.json ./
RUN npm ci

# Copy source code, frontend client, and static images
COPY tsconfig.json nest-cli.json ./
COPY src ./src
COPY client ./client
COPY public ./public
COPY scripts ./scripts

# Build React frontend into public/ and compile NestJS into dist/
RUN npm run build:all

# Remove devDependencies so only production node_modules remain
RUN npm prune --omit=dev

# ==========================================
# Stage 2: Production Runtime Image
# ==========================================
FROM node:20-alpine AS runner

WORKDIR /app
ENV NODE_ENV=production

# Copy production dependencies, compiled backend, built React SPA, and entrypoint
COPY --from=builder /app/package*.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/public ./public
COPY --from=builder /app/scripts/docker-entrypoint.sh ./scripts/docker-entrypoint.sh

# Ensure Unix line endings and executable permission on entrypoint
RUN sed -i 's/\r$//' ./scripts/docker-entrypoint.sh && chmod +x ./scripts/docker-entrypoint.sh

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://localhost:3000/api/products').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

ENTRYPOINT ["./scripts/docker-entrypoint.sh"]
