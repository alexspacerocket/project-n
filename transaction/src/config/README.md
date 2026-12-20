# Конфигурация сервиса Transaction

| Переменная окружения | Назначение | По умолчанию |
| --- | --- | --- |
| `SERVICE_NAME` | Название сервиса | `transaction` |
| `NODE_ENV` | Окружение (`local`, `development`, `test`, `preprod`, `production`) | `local` |
| `HTTP_PORT` | Порт, на котором слушает приложение | `9002` |
| `HTTP_HOST` | Хост, на котором поднято приложение | `localhost` |
| `HTTP_PREFIX` | Префикс HTTP для приложения | `/api/transaction` |
| `HTTP_VERSION` | Версия HTTP приложения | `1` |
| `DB_TYPE` | Тип СУБД | `postgres` |
| `DB_HOST` | Хост базы данных | `localhost` |
| `DB_PORT` | Порт базы данных | `5432` |
| `DB_DATABASE` | Имя базы данных | `transaction-db` |
| `DB_USERNAME` | Пользователь базы данных | `postgres` |
| `DB_PASSWORD` | Пароль пользователя базы данных | `postgres` |
| `DB_LOGGING` | Логирование SQL-запросов | `false` |
| `DB_ENTITIES` | Путь к скомпилированным entity-файлам | `dist/**/*.entity.js` |
| `DB_MIGRATIONS` | Путь к скомпилированным миграциям | `dist/module/database/migrations/*.js` |
| `DB_MIGRATIONS_RUN` | Автозапуск миграций при старте приложения | `false` |
| `DB_MIGRATIONS_TABLE_NAME` | Имя таблицы метаданных миграций | `database_migrations` |
| `KAFKA_CLIENT_ID` | Идентификатор клиента Kafka | `transaction` |
| `KAFKA_CONSUMER_GROUP_ID` | Группа консьюмера Kafka | `transaction-consumer` |
| `KAFKA_CLIENT_BROKERS` | Список брокеров Kafka (через запятую) | `localhost:29092` |
