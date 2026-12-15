
New-Item -ItemType Directory -Force -Path .\docs | Out-Null

@'
# TaskFlow — WebSocket API

## 1. Загальні відомості

TaskFlow використовує Socket.IO для обміну подіями в реальному часі між сервером і підключеними клієнтами.

WebSocket API забезпечує:
- отримання змін проєктів, завдань, коментарів і вкладень;
- персональні сповіщення;
- відстеження онлайн-статусу користувачів;
- приєднання до кімнат проєктів;
- відновлення пропущених подій після повторного підключення;
- обмін подіями між екземплярами сервера через Redis Adapter.

Socket.IO працює поверх HTTP-сервера Express.

## 2. Підключення та авторизація

Для підключення використовується Socket.IO Client.

Адреса локального сервера:

`http://localhost:3000`

Авторизація виконується за допомогою JWT access token. Токен передається в параметрі `auth.token` під час встановлення з'єднання.

### Приклад підключення

```javascript
import { io } from 'socket.io-client';

const socket = io('http://localhost:3000', {
  auth: {
    token: accessToken
  }
});

socket.on('connect', () => {
  console.log('Connected:', socket.id);
});

socket.on('connect_error', error => {
  console.error('Connection error:', error.message);
});

socket.on('disconnect', reason => {
  console.log('Disconnected:', reason);
});
```

Сервер перевіряє JWT, отримує ідентифікатор користувача та завантажує його дані з PostgreSQL.

Якщо токен відсутній, недійсний або прострочений, або користувача не знайдено, підключення відхиляється.

Після успішної авторизації сервер зберігає дані користувача в `socket.user`.

### Подія успішного підключення

`connection:ready`

Передається клієнту після встановлення з'єднання.

Приклад payload:

```json
{
  "userId": 12,
  "message": "WebSocket connection established"
}
```

## 3. Кімнати Socket.IO

Для ізоляції повідомлень використовуються персональні кімнати та кімнати проєктів.

### 3.1. Персональна кімната

Формат:

`user:{userId}`

Після авторизації користувач автоматично приєднується до власної кімнати.

Вона використовується для доставки персональних сповіщень та інших індивідуальних подій.

### 3.2. Кімната проєкту

Формат:

`project:{projectId}`

Для отримання подій конкретного проєкту клієнт повинен приєднатися до відповідної кімнати.

#### project:join

Запит на приєднання до кімнати проєкту.

Payload:

```json
{
  "projectId": 25
}
```

Приклад:

```javascript
socket.emit('project:join', {
  projectId: 25
}, response => {
  console.log(response);
});
```

У разі успіху:

```json
{
  "success": true,
  "projectId": 25,
  "room": "project:25"
}
```

Можливі помилки:
- `INVALID_PROJECT_ID` — некоректний ідентифікатор;
- `PROJECT_ACCESS_DENIED` — проєкт не знайдено або доступ заборонено;
- `INTERNAL_ERROR` — внутрішня помилка сервера;
- `RATE_LIMIT_EXCEEDED` — перевищено ліміт запитів.

Адміністратор має доступ до всіх проєктів. Інші користувачі можуть приєднуватися до кімнати лише за умови, що вони є авторами або учасниками проєкту.

#### project:leave

Запит на вихід із кімнати проєкту.

Payload:

```json
{
  "projectId": 25
}
```

Приклад:

```javascript
socket.emit('project:leave', {
  projectId: 25
}, response => {
  console.log(response);
});
```

У разі успіху:

```json
{
  "success": true,
  "projectId": 25
}
```

## 4. Події проєктів

Події проєктів надсилаються всім клієнтам, які перебувають у відповідній кімнаті.

| Подія | Payload |
|---|---|
| `project:updated` | `project`, `updatedBy` |
| `project:deleted` | `projectId`, `deletedBy` |
| `project:member-added` | `member`, `addedBy` |
| `project:member-removed` | `projectId`, `userId`, `removedBy` |

### Приклад project:updated

```json
{
  "project": {
    "id": 25,
    "name": "TaskFlow"
  },
  "updatedBy": 12,
  "eventId": "104"
}
```

Об'єкт `project` містить оновлені дані проєкту.

## 5. Події завдань

Події завдань передаються учасникам кімнати відповідного проєкту.

| Подія | Payload |
|---|---|
| `task:created` | `task`, `createdBy` |
| `task:updated` | `task`, `updatedBy` |
| `task:deleted` | `taskId`, `deletedBy` |

### Приклад task:created

```json
{
  "task": {
    "id": 101,
    "title": "Prepare documentation"
  },
  "createdBy": 12,
  "eventId": "105"
}
```

Об'єкт `task` містить дані створеного завдання.

## 6. Події коментарів

