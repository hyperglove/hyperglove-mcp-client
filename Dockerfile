FROM node:22-alpine

WORKDIR /app
COPY package.json LICENSE ./
COPY bin/ ./bin/

USER node
ENTRYPOINT ["node", "/app/bin/hyperglove-mcp-stdio.mjs"]
