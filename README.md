# СБР — сервис бронирования общих ресурсов

Учебно-практический проект: веб-сервис для бронирования общих ресурсов внутри организации — пространств, аппаратуры и людей-специалистов.

Визуальный референс: [макет в Figma](https://www.figma.com/design/YYP6Wk9T8TZBwvbfgqYXbT/Untitled?node-id=1-2).

> Реализованы фундамент backend, визуальный фронтенд и авторизация по cookie-сессиям. Это ещё не полный MVP — создание брони из интерфейса, уведомления и админка запланированы на следующие этапы.

## Скриншоты

![Пространства](docs/screenshots/home.jpg)

![Люди](docs/screenshots/people.jpg)

![Аппаратура](docs/screenshots/equipment.jpg)

![Вход](docs/screenshots/login.jpg)

## Что готово

### Backend

- Drizzle ORM + PostgreSQL: схема всех таблиц и применённая миграция.
- Таблицы: `users`, `resources`, `resource_responsibles`, `events`, `event_participants`, `bookings`, `booking_slots`, `notifications`.
- Защита от двойного бронирования: unique index `(resource_id, date, hour)` на уровне PostgreSQL.
- Создание мероприятия, бронирования и часовых слотов в одной транзакции.
- Проверка пересечений по времени с ответом `409 SLOT_TAKEN`.
- Хелперы: scrypt-хэширование паролей, валидация дат/слотов, расчёт доступности.
- Авторизация: cookie-сессии h3 (`NUXT_SESSION_PASSWORD`), scrypt-пароли, роли `user` / `admin`, guard-хелперы `requireUser` / `requireAdmin`.
- Идемпотентный демо-seed; администратор создаётся из `ADMIN_EMAIL` / `ADMIN_PASSWORD`.
- API:
  - `GET /api/health` — состояние БД;
  - `POST /api/auth/register` — регистрация с автоматическим входом;
  - `POST /api/auth/login` — вход;
  - `POST /api/auth/logout` — выход;
  - `GET /api/auth/me` — текущий пользователь;
  - `GET /api/resources?type=space|equipment|person&q=&sort=` — список ресурсов;
  - `GET /api/resources/:id` — карточка ресурса с ответственными;
  - `GET /api/resources/:id/availability?date=YYYY-MM-DD` — занятые и свободные часы.

### Frontend

- Общий layout: hero, навигация, контентная сетка, footer.
- Дизайн-токены и CSS из макета: Nunito Sans, палитра `#43716B / #86AEAA / #DCE7E6 / #F2F2F2`, радиусы 6/10/47 px.
- Переиспользуемые компоненты: `AppNav`, `AppSidebar`, `CalendarPanel`, `InvitationsPanel`, `ResourceCard`, `ResourceGrid`, `PersonCard`, `SlotGrid`, `UiButton`, `UiTag`.
- Страницы:
  - `/` — лендинг для гостя; авторизованный пользователь перенаправляется на `/spaces`;
  - `/spaces` — пространства;
  - `/people` — люди, поиск и сортировка;
  - `/equipment` — аппаратура;
  - `/profile` — профиль авторизованного пользователя с выходом;
  - `/login`, `/register` — рабочие формы входа и регистрации.
- После входа и регистрации — редирект на `/spaces`; сессия сохраняется после перезагрузки.
- Календарь с выбором даты и обновлением доступности слотов.
- Локальные изображения из макета, без временных Figma-ссылок.
- Адаптивность для планшета и мобильных, клавиатурная навигация и focus-состояния.

## Стек

- **Nuxt 4** (Vue 3, TypeScript, SSR/Nitro)
- **PostgreSQL 18** + **Drizzle ORM** (`drizzle-kit` для миграций)
- **pnpm**
- **oxlint** + **vue-tsc** (`pnpm typecheck`)
- **Naive UI** установлен для будущих модалок, селектов и сообщений; в текущей итерации визуал кастомный
- **Nunito Sans** локально через `@fontsource-variable/nunito-sans`

## Быстрый старт

### Требования

- Node.js 22+ (проверено на Node.js 26)
- pnpm 10+ (проверено на pnpm 12)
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

Seed можно запускать повторно — он обновляет демо-записи, а не дублирует их. Даты бронирований рассчитываются от текущего дня.

### Запуск

```bash
pnpm dev
```

Приложение будет доступно на `http://localhost:3000`.

### Аккаунты

Администратор создаётся при `pnpm db:seed` из переменных `ADMIN_EMAIL` и `ADMIN_PASSWORD`, заданных в `.env`. Пароль хранится только в виде scrypt-хэша.

Остальные пользователи регистрируются через `/register` и получают роль `user`. После регистрации сессия создаётся автоматически, дополнительный вход не нужен.

### Проверки

```bash
pnpm lint
pnpm typecheck
pnpm build
```

## Скрипты

```bash
pnpm dev           # dev-сервер
pnpm build         # production-сборка
pnpm preview       # предпросмотр сборки
pnpm lint          # oxlint
pnpm typecheck     # vue-tsc + Nuxt typecheck

pnpm db:generate   # сгенерировать миграцию
pnpm db:migrate    # применить миграции
pnpm db:seed       # демо-данные
pnpm db:push       # синхронизировать схему без миграции (для разработки)
pnpm db:studio     # Drizzle Studio
```

## Структура

```text
app/
  assets/css/main.css       # токены, reset, типографика, формы
  components/               # nav, cards, calendar, UI-примитивы
  composables/              # useAuth, useResources, useNotice
  layouts/                  # default, landing
  middleware/               # auth, guest
  plugins/auth.ts           # загрузка сессии при SSR и гидратации
  pages/                    # /, /spaces, /people, /equipment, /profile, /login, /register
  utils/                    # даты, сообщения API
server/
  api/auth/                 # register, login, logout, me
  api/                      # read API ресурсов и health
  db/                       # схема, клиент, seed
  utils/                    # auth, пароли, слоты, валидация, бронирование
shared/                     # общие типы и константы
drizzle/                    # миграции
public/images/              # локальные ассеты из макета
```

## Ограничения текущей итерации

- Кнопки «Забронировать» и «Пригласить» — визуальные заглушки; API создания брони уже готово на уровне хелпера, но POST-роут и модалка будут добавлены дальше.
- Приглашения в сайдбаре — демонстрационные.
- Разделы «Мои бронирования» и ICS-фид в профиле появятся на следующих этапах.
- Нет восстановления пароля и подтверждения email.
- Почтовые уведомления ещё не подключены.
- Таймзона проекта — `Asia/Irkutsk` (`Europe/Irkutsk` не является корректной IANA-зоной).

## Следующие шаги

1. POST/PATCH/DELETE ресурсов и бронирований, модалки «Новое мероприятие» и «Бронирование».
2. Приглашения, in-app уведомления, email через Nodemailer.
3. ICS-файлы и персональный фид.
4. Админка ресурсов и назначение ответственных.
5. Тесты (Vitest + Playwright), Docker Compose, публикация демо.

## Ссылки

- Репозиторий: [github.com/actiotrue/octagon-resource-sharing-service](https://github.com/actiotrue/octagon-resource-sharing-service)
- Макет: [Figma](https://www.figma.com/design/YYP6Wk9T8TZBwvbfgqYXbT/Untitled?node-id=1-2)
