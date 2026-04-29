# ─── Stage 1: Full install for building ───────────────────────────────────────
FROM node:20-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm install --legacy-peer-deps

# ─── Stage 2: Build the selected service ──────────────────────────────────────
FROM node:20-alpine AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ARG SERVICE
RUN npx nx build ${SERVICE} --configuration=production

# ─── Stage 3: Production-only dependencies ────────────────────────────────────
FROM node:20-alpine AS prod-deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm install --legacy-peer-deps --production

# ─── Stage 4: Minimal runtime image ───────────────────────────────────────────
FROM node:20-alpine AS runner
WORKDIR /app
COPY --from=prod-deps /app/node_modules ./node_modules
ARG SERVICE
COPY --from=builder /app/dist/apps/${SERVICE} ./dist
ENV NODE_ENV=production
USER node
EXPOSE 3000
CMD ["node", "dist/main.js"]
