# Dev image, built from the repo root (see docker-compose.yml) so it can include packages/shared.
# Node 26 runs .ts directly (type stripping), so no build step.
FROM node:26-alpine
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY packages/shared/package.json packages/shared/
RUN npm ci --omit=dev --workspace apps/api --no-audit --no-fund
COPY packages/shared/src packages/shared/src
COPY apps/api/src apps/api/src
COPY apps/api/drizzle apps/api/drizzle
WORKDIR /app/apps/api
USER node
EXPOSE 3001
# Apply pending migrations, then start the API.
CMD ["sh", "-c", "node src/db/migrate.ts && node src/server.ts"]
