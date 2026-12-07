# СБР — сервис бронирования общих ресурсов

Учебно-практический проект: веб-сервис для бронирования общих ресурсов внутри организации — пространств, аппаратуры и людей-специалистов.

Визуальный референс: [макет в Figma](https://www.figma.com/design/YYP6Wk9T8TZBwvbfgqYXbT/Untitled?node-id=1-2).

> Сейчас сдаётся **первая итерация**: фундамент backend и минимальный фронтенд-шелл. Это ещё не полный MVP — авторизация, создание брони из интерфейса, уведомления и админка запланированы на следующие этапы.

## Скриншоты

![Пространства](docs/screenshots/home.jpg)

![Люди](docs/screenshots/people.jpg)

![Аппаратура](docs/screenshots/equipment.jpg)

![Вход](docs/screenshots/login.jpg)

## Что готово в первой итерации

### Backend

- Drizzle ORM + PostgreSQL: схема всех таблиц и применённая миграция.
- Таблицы: `users`, `resources`, `resource_responsibles`, `events`, `event_participants`, `bookings`, `booking_slots`, `notifications`.
- Защита от двойного бронирования: unique index `(resource_id, date, hour)` на уровне PostgreSQL.
- Создание мероприятия, бронирования и часовых слотов в одной транзакции.
- Проверка пересечений по времени с ответом `409 SLOT_TAKEN`.
- Хелперы: scrypt-хэширование паролей, валидация дат/слотов, расчёт доступности.
- Идемпотентный демо-seed.
- Read API:
  - `GET /api/health` — состояние БД;
  - `GET /api/resources?type=space|equipment|person&q=&sort=` — список ресурсов;
  - `GET /api/resources/:id` — карточка ресурса с ответственными;
  - `GET /api/resources/:id/availability?date=YYYY-MM-DD` — занятые и свободные часы.

### Frontend

- Общий layout: hero, навигация, контентная сетка, footer.
- Дизайн-токены и CSS из макета: Nunito Sans, палитра `#43716B / #86AEAA / #DCE7E6 / #F2F2F2`, радиусы 6/10/47 px.
- Переиспользуемые компоненты: `AppHero`, `AppNav`, `AppSidebar`, `CalendarPanel`, `InvitationsPanel`, `ResourceCard`, `ResourceGrid`, `PersonCard`, `SlotGrid`, `UiButton`, `UiTag`.
- Страницы:
  - `/` — пространства;
  - `/people` — люди, поиск и сортировка;
  - `/equipment` — аппаратура;
  - `/profile` — профиль (гостевой режим);
  - `/login`, `/register` — визуальные формы входа и регистрации.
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
# укажите свой DATABASE_URL в .env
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

### Демо-аккаунты

Пароли уже хранятся в виде scrypt-хэшей. Вход появится в следующей итерации; сейчас аккаунты нужны для проверки схемы и будущих API.

| Роль | Email | Пароль |
|---|---|---|
| Администратор | `admin@sbr.local` | `admin12345` |
| Пользователь | `ivanov@sbr.local` | `user12345` |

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
  components/               # hero, nav, cards, calendar, UI-примитивы
  composables/              # useResources, useNotice
  layouts/default.vue       # общий shell
  pages/                    # /, /people, /equipment, /profile, /login, /register
  utils/date.ts             # работа с датами в APP_TIMEZONE
server/
  api/                      # read API ресурсов и health
  db/                       # схема, клиент, seed
  utils/                    # пароли, слоты, валидация, транзакция бронирования
shared/                     # общие типы и константы
drizzle/                    # миграции
public/images/              # локальные ассеты из макета
```

## Ограничения текущей итерации

- Формы входа/регистрации пока не отправляют данные: показывают уведомление о следующем этапе.
- Кнопки «Забронировать» и «Пригласить» — визуальные заглушки; API создания брони уже готово на уровне хелпера, но POST-роут и модалка будут добавлены дальше.
- Приглашения в сайдбаре — демонстрационные.
- Профиль показывает гостевой режим.
- Почтовые уведомления и ICS-фид ещё не подключены.
- Таймзона проекта — `Asia/Irkutsk` (`Europe/Irkutsk` не является корректной IANA-зоной).

## Следующие шаги

1. Регистрация, вход, выход, cookie-сессии и middleware.
2. POST/PATCH/DELETE ресурсов и бронирований, модалки «Новое мероприятие» и «Бронирование».
3. Приглашения, in-app уведомления, email через Nodemailer.
4. ICS-файлы и персональный фид.
5. Админка ресурсов и назначение ответственных.
6. Тесты (Vitest + Playwright), Docker Compose, публикация демо.

## Ссылки

- Репозиторий: [github.com/actiotrue/octagon-resource-sharing-service](https://github.com/actiotrue/octagon-resource-sharing-service)
- Макет: [Figma](https://www.figma.com/design/YYP6Wk9T8TZBwvbfgqYXbT/Untitled?node-id=1-2)
