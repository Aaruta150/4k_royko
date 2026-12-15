# Звіт з лабораторної роботи № 3

## Тема роботи: Розробка систем реального часу та масштабування серверної частини

Здобувач освіти: Ярута Анна Сергіївна  Група: ІПЗ-42  GitHub репозиторій: https://github.com/Aaruta150/4k_royko

## Реалізований функціонал

У межах лабораторної роботи продовжено розробку серверної частини системи TaskFlow — REST API для керування проєктами та завданнями. Основну увагу приділено реалізації обміну даними в реальному часі, системи сповіщень, масштабуванню та моніторингу. Для реалізації використано Node.js, Express 5, Socket.IO, Prisma ORM, PostgreSQL та Redis.

Реалізовано такі можливості:

- **Інтеграція Socket.IO.** Додано WebSocket-комунікацію до наявного Express-сервера для обміну подіями між сервером і клієнтами в реальному часі.
- **JWT-автентифікація WebSocket-з'єднань.** Перевірка access-токена під час підключення, отримання даних користувача та відхилення неавторизованих з'єднань.
- **Кімнати Socket.IO.** Реалізовано персональні кімнати користувачів і кімнати проєктів із перевіркою прав доступу перед приєднанням.
- **Оновлення даних у реальному часі.** Реалізовано події створення, редагування та видалення проєктів, завдань, коментарів і вкладень.
- **Система персональних сповіщень.** Реалізовано сповіщення з типами та пріоритетами, які доставляються користувачам через WebSocket.
- **Відстеження онлайн-статусу.** Додано визначення стану користувачів online/offline за допомогою Redis та механізму періодичного оновлення присутності.
- **Відновлення пропущених подій.** Реалізовано збереження realtime-подій у PostgreSQL та отримання пропущених повідомлень після повторного підключення клієнта.
- **Обмеження частоти WebSocket-запитів.** Додано Redis-based rate limiting для операцій приєднання до кімнат, виходу з них та відновлення подій.
- **Горизонтальне масштабування WebSocket.** Інтегровано Redis Adapter для обміну подіями між різними екземплярами Socket.IO-сервера.
- **Фонова обробка сповіщень.** Інтегровано BullMQ для пакетної обробки завдань доставки сповіщень із повторними спробами виконання.
- **Кешування відповідей API.** Реалізовано Redis-кешування результатів GET-запитів із розділенням за користувачами та ролями, часовим обмеженням зберігання і механізмом інвалідації.
- **Оптимізація роботи PostgreSQL.** Налаштовано параметри пулу підключень, оптимізовано запити контролерів та додано складені індекси для основних моделей.
- **Моніторинг системи.** Інтегровано Prometheus для збору метрик HTTP-запитів, часу відповіді, WebSocket-підключень, стану Redis, черги сповіщень та ресурсів Node.js.
- **Візуалізація метрик.** Налаштовано Grafana та інформаційну панель TaskFlow із графіками основних показників роботи системи.
- **Документація WebSocket API.** Підготовлено документацію з описом підключення, авторизації, кімнат, подій, сповіщень, відновлення повідомлень, обмеження запитів і масштабування.

## Ключові фрагменти коду

У проєкті реалізовано декілька основних механізмів, які забезпечують роботу системи реального часу та її масштабування:

1. **JWT-автентифікація WebSocket.** Під час підключення сервер перевіряє access-токен, отримує інформацію про користувача з бази даних і зберігає її в об'єкті сокета.

2. **Обмін подіями між екземплярами сервера.** Redis Adapter забезпечує передавання повідомлень між різними екземплярами Socket.IO та доставку подій користувачам незалежно від того, до якого екземпляра вони підключені.

3. **Збереження realtime-подій.** Перед надсиланням події сервер зберігає її в PostgreSQL. Ідентифікатор запису використовується для подальшого відновлення пропущених повідомлень.

4. **Відстеження присутності користувачів.** Для зберігання активних підключень використовуються структури Redis із часовими мітками та автоматичним видаленням застарілих записів.

5. **Пакетна обробка сповіщень.** BullMQ дозволяє передавати сповіщення у фонову чергу, обробляти їх пакетами та повторювати виконання завдань у разі помилок.

6. **Кешування відповідей API.** Middleware формує окремі ключі кешу для користувачів і ролей, а після зміни даних виконує інвалідацію кешованих відповідей.

