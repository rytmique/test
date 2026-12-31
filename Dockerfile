FROM node:22-alpine
WORKDIR /app
COPY index.html style.css app.js icon.svg server.cjs ./
# Сюди треба під'єднати постійний диск хостингу, інакше запити зникнуть після кожного оновлення.
ENV DATA_DIR=/data
RUN mkdir /data && chown node /data
USER node
CMD ["node", "server.cjs"]
