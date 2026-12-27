/**
 * Отличия приложения для iOS и Android от сайта: вибрация, кнопка «назад», цвет системных панелей.
 * Плагины Capacitor загружаются только внутри приложения, сайт их не скачивает.
 */
export const isNative = Boolean(globalThis.Capacitor?.isNativePlatform?.());

const ignore = () => {};
// Храним модуль, а не сам плагин: плагин отвечает на любое имя метода, и промис принял бы его за другой промис.
const haptics = isNative ? import('@capacitor/haptics') : null;

/** @param {'LIGHT' | 'MEDIUM' | 'HEAVY' | 'SUCCESS' | 'WARNING' | 'ERROR'} kind */
export function haptic(kind) {
    const isImpact = kind === 'LIGHT' || kind === 'MEDIUM' || kind === 'HEAVY';
    haptics
        ?.then(({ Haptics }) => (isImpact ? Haptics.impact({ style: kind }) : Haptics.notification({ type: kind })))
        .catch(ignore);
}

/** Часы и заряд должны читаться на фоне выбранной темы. */
export function paintSystemBars(theme) {
    if (!isNative) return;
    import('@capacitor/core')
        .then(({ SystemBars }) => SystemBars.setStyle({ style: theme === 'dark' ? 'DARK' : 'LIGHT' }))
        .catch(ignore);
}

// Кнопка «назад» есть только в Android. Срабатывает последний открытый экран или окно.
const backHandlers = [];

/** @returns {() => void} отписка */
export function onBack(handler) {
    backHandlers.push(handler);
    return () => backHandlers.splice(backHandlers.lastIndexOf(handler), 1);
}

if (isNative) {
    import('@capacitor/app')
        .then(({ App }) =>
            App.addListener('backButton', () => {
                const handler = backHandlers.at(-1);
                if (handler) handler();
                else App.minimizeApp();
            }),
        )
        .catch(ignore);
}
