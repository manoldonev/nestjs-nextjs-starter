# syntax=docker/dockerfile:1
# Build context is the repository root: docker build -f apps/api/Dockerfile .

FROM node:26-bookworm-slim AS build
WORKDIR /app
# Node 26 no longer includes corepack.
RUN npm install --global corepack@0.37.0 && corepack enable

COPY package.json yarn.lock .yarnrc.yml ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY packages/db/package.json packages/db/

# No API dependency needs an install script; keeping them off shrinks the supply-chain surface.
RUN YARN_ENABLE_SCRIPTS=false yarn workspaces focus @starter/api @starter/db

COPY tsconfig.json ./
COPY packages/db packages/db
COPY apps/api apps/api
RUN yarn workspace @starter/db build && yarn workspace @starter/api build

RUN YARN_ENABLE_SCRIPTS=false yarn workspaces focus @starter/api --production \
  && mkdir -p apps/api/node_modules packages/db/node_modules

FROM gcr.io/distroless/nodejs26-debian13:nonroot AS runtime
WORKDIR /app
ENV NODE_ENV=production \
    PORT=3000

COPY --from=build --chown=nonroot:nonroot /app/node_modules ./node_modules
COPY --from=build --chown=nonroot:nonroot /app/packages/db/package.json ./packages/db/package.json
COPY --from=build --chown=nonroot:nonroot /app/packages/db/dist ./packages/db/dist
COPY --from=build --chown=nonroot:nonroot /app/packages/db/node_modules ./packages/db/node_modules
COPY --from=build --chown=nonroot:nonroot /app/apps/api/package.json ./apps/api/package.json
COPY --from=build --chown=nonroot:nonroot /app/apps/api/dist ./apps/api/dist
COPY --from=build --chown=nonroot:nonroot /app/apps/api/node_modules ./apps/api/node_modules

USER nonroot
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD ["/nodejs/bin/node", "-e", "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/api/health/live').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"]

CMD ["apps/api/dist/main.js"]
