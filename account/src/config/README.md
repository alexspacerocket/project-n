# Конфигурация сервиса Account

| Переменная окружения | Назначение | По умолчанию |
| --- | --- | --- |
| `SERVICE_NAME` | Название сервиса | `account` |
| `NODE_ENV` | Окружение (`local`, `development`, `test`, `preprod`, `production`) | `local` |
| `HTTP_PORT` | Порт, на котором слушает приложение | `9000` |
| `HTTP_HOST` | Хост, на котором поднято приложение | `localhost` |
| `HTTP_PREFIX` | Префикс HTTP для приложения | `/api/account` |
| `HTTP_VERSION` | Версия HTTP приложения | `1` |
| `DB_HOST` | Хост базы данных | `localhost` |
| `DB_PORT` | Порт базы данных | `5432` |
| `DB_DATABASE` | Имя базы данных | `books` |
| `DB_USERNAME` | Пользователь базы данных | `postgres` |
| `DB_PASSWORD` | Пароль пользователя базы данных | `postgres` |
| `DB_LOGGING` | Логирование SQL-запросов | `false` |
| `REDIS_HOST` | Хост Redis / Valkey | `localhost` |
| `REDIS_PORT` | Порт Redis / Valkey | `6379` |
| `REDIS_PASSWORD` | Пароль для подключения к Redis / Valkey | `password` |
| `KAFKA_CLIENT_ID` | Идентификатор клиента Kafka | `account` |
| `KAFKA_CONSUMER_GROUP_ID` | Группа консьюмера Kafka | `account-consumer` |
| `KAFKA_CLIENT_BROKERS` | Список брокеров Kafka (через запятую) | `localhost:29092` |
| `JWT_ACCESS_SECRET` | Секрет для проверки access JWT (HS256, ≥32 байт) | — |
| `INTERNAL_API_KEY` | Ключ межсервисной авторизации (`X-Internal-Api-Key`, ≥32 байт) | — |
