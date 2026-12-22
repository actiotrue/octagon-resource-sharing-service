#!/bin/sh
set -eu

echo "Применяем миграции базы данных..."
pnpm db:migrate

users_count="$(node --input-type=module -e "
import pg from 'pg'
const client = new pg.Client({ connectionString: process.env.DATABASE_URL })
await client.connect()
try {
  const result = await client.query('select count(*)::int as count from users')
  console.log(result.rows[0].count)
} finally {
  await client.end()
}
")"

if [ "$users_count" = "0" ]; then
  echo "Создаём администратора и демо-данные..."
  pnpm db:seed
else
  echo "Пользователи уже есть — демо-данные не перезаписываем."
fi

echo "Запускаем сервер на ${HOST:-0.0.0.0}:${PORT:-3000}..."
exec node .output/server/index.mjs
