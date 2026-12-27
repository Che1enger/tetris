/** Название в интерфейсе. Во всех местах сразу его меняет npm run rename -- «Новое название» */
export const APP_NAME = 'Towerloop';
export const APP_VERSION = import.meta.env.VITE_APP_VERSION;

/**
 * Адрес сервера. Пустая строка означает «тот же адрес, что у сайта» — так работает выкладка на Vercel.
 * Мобильному приложению нужен полный адрес: задайте VITE_API_URL при сборке.
 */
export const API_URL = import.meta.env.VITE_API_URL ?? (import.meta.env.PROD ? '' : 'http://localhost:5000');

/** Сервер битв на Render — один для сайта и приложений. Почему он отдельный — см. render.yaml. */
const BATTLE_SERVER = 'https://tetris-battle-npl6.onrender.com';
export const SOCKET_URL = import.meta.env.VITE_SOCKET_URL ?? (import.meta.env.PROD ? BATTLE_SERVER : API_URL);

/** Страницы для игроков и магазинов: frontend/public/*.html. Приложение открывает их в браузере. */
const SITE_URL = import.meta.env.PROD ? API_URL : '';
export const PRIVACY_URL = `${SITE_URL}/privacy.html`;
export const SUPPORT_URL = `${SITE_URL}/support.html`;
