FROM node:20-alpine
ENV NODE_ENV=production
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund

COPY index.js ./
COPY src ./src
COPY scripts ./scripts
COPY db ./db

USER node
EXPOSE 5001
HEALTHCHECK --interval=30s --timeout=5s CMD wget -qO- http://127.0.0.1:5001/api/health >/dev/null || exit 1
CMD ["node", "index.js"]