7. **Збір метрик.** Prometheus отримує показники роботи сервера через окремий endpoint `/metrics`, а Grafana використовує їх для візуалізації та моніторингу.

Лістинг 1 – Middleware автентифікації WebSocket-з'єднання.

```javascript
import { verifyAccessToken } from '../utils/jwt.js';
import { prisma } from '../db.js';

export async function authenticateSocket(socket, next) {
  try {
    const token = socket.handshake.auth?.token;

    if (!token) {
      return next(new Error('Потрібна авторизація'));
    }

    const payload = verifyAccessToken(token);

    const user = await prisma.user.findUnique({
      where: { id: payload.userId },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        twoFactorEnabled: true
      }
    });

    if (!user) {
      return next(new Error('Користувача не знайдено'));
    }

    socket.user = user;
    next();
  } catch {
    next(new Error('Недійсний або прострочений токен'));
  }
}
```

Лістинг 2 – Збереження realtime-події в PostgreSQL.

```javascript
export async function saveRealtimeEvent({ room, event, payload }) {
  if (!/^(project|user):[1-9]\d*$/.test(room)) {
    throw new Error('Некоректна кімната для realtime-події');
  }

  if (typeof event !== 'string' || !event.trim()) {
    throw new Error('Некоректна назва realtime-події');
  }

  return prisma.realtimeEvent.create({
    data: {
      room,
      event,
      payload
    },
    select: {
      id: true
    }
  });
}
```

Лістинг 3 – Отримання пропущених подій.

```javascript
export async function getMissedEvents({ userId, projectIds, lastEventId }) {
  const cursor = parseCursor(lastEventId);

  const allowedRooms = [
    `user:${userId}`,
    ...projectIds
      .filter(id => Number.isSafeInteger(id) && id > 0)
      .map(id => `project:${id}`)
  ];

  const events = await prisma.realtimeEvent.findMany({
    where: {
      room: { in: allowedRooms },
      id: { gt: cursor }
    },
    orderBy: { id: 'asc' },
    take: MAX_RECOVERY_EVENTS + 1
  });

  const hasMore = events.length > MAX_RECOVERY_EVENTS;

  return {
    events: events.slice(0, MAX_RECOVERY_EVENTS).map(item => ({
      id: item.id.toString(),
      room: item.room,
      event: item.event,
      payload: item.payload,
      createdAt: item.createdAt
    })),
    hasMore
  };
}
```

Лістинг 4 – Налаштування обмеження частоти WebSocket-запитів.

```javascript
const WINDOW_MS = 60 * 1000;

const RATE_LIMITS = {
  'project:join': 10,
  'project:leave': 20,
  'events:recover': 6
};

export async function consumeSocketRateLimit(userId, event) {
  const limit = RATE_LIMITS[event];

  if (!limit) {
    return {
      allowed: true,
      retryAfter: 0
    };
  }

  const now = Date.now();
  const key = `socket-rate-limit:${userId}:${event}`;

  const result = await redis.eval(
    rateLimitScript,
    1,
    key,
    now,
    WINDOW_MS,
    limit,
    `${now}:${randomUUID()}`
  );

  return {
    allowed: Number(result[0]) === 1,
    retryAfter: Number(result[1])
  };
}
```

Лістинг 5 – Пакетне додавання сповіщень до черги BullMQ.

```javascript
export async function enqueueNotificationBatch(notifications) {
  if (!Array.isArray(notifications) || notifications.length === 0) {
    return [];
  }

  const queue = getNotificationQueue();
  const batchSize = 50;
  const jobs = [];

  for (let i = 0; i < notifications.length; i += batchSize) {
    jobs.push({
      name: 'deliver-notification-batch',
      data: {
        notifications: notifications.slice(i, i + batchSize)
      }
    });
  }

  return queue.addBulk(jobs);
}
```

Лістинг 6 – Налаштування кешування відповідей API.

