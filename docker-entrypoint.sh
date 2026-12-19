#!/bin/sh
set -eu

echo "Применяем миграции базы данных..."
pnpm db:migrate

echo "Обновляем демо-данные и администратора..."
pnpm db:seed

echo "Запускаем сервер на ${HOST:-0.0.0.0}:${PORT:-3000}..."
exec node .output/server/index.mjs
