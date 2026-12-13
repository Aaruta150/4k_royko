
const id = [
  {
    in: 'path',
    name: 'id',
    required: true,
    schema: { type: 'integer', minimum: 1 }
  }
];

const bearer = [{ bearerAuth: [] }];

const body = schema => ({
  required: true,
  content: {
    'application/json': { schema }
  }
});

const jsonResponse = (description, schema = { type: 'object' }) => ({
  description,
  content: {
    'application/json': { schema }
  }
});

const responseRef = name => ({
  $ref: `#/components/responses/${name}`
});

const standardErrors = {
  400: responseRef('BadRequest'),
  401: responseRef('Unauthorized'),
  403: responseRef('Forbidden'),
  404: responseRef('NotFound'),
  429: responseRef('RateLimited'),
  500: responseRef('ServerError')
};

const withErrors = responses => ({
  ...standardErrors,
  ...responses
});

const openapi = {
  openapi: '3.0.3',

  info: {
    title: 'TaskFlow API',
    version: '2.0.0',
    description: 'REST API для управління проєктами, завданнями, користувачами, файлами та сесіями.'
  },

  servers: [
    {
      url: 'http://localhost:3000',
      description: 'Локальний сервер'
    }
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
      BadRequest: jsonResponse('Некоректні дані запиту або файл не пройшов перевірку', { $ref: '#/components/schemas/Error' }),
      Unauthorized: jsonResponse('Відсутній, недійсний або прострочений токен', { $ref: '#/components/schemas/Error' }),
      Forbidden: jsonResponse('Недостатньо прав або відсутній доступ до ресурсу', { $ref: '#/components/schemas/Error' }),
      NotFound: jsonResponse('Маршрут або ресурс не знайдено', { $ref: '#/components/schemas/Error' }),
      Conflict: jsonResponse('Конфлікт унікальних даних', { $ref: '#/components/schemas/Error' }),
      TooLarge: jsonResponse('Перевищено допустимий розмір файлу', { $ref: '#/components/schemas/Error' }),
      RateLimited: jsonResponse('Перевищено ліміт частоти запитів', { $ref: '#/components/schemas/Error' }),
      ServerError: jsonResponse('Внутрішня помилка сервера', { $ref: '#/components/schemas/Error' })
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
          name: { type: 'string', minLength: 2, maxLength: 100 },
          email: { type: 'string', format: 'email' },
          password: { type: 'string', minLength: 8, maxLength: 128 }
        }
      },

      Login: {
        type: 'object',
        required: ['email', 'password'],
        properties: {
          email: { type: 'string', format: 'email' },
          password: { type: 'string', minLength: 1 },
          twoFactorCode: { type: 'string' }
        }
      },

      Project: {
        type: 'object',
        required: ['name'],
        properties: {
          name: { type: 'string', minLength: 2, maxLength: 120 },
          description: { type: 'string', maxLength: 3000, nullable: true },
          status: {
            type: 'string',
            enum: ['ACTIVE', 'COMPLETED', 'ARCHIVED']
          }
        }
      },

      ProjectUpdate: {
        type: 'object',
        minProperties: 1,
        properties: {
          name: { type: 'string', minLength: 2, maxLength: 120 },
          description: { type: 'string', maxLength: 3000, nullable: true },
          status: {
            type: 'string',
            enum: ['ACTIVE', 'COMPLETED', 'ARCHIVED']
          }
        }
      },

      Task: {
        type: 'object',
        required: ['title', 'projectId'],
        properties: {
          title: { type: 'string', minLength: 2, maxLength: 160 },
          description: { type: 'string', maxLength: 5000, nullable: true },
          status: {
            type: 'string',
            enum: ['TODO', 'IN_PROGRESS', 'REVIEW', 'DONE']
          },
          priority: {
            type: 'string',
            enum: ['LOW', 'MEDIUM', 'HIGH', 'URGENT']
          },
          dueDate: { type: 'string', format: 'date-time', nullable: true },
          projectId: { type: 'integer', minimum: 1 },
          assigneeId: { type: 'integer', minimum: 1, nullable: true }
        }
      },

      TaskUpdate: {
        type: 'object',
        minProperties: 1,
        properties: {
          title: { type: 'string', minLength: 2, maxLength: 160 },
          description: { type: 'string', maxLength: 5000, nullable: true },
          status: {
            type: 'string',
            enum: ['TODO', 'IN_PROGRESS', 'REVIEW', 'DONE']
          },
          priority: {
            type: 'string',
            enum: ['LOW', 'MEDIUM', 'HIGH', 'URGENT']
          },
          dueDate: { type: 'string', format: 'date-time', nullable: true },
          assigneeId: { type: 'integer', minimum: 1, nullable: true }
        }
      },

      Comment: {
        type: 'object',
        required: ['content'],
        properties: {
          content: { type: 'string', minLength: 1, maxLength: 2000 }
        }
      },

      Member: {
        type: 'object',
        required: ['userId'],
        properties: {
          userId: { type: 'integer', minimum: 1 },
          role: { type: 'string', enum: ['MANAGER', 'MEMBER'] }
        }
      },

      UserUpdate: {
        type: 'object',
        minProperties: 1,
        properties: {
          name: { type: 'string', minLength: 2, maxLength: 100 },
          email: { type: 'string', format: 'email' }
        }
      },

      Role: {
        type: 'object',
        required: ['role'],
        properties: {
          role: {
            type: 'string',
            enum: ['ADMIN', 'MODERATOR', 'USER']
          }
        }
      },

      Permissions: {
        type: 'object',
        required: ['permissions'],
        properties: {
          permissions: {
            type: 'array',
            maxItems: 50,
            items: { type: 'string', minLength: 1 }
          }
        }
      },

      Refresh: {
        type: 'object',
        required: ['refreshToken'],
        properties: {
          refreshToken: { type: 'string', minLength: 20 }
        }
      },

      PasswordChange: {
        type: 'object',
        required: ['currentPassword', 'newPassword'],
        properties: {
          currentPassword: { type: 'string', minLength: 1 },
          newPassword: { type: 'string', minLength: 8, maxLength: 128 }
        }
      },

      PasswordResetRequest: {
        type: 'object',
        required: ['email'],
        properties: {
          email: { type: 'string', format: 'email' }
        }
      },

      PasswordReset: {
        type: 'object',
        required: ['token', 'password'],
        properties: {
          token: { type: 'string', minLength: 20 },
          password: { type: 'string', minLength: 8, maxLength: 128 }
        }
      },

      TwoFactorCode: {
        type: 'object',
        required: ['code'],
        properties: {
          code: { type: 'string', minLength: 6, maxLength: 6 }
        }
      },

      TwoFactorChallenge: {
        type: 'object',
        required: ['challengeToken', 'code'],
        properties: {
          challengeToken: { type: 'string', minLength: 20 },
          code: { type: 'string', minLength: 6, maxLength: 6 }
        }
      },

      TwoFactorDisable: {
        type: 'object',
        required: ['password', 'code'],
        properties: {
          password: { type: 'string', minLength: 1 },
          code: { type: 'string', minLength: 6, maxLength: 6 }
        }
      },

      GoogleOAuth: {
        type: 'object',
        required: ['idToken'],
        properties: {
          idToken: { type: 'string', minLength: 20 }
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
      }
    }
  },

  paths: {
    '/health': {
      get: {
        tags: ['System'],
        summary: 'Перевірка доступності сервера',
        responses: {
          200: { description: 'Сервер працює' }
        }
      }
    },

    '/api/docs.json': {
      get: {
        tags: ['System'],
        summary: 'Отримати OpenAPI специфікацію',
        responses: {
          200: { description: 'Документ OpenAPI' }
        }
      }
    },

    '/api/auth/register': {
      post: {
        tags: ['Authentication'],
        summary: 'Реєстрація користувача',
        requestBody: body({ $ref: '#/components/schemas/Register' }),
        responses: withErrors({
          201: jsonResponse('Користувача створено та видано токени', { $ref: '#/components/schemas/Tokens' }),
          409: responseRef('Conflict')
        })
      }
    },

    '/api/auth/login': {
      post: {
        tags: ['Authentication'],
        summary: 'Вхід за email і паролем',
        requestBody: body({ $ref: '#/components/schemas/Login' }),
        responses: withErrors({
          200: jsonResponse('Успішний вхід або запит коду 2FA'),
          401: responseRef('Unauthorized')
        })
      }
    },

    '/api/auth/refresh': {
      post: {
        tags: ['Authentication'],
        summary: 'Ротація refresh-токена',
        requestBody: body({ $ref: '#/components/schemas/Refresh' }),
        responses: withErrors({
          200: jsonResponse('Видано нову пару токенів', { $ref: '#/components/schemas/Tokens' })
        })
      }
    },

    '/api/auth/logout': {
      post: {
        tags: ['Authentication'],
        summary: 'Відкликання refresh-токена',
        requestBody: body({ $ref: '#/components/schemas/Refresh' }),
        responses: withErrors({
          200: jsonResponse('Сесію завершено'),
          204: { description: 'Сесію завершено' }
        })
      }
    },

    '/api/auth/me': {
      get: {
        tags: ['Authentication'],
        summary: 'Отримати профіль поточного користувача',
        security: bearer,
        responses: withErrors({
          200: jsonResponse('Профіль користувача')
        })
      }
    },

    '/api/auth/password': {
      patch: {
        tags: ['Authentication'],
        summary: 'Зміна пароля',
        security: bearer,
        requestBody: body({ $ref: '#/components/schemas/PasswordChange' }),
        responses: withErrors({
          200: jsonResponse('Пароль змінено')
        })
      }
    },

    '/api/auth/password/forgot': {
      post: {
        tags: ['Authentication'],
        summary: 'Запит відновлення пароля',
        requestBody: body({ $ref: '#/components/schemas/PasswordResetRequest' }),
        responses: withErrors({
          200: jsonResponse('Інструкцію з відновлення надіслано'),
          503: jsonResponse('Email-сервіс не налаштовано')
        })
      }
    },

    '/api/auth/password/reset': {
      post: {
        tags: ['Authentication'],
        summary: 'Встановлення нового пароля',
        requestBody: body({ $ref: '#/components/schemas/PasswordReset' }),
        responses: withErrors({
          200: jsonResponse('Пароль змінено')
        })
      }
    },

    '/api/auth/2fa/setup': {
      post: {
        tags: ['Authentication'],
        summary: 'Створення TOTP-секрету та QR-коду',
        security: bearer,
        responses: withErrors({
          200: jsonResponse('Секрет і QR-код для застосунку автентифікації')
        })
      }
    },

    '/api/auth/2fa/challenge': {
      post: {
        tags: ['Authentication'],
        summary: 'Завершення входу кодом 2FA',
        requestBody: body({ $ref: '#/components/schemas/TwoFactorChallenge' }),
        responses: withErrors({
          200: jsonResponse('Автентифікацію завершено')
        })
      }
    },

    '/api/auth/2fa/verify': {
      post: {
        tags: ['Authentication'],
        summary: 'Підтвердження та увімкнення 2FA',
        security: bearer,
        requestBody: body({ $ref: '#/components/schemas/TwoFactorCode' }),
        responses: withErrors({
          200: jsonResponse('2FA увімкнено')
        })
      }
    },

    '/api/auth/2fa/disable': {
      post: {
        tags: ['Authentication'],
        summary: 'Вимкнення 2FA',
        security: bearer,
        requestBody: body({ $ref: '#/components/schemas/TwoFactorDisable' }),
        responses: withErrors({
          200: jsonResponse('2FA вимкнено')
        })
      }
    },

    '/api/auth/oauth/google': {
      post: {
        tags: ['Authentication'],
        summary: 'Вхід через Google OAuth 2.0 ID token',
        requestBody: body({ $ref: '#/components/schemas/GoogleOAuth' }),
        responses: withErrors({
          200: jsonResponse('Успішний вхід'),
          503: jsonResponse('OAuth не налаштовано')
        })
      }
    },

    '/api/users': {
      get: {
        tags: ['Users'],
        summary: 'Список користувачів із пошуком і пагінацією',
        security: bearer,
        parameters: [
          { in: 'query', name: 'page', schema: { type: 'integer', minimum: 1, default: 1 } },
          { in: 'query', name: 'limit', schema: { type: 'integer', minimum: 1, maximum: 100, default: 10 } },
          { in: 'query', name: 'search', schema: { type: 'string' } },
          { in: 'query', name: 'role', schema: { type: 'string', enum: ['USER', 'MODERATOR', 'ADMIN'] } }
        ],
        responses: withErrors({
          200: jsonResponse('Список користувачів і метадані пагінації')
        })
      }
    },

    '/api/users/{id}': {
      get: {
        tags: ['Users'],
        summary: 'Отримати користувача',
        security: bearer,
        parameters: id,
        responses: withErrors({
          200: jsonResponse('Дані користувача')
        })
      },

      put: {
        tags: ['Users'],
        summary: 'Оновити профіль користувача',
        security: bearer,
        parameters: id,
        requestBody: body({ $ref: '#/components/schemas/UserUpdate' }),
        responses: withErrors({
          200: jsonResponse('Профіль оновлено')
        })
      },

      delete: {
        tags: ['Users'],
        summary: 'Видалити користувача',
        security: bearer,
        parameters: id,
        responses: withErrors({
          200: jsonResponse('Користувача видалено')
        })
      }
    },

    '/api/users/{id}/role': {
      patch: {
        tags: ['Users'],
        summary: 'Зміна ролі користувача адміністратором',
        security: bearer,
        parameters: id,
        requestBody: body({ $ref: '#/components/schemas/Role' }),
        responses: withErrors({
          200: jsonResponse('Роль змінено')
        })
      }
    },

    '/api/users/{id}/permissions': {
      get: {
        tags: ['Users'],
        summary: 'Отримати детальні дозволи користувача',
        security: bearer,
        parameters: id,
        responses: withErrors({
          200: jsonResponse('Дозволи користувача')
        })
      },

      put: {
        tags: ['Users'],
        summary: 'Призначити детальні дозволи користувачу',
        security: bearer,
        parameters: id,
        requestBody: body({ $ref: '#/components/schemas/Permissions' }),
        responses: withErrors({
          200: jsonResponse('Дозволи оновлено')
        })
      }
    },

    '/api/projects': {
      get: {
        tags: ['Projects'],
        summary: 'Список проєктів із пошуком, фільтрацією та пагінацією',
        security: bearer,
        parameters: [
          { in: 'query', name: 'page', schema: { type: 'integer', minimum: 1 } },
          { in: 'query', name: 'limit', schema: { type: 'integer', minimum: 1, maximum: 100 } },
          { in: 'query', name: 'search', schema: { type: 'string' } },
          { in: 'query', name: 'status', schema: { type: 'string', enum: ['ACTIVE', 'COMPLETED', 'ARCHIVED'] } }
        ],
        responses: withErrors({
          200: jsonResponse('Список проєктів')
        })
      },

      post: {
        tags: ['Projects'],
        summary: 'Створити проєкт',
        security: bearer,
        requestBody: body({ $ref: '#/components/schemas/Project' }),
        responses: withErrors({
          201: jsonResponse('Проєкт створено')
        })
      }
    },

    '/api/projects/{id}': {
      get: {
        tags: ['Projects'],
        summary: 'Отримати деталі проєкту',
        security: bearer,
        parameters: id,
        responses: withErrors({
          200: jsonResponse('Дані проєкту')
        })
      },

      put: {
        tags: ['Projects'],
        summary: 'Частково оновити проєкт',
        security: bearer,
        parameters: id,
        requestBody: body({ $ref: '#/components/schemas/ProjectUpdate' }),
        responses: withErrors({
          200: jsonResponse('Проєкт оновлено')
        })
      },

      delete: {
        tags: ['Projects'],
        summary: 'Видалити проєкт',
        security: bearer,
        parameters: id,
        responses: withErrors({
          200: jsonResponse('Проєкт видалено')
        })
      }
    },

    '/api/projects/{id}/members': {
      get: {
        tags: ['Projects'],
        summary: 'Отримати учасників проєкту',
        security: bearer,
        parameters: id,
        responses: withErrors({
          200: jsonResponse('Список учасників')
        })
      },

      post: {
        tags: ['Projects'],
        summary: 'Додати учасника до проєкту',
        security: bearer,
        parameters: id,
        requestBody: body({ $ref: '#/components/schemas/Member' }),
        responses: withErrors({
          201: jsonResponse('Учасника додано')
        })
      }
    },

    '/api/projects/{id}/members/{userId}': {
      delete: {
        tags: ['Projects'],
        summary: 'Видалити учасника проєкту',
        security: bearer,
        parameters: [
          ...id,
          {
            in: 'path',
            name: 'userId',
            required: true,
            schema: { type: 'integer', minimum: 1 }
          }
        ],
        responses: withErrors({
          200: jsonResponse('Учасника видалено')
        })
      }
    },

    '/api/projects/{id}/activity': {
      get: {
        tags: ['Projects'],
        summary: 'Журнал активності проєкту',
        security: bearer,
        parameters: id,
        responses: withErrors({
          200: jsonResponse('Події проєкту')
        })
      }
    },

    '/api/projects/{id}/statistics': {
      get: {
        tags: ['Projects'],
        summary: 'Статистика проєкту',
        security: bearer,
        parameters: id,
        responses: withErrors({
          200: jsonResponse('Статистика проєкту')
        })
      }
    },

    '/api/tasks': {
      get: {
        tags: ['Tasks'],
        summary: 'Пошук, фільтрація, сортування та пагінація завдань',
        security: bearer,
        parameters: [
          { in: 'query', name: 'page', schema: { type: 'integer', minimum: 1 } },
          { in: 'query', name: 'limit', schema: { type: 'integer', minimum: 1, maximum: 100 } },
          { in: 'query', name: 'search', schema: { type: 'string' } },
          { in: 'query', name: 'projectId', schema: { type: 'integer' } },
          { in: 'query', name: 'status', schema: { type: 'string', enum: ['TODO', 'IN_PROGRESS', 'REVIEW', 'DONE'] } },
          { in: 'query', name: 'priority', schema: { type: 'string', enum: ['LOW', 'MEDIUM', 'HIGH', 'URGENT'] } },
          { in: 'query', name: 'assigneeId', schema: { type: 'integer' } },
          { in: 'query', name: 'sortBy', schema: { type: 'string' } },
          { in: 'query', name: 'order', schema: { type: 'string', enum: ['asc', 'desc'] } }
        ],
        responses: withErrors({
          200: jsonResponse('Список завдань і пагінація')
        })
      },

      post: {
        tags: ['Tasks'],
        summary: 'Створити завдання',
        security: bearer,
        requestBody: body({ $ref: '#/components/schemas/Task' }),
        responses: withErrors({
          201: jsonResponse('Завдання створено')
        })
      }
    },

    '/api/tasks/{id}': {
      get: {
        tags: ['Tasks'],
        summary: 'Отримати деталі завдання',
        security: bearer,
        parameters: id,
        responses: withErrors({
          200: jsonResponse('Дані завдання')
        })
      },

      put: {
        tags: ['Tasks'],
        summary: 'Оновити завдання',
        security: bearer,
        parameters: id,
        requestBody: body({ $ref: '#/components/schemas/TaskUpdate' }),
        responses: withErrors({
          200: jsonResponse('Завдання оновлено')
        })
      },

      delete: {
        tags: ['Tasks'],
        summary: 'Видалити завдання',
        security: bearer,
        parameters: id,
        responses: withErrors({
          200: jsonResponse('Завдання видалено')
        })
      }
    },

    '/api/tasks/{id}/comments': {
      get: {
        tags: ['Comments'],
        summary: 'Список коментарів із пагінацією',
        security: bearer,
        parameters: id,
        responses: withErrors({
          200: jsonResponse('Список коментарів')
        })
      },

      post: {
        tags: ['Comments'],
        summary: 'Додати коментар до завдання',
        security: bearer,
        parameters: id,
        requestBody: body({ $ref: '#/components/schemas/Comment' }),
        responses: withErrors({
          201: jsonResponse('Коментар створено')
        })
      }
    },

    '/api/comments/{id}': {
      put: {
        tags: ['Comments'],
        summary: 'Редагувати власний коментар',
        security: bearer,
        parameters: id,
        requestBody: body({ $ref: '#/components/schemas/Comment' }),
        responses: withErrors({
          200: jsonResponse('Коментар оновлено')
        })
      },

      delete: {
        tags: ['Comments'],
        summary: 'Видалити власний коментар',
        security: bearer,
        parameters: id,
        responses: withErrors({
          200: jsonResponse('Коментар видалено')
        })
      }
    },

    '/api/tasks/{id}/attachments': {
      get: {
        tags: ['Attachments'],
        summary: 'Список вкладень завдання',
        security: bearer,
        parameters: id,
        responses: withErrors({
          200: jsonResponse('Список вкладень')
        })
      },

      post: {
        tags: ['Attachments'],
        summary: 'Завантажити один файл',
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
        responses: withErrors({
          201: jsonResponse('Файл завантажено'),
          413: responseRef('TooLarge')
        })
      }
    },

    '/api/tasks/{id}/attachments/batch': {
      post: {
        tags: ['Attachments'],
        summary: 'Одночасно завантажити декілька файлів',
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
        responses: withErrors({
          201: jsonResponse('Файли завантажено'),
          413: responseRef('TooLarge')
        })
      }
    },

    '/api/attachments/{id}': {
      put: {
        tags: ['Attachments'],
        summary: 'Замінити вкладення новим файлом',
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
        responses: withErrors({
          200: jsonResponse('Файл замінено'),
          413: responseRef('TooLarge')
        })
      },

      delete: {
        tags: ['Attachments'],
        summary: 'Видалити вкладення',
        security: bearer,
        parameters: id,
        responses: withErrors({
          200: jsonResponse('Файл видалено')
        })
      }
    },

    '/api/attachments/{id}/download': {
      get: {
        tags: ['Attachments'],
        summary: 'Завантажити вкладення',
        security: bearer,
        parameters: id,
        responses: withErrors({
          200: {
            description: 'Бінарний файл',
            content: {
              'application/octet-stream': {
                schema: { type: 'string', format: 'binary' }
              }
            }
          }
        })
      }
    }
  }
};

export default openapi;