```javascript
export function cacheResponse(namespace, ttl = 30) {
  return async (req, res, next) => {
    if (
      isTestEnvironment() ||
      req.method !== 'GET' ||
      !req.user
    ) {
      return next();
    }

    let cacheKey;

    try {
      const version = await redis.get(VERSION_KEY) || '1';
      const requestHash = createHash('sha256')
        .update(req.originalUrl)
        .digest('hex');

      cacheKey = [
        'taskflow:cache',
        `v${version}`,
        namespace,
        `user:${req.user.id}`,
        `role:${req.user.role}`,
        requestHash
      ].join(':');

      const cached = await redis.get(cacheKey);

      if (cached) {
        res.set('X-Cache', 'HIT');
        return res.json(JSON.parse(cached));
      }
    } catch (error) {
      return next();
    }

    const originalJson = res.json.bind(res);

    res.json = body => {
      if (res.statusCode === 200 && cacheKey) {
        redis.set(
          cacheKey,
          JSON.stringify(body),
          'EX',
          ttl
        ).catch(() => {});
      }

      res.set('X-Cache', 'MISS');
      return originalJson(body);
    };

    next();
  };
}
```

Лістинг 7 – Налаштування пулу підключень PostgreSQL.

```javascript
const poolMax = Number(process.env.DB_POOL_MAX || 10);
const connectionTimeoutMillis = Number(
  process.env.DB_CONNECTION_TIMEOUT || 5000
);
const idleTimeoutMillis = Number(
  process.env.DB_IDLE_TIMEOUT || 30000
);

const adapter = new PrismaPg({
  connectionString,
  max: poolMax,
  connectionTimeoutMillis,
  idleTimeoutMillis
});

export const prisma = new PrismaClient({ adapter });
```

Лістинг 8 – Отримання метрик роботи системи.

```javascript
import {
  Registry,
  collectDefaultMetrics
} from 'prom-client';

export const register = new Registry();

collectDefaultMetrics({
  register
});

export async function getMetrics() {
  return register.metrics();
}
```

## Скріншоти

1. Структура проєкту та інтеграція Socket.IO.

![alt text](screenshots/l3-1.png)

2. Запуск сервера та підключення Redis.

![alt text](screenshots/l3-2.png)

3. Перевірка WebSocket-з'єднання та отримання подій.

![alt text](screenshots/l3-3.png)

4. Перевірка персональних сповіщень і онлайн-статусу.

![alt text](screenshots/l3-4.png)

5. Перевірка відновлення пропущених подій.

![alt text](screenshots/l3-5.png)

6. Перевірка кешування відповідей API.

![alt text](screenshots/l3-6.png)

7. Endpoint метрик Prometheus.

![alt text](screenshots/l3-7.png)

8. Інтерфейс Prometheus із доступними метриками.

![alt text](screenshots/l3-8.png)

9. Інформаційна панель TaskFlow у Grafana.

![alt text](screenshots/l3-9.png)

10. Результати автоматизованого тестування.

![alt text](screenshots/l3-10.png)

## Висновки

У ході виконання лабораторної роботи було розширено серверну частину системи TaskFlow та реалізовано механізми обміну даними в реальному часі. За допомогою Socket.IO додано обмін подіями між користувачами, кімнати проєктів, персональні сповіщення та відстеження онлайн-статусу.

Для підвищення надійності системи реалізовано збереження realtime-подій у PostgreSQL та механізм відновлення пропущених повідомлень. Інтеграція Redis Adapter забезпечує можливість обміну подіями між кількома екземплярами сервера, а Redis також використовується для кешування, відстеження присутності користувачів і обмеження частоти запитів.

Додатково реалізовано фонову обробку сповіщень за допомогою BullMQ, оптимізовано роботу з базою даних, налаштовано пул підключень та індекси. Для моніторингу продуктивності системи інтегровано Prometheus і Grafana, створено інформаційну панель із показниками роботи серверної частини.

Підготовлено документацію WebSocket API, яка описує механізми підключення, авторизації, обміну подіями, відновлення повідомлень та масштабування.

Працездатність реалізованих компонентів перевірено під час локального тестування. Автоматизований набір тестів успішно проходить усі 15 перевірок. Додатково перевірено роботу Redis, кешування, Prometheus, Grafana та доступність метрик системи.

Таким чином, поставлену мету лабораторної роботи досягнуто: серверну частину TaskFlow доповнено засобами роботи в реальному часі, фонової обробки, кешування та моніторингу.

**Самооцінка:** 5.

**Обґрунтування:** Реалізовано значний обсяг функціоналу, що охоплює обмін даними в реальному часі, авторизацію WebSocket-з'єднань, відновлення подій, масштабування через Redis, фонові черги, оптимізацію бази даних і моніторинг. Працездатність основних компонентів перевірено локально, а результати тестування підтверджують коректність роботи наявного функціоналу.