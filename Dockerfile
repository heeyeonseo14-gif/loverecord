FROM node:24-slim
WORKDIR /app
COPY functions/package.json ./functions/package.json
RUN npm install --prefix functions --omit=dev --no-audit --no-fund
COPY . .
ENV NODE_ENV=production
ENV PORT=8080
ENV LR_RUNNER_SOURCE=cloud-scheduler
EXPOSE 8080
CMD ["node", "scripts/lr-background-http.js"]
