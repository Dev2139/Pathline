FROM node:20-alpine AS builder
WORKDIR /app
RUN corepack enable pnpm
COPY pnpm-workspace.yaml package.json tsconfig.base.json ./
COPY packages ./packages
COPY collection-agent ./collection-agent
RUN pnpm install --frozen-lockfile || pnpm install
RUN pnpm --filter @pathline/collection-agent... build

FROM nginx:alpine
COPY --from=builder /app/collection-agent/dist /usr/share/nginx/html
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
