# Jeden image, role přes ROLE: migrate | import (web | worker přibudou v M1).
FROM node:22-alpine AS base
RUN corepack enable
WORKDIR /app

FROM base AS deps
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY packages/db/package.json packages/db/
COPY packages/grading/package.json packages/grading/
COPY scripts/import-corpus/package.json scripts/import-corpus/
RUN pnpm install --frozen-lockfile

FROM base AS runtime
ENV NODE_ENV=production
COPY --from=deps /app /app
COPY . .
RUN chmod +x deploy/entrypoint.sh
USER node
ENTRYPOINT ["deploy/entrypoint.sh"]
