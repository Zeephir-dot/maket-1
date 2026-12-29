# LinguaBot

Telegram-бот с Mini App для изучения английского языка (RU → EN). MVP: уроки с упражнениями и сохранение прогресса.

## Возможности

- Курс из 2 разделов и 6 уроков (30 упражнений): выбор ответа, перевод, сборка предложения из слов
- Мини-приложение прямо в Telegram: карта уроков, плеер упражнений, экран прогресса
- Проверка ответов на сервере — правильные ответы не отправляются в клиент
- Прогресс пользователя хранится в JSON-файле
- Подпись `initData` Telegram Web App проверяется по `BOT_TOKEN`

## Стек

Node.js 20+, [grammY](https://grammy.dev/), ванильный JS без сборки, тесты на `node:test`.

## Запуск

```bash
cd linguabot
npm install
export BOT_TOKEN="токен_от_BotFather"
export APP_URL="https://your-domain.example"   # публичный HTTPS-адрес сервиса
npm start
```

Локально можно через файл `.env` (см. `.env.example`):

```bash
node --env-file=.env src/index.js
```

Бот работает на long polling, отдельный webhook не нужен. Мини-приложение доступно по `APP_URL` (или корню сервера).

Тесты:

```bash
npm test
```

## Деплой

1. Разместите сервис на любом Node-хостинге с HTTPS (VPS, Render, Railway, свой сервер). Mini App в Telegram работает только по HTTPS.
2. Задайте переменные окружения: `BOT_TOKEN`, `APP_URL`, `PORT`, `DATA_FILE` (файл с прогрессом должен лежать на постоянном диске).
3. В @BotFather: `/mybot` → Bot Settings → Menu Button → укажите `APP_URL`. Кнопка «Открыть приложение» также добавлена в команду `/start`.

## Структура

- `src/index.js` — точка входа: запуск сервера и бота
- `src/server.js` — HTTP-сервер: раздача Mini App и API
- `src/bot.js` — команды бота
- `src/checker.js` — проверка ответов пользователей
- `src/course.js`, `src/content/en.js` — содержание курса
- `src/storage.js` — хранилище прогресса (JSON-файл / память для тестов)
- `src/telegram.js` — проверка подписи initData
- `public/` — Mini App (HTML/CSS/JS)
- `test/` — тесты

## API

Все `/api/*` требуют заголовок `x-telegram-init-data` (в production) или `x-user-id` (dev-режим).

- `GET /api/course` — юниты и уроки курса
- `GET /api/me` — прогресс текущего пользователя
- `GET /api/lesson/:id` — упражнения урока без ответов
- `POST /api/answer` — проверка ответа `{ lessonId, exerciseId, response }`
- `POST /api/lesson/:id/complete` — сохранить результат `{ score }`; урок засчитывается при результате не ниже 60%
