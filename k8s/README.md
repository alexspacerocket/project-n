# Развёртывание и масштабирование в Kubernetes

Реализация раздела **«Масштабирование при помощи оркестратора Kubernetes»** (глава 5) для монорепозитория `project-n`, адаптированная под стек NestJS 12 (ESM), `NodeAdapter`, Drizzle ORM, Valkey, Apache Kafka (KRaft), `@nestjs/authentication` и `@nestjs/terminus`.

## Что реализовано относительно книги

В книге предлагается конвертировать `docker-compose.yaml` через `kompose` в набор `Deployment`/`Service` (по 1 реплике, с `hostPath` и переменными окружения прямо в манифестах). Для `project-n` эта часть выполнена в идиоматичном виде для Kubernetes:

| Возможность | Реализация |
| --- | --- |
| Изоляция | Отдельный `Namespace` `project-n` |
| Конфигурация и секреты | `ConfigMap` (`app-config`, `postgres-init-sql`) и `Secret` (`app-secrets`) вместо захардкоженных env |
| Постоянное хранилище | `PersistentVolumeClaim` (`postgres-data`, `valkey-data`, `kafka-data`) вместо `hostPath` |
| Миграции БД | Отдельные `batch/v1` `Job` (`account-migration`, `transaction-migration`), запускающие Drizzle-раннер `node dist/module/database/migrate.js` |
| Микросервисы | `Deployment` с 2 репликами, `RollingUpdate` (`maxUnavailable: 0`), `initContainers` ожидания зависимостей, `startupProbe`/`livenessProbe`/`readinessProbe` (`/health`, `/ready`), `resources`, non-root `securityContext` |
| Совместимость `auth` с `NODE_ENV=production` и репликами | `ValkeyRefreshTokenStore` (хранение refresh-токенов в Valkey с атомарным Lua-скриптом вместо in-memory store) |
| Масштабирование и отказоустойчивость | `HorizontalPodAutoscaler` (`autoscaling/v2`, 2–5 реплик при 70% CPU) и `PodDisruptionBudget` (`minAvailable: 1`) для `account`, `auth`, `transaction` |
| Внешний доступ | `Ingress` `project-n-ingress` (`/api/account`, `/api/auth`, `/api/transaction`) без жёсткой привязки к `ingressClassName` + `trustProxy: 'loopback, linklocal, uniquelocal'` в `NodeAdapter` |
| Управление манифестами | `k8s/kustomization.yaml` (работают и `kubectl apply -k k8s/`, и `kubectl apply -f k8s/manifests/`) |

## Структура каталога

- `k8s/kustomization.yaml` — точка входа Kustomize.
- `k8s/manifests/` — **только** валидные YAML-манифесты:
  - `00–03`: `Namespace`, `ConfigMap`, `Secret`, `postgres-init-sql`.
  - `10–22`: PostgreSQL, Valkey, Redis Commander, Kafka (KRaft, 3 партиции для масштабирования consumer group), Kafka UI.
  - `30–31`: `Job` миграций для `account` (`books`) и `transaction` (`transaction-db`).
  - `40–45`: `Deployment` и `Service` для `account`, `auth`, `transaction`.
  - `50–51`: `HorizontalPodAutoscaler` и `PodDisruptionBudget`.
  - `60`: `Ingress`.

## Быстрый старт в локальном кластере `k3d`

1. **Создайте отдельный кластер `project-n`** (пробрасываем порт `8080` на Ingress Traefik):

   ```bash
   k3d cluster create project-n -p "8080:80@loadbalancer"
   ```

2. **Соберите Docker-образы микросервисов**:

   ```bash
   pnpm run docker:build
   ```

3. **Импортируйте образы в кластер `k3d`**:

   ```bash
   k3d image import \
     project-n/account:local \
     project-n/auth:local \
     project-n/transaction:local \
     -c project-n
   ```

4. **Примените манифесты**:

   ```bash
   pnpm run k8s:apply
   # или напрямую:
   kubectl apply -k k8s/
   # или без Kustomize (как в книге):
   kubectl apply -f k8s/manifests/
   ```

5. **Проверьте состояние подов, Job, HPA и PDB**:

   ```bash
   pnpm run k8s:status
   kubectl get pods -n project-n -w
   kubectl logs -n project-n job/account-migration
   kubectl logs -n project-n job/transaction-migration
   ```

6. **Проверьте работу API и Swagger через Ingress**:

   - Account Swagger: `http://localhost:8080/api/account/docs`
   - Auth Swagger: `http://localhost:8080/api/auth/docs`
   - Transaction Swagger: `http://localhost:8080/api/transaction/docs`

   UI-инструменты доступны через `port-forward`:

   ```bash
   kubectl port-forward -n project-n svc/kafka-ui 29093:8080
   kubectl port-forward -n project-n svc/redis-commander 29094:8081
   ```

7. **Ручное масштабирование и просмотр логов**:

   ```bash
   kubectl scale deployment/account -n project-n --replicas=3
   kubectl logs -n project-n -l app=account --tail=50
   ```

8. **Проверка манифестов без применения**:

   ```bash
   pnpm run k8s:validate
   ```

9. **Удаление ресурсов / кластера**:

   ```bash
   pnpm run k8s:delete
   k3d cluster delete project-n
   ```

## Примечания для продакшена

- **Секреты**: `k8s/manifests/02-secret.yaml` содержит локальные значения для разработки, совпадающие с `.env.example`. В реальном продакшене передавайте секреты через Vault, External Secrets Operator или Sealed Secrets и не храните их в Git.
- **Контейнерный реестр**: замените локальные образы `project-n/*:local` через `images:` в Kustomize-оверлее на образы из вашего registry (например, GHCR / Docker Hub / ECR) с тегом SHA коммита.
- **Инфраструктура**: в продакшене рекомендуется использовать управляемые PostgreSQL, Valkey/Redis и Kafka (или операторы вроде CloudNativePG / Strimzi) вместо single-replica `Deployment`.
- **Повторный запуск миграций**: объекты `batch/v1` `Job` неизменяемы; перед повторным запуском миграций новой версии удалите старый `Job` или задавайте имя с версией релиза (например, через Kustomize `nameSuffix`).
- **Rate limiting при нескольких репликах**: счётчики `@nestjs/throttler` хранятся в памяти каждого пода; при необходимости строгого глобального лимита подключите общее Redis/Valkey-хранилище.
