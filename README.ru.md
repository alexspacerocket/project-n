# project-n

[English version](README.md)

Монорепозиторий на NestJS 12 (ESM) с тремя микросервисами (`account`, `auth`, `transaction`) и общим пакетом (`@project-n/shared`). Сервисы работают на `NodeAdapter`, Drizzle ORM (PostgreSQL), Valkey, Kafka (KRaft) и `@nestjs/authentication` / `@nestjs/authorization`.

## Локальные сервисы и адреса

| Сервис | Тип / контейнер | Адрес / URL | Назначение |
| --- | --- | --- | --- |
| PostgreSQL | `book-dbs` (Docker) | `localhost:5432` | БД `books` (`account`) и `transaction-db` (`transaction`) |
| Valkey | `book-valkey` (Docker) | `localhost:6379` | Redis-совместимый кэш и хранилище refresh-токенов |
| Redis Commander | `book-redis-commander` (Docker) | `http://localhost:29094` | Веб-интерфейс для просмотра Valkey |
| Kafka | `book-kafka` (Docker, KRaft) | `localhost:29092` | Брокер сообщений для паттерна Saga |
| Kafka UI | `book-kafka-ui` (Docker) | `http://localhost:29093` | Веб-интерфейс для топиков и сообщений Kafka |
| `account` | Node.js / NestJS (`NodeAdapter`) | `http://localhost:9000/api/account` | Swagger: `/api/account/docs`, пробы: `/health`, `/ready` |
| `auth` | Node.js / NestJS (`NodeAdapter`) | `http://localhost:9001/api/auth` | Swagger: `/api/auth/docs`, пробы: `/health`, `/ready` |
| `transaction` | Node.js / NestJS (`NodeAdapter`) | `http://localhost:9002/api/transaction` | Swagger: `/api/transaction/docs`, пробы: `/health`, `/ready` |

## Требования

- Docker (с Docker Compose v2)
- Node.js (22+ / 24+)
- `pnpm`

## Быстрый старт (локальный запуск)

1. **Создайте `.env` файлы** из `.env.example` (если их ещё нет):

   ```bash
   cp local_env/.env.example local_env/.env
   cp account/.env.example account/.env
   cp auth/.env.example auth/.env
   cp transaction/.env.example transaction/.env
   ```

2. **Установите зависимости и соберите `@project-n/shared`** (из корня репозитория):

   ```bash
   pnpm install
   pnpm run build:shared
   ```

3. **Запустите инфраструктуру (PostgreSQL, Valkey, Kafka, UI)**:

   ```bash
   docker compose -f local_env/docker-compose.yaml up -d
   ```

   > **Важно:** скрипт `local_env/sql/init.sql` (создающий БД `transaction-db` и `books`) выполняется только при инициализации **пустого** `local_env/volumes/postgres`. Если папка уже существовала ранее, создайте `transaction-db` вручную:
   >
   > ```bash
   > docker exec book-dbs psql -U postgres -c 'CREATE DATABASE "transaction-db";'
   > ```

4. **Примените миграции баз данных**:

   ```bash
   pnpm run db:migrate
   ```

5. **Запустите микросервисы** — в отдельных терминалах:

   ```bash
   # Терминал 1
   pnpm --dir account run start:dev

   # Терминал 2
   pnpm --dir auth run start:dev

   # Терминал 3
   pnpm --dir transaction run start:dev
   ```

   Или одной командой из корня репозитория:

   ```bash
   docker compose -f local_env/docker-compose.yaml up -d && (pnpm --dir account run start:dev & pnpm --dir auth run start:dev & pnpm --dir transaction run start:dev & wait)
   ```

   > `Ctrl+C` остановит Node.js-процессы; контейнеры Docker при этом продолжат работать в фоне.

## Полезные команды

```bash
# Сборка (@project-n/shared + все 3 микросервиса)
pnpm run build

# Запуск юнит-тестов во всех сервисах
pnpm run test

# Линтер во всех сервисах
pnpm run lint

# Сгенерировать новую SQL-миграцию Drizzle
pnpm --dir account run db:generate --name=add_something
pnpm --dir transaction run db:generate --name=add_something

# Применить миграции к обеим БД
pnpm run db:migrate

# Открыть Drizzle Studio
pnpm --dir account run db:studio
pnpm --dir transaction run db:studio

# Статус и логи Docker-контейнеров
docker compose -f local_env/docker-compose.yaml ps
docker compose -f local_env/docker-compose.yaml logs -f

# Остановить контейнеры (добавьте -v, чтобы также удалить именованные volume Valkey и Kafka)
docker compose -f local_env/docker-compose.yaml down
```

## Запуск в Docker Compose и Kubernetes

- **Весь стек в Docker Compose**: корневой [`docker-compose.yaml`](docker-compose.yaml) собирает и запускает `account`, `auth`, `transaction`, PostgreSQL, Valkey и Kafka.
- **Kubernetes**: манифесты (`Namespace`, `ConfigMap`, `Secret`, `PVC`, `Job` миграций Drizzle, `Deployment`/`Service`, `HPA`, `PDB`, `Ingress`) и инструкция по запуску в `k3d` находятся в [`k8s/README.md`](k8s/README.md).

  ```bash
  pnpm run docker:build
  pnpm run k8s:validate
  pnpm run k8s:apply
  pnpm run k8s:status
  ```

## Коллекция запросов и подробности

- Для ручной проверки эндпоинтов используйте коллекцию Bruno в папке [`bruno_collection/`](bruno_collection/) (Auth, Users, Transactions и пробы Health).
- Подробнее о пробах `/health` и `/ready`, rate limiting, resilience, структурированных JSON-логах и Docker-volume — в [`local_env/README.md`](local_env/README.md).
