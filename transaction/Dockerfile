FROM node:24-alpine AS base
RUN npm install -g pnpm@12
WORKDIR /app

FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/shared/package.json ./packages/shared/
COPY account/package.json ./account/
COPY auth/package.json ./auth/
COPY transaction/package.json ./transaction/
RUN pnpm --filter transaction... install --frozen-lockfile

FROM deps AS builder
COPY packages/shared ./packages/shared
COPY transaction ./transaction
RUN pnpm --filter @project-n/shared run build \
 && pnpm --filter transaction run build

FROM base AS prod-deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/shared/package.json ./packages/shared/
COPY account/package.json ./account/
COPY auth/package.json ./auth/
COPY transaction/package.json ./transaction/
RUN pnpm --filter transaction... install --frozen-lockfile --prod --ignore-scripts --node-linker=hoisted \
 && mkdir -p /app/transaction/node_modules

FROM node:24-alpine AS runner
ENV NODE_ENV=production
WORKDIR /app

COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=prod-deps /app/packages/shared/package.json ./packages/shared/package.json
COPY --from=builder /app/packages/shared/dist ./packages/shared/dist
COPY --from=prod-deps /app/transaction/package.json ./transaction/package.json
COPY --from=prod-deps /app/transaction/node_modules ./transaction/node_modules
COPY --from=builder /app/transaction/dist ./transaction/dist
COPY --from=builder /app/transaction/drizzle ./transaction/drizzle

USER node
WORKDIR /app/transaction
EXPOSE 9002
CMD ["node", "dist/main.js"]
