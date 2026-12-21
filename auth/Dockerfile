FROM node:24-alpine AS base
RUN npm install -g pnpm@12
WORKDIR /app

FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/shared/package.json ./packages/shared/
COPY account/package.json ./account/
COPY auth/package.json ./auth/
COPY transaction/package.json ./transaction/
RUN pnpm --filter auth... install --frozen-lockfile

FROM deps AS builder
COPY packages/shared ./packages/shared
COPY auth ./auth
RUN pnpm --filter @project-n/shared run build \
 && pnpm --filter auth run build

FROM base AS prod-deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/shared/package.json ./packages/shared/
COPY account/package.json ./account/
COPY auth/package.json ./auth/
COPY transaction/package.json ./transaction/
RUN pnpm --filter auth... install --frozen-lockfile --prod --ignore-scripts --node-linker=hoisted \
 && mkdir -p /app/auth/node_modules

FROM node:24-alpine AS runner
ENV NODE_ENV=production
WORKDIR /app

COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=prod-deps /app/packages/shared/package.json ./packages/shared/package.json
COPY --from=builder /app/packages/shared/dist ./packages/shared/dist
COPY --from=prod-deps /app/auth/package.json ./auth/package.json
COPY --from=prod-deps /app/auth/node_modules ./auth/node_modules
COPY --from=builder /app/auth/dist ./auth/dist

USER node
WORKDIR /app/auth
EXPOSE 9001
CMD ["node", "dist/main.js"]
