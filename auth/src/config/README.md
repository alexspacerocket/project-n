# Конфигурация сервиса Auth

| Переменная окружения | Назначение | По умолчанию |
| --- | --- | --- |
| `SERVICE_NAME` | Название сервиса | `auth` |
| `NODE_ENV` | Окружение (`local`, `development`, `test`, `preprod`, `production`) | `local` |
| `HTTP_PORT` | Порт, на котором слушает приложение | `9001` |
| `HTTP_HOST` | Хост, на котором поднято приложение | `localhost` |
| `HTTP_PREFIX` | Префикс HTTP для приложения | `/api/auth` |
| `HTTP_VERSION` | Версия HTTP приложения | `1` |
| `ACCOUNT_URL` | Базовый URL сервиса Account | `http://localhost:9000/api/account` |
| `JWT_ALG` | Алгоритм подписи JWT | `HS256` |
| `JWT_ACCESS_SECRET` | Секрет для подписи access-токена | `accessSecret` |
| `JWT_ACCESS_EXP` | Время жизни access-токена | `1h` |
| `JWT_REFRESH_SECRET` | Секрет для подписи refresh-токена | `refreshSecret` |
| `JWT_REFRESH_EXP` | Время жизни refresh-токена | `24h` |
| `REDIS_HOST` | Хост Redis | `localhost` |
| `REDIS_PORT` | Порт Redis | `6379` |
| `REDIS_PASSWORD` | Пароль для подключения к Redis | `password` |
