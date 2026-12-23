# Tetris на четырёх гранях

Тетрис на башне 12×20×4. Ряд исчезает, только когда он замкнут по кругу — заполнен на всех четырёх гранях. Есть одиночная игра (без аккаунта и без сети) и матчи онлайн.

## Запуск

```bash
cd backend && npm install && npm start     # нужен backend/.env, см. ниже
```

```bash
cd frontend && npm install && npm run dev  # http://localhost:5173
```

Тесты: `npm test` в папке `frontend` (правила игры) и в папке `backend` (сетевые матчи).

| Переменная | Где | Зачем |
| --- | --- | --- |
| `MONGODB_URI`, `JWT_SECRET` | backend | обязательны |
| `JWT_EXPIRES_IN` | backend | срок жизни входа, по умолчанию `30d` |
| `ALLOWED_ORIGINS` | backend | дополнительные адреса клиентов через запятую |
| `VITE_API_URL`, `VITE_SOCKET_URL` | frontend | адреса сервера; по умолчанию тот же адрес, что у сайта, а при разработке `http://localhost:5000` |

## Выкладка на Vercel

Корневой `vercel.json` собирает сайт и сервер одним проектом на одном адресе: `/api` и `/socket.io` обслуживает сервис `backend`, остальное — `frontend`. Root Directory проекта — корень репозитория. В настройках проекта нужны `MONGODB_URI` и `JWT_SECRET`. Версия Node закреплена в `backend/package.json`: на Node 25 и новее сервер не запускается из-за зависимости `jsonwebtoken`.

Настройки сервера проверяет `/api/health`: он отвечает `{"ok":true}` или называет причину, например `MONGODB_URI_MISSING`.

Мобильному приложению нужен полный адрес сервера: соберите его с `VITE_API_URL=https://адрес-проекта`.

## Как устроен frontend

- `src/game/engine.js` — правила. Без DOM и графики, покрыты тестами. Здесь же скорость, очки и задержки.
- `src/game/renderer.js` — башня на Three.js. Все плитки рисуются одним `InstancedMesh`; кадр рисуется, только если что-то изменилось.
- `src/game/input.js` — клавиатура, кнопки и жесты.
- `src/game/session.js` — игровой цикл, связывает всё перечисленное.
- `src/game/feedback.js` — звук и вибрация.
- `src/screens`, `src/ui` — экраны и элементы интерфейса на React.
- `src/admin` — панель администратора (открывается только с localhost).

Сервер сетевых матчей — `backend/realtime.js`. Матчи хранятся в памяти процесса, поэтому ему нужен постоянно работающий хостинг, а не serverless.

## Сборка для iOS и Android

Проект готов к упаковке в [Capacitor](https://capacitorjs.com): адреса приложения уже разрешены на сервере, интерфейс учитывает вырезы экрана, партия сохраняется при сворачивании.

```bash
cd frontend
npm install @capacitor/core @capacitor/cli @capacitor/ios @capacitor/android
npx cap init "Название" com.example.game --web-dir dist
npm run build
npx cap add ios && npx cap add android
npx cap sync
npx cap open ios   # или android
```

Для iOS нужен Mac с Xcode, для Android — Android Studio.

Перед публикацией:

- **Название.** «Tetris» — зарегистрированный товарный знак, с ним игру могут удалить из сторов. Название меняется в `src/lib/config.js`, `index.html` и `public/manifest.webmanifest`.
- **Удаление аккаунта.** App Store и Google Play требуют, чтобы игрок мог удалить аккаунт из приложения. Пока этого нет.
- **Вибрация на iOS** требует плагина `@capacitor/haptics`, место для него отмечено в `feedback.js`.
