FROM node:22-alpine
WORKDIR /app
COPY server.cjs ./
COPY public ./public
# Під'єднайте до сервісу постійний диск (Volume), інакше сценарії й запити зникнуть після оновлення.
# Пароль адмінки задайте на хостингу у змінній ADMIN_PASSWORD, не тут: репозиторій публічний.
# Стартує від root лише щоб отримати доступ до диска, далі сервер сам переходить на RUN_AS.
ENV DATA_DIR=/data RUN_AS=node
CMD ["node", "server.cjs"]
