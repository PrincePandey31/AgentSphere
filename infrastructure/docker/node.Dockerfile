FROM node:22-bookworm-slim AS dependencies
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates openssl && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json ./
COPY apps/backend/package.json apps/backend/package.json
COPY apps/frontend/package.json apps/frontend/package.json
RUN npm ci --no-audit --no-fund && npm cache clean --force
ENV NEXT_TELEMETRY_DISABLED=1

FROM dependencies AS api
COPY apps/backend apps/backend
RUN DATABASE_URL=postgresql://build:build@127.0.0.1:5432/build npm run db:generate
ENV NODE_ENV=production
USER node
EXPOSE 5010
CMD ["node", "--import", "tsx", "apps/backend/src/server.ts"]

FROM dependencies AS web
COPY apps/frontend apps/frontend
ENV AGENTSPHERE_API_ORIGIN=http://api:5010
RUN npm run build:web && chown -R node:node /app/apps/frontend/.next
ENV NODE_ENV=production
USER node
EXPOSE 3010
CMD ["node", "node_modules/next/dist/bin/next", "start", "apps/frontend", "--hostname", "0.0.0.0", "--port", "3010"]
