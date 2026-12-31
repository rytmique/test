FROM node:22-alpine
WORKDIR /app
COPY server.cjs ./
COPY public ./public
# Сюди треба під'єднати постійний диск хостингу, інакше сценарії й запити зникнуть після оновлення.
# Пароль адмінки задайте на хостингу у змінній ADMIN_PASSWORD, не тут: репозиторій публічний.
ENV DATA_DIR=/data
RUN mkdir /data && chown node /data
USER node
CMD ["node", "server.cjs"]
