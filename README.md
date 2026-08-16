# HW-05 — Docker + PostgreSQL

## Опис

Мінімальний Express-сервіс, запакований у Docker з використанням multi-stage build.

Проєкт складається з двох контейнерів:

- `api` — Node.js + Express;
- `postgres` — PostgreSQL 17.

API має такі endpoint-и:

- `GET /health` — перевірка доступності сервісу;
- `GET /api/users/:id` — отримання користувача.

## Структура

```text
.
├── Dockerfile
├── .dockerignore
├── .gitignore
├── docker-compose.yml
├── docker-compose.override.yml
├── package.json
├── package-lock.json
└── src/
    └── server.js

## Запуск

Для запуску всього стеку достатньо однієї команди:

docker compose up -d

Перевірити стан контейнерів:

docker compose ps

Перевірити API:

curl http://localhost:3000/health

Очікувана відповідь:

ok

Зупинити стек:

docker compose down

Для збереження даних PostgreSQL не використовуйте docker compose down -v, оскільки -v видаляє named volume.

Production / CI режим

Базовий docker-compose.yml не використовує bind mount локального src.

Перевірка:

docker compose -f docker-compose.yml config | grep -c 'source: ./src'

Результат:

0

Тому базовий Compose може використовуватися в CI.

Development режим

docker-compose.override.yml використовується для development.

Він:

монтує ./src у /app/src;
запускає npm run dev;
використовує node --watch для hot reload.

## Запуск:

docker compose up -d

Після зміни файлів у src/ Node.js автоматично перезапускає сервер.

Multi-stage build

Dockerfile складається з двох стадій: builder та runner.

Builder

Builder встановлює всі залежності:

RUN npm ci

та містить вихідний код застосунку.

Runner

Фінальний image встановлює тільки production dependencies:

RUN npm ci --omit=dev

Після цього з builder копіюється тільки необхідний код:

COPY --from=builder /app/src ./src

Таким чином dev-залежності та зайві файли не потрапляють у фінальний image.

Кешування Docker layers

package.json та package-lock.json копіюються до копіювання решти коду:

COPY package*.json ./
RUN npm ci
COPY . .

Тому зміна файлів у src/ не повинна призводити до повторного встановлення npm-залежностей.

Non-root

Фінальний контейнер запускається від непривілейованого користувача:

USER node

Перевірка:

docker run --rm hw5-api:latest id -u

Результат:

1000

UID 1000 відрізняється від root UID 0.

HEALTHCHECK

Dockerfile містить healthcheck, який перевіряє endpoint:

GET /health

Конфігурація:

HEALTHCHECK --interval=10s --timeout=3s --start-period=5s --retries=3

Перевірити стан:

docker compose ps

API повинен мати статус:

healthy
PostgreSQL

PostgreSQL запускається з офіційного образу:

postgres:17

Для збереження даних використовується named volume:

volumes:
  - postgres_data:/var/lib/postgresql/data

API чекає готовності PostgreSQL через:

depends_on:
  postgres:
    condition: service_healthy

PostgreSQL має власний healthcheck:

pg_isready -U app -d app
Перевірка persistence

Для перевірки persistence була створена тестова таблиця:

CREATE TABLE docker_test (
    id SERIAL PRIMARY KEY,
    message TEXT
);

У таблицю було додано запис:

Docker persistence works

Після цього було виконано:

docker compose down

без параметра -v.

Після повторного запуску:

docker compose up -d

таблиця та запис залишилися доступними:

SELECT * FROM docker_test;

Результат:

 id |         message
----+--------------------------
  1 | Docker persistence works

Це підтверджує, що дані PostgreSQL зберігаються у named volume та переживають видалення контейнера.

.dockerignore

.dockerignore виключає з Docker build context непотрібні файли та директорії, зокрема:

node_modules
.git
Dockerfile
*.md
.env

Це зменшує build context та не дозволяє зайвим файлам потрапляти до Docker build.

Розмір Docker images

Для порівняння був зібраний multi-stage image та окремий single-stage image.

Перевірка:

docker images hw5-api
Multi-stage
hw5-api:latest
DISK USAGE: 338 MB
CONTENT SIZE: 81.8 MB
Single-stage
hw5-api:single
DISK USAGE: 338 MB
CONTENT SIZE: 81.8 MB

У цьому мінімальному сервісі розмір двох образів виявився однаковим, оскільки основну частину займає базовий node:22-slim, а проєкт не має великих dev/build-залежностей. Multi-stage build при цьому гарантує, що dev-залежності та build-артефакти не потрапляють у фінальний production image.

Основні перевірки
Multi-stage
grep -c '^FROM' Dockerfile

Результат:

2
Production dependencies
grep -n 'npm ci' Dockerfile

Результат містить:

RUN npm ci
RUN npm ci --omit=dev
Cache layers
grep -n 'COPY' Dockerfile

COPY package*.json ./ знаходиться перед COPY . ..

Non-root
docker run --rm hw5-api:latest id -u

Результат:

1000
Healthcheck
docker compose ps

API має статус:

healthy
API
curl http://localhost:3000/health

Результат:

ok
PostgreSQL persistence

Дані залишилися доступними після:

docker compose down
docker compose up -d

без використання -v.