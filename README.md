# TaskFlow API — лабораторна робота №2

REST API для керування проєктами, завданнями, користувачами, коментарями та файлами. Проєкт розширює реалізацію лабораторної роботи №1.

## Технології

- Node.js 24 LTS та ES Modules
- Express 5
- PostgreSQL 18
- Prisma ORM 7 із PostgreSQL driver adapter
- Argon2id для хешування паролів
- JWT access/refresh із ротацією та відкликанням refresh-токенів
- Zod для валідації
- Multer 2 для завантаження файлів
- Nodemailer для email-відновлення пароля
- TOTP та QR-коди для двофакторної автентифікації
- Google OAuth 2.0 через перевірку ID token
- Helmet, CORS, express-rate-limit
- Swagger UI, Node.js Test Runner та Supertest

## Встановлення

Потрібні Node.js 24 LTS та PostgreSQL 18.

```powershell
npm install
Copy-Item .env.example .env
```

Заповніть `.env`: `DATABASE_URL`, `JWT_SECRET` і `REFRESH_TOKEN_SECRET`. Обидва секрети мають бути випадковими та містити щонайменше 32 символи. Для локальної бази створіть базу `taskflow` у PostgreSQL.

Згенерувати секрет можна командою:

```powershell
node -p "require('node:crypto').randomBytes(32).toString('hex')"
```

Виконайте міграції та генерацію клієнта:

```powershell
npx prisma migrate dev
npx prisma generate
```

Підготуйте адміністратора та базові дозволи:

```powershell
npm run seed
```

Запуск у режимі розробки:

```powershell
npm run dev
```

Запуск у звичайному режимі:

```powershell
npm start
```

API доступне на `http://localhost:3000`, Swagger UI — `http://localhost:3000/api/docs`, OpenAPI JSON — `http://localhost:3000/api/docs.json`.

## Змінні середовища