| Подія | Payload |
|---|---|
| `comment:created` | `comment`, `taskId`, `createdBy` |
| `comment:updated` | `comment`, `taskId`, `updatedBy` |
| `comment:deleted` | `commentId`, `taskId`, `deletedBy` |

### Приклад comment:created

```json
{
  "comment": {
    "id": 50,
    "content": "Task is completed"
  },
  "taskId": 101,
  "createdBy": 12,
  "eventId": "106"
}
```

## 7. Події вкладень

| Подія | Payload |
|---|---|
| `attachment:uploaded` | `taskId`, `attachments`, `uploadedBy` |
| `attachment:updated` | `attachment`, `taskId`, `updatedBy` |
| `attachment:deleted` | `attachmentId`, `taskId`, `deletedBy` |

### Приклад attachment:uploaded

```json
{
  "taskId": 101,
  "attachments": [],
  "uploadedBy": 12,
  "eventId": "107"
}
```

Масив `attachments` містить публічні дані завантажених вкладень.

## 8. Персональні сповіщення

Подія:

`notification:new`

Використовується для доставки нового сповіщення конкретному користувачу через його персональну кімнату.

Сповіщення створюються в PostgreSQL та передаються через фонову чергу BullMQ.

Під час обробки завдання worker надсилає кожне сповіщення відповідному користувачу.

### Типи сповіщень

- `PROJECT_UPDATED`
- `MEMBER_ADDED`
- `MEMBER_REMOVED`
- `TASK_CREATED`
- `TASK_ASSIGNED`
- `TASK_UPDATED`
- `COMMENT_ADDED`
- `ATTACHMENT_UPLOADED`

### Пріоритети

- `LOW`
- `NORMAL`
- `HIGH`
- `URGENT`

### Структура сповіщення

```json
{
  "id": 15,
  "userId": 12,
  "projectId": 25,
  "type": "TASK_ASSIGNED",
  "priority": "HIGH",
  "title": "Вам призначено завдання",
  "message": "Ви відповідальні за завдання",
  "data": {
    "projectId": 25,
    "taskId": 101
  },
  "readAt": null,
  "createdAt": "2026-12-15T12:00:00.000Z"
}
```

Це приклад структури об'єкта сповіщення. Значення полів залежать від конкретної події.

## 9. Онлайн-статус користувачів

Сервер підтримує відстеження онлайн-статусу користувачів за допомогою Redis.

### user:online

Передається, коли користувач переходить зі стану offline в online.

```json
{
  "userId": 12,
  "status": "online",
  "lastSeen": null
}
```

### user:offline

Передається, коли користувач переходить зі стану online в offline.

```json
{
  "userId": 12,
  "status": "offline",
  "lastSeen": "2026-12-15T12:30:00.000Z"
}
```

Для підтримки актуального статусу сервер використовує heartbeat-механізм:
- інтервал оновлення — 30 секунд;
- час життя запису присутності — 90 секунд;
- під час відключення сокета його запис видаляється з Redis.

Якщо користувач має кілька активних підключень, статус offline передається лише після завершення останнього підключення.

## 10. Відновлення пропущених подій

Для відновлення подій після тимчасового відключення використовується:

`events:recover`

Клієнт передає ідентифікатор останньої отриманої події.

### Формат запиту

```json
{
  "lastEventId": "105"
}
```

Приклад:

```javascript
socket.emit('events:recover', {
  lastEventId: '105'
}, response => {
  if (response.success) {
    console.log('Recovered events:', response.events);
  }
});
```

### Формат відповіді

```json
{
  "success": true,
  "events": [
    {
      "id": "106",
      "room": "project:25",
      "event": "comment:created",
      "payload": {
        "comment": {},
        "taskId": 101,
        "createdBy": 12
      },
      "createdAt": "2026-12-15T12:05:00.000Z"
    }
  ],
  "hasMore": false
}
```

Особливості механізму:
- події зберігаються в PostgreSQL;
- використовуються персональна кімната користувача та кімнати доступних йому проєктів;
- повертаються події з ідентифікатором більшим за `lastEventId`;
- сортування виконується за зростанням ідентифікатора;
- за один запит повертається максимум 500 подій;
- `hasMore: true` означає, що є додаткові події.

Якщо `hasMore` дорівнює `true`, клієнт може виконати наступний запит, використавши ID останньої отриманої події як новий курсор.

Якщо відновлення не вдалося, сервер повертає:

```json
{
  "success": false,
  "code": "EVENT_RECOVERY_FAILED"
}
```

## 11. Обмеження частоти запитів

Для захисту WebSocket API від надмірної кількості запитів використовується Redis-based rate limiting.

Ліміти застосовуються окремо для кожного користувача та типу події.

| Подія | Максимум запитів | Часове вікно |
|---|---:|---:|
| `project:join` | 10 | 60 секунд |
| `project:leave` | 20 | 60 секунд |
| `events:recover` | 6 | 60 секунд |

