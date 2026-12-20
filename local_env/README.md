# Локальный запуск проекта

Инструкция по запуску инфраструктуры и микросервисов `account`, `auth` и `transaction` для локальной разработки.

## Состав локального окружения

| Сервис | Контейнер / тип | Адрес / URL | Назначение |
| --- | --- | --- | --- |
| PostgreSQL | `book-dbs` (Docker) | `localhost:5432` (БД `books`, `transaction-db`) | Базы данных сервисов `account` (`books`) и `transaction` (`transaction-db`) |
| Valkey | `book-valkey` (Docker) | `localhost:6379` | Redis-совместимый кэш |
| Redis Commander | `book-redis-commander` (Docker) | `http://localhost:29094` | Веб-интерфейс для просмотра Valkey |
| Kafka | `book-kafka` (Docker, KRaft) | `localhost:29092` | Брокер сообщений для паттерна Saga |
| Kafka UI | `book-kafka-ui` (Docker) | `http://localhost:29093` | Веб-интерфейс для просмотра топиков и сообщений Kafka |
| `account` | Node.js / NestJS (`NodeAdapter`) | `http://localhost:9000/api/account` | Swagger UI: `/api/account/docs`, пробы: `/health`, `/ready` |
| `auth` | Node.js / NestJS (`NodeAdapter`) | `http://localhost:9001/api/auth` | Swagger UI: `/api/auth/docs`, пробы: `/health`, `/ready` |
| `transaction` | Node.js / NestJS (`NodeAdapter`) | `http://localhost:9002/api/transaction` | Swagger UI: `/api/transaction/docs`, пробы: `/health`, `/ready` |

## Первоначальная настройка

Требования: Docker (с Docker Compose v2), Node.js и `pnpm`.

1. Создайте `.env` из `.env.example` в каждой папке, если их ещё нет:

```bash
cp local_env/.env.example local_env/.env
cp account/.env.example account/.env
cp auth/.env.example auth/.env
cp transaction/.env.example transaction/.env
```

2. Установите зависимости и соберите общий пакет `@project-n/shared` (из корня репозитория):

```bash
pnpm install
pnpm run build:shared
```

## Запуск инфраструктуры (Docker Compose)

Из корня репозитория:

```bash
docker compose -f local_env/docker-compose.yaml up -d
```

Или из папки `local_env/`:

```bash
cd local_env && docker compose up -d
```

Compose v2 автоматически подставляет переменные (в том числе `${REDIS_PASSWORD}`) из `local_env/.env`.

Полезные команды управления контейнерами (из корня репозитория):

```bash
# Статус контейнеров и healthcheck
docker compose -f local_env/docker-compose.yaml ps

# Логи всех контейнеров в реальном времени
docker compose -f local_env/docker-compose.yaml logs -f

# Остановка и удаление контейнеров
docker compose -f local_env/docker-compose.yaml down

# Остановка и удаление вместе с именованными volume
docker compose -f local_env/docker-compose.yaml down -v
```

> **Внимание:** флаг `-v` удаляет именованные volume `valkey_data` (данные Valkey) и `kafka_data` (данные Kafka). Данные PostgreSQL хранятся на диске в `local_env/volumes/postgres` и через `down -v` не удаляются.
>
> Скрипт `local_env/sql/init.sql` (создающий БД `transaction-db` и `books`) выполняется автоматически только при инициализации **пустого** volume PostgreSQL. Если `local_env/volumes/postgres` уже существовал ранее, создайте `transaction-db` вручную:
>
> ```bash
> docker exec book-dbs psql -U postgres -c 'CREATE DATABASE "transaction-db";'
> ```

## Запуск микросервисов

Рекомендуемый вариант — запускать каждый сервис в отдельном терминале из корня репозитория (после поднятия Docker-инфраструктуры):

```bash
# Терминал 1
pnpm --dir account run start:dev

# Терминал 2
pnpm --dir auth run start:dev

# Терминал 3
pnpm --dir transaction run start:dev
```

Запуск инфраструктуры и всех микросервисов одной командой из корня репозитория:

```bash
docker compose -f local_env/docker-compose.yaml up -d && (pnpm --dir account run start:dev & pnpm --dir auth run start:dev & pnpm --dir transaction run start:dev & wait)
```

> `Ctrl+C` остановит все Node.js-процессы. Контейнеры Docker при этом останутся работать в фоне — остановить их можно командой `docker compose -f local_env/docker-compose.yaml down`.

## Миграции БД (`account` и `transaction`, Drizzle ORM)

Все команды выполняются из корня репозитория:

```bash
# Сгенерировать новую SQL-миграцию по изменениям в src/module/database/schema.ts
pnpm --dir account run db:generate --name=add_something
pnpm --dir transaction run db:generate --name=add_something

# Применить неприменённые миграции сразу в оба сервиса
pnpm run db:migrate

# Или по отдельности
pnpm --dir account run db:migrate
pnpm --dir transaction run db:migrate

# Открыть Drizzle Studio
pnpm --dir account run db:studio
```

> Схема описывается в `src/module/database/schema.ts`, а миграции генерируются как чистые SQL-файлы в `drizzle/<timestamp>_<name>/migration.sql` (без `nest build` и без автоматического запуска при старте приложения).

## Пробы здоровья, rate limiting, resilience и логи

- **HTTP-адаптер:** все 3 сервиса работают на `NodeAdapter` (`@nestjs/platform-node`) с `trustProxy: 'loopback'`, `keepAliveTimeout = 65_000`, `headersTimeout = 66_000` и dual-stack привязкой ко всем интерфейсам (IPv4/IPv6).
- **Health/Readiness (`@nestjs/terminus`):** вынесены из глобального префикса `/api/*`, помечены `@Public()` и `@SkipThrottle()`, исключены из трассировки Observe:
  - `GET /health` — liveness (без проверок зависимостей, всегда `200 {"status":"ok"}`);
  - `GET /ready` — readiness (`account`: PostgreSQL + Valkey, `auth`: Valkey, `transaction`: PostgreSQL). При `SIGTERM` возвращает `503` в течение `gracefulShutdownTimeoutMs` (1 с), затем процесс завершается.
- **Rate limiting (`@nestjs/throttler`):** общий лимит задаётся через `THROTTLE_TTL_MS` (по умолчанию `60000`) и `THROTTLE_LIMIT` (по умолчанию `100`). Трекер учитывает авторизованного пользователя (`user:<id>` / `internal:<service>`) или IP. Для `POST /api/auth/login` установлен усиленный лимит — `10` запросов в минуту.
- **Resilience (`@nestjs/resilience`):** вызовы `auth` → `account` обёрнуты в политику `account` (`timeout: '3s'`, `retry: 2` с backoff только для сетевых/5xx/429 ошибок, `circuitBreaker`: 50% при минимуме 5 вызовов, `openDuration: '15s'`).
- **Логи:** `ConsoleLogger` в однострочном JSON-формате с маскированием чувствительных полей (`password`, `passwordHash`, `passwordSalt`, `authorization`, `x-internal-api-key`, `refreshToken`, `accessToken`).

## Проверка и тестирование

Из корня репозитория (через `pnpm`-workspace):

```bash
# Сборка (@project-n/shared + все микросервисы)
pnpm run build

# Юнит-тесты во всех сервисах
pnpm run test

# Линтер во всех сервисах
pnpm run lint
```

Для ручной проверки эндпоинтов в репозитории есть коллекция Bruno в папке `bruno_collection/`.
