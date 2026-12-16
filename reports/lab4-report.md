# Звіт з лабораторної роботи № 4

## Тема роботи: Розробка клієнтської частини вебзастосунку з використанням React

Здобувач освіти: Ярута Анна Сергіївна  
Група: ІПЗ-42  
GitHub репозиторій: https://github.com/Aaruta150/4k_royko

## Реалізований функціонал

У межах лабораторної роботи продовжено розробку системи TaskFlow — вебзастосунку для керування проєктами та завданнями. Основну увагу приділено створенню клієнтської частини з використанням React, TypeScript і сучасних інструментів розробки інтерфейсів.

Для реалізації використано React 19, TypeScript 6, Vite 8, Tailwind CSS 4, React Router 8 та Axios. Додатково налаштовано ESLint і Prettier для перевірки та форматування коду.

Реалізовано такі можливості:

- **Налаштування середовища розробки.** Створено клієнтський проєкт на основі React і Vite з використанням TypeScript. Налаштовано необхідні залежності та команди для запуску, перевірки й збирання застосунку.
- **Інтеграція Tailwind CSS.** Підключено Tailwind CSS 4 через Vite-плагін та налаштовано власну тему з використанням директиви `@theme`.
- **Перевірка якості коду.** Налаштовано ESLint для статичного аналізу коду та Prettier для автоматичного форматування.
- **Структура проєкту.** Організовано файлову структуру з окремими каталогами для компонентів, сторінок, сервісів, типів, утиліт, констант і хуків.
- **Адаптивний інтерфейс.** Реалізовано компонування сторінок із використанням адаптивних класів Tailwind CSS для коректного відображення на різних розмірах екранів.
- **Повторно використовувані компоненти.** Створено універсальні компоненти Button, Input, Card і Badge з підтримкою налаштування стилів та властивостей.
- **Компонент завантаження.** Реалізовано Loading для відображення індикатора завантаження під час виконання операцій.
- **Компоненти загального макета.** Створено Header, Footer і Layout для забезпечення єдиної структури сторінок застосунку.
- **Маршрутизація.** Підключено React Router та налаштовано переходи між сторінками Home, About і NotFound.
- **Головна сторінка.** Створено головну сторінку TaskFlow з описом системи, основними можливостями та навігацією.
- **Сторінка About.** Реалізовано сторінку з інформацією про проєкт і використані технології.
- **Обробка невідомих маршрутів.** Додано сторінку NotFound для відображення повідомлення про помилку 404.
- **Змінні середовища.** Створено файли `.env` і `.env.example` для зберігання конфігураційних параметрів, зокрема адреси API та назви застосунку.
- **Типізація API.** Створено TypeScript-інтерфейси для типізації відповідей сервера, помилок і пагінованих даних.
- **Інтеграція Axios.** Налаштовано централізований екземпляр Axios із базовою адресою API та заголовками запитів.
- **HTTP-перехоплювачі.** Реалізовано request interceptor для додавання access-токена до запитів і response interceptor для обробки помилок авторизації.
- **Централізована обробка помилок.** Створено компонент ErrorBoundary для перехоплення помилок під час рендерингу React-компонентів.
- **Абсолютні шляхи імпорту.** Налаштовано псевдонім `@/` для спрощення імпорту модулів із каталогу `src`.
- **Форматування даних.** Створено утиліти formatDate і formatPrice для форматування дат та грошових значень відповідно до української локалі.
- **Темна тема.** Реалізовано перемикання між світлою та темною темами із застосуванням власного CSS-варіанта Tailwind.
- **Збереження налаштувань теми.** Реалізовано хук useTheme, який зберігає вибрану тему в localStorage та враховує системні налаштування користувача під час першого запуску.

## Ключові фрагменти коду

У проєкті реалізовано декілька основних механізмів, які забезпечують структуру клієнтського застосунку, повторне використання компонентів, взаємодію з API та керування інтерфейсом.

1. **Універсальний компонент Button.** Компонент підтримує різні варіанти оформлення, розміри та стан завантаження. Завдяки використанню типів React забезпечується підтримка стандартних властивостей HTML-кнопки.

