# Локальный запуск проекта

Инструкция по запуску инфраструктуры и микросервисов `account` и `auth` для локальной разработки.

## Состав локального окружения

| Сервис | Контейнер / тип | Адрес / URL | Назначение |
| --- | --- | --- | --- |
| PostgreSQL | `book-db-postgres` (Docker) | `localhost:5432` (БД `books`) | Основная база данных сервиса `account` |
| Valkey | `book-valkey` (Docker) | `localhost:6379` | Redis-совместимый кэш |
| Redis Commander | `book-redis-commander` (Docker) | `http://localhost:29094` | Веб-интерфейс для просмотра Valkey |
| `account` | Node.js / NestJS | `http://localhost:9000/api/account` | Swagger UI: `http://localhost:9000/api/account/docs` |
| `auth` | Node.js / NestJS | `http://localhost:9001/api/auth` | Swagger UI: `http://localhost:9001/api/auth/docs` |

## Первоначальная настройка

Требования: Docker (с Docker Compose v2), Node.js и `pnpm`.

1. Создайте `.env` из `.env.example` в каждой папке, если их ещё нет:

```bash
cp local_env/.env.example local_env/.env
cp account/.env.example account/.env
cp auth/.env.example auth/.env
```

2. Установите зависимости для обоих сервисов (из корня репозитория):

```bash
pnpm --dir account install
pnpm --dir auth install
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

> **Внимание:** флаг `-v` удаляет volume `valkey_data` (данные Valkey). Данные PostgreSQL хранятся на диске в `local_env/volumes/postgres` и через `down -v` не удаляются.

## Запуск микросервисов

Рекомендуемый вариант — запускать каждый сервис в отдельном терминале из корня репозитория (после поднятия Docker-инфраструктуры):

```bash
# Терминал 1
pnpm --dir account run start:dev

# Терминал 2
pnpm --dir auth run start:dev
```

Запуск инфраструктуры и обоих микросервисов одной командой из корня репозитория:

```bash
docker compose -f local_env/docker-compose.yaml up -d && (pnpm --dir account run start:dev & pnpm --dir auth run start:dev & wait)
```

> `Ctrl+C` остановит оба Node.js-процесса. Контейнеры Docker при этом останутся работать в фоне — остановить их можно командой `docker compose -f local_env/docker-compose.yaml down`.

## Миграции БД (`account`)

Все команды выполняются из корня репозитория:

```bash
# Сгенерировать новую миграцию по изменениям в entity (например, AddIndexForFieldLogin)
pnpm --dir account run migration:generate AddIndexForFieldLogin

# Применить неприменённые миграции
pnpm --dir account run migration:run

# Откатить последнюю миграцию
pnpm --dir account run migration:revert
```

> В отличие от примера в книге, имя миграции передаётся **позиционным аргументом**, а не через `--name=...`. Файлы миграций подхватываются автоматически по маске `dist/module/database/migrations/*.js`, поэтому вручную добавлять их в `migrations/index.ts` не нужно.
>
> По умолчанию `DB_MIGRATIONS_RUN=false`: миграции **не** накатываются автоматически при старте сервиса `account`, их нужно запускать явно командой `pnpm --dir account run migration:run`.

## Проверка и тестирование

```bash
# Юнит-тесты
pnpm --dir account run test
pnpm --dir auth run test

# Линтер
pnpm --dir account run lint
pnpm --dir auth run lint
```

Для ручной проверки эндпоинтов в репозитории есть коллекция Bruno в папке `bruno_collection/`.
