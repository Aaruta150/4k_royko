const id = [{ in: 'path', name: 'id', required: true, schema: { type: 'integer' } }];
const bearer = [{ bearerAuth: [] }];
const body = schema => ({ required: true, content: { 'application/json': { schema } } });
const ok = description => ({ description });

const openapi = {
  openapi: '3.0.3',
  info: {
    title: 'TaskFlow API',
    version: '2.0.0',
    description: 'REST API для управління проєктами, завданнями, користувачами, файлами, сповіщеннями та сесіями'
  },
  servers: [
    { url: 'http://localhost:3000', description: 'Локальний сервер' }
  ],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT'
      }
    },
    responses: {
      BadRequest: {
        description: 'Некоректні дані запиту або файл не пройшов перевірку',
        content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } }
      },
      Unauthorized: {
        description: 'Відсутній, недійсний або прострочений токен',
        content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } }
      },
      Forbidden: {
        description: 'Користувач не має потрібної ролі, дозволу або доступу до ресурсу',
        content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } }
      },
      NotFound: {
        description: 'Маршрут або ресурс не знайдено',
        content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } }
      },
      Conflict: {
        description: 'Конфлікт унікальних даних',
        content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } }
      },
      TooLarge: {
        description: 'Перевищено допустимий розмір файлу',
        content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } }
      },
      RateLimited: {
        description: 'Перевищено ліміт частоти запитів',
        content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } }
      },
      ServerError: {
        description: 'Внутрішня помилка сервера',
        content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } }
      }
    },
    schemas: {
      Error: {
        type: 'object',
        properties: {
          error: { type: 'string' },
          code: { type: 'string' }
        }
      },
      Tokens: {
        type: 'object',
        properties: {
          accessToken: { type: 'string' },
          refreshToken: { type: 'string' }
        }
      },
      Register: {
        type: 'object',
        required: ['name', 'email', 'password'],
        properties: {
          name: { type: 'string', minLength: 2 },
          email: { type: 'string', format: 'email' },
          password: { type: 'string', minLength: 8 }
        }
      },
      Login: {
        type: 'object',
        required: ['email', 'password'],
        properties: {
          email: { type: 'string', format: 'email' },
          password: { type: 'string' },
          twoFactorCode: { type: 'string' }
        }
      },
      Pagination: {
        type: 'object',
        properties: {
          page: { type: 'integer' },
          limit: { type: 'integer' },
          total: { type: 'integer' },
          totalPages: { type: 'integer' }
        }
      },
      Notification: {
        type: 'object',
        properties: {
          id: { type: 'integer' },
          userId: { type: 'integer' },
          projectId: { type: 'integer', nullable: true },
          type: {
            type: 'string',
            enum: [
              'PROJECT_UPDATED',
              'MEMBER_ADDED',
              'MEMBER_REMOVED',
              'TASK_CREATED',
              'TASK_ASSIGNED',
              'TASK_UPDATED',
              'COMMENT_ADDED',
              'ATTACHMENT_UPLOADED'
            ]
          },
          priority: {
            type: 'string',
            enum: ['LOW', 'NORMAL', 'HIGH', 'URGENT']
          },
          title: { type: 'string' },
          message: { type: 'string' },
          data: {
            type: 'object',
            nullable: true,
            additionalProperties: true
          },
          readAt: {
            type: 'string',
            format: 'date-time',
            nullable: true
          },
          createdAt: {
            type: 'string',
            format: 'date-time'
          }
        }
      }
    }
  },
  paths: {
    '/health': {
      get: {
        tags: ['System'],
        summary: 'Перевірка доступності сервера',
        responses: { 200: ok('Сервер працює') }
      }
    },
    '/api/docs.json': {
      get: {
        tags: ['System'],
        summary: 'OpenAPI специфікація',
        responses: { 200: ok('Документ OpenAPI') }
      }
    },
    '/api/auth/register': {
      post: {
        tags: ['Authentication'],
        summary: 'Реєстрація користувача з хешуванням Argon2id',
        requestBody: body({ $ref: '#/components/schemas/Register' }),
        responses: {
          201: ok('Користувача створено та видано токени'),
          400: ok('Помилка валідації'),
          409: ok('Email вже використовується')
        }
      }
    },
    '/api/auth/login': {
      post: {
        tags: ['Authentication'],
        summary: 'Вхід за email і паролем, за потреби з кодом 2FA',
        requestBody: body({ $ref: '#/components/schemas/Login' }),
        responses: {
          200: ok('Успішний вхід або запит коду 2FA'),
          401: ok('Невірні облікові дані')
        }
      }
    },
    '/api/auth/refresh': {
      post: {
        tags: ['Authentication'],
        summary: 'Ротація refresh-токена',
        requestBody: body({
          type: 'object',
          required: ['refreshToken'],
          properties: { refreshToken: { type: 'string' } }
        }),
        responses: {
          200: ok('Видано нову пару токенів'),
          401: ok('Недійсний або відкликаний токен')
        }
      }
    },
    '/api/auth/logout': {
      post: {
        tags: ['Authentication'],
        summary: 'Відкликання refresh-токена',
        requestBody: body({
          type: 'object',
          properties: { refreshToken: { type: 'string' } }
        }),
        responses: { 204: ok('Сесію завершено') }
      }
    },
    '/api/auth/me': {
      get: {
        tags: ['Authentication'],
        summary: 'Поточний користувач',
        security: bearer,
        responses: {
          200: ok('Профіль користувача'),
          401: ok('Необхідна автентифікація')
        }
      }
    },
    '/api/auth/password': {
      patch: {
        tags: ['Authentication'],
        summary: 'Зміна пароля',
        security: bearer,
        requestBody: body({
          type: 'object',
          required: ['currentPassword', 'newPassword'],
          properties: {
            currentPassword: { type: 'string' },
            newPassword: { type: 'string', minLength: 8 }
          }
        }),
        responses: {
          200: ok('Пароль змінено'),
          400: ok('Неправильний поточний пароль')
        }
      }
    },
    '/api/auth/password/forgot': {
      post: {
        tags: ['Authentication'],
        summary: 'Запит відновлення пароля через email',
        requestBody: body({
          type: 'object',
          required: ['email'],
          properties: { email: { type: 'string', format: 'email' } }
        }),
        responses: {
          200: ok('Інструкцію надіслано'),
          503: ok('Email-сервіс не налаштовано')
        }
      }
    },
    '/api/auth/password/reset': {
      post: {
        tags: ['Authentication'],
        summary: 'Встановлення нового пароля за одноразовим токеном',
        requestBody: body({
          type: 'object',
          required: ['token', 'password'],
          properties: {
            token: { type: 'string' },
            password: { type: 'string', minLength: 8 }
          }
        }),
        responses: {
          200: ok('Пароль змінено'),
          400: ok('Токен недійсний або прострочений')
        }
      }
    },
    '/api/auth/2fa/setup': {
      post: {
        tags: ['Authentication'],
        summary: 'Створення TOTP-секрету та QR-коду',
        security: bearer,
        responses: {
          200: ok('Секрет і QR-код для застосунку автентифікації')
        }
      }
    },
    '/api/auth/2fa/challenge': {
      post: {
        tags: ['Authentication'],
        summary: 'Завершення входу кодом 2FA',
        requestBody: body({
          type: 'object',
          required: ['challengeToken', 'code'],
          properties: {
            challengeToken: { type: 'string' },
            code: { type: 'string', minLength: 6, maxLength: 6 }
          }
        }),
        responses: {
          200: ok('Автентифікацію завершено'),
          401: ok('Challenge недійсний або код неправильний')
        }
      }
    },
    '/api/auth/2fa/verify': {
      post: {
        tags: ['Authentication'],
        summary: 'Підтвердження та увімкнення 2FA',
        security: bearer,
        requestBody: body({
          type: 'object',
          required: ['code'],
          properties: { code: { type: 'string', minLength: 6, maxLength: 6 } }
        }),
        responses: {
          200: ok('2FA увімкнено'),
          400: ok('Неправильний код')
        }
      }
    },
    '/api/auth/2fa/disable': {
      post: {
        tags: ['Authentication'],
        summary: 'Вимкнення 2FA',
        security: bearer,
        requestBody: body({
          type: 'object',
          required: ['password', 'code'],
          properties: {
            password: { type: 'string' },
            code: { type: 'string' }
          }
        }),
        responses: {
          200: ok('2FA вимкнено'),
          400: ok('Не вдалося підтвердити особу')
        }
      }
    },
    '/api/auth/oauth/google': {
      post: {
        tags: ['Authentication'],
        summary: 'Вхід через Google OAuth 2.0 ID token',
        requestBody: body({
          type: 'object',
          required: ['idToken'],
          properties: { idToken: { type: 'string' } }
        }),
        responses: {
          200: ok('Успішний вхід'),
          401: ok('Google ID token недійсний'),
          503: ok('OAuth не налаштовано')
        }
      }
    },
    '/api/users': {
      get: {
        tags: ['Users'],
        summary: 'Список користувачів із пошуком і пагінацією',
        security: bearer,
        parameters: [
          { in: 'query', name: 'page', schema: { type: 'integer', default: 1 } },
          { in: 'query', name: 'limit', schema: { type: 'integer', default: 10, maximum: 100 } },
          { in: 'query', name: 'search', schema: { type: 'string' } }
        ],
        responses: {
          200: ok('Список користувачів і метадані пагінації')
        }
      }
    },
    '/api/users/{id}': {
      get: {
        tags: ['Users'],
        summary: 'Отримати користувача',
        security: bearer,
        parameters: id,
        responses: {
          200: ok('Користувач'),
          404: ok('Не знайдено')
        }
      },
      put: {
        tags: ['Users'],
        summary: 'Оновити профіль',
        security: bearer,
        parameters: id,
        responses: {
          200: ok('Профіль оновлено'),
          403: ok('Недостатньо прав')
        }
      },
      delete: {
        tags: ['Users'],
        summary: 'Видалити користувача',
        security: bearer,
        parameters: id,
        responses: {
          200: ok('Користувача видалено')
        }
      }
    },
    '/api/users/{id}/role': {
      patch: {
        tags: ['Users'],
        summary: 'Зміна ролі адміністратором',
        security: bearer,
        parameters: id,
        requestBody: body({
          type: 'object',
          required: ['role'],
          properties: {
            role: { type: 'string', enum: ['ADMIN', 'MODERATOR', 'USER'] }
          }
        }),
        responses: {
          200: ok('Роль змінено'),
          403: ok('Недостатньо прав')
        }
      }
    },
    '/api/users/{id}/permissions': {
      get: {
        tags: ['Users'],
        summary: 'Отримати детальні дозволи',
        security: bearer,
        parameters: id,
        responses: {
          200: ok('Дозволи користувача')
        }
      },
      put: {
        tags: ['Users'],
        summary: 'Призначити детальні дозволи',
        security: bearer,
        parameters: id,
        requestBody: body({
          type: 'object',
          required: ['permissions'],
          properties: {
            permissions: { type: 'array', items: { type: 'string' } }
          }
        }),
        responses: {
          200: ok('Дозволи оновлено'),
          403: ok('Недостатньо прав')
        }
      }
    },
    '/api/projects': {
      get: {
        tags: ['Projects'],
        summary: 'Список проєктів із пошуком, фільтрацією та пагінацією',
        security: bearer,
        parameters: [
          { in: 'query', name: 'page', schema: { type: 'integer' } },
          { in: 'query', name: 'limit', schema: { type: 'integer', maximum: 100 } },
          { in: 'query', name: 'search', schema: { type: 'string' } },
          { in: 'query', name: 'status', schema: { type: 'string', enum: ['ACTIVE', 'COMPLETED', 'ARCHIVED'] } }
        ],
        responses: {
          200: ok('Список проєктів')
        }
      },
      post: {
        tags: ['Projects'],
        summary: 'Створити проєкт',
        security: bearer,
        responses: {
          201: ok('Проєкт створено'),
          400: ok('Помилка валідації')
        }
      }
    },
    '/api/projects/{id}': {
      get: {
        tags: ['Projects'],
        summary: 'Деталі проєкту',
        security: bearer,
        parameters: id,
        responses: {
          200: ok('Проєкт'),
          403: ok('Немає доступу')
        }
      },
      put: {
        tags: ['Projects'],
        summary: 'Оновити проєкт',
        security: bearer,
        parameters: id,
        responses: {
          200: ok('Оновлено'),
          403: ok('Недостатньо прав')
        }
      },
      delete: {
        tags: ['Projects'],
        summary: 'Видалити проєкт',
        security: bearer,
        parameters: id,
        responses: {
          200: ok('Видалено')
        }
      }
    },
    '/api/tasks': {
      get: {
        tags: ['Tasks'],
        summary: 'Пошук, фільтрація, сортування та пагінація завдань',
        security: bearer,
        parameters: [
          { in: 'query', name: 'page', schema: { type: 'integer' } },
          { in: 'query', name: 'limit', schema: { type: 'integer', maximum: 100 } },
          { in: 'query', name: 'search', schema: { type: 'string' } },
          { in: 'query', name: 'projectId', schema: { type: 'integer' } },
          { in: 'query', name: 'status', schema: { type: 'string' } },
          { in: 'query', name: 'priority', schema: { type: 'string' } },
          { in: 'query', name: 'assigneeId', schema: { type: 'integer' } },
          { in: 'query', name: 'sortBy', schema: { type: 'string' } },
          { in: 'query', name: 'order', schema: { type: 'string', enum: ['asc', 'desc'] } }
        ],
        responses: {
          200: ok('Завдання та пагінація')
        }
      },
      post: {
        tags: ['Tasks'],
        summary: 'Створити завдання',
        security: bearer,
        responses: {
          201: ok('Завдання створено')
        }
      }
    },
    '/api/tasks/{id}': {
      get: {
        tags: ['Tasks'],
        summary: 'Деталі завдання',
        security: bearer,
        parameters: id,
        responses: {
          200: ok('Завдання')
        }
      },
      put: {
        tags: ['Tasks'],
        summary: 'Оновити завдання',
        security: bearer,
        parameters: id,
        responses: {
          200: ok('Оновлено')
        }
      },
      delete: {
        tags: ['Tasks'],
        summary: 'Видалити завдання',
        security: bearer,
        parameters: id,
        responses: {
          200: ok('Видалено')
        }
      }
    },
    '/api/tasks/{id}/comments': {
      get: {
        tags: ['Comments'],
        summary: 'Список коментарів із пагінацією',
        security: bearer,
        parameters: id,
        responses: {
          200: ok('Коментарі')
        }
      },
      post: {
        tags: ['Comments'],
        summary: 'Додати коментар',
        security: bearer,
        parameters: id,
        responses: {
          201: ok('Коментар створено')
        }
      }
    },
    '/api/tasks/{id}/attachments': {
      get: {
        tags: ['Attachments'],
        summary: 'Список вкладень із пагінацією',
        security: bearer,
        parameters: id,
        responses: {
          200: ok('Вкладення')
        }
      },
      post: {
        tags: ['Attachments'],
        summary: 'Завантажити один файл у полі file',
        security: bearer,
        parameters: id,
        requestBody: {
          required: true,
          content: {
            'multipart/form-data': {
              schema: {
                type: 'object',
                required: ['file'],
                properties: {
                  file: { type: 'string', format: 'binary' }
                }
              }
            }
          }
        },
        responses: {
          201: ok('Файли завантажено'),
          400: ok('Тип або розмір файлу не підтримується')
        }
      }
    },
    '/api/tasks/{id}/attachments/batch': {
      post: {
        tags: ['Attachments'],
        summary: 'Одночасне завантаження декількох файлів у полі files',
        security: bearer,
        parameters: id,
        requestBody: {
          required: true,
          content: {
            'multipart/form-data': {
              schema: {
                type: 'object',
                required: ['files'],
                properties: {
                  files: {
                    type: 'array',
                    items: { type: 'string', format: 'binary' }
                  }
                }
              }
            }
          }
        },
        responses: {
          201: ok('Файли завантажено'),
          400: ok('Тип або розмір файлу не підтримується')
        }
      }
    },
    '/api/attachments/{id}': {
      put: {
        tags: ['Attachments'],
        summary: 'Оновити вкладення',
        security: bearer,
        parameters: id,
        responses: {
          200: ok('Файл замінено')
        }
      },
      delete: {
        tags: ['Attachments'],
        summary: 'Видалити вкладення',
        security: bearer,
        parameters: id,
        responses: {
          200: ok('Файл видалено')
        }
      }
    },
    '/api/attachments/{id}/download': {
      get: {
        tags: ['Attachments'],
        summary: 'Завантажити вкладення',
        security: bearer,
        parameters: id,
        responses: {
          200: ok('Бінарний файл'),
          404: ok('Не знайдено')
        }
      }
    },
    '/api/comments/{id}': {
      put: {
        tags: ['Comments'],
        summary: 'Редагувати власний коментар',
        security: bearer,
        parameters: id,
        responses: {
          200: ok('Коментар оновлено'),
          403: ok('Недостатньо прав'),
          404: ok('Не знайдено')
        }
      },
      delete: {
        tags: ['Comments'],
        summary: 'Видалити власний коментар',
        security: bearer,
        parameters: id,
        responses: {
          200: ok('Коментар видалено'),
          403: ok('Недостатньо прав'),
          404: ok('Не знайдено')
        }
      }
    },
    '/api/projects/{id}/members/{userId}': {
      delete: {
        tags: ['Projects'],
        summary: 'Видалити учасника проєкту',
        security: bearer,
        parameters: [
          ...id,
          { in: 'path', name: 'userId', required: true, schema: { type: 'integer' } }
        ],
        responses: {
          200: ok('Учасника видалено'),
          403: ok('Недостатньо прав'),
          404: ok('Не знайдено')
        }
      }
    },
    '/api/projects/{id}/members': {
      get: {
        tags: ['Projects'],
        summary: 'Учасники проєкту',
        security: bearer,
        parameters: id,
        responses: {
          200: ok('Учасники')
        }
      },
      post: {
        tags: ['Projects'],
        summary: 'Додати учасника',
        security: bearer,
        parameters: id,
        responses: {
          201: ok('Учасника додано')
        }
      }
    },
    '/api/projects/{id}/activity': {
      get: {
        tags: ['Projects'],
        summary: 'Журнал активності проєкту',
        security: bearer,
        parameters: id,
        responses: {
          200: ok('Події')
        }
      }
    },
    '/api/projects/{id}/statistics': {
      get: {
        tags: ['Projects'],
        summary: 'Статистика проєкту',
        security: bearer,
        parameters: id,
        responses: {
          200: ok('Статистика')
        }
      }
    },
    '/api/notifications': {
      get: {
        tags: ['Notifications'],
        summary: 'Отримати власні сповіщення з пагінацією',
        security: bearer,
        parameters: [
          {
            in: 'query',
            name: 'page',
            schema: { type: 'integer', minimum: 1, default: 1 }
          },
          {
            in: 'query',
            name: 'limit',
            schema: { type: 'integer', minimum: 1, maximum: 100, default: 20 }
          }
        ],
        responses: {
          200: {
            description: 'Список сповіщень і кількість непрочитаних',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    notifications: {
                      type: 'array',
                      items: { $ref: '#/components/schemas/Notification' }
                    },
                    unreadCount: { type: 'integer' },
                    pagination: { $ref: '#/components/schemas/Pagination' }
                  }
                }
              }
            }
          },
          401: ok('Необхідна авторизація')
        }
      }
    },
    '/api/notifications/{id}/read': {
      patch: {
        tags: ['Notifications'],
        summary: 'Позначити сповіщення прочитаним',
        security: bearer,
        parameters: id,
        responses: {
          200: ok('Сповіщення позначено як прочитане'),
          401: ok('Необхідна авторизація'),
          404: ok('Сповіщення не знайдено')
        }
      }
    },
    '/api/notifications/read-all': {
      patch: {
        tags: ['Notifications'],
        summary: 'Позначити всі сповіщення прочитаними',
        security: bearer,
        responses: {
          200: ok('Усі сповіщення позначено як прочитані'),
          401: ok('Необхідна авторизація')
        }
      }
    }
  }
};

export default openapi;