2. **Налаштування маршрутизації.** React Router використовується для організації переходів між сторінками та відображення спільного макета застосунку.

3. **Інтеграція Axios.** Створено централізований екземпляр HTTP-клієнта з налаштуванням базової адреси сервера та автоматичним додаванням токена авторизації.

4. **Обробка помилок.** ErrorBoundary перехоплює помилки під час рендерингу компонентів і відображає користувачу окремий інтерфейс із можливістю перезавантаження сторінки.

5. **Керування темою.** Хук useTheme забезпечує перемикання між світлою та темною темами, синхронізує CSS-клас документа та зберігає вибір користувача.

6. **Форматування даних.** Допоміжні функції використовують Intl.DateTimeFormat та Intl.NumberFormat для локалізованого відображення дат і цін.

### Лістинг 1 – Універсальний компонент Button.

```tsx
import type { ComponentProps } from 'react'

interface ButtonProps extends ComponentProps<'button'> {
  variant?: 'primary' | 'secondary' | 'danger'
  size?: 'sm' | 'md' | 'lg'
  isLoading?: boolean
}

const variantClasses = {
  primary: 'bg-blue-600 hover:bg-blue-700 text-white',
  secondary:
    'bg-gray-200 hover:bg-gray-300 text-gray-800 dark:bg-gray-700 dark:hover:bg-gray-600 dark:text-gray-100',
  danger: 'bg-red-600 hover:bg-red-700 text-white',
}

const sizeClasses = {
  sm: 'px-3 py-1.5 text-sm',
  md: 'px-4 py-2',
  lg: 'px-6 py-3 text-lg',
}

export default function Button({
  variant = 'primary',
  size = 'md',
  isLoading = false,
  className = '',
  disabled,
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      className={`rounded-lg font-medium transition-colors duration-200 disabled:cursor-not-allowed disabled:opacity-50 ${variantClasses[variant]} ${sizeClasses[size]} ${className}`}
      disabled={isLoading || disabled}
      {...props}
    >
      {isLoading ? 'Завантаження...' : children}
    </button>
  )
}
```

### Лістинг 2 – Налаштування маршрутизації застосунку.

```tsx
import { BrowserRouter, Routes, Route } from 'react-router'
import Layout from '@/components/layout/Layout'
import Home from '@/pages/Home'
import About from '@/pages/About'
import NotFound from '@/pages/NotFound'

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<Home />} />
          <Route path="/about" element={<About />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}

export default App
```

### Лістинг 3 – Налаштування Axios та HTTP-перехоплювачів.

```ts
import axios from 'axios'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? 'http://localhost:3000/api',
  headers: {
    'Content-Type': 'application/json',
  },
})

api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('accessToken')

    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }

    return config
  },
  (error) => Promise.reject(error),
)

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('accessToken')

      if (window.location.pathname !== '/login') {
        window.location.href = '/login'
      }
    }

    return Promise.reject(error)
  },
)

export default api
```

### Лістинг 4 – Хук керування темою.

```ts
import { useEffect, useState } from 'react'

type Theme = 'light' | 'dark'

function getInitialTheme(): Theme {
  const savedTheme = localStorage.getItem('theme')

  if (savedTheme === 'light' || savedTheme === 'dark') {
    return savedTheme
  }

  return window.matchMedia('(prefers-color-scheme: dark)').matches
    ? 'dark'
    : 'light'
}

export function useTheme() {
  const [theme, setTheme] = useState<Theme>(getInitialTheme)

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark')
    localStorage.setItem('theme', theme)
  }, [theme])

  const toggleTheme = () => {
    setTheme((currentTheme) => (currentTheme === 'light' ? 'dark' : 'light'))
  }

  return { theme, toggleTheme }
}
```

### Лістинг 5 – Обробка помилок React-компонентів.

