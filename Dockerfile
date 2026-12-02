# Jeden image, role přes ROLE: web | migrate | import | verify.
FROM node:22-alpine AS base
RUN corepack enable
WORKDIR /app

FROM base AS deps
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY apps/web/package.json apps/web/
COPY packages/core/package.json packages/core/
COPY packages/db/package.json packages/db/
COPY packages/grading/package.json packages/grading/
COPY packages/llm/package.json packages/llm/
COPY scripts/import-corpus/package.json scripts/import-corpus/
RUN pnpm install --frozen-lockfile

FROM deps AS build
COPY . .
RUN pnpm --filter web build

FROM base AS runtime
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0
COPY --from=deps /app /app
COPY . .
# Next.js standalone server pro ROLE=web
COPY --from=build /app/apps/web/.next/standalone /app/web
COPY --from=build /app/apps/web/.next/static /app/web/apps/web/.next/static
COPY --from=build /app/apps/web/public /app/web/apps/web/public
RUN chmod +x deploy/entrypoint.sh
USER node
EXPOSE 3000
ENTRYPOINT ["deploy/entrypoint.sh"]
