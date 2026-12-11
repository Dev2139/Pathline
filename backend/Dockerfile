FROM node:20-alpine AS builder
WORKDIR /app
RUN corepack enable pnpm
COPY pnpm-workspace.yaml package.json tsconfig.base.json ./
COPY packages ./packages
COPY backend ./backend
RUN pnpm install --frozen-lockfile || pnpm install
RUN pnpm --filter @pathline/backend... build

FROM node:20-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY --from=builder /app/backend/dist ./dist
COPY --from=builder /app/backend/package.json ./
COPY --from=builder /app/node_modules ./node_modules
EXPOSE 5000
CMD ["node", "dist/server.js"]
