# Звіт з лабораторної роботи № 2

## Тема роботи: Аутентифікація, авторизація та розширений функціонал

Здобувач освіти: Ярута Анна Сергіївна Група: ІПЗ-42 GitHub репозиторій: (https://github.com/Aaruta150/4k_royko)

## Реалізований функціонал

У межах лабораторної роботи розроблено серверну частину системи TaskFlow — REST API для керування проєктами та завданнями. Для реалізації використано Node.js, Express 5, Prisma ORM та PostgreSQL.

Реалізовано такі можливості:

- **Реєстрація та автентифікація користувачів.** Створення облікових записів, вхід у систему та захист паролів за допомогою алгоритму Argon2id.
- **JWT-автентифікація.** Використання access-токенів і refresh-токенів із механізмом ротації та відкликання.
- **Відновлення пароля.** Формування одноразового посилання для відновлення доступу та зміна пароля.
- **Двофакторна автентифікація (2FA).** Налаштування, підтвердження, використання під час входу та вимкнення двофакторного захисту.
- **Авторизація та розмежування прав доступу.** Реалізація ролей USER, MODERATOR та ADMIN, а також перевірка дозволів на виконання операцій.
- **Інтеграція Google OAuth.** Передбачено механізм автентифікації через обліковий запис Google.
- **Керування користувачами.** Отримання інформації, редагування профілів, зміна ролей та налаштування дозволів.
- **Керування проєктами.** Створення, перегляд, редагування, видалення, пошук і фільтрація проєктів.
- **Керування завданнями.** Створення та редагування завдань, призначення виконавців, встановлення пріоритетів, статусів і термінів виконання.
- **Коментарі та вкладення.** Додавання коментарів до завдань, завантаження файлів, перегляд і видалення вкладень із перевіркою типу файлу.
- **Журнал активності та статистика.** Збереження інформації про дії користувачів і формування статистичних даних щодо проєктів.
- **Документація API.** Створення документації за стандартом OpenAPI 3.0.3 із використанням Swagger UI.
- **Обробка помилок і захист API.** Валідація вхідних даних, перевірка доступу, обмеження частоти запитів та централізована обробка помилок.

## Ключові фрагменти коду

У проєкті реалізовано декілька основних механізмів, що забезпечують безпеку та функціональність системи:

1. **Хешування паролів.** Для зберігання паролів використовується Argon2id, що дозволяє не зберігати паролі користувачів у відкритому вигляді.

2. **Перевірка автентифікації.** Middleware перевіряє JWT access-токен і визначає користувача, від імені якого виконується запит.

3. **Перевірка дозволів.** Middleware `requirePermission` контролює наявність необхідного дозволу перед виконанням захищеної операції.

4. **Ротація refresh-токенів.** Під час оновлення сесії старий refresh-токен відкликається, а користувач отримує новий токен.

5. **Валідація даних.** Для перевірки параметрів запитів використовується бібліотека Zod, яка забезпечує контроль типів, обов'язкових полів та допустимих значень.

6. **Перевірка вкладень.** Перед збереженням файлів перевіряються їхні характеристики та відповідність допустимим типам.

Лістинг 1 – Хешування пароля користувача за допомогою Argon2id.
```javascript
import argon2 from 'argon2';
import bcrypt from 'bcryptjs';

export function hashPassword(password) {
  return argon2.hash(password, { type: argon2.argon2id });
}

export async function comparePassword(password, hash) {
  if (hash.startsWith('$2a$') || hash.startsWith('$2b$') || hash.startsWith('$2y$')) {
    return bcrypt.compare(password, hash);
  }
  return argon2.verify(hash, password);
}

export function isLegacyPasswordHash(hash) {
  return hash.startsWith('$2a$') || hash.startsWith('$2b$') || hash.startsWith('$2y$');
}
```

Лістинг 2 – Middleware автентифікації користувача за JWT-токеном.
```javascript
export async function authenticate(req, res, next) {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) return next(httpError(401, 'Потрібна авторизація'));
  try {
    const payload = verifyAccessToken(header.slice(7));
    const user = await prisma.user.findUnique({
      where: { id: payload.userId },
      select: { id: true, name: true, email: true, role: true, twoFactorEnabled: true }
    });
    if (!user) return next(httpError(401, 'Користувача не знайдено'));
    req.user = user;
    next();
  } catch {
    next(httpError(401, 'Недійсний або прострочений токен'));
  }
}
```

Лістинг 3 – Перевірка прав доступу користувача.
```javascript
export function requirePermission(permissionKey) {
  return async (req, res, next) => {
    if (!req.user) return next(httpError(401, 'Потрібна авторизація'));
    const assigned = await prisma.rolePermission.findMany({ where: { userId: req.user.id }, include: { permission: true } });
    if (assigned.length > 0) {
      if (!assigned.some(item => item.permission.key === permissionKey)) return next(httpError(403, 'Недостатньо прав для цієї операції'));
      return next();
    }
    if (DEFAULT_PERMISSIONS[req.user.role]?.has(permissionKey)) return next();
    next(httpError(403, 'Недостатньо прав для цієї операції'));
  };
}
```

Лістинг 4 – Валідація вхідних даних за допомогою бібліотеки Zod.
```javascript
import { z } from 'zod';

export const idParam = z.object({ id: z.coerce.number().int().positive() });
export const registerSchema = z.object({ name: z.string().trim().min(2).max(100), email: z.email().transform(v => v.toLowerCase()), password: z.string().min(8).max(128) });
export const loginSchema = z.object({ email: z.email().transform(v => v.toLowerCase()), password: z.string().min(1), twoFactorCode: z.string().optional() });
export const refreshSchema = z.object({ refreshToken: z.string().min(20) });
export const passwordChangeSchema = z.object({ currentPassword: z.string().min(1), newPassword: z.string().min(8).max(128) });
export const resetRequestSchema = z.object({ email: z.email().transform(v => v.toLowerCase()) });
export const resetSchema = z.object({ token: z.string().min(20), password: z.string().min(8).max(128) });
export const twoFactorSchema = z.object({ code: z.string().length(6) });
export const disableTwoFactorSchema = z.object({ password: z.string().min(1), code: z.string().length(6) });
export const googleSchema = z.object({ idToken: z.string().min(20) });
export const projectSchema = z.object({ name: z.string().trim().min(2).max(120), description: z.string().max(3000).optional().nullable(), status: z.enum(['ACTIVE', 'COMPLETED', 'ARCHIVED']).optional() });
export const taskSchema = z.object({ title: z.string().trim().min(2).max(160), description: z.string().max(5000).optional().nullable(), status: z.enum(['TODO', 'IN_PROGRESS', 'REVIEW', 'DONE']).optional(), priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']).optional(), dueDate: z.iso.datetime().optional().nullable(), projectId: z.coerce.number().int().positive(), assigneeId: z.coerce.number().int().positive().optional().nullable() });
export const commentSchema = z.object({ content: z.string().trim().min(1).max(2000) });
export const memberSchema = z.object({ userId: z.coerce.number().int().positive(), role: z.enum(['MANAGER', 'MEMBER']).optional() });
export const userUpdateSchema = z.object({ name: z.string().trim().min(2).max(100).optional(), email: z.email().transform(v => v.toLowerCase()).optional() }).refine(data => Object.keys(data).length > 0);
export const roleSchema = z.object({ role: z.enum(['ADMIN', 'MODERATOR', 'USER']) });

export const permissionsSchema = z.object({ permissions: z.array(z.string().min(1)).max(50) });

export const twoFactorChallengeSchema = z.object({ challengeToken: z.string().min(20), code: z.string().length(6) });
```

Лістинг 5 – Перевірка завантажуваних файлів.
```javascript
async function validateStoredFile(file) {
  const handle = await fs.open(file.path, 'r');
  const buffer = Buffer.alloc(16);

  try {
    await handle.read(buffer, 0, 16, 0);
  } finally {
    await handle.close();
  }

  if (!validSignature(buffer, file.mimetype)) {
    await fs.unlink(file.path).catch(() => {});
    throw httpError(400, 'Вміст файлу не відповідає заявленому типу');
  }
}
```

## Скріншоти

1. Структура проєкту
![alt text](screenshots/l2-1.png)
2. Запуск сервера
![alt text](screenshots/l2-2.png)
3. Документація Swagger UI
![alt text](screenshots/l2-3.png)
4. Маршрути автентифікації та користувачів
![alt text](screenshots/l2-4.png)
5. Маршрути проєктів і завдань
![alt text](screenshots/l2-5.png)
6. Результати автоматизованого тестування
![alt text](screenshots/l2-6.png)

## Висновки

У ході виконання лабораторної роботи було розроблено серверну частину системи TaskFlow із використанням REST API. Реалізовано механізми автентифікації та авторизації користувачів, розмежування прав доступу, захист облікових записів, керування проєктами й завданнями, роботу з коментарями та файлами.

Також реалізовано документацію API за стандартом OpenAPI та підготовлено автоматизовані тести для перевірки основних можливостей системи.

За результатами тестування успішно пройдено всі 15 автоматизованих тестів. Додатково перевірено коректність синтаксису файлу документації, доступність Swagger UI та отримання специфікації OpenAPI версії 3.0.3.

Таким чином, поставлену мету лабораторної роботи досягнуто, а основний функціонал системи реалізовано та перевірено.

**Самооцінка:** 5.

**Обґрунтування:** Роботу виконано відповідно до поставлених вимог. Реалізовано основні механізми автентифікації, авторизації та керування даними, додано розширені можливості захисту облікових записів і взаємодії з API. Працездатність основного функціоналу підтверджено результатами автоматизованого тестування.