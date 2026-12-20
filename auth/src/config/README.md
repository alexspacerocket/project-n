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
| `INTERNAL_API_KEY` | Ключ межсервисной авторизации (`X-Internal-Api-Key`, ≥32 байт) | — |
| `JWT_ACCESS_SECRET` | Секрет для подписи access JWT (HS256, ≥32 байт) | — |
| `JWT_ACCESS_EXP` | Время жизни access-токена | `15m` |
| `JWT_REFRESH_EXP` | Время жизни refresh-токена | `7d` |
| `REDIS_HOST` | Хост Redis / Valkey | `localhost` |
| `REDIS_PORT` | Порт Redis / Valkey | `6379` |
| `REDIS_PASSWORD` | Пароль для подключения к Redis / Valkey | `password` |
