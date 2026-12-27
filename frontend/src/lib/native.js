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

/**
 * Часы сверху и системные кнопки снизу должны читаться на фоне экрана.
 * @param {{ top: 'light' | 'dark', bottom: 'light' | 'dark' }} backgrounds
 */
export function paintSystemBars({ top, bottom }) {
    if (!isNative) return;
    const style = background => (background === 'dark' ? 'DARK' : 'LIGHT');
    import('@capacitor/core')
        .then(async ({ Capacitor, SystemBars }) => {
            await SystemBars.setStyle({ style: style(top), bar: 'StatusBar' });
            // На iPhone нижней панели нет, а второй вызов перекрасил бы часы.
            if (Capacitor.getPlatform() === 'android') {
                await SystemBars.setStyle({ style: style(bottom), bar: 'NavigationBar' });
            }
        })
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
    // Приложение не масштабируют щипком, в отличие от страницы сайта.
    const viewport = document.querySelector('meta[name="viewport"]');
    viewport.content += ', maximum-scale=1, user-scalable=no';

    // Касание часов на iPhone прокручивает список наверх.
    import('@capacitor/core')
        .then(({ SystemBars }) =>
            SystemBars.addListener('statusTap', () =>
                document.querySelector('.screen')?.scrollTo({ top: 0, behavior: 'smooth' }),
            ),
        )
        .catch(ignore);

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
