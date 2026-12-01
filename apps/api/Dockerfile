# Dev image. Node 26 runs .ts directly (type stripping), so no build step.
FROM node:26-alpine
WORKDIR /app
COPY package.json ./
RUN npm install --omit=dev --no-audit --no-fund
COPY src ./src
USER node
EXPOSE 3001
CMD ["node", "src/server.ts"]
