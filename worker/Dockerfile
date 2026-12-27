FROM node:22-alpine AS runtime
WORKDIR /app

# Copy package manifests first for layer caching
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --legacy-peer-deps --no-audit --no-fund && npm install --no-save tsx

# Copy only server-side mail libraries and worker entry point
COPY api/_lib ./api/_lib
COPY src/mail ./src/mail
COPY worker ./worker

ENV NODE_ENV=production
ENV MAIL_WORKER_PORT=8080
EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8080/healthz || exit 1

CMD ["npx", "tsx", "worker/mailWorker.ts"]
