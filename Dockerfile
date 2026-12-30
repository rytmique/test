FROM node:22-alpine
WORKDIR /app
COPY index.html server.cjs ./
COPY site ./site
USER node
CMD ["node", "server.cjs"]
