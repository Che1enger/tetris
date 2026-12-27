/** Название в интерфейсе. Перед публикацией в сторах его стоит заменить — см. README. */
export const APP_NAME = 'Tetris';

/**
 * Адрес сервера. Пустая строка означает «тот же адрес, что у сайта» — так работает выкладка на Vercel.
 * Мобильному приложению нужен полный адрес: задайте VITE_API_URL при сборке.
 */
export const API_URL = import.meta.env.VITE_API_URL ?? (import.meta.env.PROD ? '' : 'http://localhost:5000');

/** Сервер битв на Render — один для сайта и приложений. Почему он отдельный — см. render.yaml. */
const BATTLE_SERVER = 'https://tetris-battle-npl6.onrender.com';
export const SOCKET_URL = import.meta.env.VITE_SOCKET_URL ?? (import.meta.env.PROD ? BATTLE_SERVER : API_URL);
