FROM node:22-alpine
WORKDIR /app
COPY index.html server.cjs ./
USER node
CMD ["node", "server.cjs"]