| Змінна | Призначення |
|---|---|
| `DATABASE_URL` | Рядок підключення PostgreSQL |
| `JWT_SECRET` | Секрет access JWT |
| `JWT_EXPIRES_IN` | Час життя access JWT, типовий `15m` |
| `REFRESH_TOKEN_SECRET` | Секрет refresh JWT |
| `REFRESH_TOKEN_EXPIRES_IN` | Час життя refresh JWT, типовий `7d` |
| `UPLOAD_DIR` | Каталог завантажень |
| `MAX_FILE_SIZE` | Максимальний розмір одного файлу у байтах |
| `MAX_FILES` | Максимальна кількість файлів в одному запиті |
| `FRONTEND_URL` | Дозволене джерело CORS |
| `RATE_LIMIT` | Ліміт API-запитів за 15 хвилин |
| `AUTH_RATE_LIMIT` | Ліміт спроб входу за 15 хвилин |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD` | Параметри SMTP для відновлення пароля |
| `GOOGLE_CLIENT_ID` | Client ID Google OAuth 2.0 |
| `TOTP_ISSUER` | Назва сервісу у застосунку 2FA |

## Функціональність

### Автентифікація та сесії

- Реєстрація з валідацією та Argon2id.
- Вхід за email і паролем.
- Короткоживучий access JWT та refresh JWT.
- Зберігання SHA-256 хешу refresh-токена в PostgreSQL.
- Ротація refresh-токенів, вихід та відкликання токенів.
- Зміна пароля з перевіркою поточного пароля та відкликанням активних refresh-токенів.
- Відновлення пароля через одноразовий токен і SMTP email. У development без SMTP endpoint повертає тестове посилання.
- Двофакторна автентифікація TOTP із QR-кодом.
- Вхід через Google OAuth 2.0 за перевіреним Google ID token.

### Авторизація

- Ролі `USER`, `MODERATOR`, `ADMIN`.
- Middleware автентифікації та перевірки ролей.
- Детальні дозволи користувача, які можна призначити адміністратором через `/api/users/:id/permissions`.
- Перевірка членства та ролі менеджера у проєктах.

### Проєкти та завдання

- CRUD проєктів і завдань, учасники, коментарі, статистика та журнал активності.
- Пагінація списків через `page` і `limit` (максимум 100).
- Пошук за текстом через `search`.
- Фільтри за статусом, пріоритетом, проєктом і відповідальним.
- Сортування за білим списком полів `sortBy` та напрямком `order`.

### Файловий сервіс

- Завантаження одного або декількох вкладень до завдання через поле `files`.
- Перевірка MIME-типу, розширення та сигнатури вмісту.
- Випадкові імена файлів, обмеження розміру та кількості.
- Завантаження, заміна та видалення файлів із перевіркою прав доступу.

### Безпека та журналювання

- Helmet, CORS, загальний rate limiting та окремий ліміт входу.
- Централізована обробка помилок і валідація вхідних даних.
- Журналювання змін стану та безпекових подій у PostgreSQL.
- Секрети та конфігурація зберігаються в `.env`, який не додається до Git.

## Основні маршрути

| Метод | Endpoint | Призначення |
|---|---|---|
| POST | `/api/auth/register` | Реєстрація |
| POST | `/api/auth/login` | Вхід |
| POST | `/api/auth/refresh` | Оновлення токенів |
| POST | `/api/auth/logout` | Відкликання refresh-токена |
| PATCH | `/api/auth/password` | Зміна пароля |
| POST | `/api/auth/password/forgot` | Запит відновлення пароля |
| POST | `/api/auth/password/reset` | Встановлення нового пароля |
| POST | `/api/auth/2fa/setup` | Створення TOTP-секрету та QR-коду |
| POST | `/api/auth/2fa/verify` | Увімкнення 2FA |
| POST | `/api/auth/2fa/disable` | Вимкнення 2FA |
| POST | `/api/auth/oauth/google` | Google OAuth |
| GET/POST | `/api/projects` | Список і створення проєктів |
| GET/POST | `/api/tasks` | Список і створення завдань |
| POST | `/api/tasks/:id/attachments` | Завантаження одного файлу (`file`) |
| POST | `/api/tasks/:id/attachments/batch` | Завантаження декількох файлів (`files`) |
| PUT/DELETE | `/api/attachments/:id` | Заміна та видалення вкладення |
| GET | `/api/attachments/:id/download` | Завантаження вкладення |
| GET/PUT | `/api/users/:id/permissions` | Перегляд і призначення дозволів |

Для захищених маршрутів передавайте `Authorization: Bearer <accessToken>`.

## Пошук, фільтрація та пагінація

Приклад:

```text
GET /api/tasks?page=1&limit=10&search=design&status=IN_PROGRESS&priority=HIGH&sortBy=dueDate&order=asc
```

Доступні фільтри завдань: `projectId`, `status`, `priority`, `assigneeId`; пошук: `search`; сортування: `createdAt`, `updatedAt`, `dueDate`, `title`, `priority`, `status`. Для проєктів доступні `search` і `status`, для користувачів — `search`.

## Email, 2FA та OAuth

Для фактичного надсилання листів задайте SMTP-параметри в `.env`. У development без SMTP сервіс повертає тестове посилання для перевірки процесу відновлення. Для Google OAuth створіть OAuth 2.0 Client ID у Google Cloud Console та задайте `GOOGLE_CLIENT_ID`; клієнтська частина має отримати Google ID token і передати його на `/api/auth/oauth/google`.

Для 2FA викличте `/api/auth/2fa/setup`, додайте QR-код до застосунку-автентифікатора, передайте шестизначний код у `/api/auth/2fa/verify`. Після увімкнення 2FA під час входу передайте `twoFactorCode` разом з email і паролем. Якщо API повертає `requiresTwoFactor`, завершіть перевірку через `/api/auth/2fa/challenge` з `challengeToken` і кодом.

## Тестування

Тести використовують окрему базу даних. Створіть `taskflow_test` у PostgreSQL, скопіюйте приклад конфігурації:

```powershell
Copy-Item .env.test.example .env.test
```

У `.env.test` задайте `DATABASE_URL_TEST` для окремої тестової бази. Не використовуйте робочу базу даних для тестів.

```powershell
npm run prisma:migrate:test
npm test
```

Перед запуском тестів переконайтеся, що схема тестової бази актуальна. Тести створюють і видаляють тестового користувача, проєкт і завдання.

## Структура проєкту

```text
src/
  config/          Конфігурація
  controllers/     Контролери API
  middleware/      Автентифікація, дозволи, валідація, завантаження, аудит
  routes/          Маршрути API
  services/        Автентифікація та email
  utils/           JWT, паролі, журналювання, помилки
  validators/      Схеми Zod
tests/             Автоматизовані тести
prisma/            Схема, конфігурація та міграції
uploads/           Завантажені файли
reports/           Матеріали лабораторної роботи №1
```
