/**
 * Битвам нужен сервер из одной постоянной копии, поэтому он живёт отдельно от сайта (см. render.yaml).
 * На бесплатном тарифе он засыпает без игроков и просыпается около минуты.
 */
import { API_URL, SOCKET_URL } from './config';

const PATIENCE = 90_000;
const RETRY_EVERY = 2000;
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));

async function waitUntilAwake() {
    const deadline = Date.now() + PATIENCE;
    for (;;) {
        if (navigator.onLine === false) throw new Error('offline');
        let health = null;
        try {
            const response = await fetch(`${SOCKET_URL}/api/health`, {
                cache: 'no-store',
                signal: AbortSignal.timeout(30_000),
            });
            health = await response.json();
        } catch {
            // Пока сервер просыпается, вместо него отвечает хостинг.
        }
        if (health?.ok) return;
        if (health?.problem) throw new Error(health.problem);
        if (Date.now() > deadline) throw new Error('asleep');
        await pause(RETRY_EVERY);
    }
}

let waking = null;
/** Будит сервер битв и ждёт, пока он ответит. Повторный вызов присоединяется к текущему ожиданию. */
export function wakeBattleServer() {
    if (SOCKET_URL === API_URL) return Promise.resolve();
    waking ??= waitUntilAwake().finally(() => {
        waking = null;
    });
    return waking;
}