```tsx
import { Component, type ErrorInfo, type ReactNode } from 'react'

interface ErrorBoundaryProps {
  children: ReactNode
}

interface ErrorBoundaryState {
  hasError: boolean
}

export default class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = {
    hasError: false,
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true }
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Application error:', error, errorInfo)
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="flex min-h-screen items-center justify-center bg-gray-50 px-4 dark:bg-gray-950">
          <div className="max-w-md text-center">
            <h1 className="mb-3 text-3xl font-bold text-gray-900 dark:text-white">
              Щось пішло не так
            </h1>
            <p className="mb-6 text-gray-600 dark:text-gray-300">
              Сталася непередбачена помилка. Спробуйте перезавантажити сторінку.
            </p>
            <button
              onClick={() => window.location.reload()}
              className="rounded-lg bg-blue-600 px-5 py-2.5 font-medium text-white transition hover:bg-blue-700"
            >
              Перезавантажити
            </button>
          </div>
        </main>
      )
    }

    return this.props.children
  }
}
```

### Лістинг 6 – Функції форматування даних.

```ts
export function formatDate(
  value: string | Date,
  options?: Intl.DateTimeFormatOptions,
): string {
  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return '—'
  }

  return new Intl.DateTimeFormat('uk-UA', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    ...options,
  }).format(date)
}

export function formatPrice(value: number): string {
  return new Intl.NumberFormat('uk-UA', {
    style: 'currency',
    currency: 'UAH',
    maximumFractionDigits: 2,
  }).format(value)
}
```

## Скріншоти

1. Структура клієнтського проєкту TaskFlow.

![alt text](screenshots/l4-1.png)

2. Головна сторінка застосунку.

![alt text](screenshots/l4-2.png)

3. Сторінка About та інформація про використані технології.

![alt text](screenshots/l4-3.png)

4. Адаптивне відображення інтерфейсу.

![alt text](screenshots/l4-4.png)

5. Робота навігації та сторінки NotFound.

![alt text](screenshots/l4-5.png)

6. Повторно використовувані компоненти інтерфейсу.

![alt text](screenshots/l4-6.png)

7. Перемикання між світлою та темною темами.

![alt text](screenshots/l4-7.png)

8. Налаштування Axios та інтеграція з API.

![alt text](screenshots/l4-8.png)

9. Результати перевірки коду за допомогою ESLint та Prettier.

![alt text](screenshots/l4-9.png)

10. Результат успішного збирання проєкту.

![alt text](screenshots/l4-10.png)

## Висновки

У ході виконання лабораторної роботи було розроблено клієнтську частину системи TaskFlow з використанням React, TypeScript і Vite. Було налаштовано середовище розробки, встановлено необхідні залежності та організовано структуру проєкту відповідно до призначення окремих модулів.

За допомогою Tailwind CSS реалізовано адаптивний інтерфейс, створено повторно використовувані компоненти та спільний макет сторінок. Підключено React Router, налаштовано маршрутизацію між головною сторінкою, сторінкою з інформацією про проєкт і сторінкою обробки невідомих маршрутів.

Для взаємодії із серверною частиною підготовлено централізований HTTP-клієнт Axios, реалізовано перехоплювачі запитів і відповідей, а також створено типи для опису структури API-відповідей. Додатково реалізовано ErrorBoundary для обробки помилок React-компонентів.

Окрему увагу приділено зручності використання застосунку. Реалізовано перемикання між світлою та темною темами зі збереженням вибору користувача, додано компонент завантаження та допоміжні функції для форматування дат і грошових значень.

Для підтримки якості програмного коду налаштовано ESLint і Prettier, а також абсолютні шляхи імпорту модулів. Під час перевірки проєкту команди lint, format і build виконувалися успішно, що підтверджує коректність налаштування середовища та відсутність виявлених помилок перевірки коду і збирання.

Таким чином, поставлену мету лабораторної роботи досягнуто: створено структуровану клієнтську частину TaskFlow із маршрутизацією, повторно використовуваними компонентами, адаптивним інтерфейсом, підтримкою тем оформлення та базовими засобами взаємодії з REST API.

**Самооцінка:** 5.

**Обґрунтування:** Реалізовано основні вимоги лабораторної роботи, зокрема налаштовано сучасне середовище розробки, створено адаптивний інтерфейс, повторно використовувані компоненти, маршрутизацію, інтеграцію Axios, типізацію API, обробку помилок і темну тему. Додатково налаштовано інструменти перевірки та форматування коду. Працездатність проєкту перевірено за допомогою ESLint, Prettier і production-збирання.
