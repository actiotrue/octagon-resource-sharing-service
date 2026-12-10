# СБР — сервис бронирования общих ресурсов

Учебно-практический проект: веб-сервис для бронирования общих ресурсов внутри организации — пространств, аппаратуры и людей-специалистов.


### Backend

- Drizzle ORM + PostgreSQL: схема всех таблиц и применённая миграция.
- Таблицы: `users`, `resources`, `resource_responsibles`, `events`, `event_participants`, `bookings`, `booking_slots`, `notifications`.
- Защита от двойного бронирования: unique index `(resource_id, date, hour)` на уровне PostgreSQL.
- Создание мероприятия, бронирования и часовых слотов в одной транзакции.

### Frontend

- Общий layout: hero, навигация, контентная сетка, footer.
- Переиспользуемые компоненты:
- Страницы:
  - `/` — лендинг для гостя; авторизованный пользователь перенаправляется на `/spaces`;
  - `/spaces` — пространства;
  - `/people` — люди, поиск и сортировка;
  - `/equipment` — аппаратура;
  - `/profile` — профиль авторизованного пользователя с выходом;
  - `/login`, `/register` — рабочие формы входа и регистрации.
- Календарь с выбором даты и обновлением доступности слотов.
- Адаптивность для планшета и мобильных, клавиатурная навигация и focus-состояния.

## Стек

- **Nuxt 4** (Vue 3, TypeScript, SSR/Nitro)
- **PostgreSQL 18** + **Drizzle ORM** (`drizzle-kit` для миграций)
- **pnpm**

## Быстрый старт

### Требования

- Node.js 22+
- pnpm 10+
- PostgreSQL 15+

### Установка

```bash
pnpm install
cp .env.example .env
# укажите DATABASE_URL, NUXT_SESSION_PASSWORD, ADMIN_EMAIL и ADMIN_PASSWORD в .env
```

`NUXT_SESSION_PASSWORD` — ключ шифрования cookie-сессий, минимум 32 символа. Сгенерировать можно так:

```bash
openssl rand -base64 48
```

Если база создана не вашей ролью, в PostgreSQL 15+ может потребоваться право на создание объектов в `public`:

```sql
GRANT CREATE ON SCHEMA public TO <ваша_роль>;
```

### Миграции и демо-данные

```bash
pnpm db:migrate
pnpm db:seed
```

### Запуск

```bash
pnpm dev
```

Приложение будет доступно на `http://localhost:3000`.

### Проверки

```bash
pnpm lint
pnpm typecheck
pnpm build
```

## Ссылки

- Репозиторий: [github.com/actiotrue/octagon-resource-sharing-service](https://github.com/actiotrue/octagon-resource-sharing-service)
- Макет: [Figma](https://www.figma.com/design/YYP6Wk9T8TZBwvbfgqYXbT/Untitled?node-id=1-2)
