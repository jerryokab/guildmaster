FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --include=dev
COPY vite.config.ts tsconfig.json ./
COPY apps/web/ apps/web/
COPY packages/ packages/
RUN npm run build

FROM node:24-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/node_modules ./node_modules
COPY package.json ./
COPY --from=build /app/dist/web ./dist/web
COPY apps/api/src/ apps/api/src/
COPY packages/application/ packages/application/
COPY packages/contracts/ packages/contracts/
COPY packages/domain/ packages/domain/
COPY packages/content-schema/ packages/content-schema/
COPY packages/persistence/ packages/persistence/
COPY content/releases/ms1-v1/ content/releases/ms1-v1/
USER node
CMD ["node", "--import", "tsx", "apps/api/src/staging.ts"]