У разі перевищення ліміту сервер повертає подію:

`rate_limit:exceeded`

Payload:

```json
{
  "event": "events:recover",
  "retryAfter": 30
}
```

`retryAfter` визначає кількість секунд до можливості повторного запиту.

Для операцій із підтвердженням також повертається відповідь:

```json
{
  "success": false,
  "code": "RATE_LIMIT_EXCEEDED",
  "retryAfter": 30
}
```

Якщо сервіс обмеження запитів недоступний, повертається код `RATE_LIMIT_SERVICE_UNAVAILABLE`.

## 12. Ідентифікація та збереження подій

Перед надсиланням realtime-події сервер намагається зберегти її в таблиці `RealtimeEvent`.

Запис містить:
- ідентифікатор кімнати;
- назву події;
- payload;
- час створення;
- унікальний ідентифікатор запису.

Після успішного збереження сервер додає до payload поле `eventId`.

Приклад:

```json
{
  "taskId": 101,
  "deletedBy": 12,
  "eventId": "108"
}
```

Якщо збереження події завершується помилкою, сервер все одно намагається передати її через Socket.IO, але без гарантованої можливості подальшого відновлення.

## 13. Масштабування через Redis Adapter

Для горизонтального масштабування Socket.IO використовується `@socket.io/redis-adapter`.

Архітектура передбачає:
- окремі екземпляри Express/Socket.IO;
- Redis Pub/Sub для обміну повідомленнями між екземплярами;
- спільне сховище PostgreSQL для даних і realtime-подій;
- Redis для присутності користувачів та обмеження частоти запитів.

Кожен екземпляр сервера підключає окремі Redis Pub/Sub клієнти.

Redis Adapter забезпечує доставку повідомлень у кімнати незалежно від того, до якого екземпляра сервера підключений клієнт.

Для масштабування на платформі, що використовує HTTP long-polling, необхідно налаштувати sticky sessions. Для WebSocket-only транспорту ця вимога не застосовується в тому самому вигляді.

Відновлення пропущених подій реалізоване на рівні застосунку через PostgreSQL, а не покладається на механізм Socket.IO connection state recovery.

Безкоштовні тарифні плани хостингу можуть обмежувати кількість екземплярів. У такому випадку горизонтальне масштабування потребує тарифного плану з підтримкою кількох інстансів або відповідної інфраструктури.

## 14. Фонові завдання та доставка сповіщень

Для асинхронної обробки сповіщень використовується BullMQ та Redis.

Черга має назву:

`notifications`

Особливості обробки:
- сповіщення групуються в пакети до 50 елементів;
- worker обробляє до 5 завдань одночасно;
- налаштовано до 5 спроб виконання;
- повторні спроби використовують експоненційне збільшення затримки;
- обмеження обробки worker — 100 завдань за секунду;
- завершені та невдалі завдання зберігаються відповідно до налаштованих строків очищення.

Worker надсилає сповіщення через `notification:new` у персональні кімнати користувачів.

## 15. Приклад повного використання

```javascript
import { io } from 'socket.io-client';

const socket = io('http://localhost:3000', {
  auth: {
    token: accessToken
  }
});

socket.on('connect', () => {
  console.log('Connected');

  socket.emit('project:join', {
    projectId: 25
  }, response => {
    console.log('Join result:', response);
  });

  socket.emit('events:recover', {
    lastEventId: '0'
  }, response => {
    if (response.success) {
      response.events.forEach(event => {
        console.log(event.event, event.payload);
      });
    }
  });
});

socket.on('connection:ready', data => {
  console.log('Ready:', data);
});

socket.on('task:created', data => {
  console.log('New task:', data);
});

socket.on('task:updated', data => {
  console.log('Updated task:', data);
});

socket.on('comment:created', data => {
  console.log('New comment:', data);
});

socket.on('notification:new', notification => {
  console.log('New notification:', notification);
});

socket.on('user:online', user => {
  console.log('User online:', user);
});

socket.on('user:offline', user => {
  console.log('User offline:', user);
});

socket.on('rate_limit:exceeded', data => {
  console.warn('Rate limit:', data);
});
```

## 16. Підсумок

WebSocket API TaskFlow забезпечує обмін подіями в реальному часі, персональні сповіщення, керування кімнатами, відстеження онлайн-статусу та відновлення пропущених повідомлень.

Авторизація виконується через JWT, доступ до кімнат проєктів перевіряється сервером, а Redis забезпечує міжсерверну комунікацію, присутність користувачів і rate limiting.

Збереження realtime-подій у PostgreSQL дозволяє відновлювати пропущені повідомлення після повторного підключення клієнта.
'@ | Set-Content -Path .\docs\websocket-api.md -Encoding utf8
