FROM node:24-alpine AS test
WORKDIR /app
COPY package.json ./
COPY src ./src
COPY tests ./tests
RUN node --test tests/*.test.js

FROM node:24-alpine AS production
WORKDIR /app

RUN addgroup -g 1001 -S appgroup && \
    adduser -S appuser -u 1001 -G appgroup

COPY --from=test --chown=appuser:appgroup /app/package.json ./package.json
COPY --from=test --chown=appuser:appgroup /app/src ./src
COPY --chown=appuser:appgroup public ./public

ENV NODE_ENV=production \
    PORT=8080 \
    HOST=0.0.0.0

USER 1001:1001
EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:8080/api/health').then((r) => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "src/server.js"]
