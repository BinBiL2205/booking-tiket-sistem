# Stage 1: Build TypeScript
FROM node:20-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json

RUN npm ci

COPY apps/api ./apps/api
RUN npm run build --workspace=apps/api

# Stage 2: Production Runtime
FROM node:20-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production

COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json

RUN npm ci --omit=dev --workspace=apps/api

COPY --from=builder /app/apps/api/dist ./apps/api/dist

WORKDIR /app/apps/api
RUN mkdir -p ./storage/private-pdfs

EXPOSE 4000

CMD ["node", "dist/server.js"]
