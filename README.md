# project-n

[Русская версия](README.ru.md)

A NestJS 12 ESM monorepo with three microservices (`account`, `auth`, `transaction`) and a shared workspace package (`@project-n/shared`), running on `NodeAdapter`, Drizzle ORM (PostgreSQL), Valkey, Kafka (KRaft), and `@nestjs/authentication` / `@nestjs/authorization`.

## Local Services & URLs

| Service | Type / Container | URL / Address | Notes |
| --- | --- | --- | --- |
| PostgreSQL | `book-dbs` (Docker) | `localhost:5432` | Databases: `books` (`account`) and `transaction-db` (`transaction`) |
| Valkey | `book-valkey` (Docker) | `localhost:6379` | Redis-compatible cache & refresh token store |
| Redis Commander | `book-redis-commander` (Docker) | `http://localhost:29094` | Web UI for Valkey |
| Kafka | `book-kafka` (Docker, KRaft) | `localhost:29092` | Message broker for the Saga pattern |
| Kafka UI | `book-kafka-ui` (Docker) | `http://localhost:29093` | Web UI for Kafka topics & messages |
| `account` | Node.js / NestJS (`NodeAdapter`) | `http://localhost:9000/api/account` | Swagger: `/api/account/docs`, Probes: `/health`, `/ready` |
| `auth` | Node.js / NestJS (`NodeAdapter`) | `http://localhost:9001/api/auth` | Swagger: `/api/auth/docs`, Probes: `/health`, `/ready` |
| `transaction` | Node.js / NestJS (`NodeAdapter`) | `http://localhost:9002/api/transaction` | Swagger: `/api/transaction/docs`, Probes: `/health`, `/ready` |

## Prerequisites

- Docker (with Docker Compose v2)
- Node.js (22+ / 24+)
- `pnpm`

## Quick Start (Local Development)

1. **Create `.env` files** from `.env.example` (if they don't exist yet):

   ```bash
   cp local_env/.env.example local_env/.env
   cp account/.env.example account/.env
   cp auth/.env.example auth/.env
   cp transaction/.env.example transaction/.env
   ```

2. **Install dependencies and build `@project-n/shared`** (from the repository root):

   ```bash
   pnpm install
   pnpm run build:shared
   ```

3. **Start infrastructure (PostgreSQL, Valkey, Kafka, UIs)**:

   ```bash
   docker compose -f local_env/docker-compose.yaml up -d
   ```

   > **Note:** `local_env/sql/init.sql` (which creates `transaction-db` and `books`) only runs when `local_env/volumes/postgres` is empty. If that directory already existed before, create `transaction-db` manually:
   >
   > ```bash
   > docker exec book-dbs psql -U postgres -c 'CREATE DATABASE "transaction-db";'
   > ```

4. **Apply database migrations**:

   ```bash
   pnpm run db:migrate
   ```

5. **Start the microservices** — either in separate terminals:

   ```bash
   # Terminal 1
   pnpm --dir account run start:dev

   # Terminal 2
   pnpm --dir auth run start:dev

   # Terminal 3
   pnpm --dir transaction run start:dev
   ```

   Or start all three together in a single command:

   ```bash
   docker compose -f local_env/docker-compose.yaml up -d && (pnpm --dir account run start:dev & pnpm --dir auth run start:dev & pnpm --dir transaction run start:dev & wait)
   ```

   > `Ctrl+C` stops the Node.js processes; Docker containers keep running in the background.

## Useful Commands

```bash
# Build @project-n/shared and all three microservices
pnpm run build

# Run unit tests across all services
pnpm run test

# Lint all services
pnpm run lint

# Generate a new Drizzle SQL migration
pnpm --dir account run db:generate --name=add_something
pnpm --dir transaction run db:generate --name=add_something

# Apply pending migrations to both databases
pnpm run db:migrate

# Open Drizzle Studio
pnpm --dir account run db:studio
pnpm --dir transaction run db:studio

# Check / inspect Docker infrastructure
docker compose -f local_env/docker-compose.yaml ps
docker compose -f local_env/docker-compose.yaml logs -f

# Stop Docker containers (add -v to also remove named Valkey & Kafka volumes)
docker compose -f local_env/docker-compose.yaml down
```

## Docker Compose & Kubernetes

- **Full stack in Docker Compose**: the root [`docker-compose.yaml`](docker-compose.yaml) builds and runs `account`, `auth`, `transaction`, PostgreSQL, Valkey, and Kafka.
- **Kubernetes**: manifests (`Namespace`, `ConfigMap`, `Secret`, `PVC`, Drizzle migration `Job`s, `Deployment`/`Service`, `HPA`, `PDB`, `Ingress`) and a `k3d` quick-start guide live in [`k8s/README.md`](k8s/README.md).

  ```bash
  pnpm run docker:build
  pnpm run k8s:validate
  pnpm run k8s:apply
  pnpm run k8s:status
  ```

## API Collection & More Details

- Use the Bruno collection in [`bruno_collection/`](bruno_collection/) (includes Auth, Users, Transactions, and Health probes).
- See [`local_env/README.md`](local_env/README.md) for more details on health/readiness probes, rate limiting, resilience, structured JSON logging, and Docker volumes.
