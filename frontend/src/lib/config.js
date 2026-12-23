/** Название в интерфейсе. Перед публикацией в сторах его стоит заменить — см. README. */
export const APP_NAME = 'Tetris';

const DEFAULT_URL = import.meta.env.PROD ? 'https://backend2-hazel.vercel.app' : 'http://localhost:5000';

/** Пустая строка означает «тот же адрес, что у сайта» — так настроен vercel.json в корне. */
export const API_URL = import.meta.env.VITE_API_URL ?? DEFAULT_URL;
export const SOCKET_URL = import.meta.env.VITE_SOCKET_URL ?? API_URL;
