/** Цвета глазури по типам фигур: T L J S Z O I. Индекс 0 — пустая клетка. */
const GLAZES = ['#000000', '#fff1d6', '#f0603a', '#3cc08e', '#48aef0', '#f283ad', '#a585f5', '#ffc53d'];

/** Грани башни — четыре времени суток: утро, день, закат, ночь. */
export const SIDE_COLORS = ['#e08a9b', '#4fa8c4', '#f08a4b', '#4a5fae'];
export const SIDE_LIGHTS = ['#fff0ec', '#ffffff', '#ffe9d2', '#dfe7ff'];

/** Оттенки одного цвета, чтобы соседние фигуры не сливались. */
const SHADES = [0, 0, 0.22, -0.16, 0.12, -0.08, 0.32, -0.24];

const parse = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
const toHex = rgb => '#' + rgb.map(v => Math.round(v).toString(16).padStart(2, '0')).join('');

/**
 * @param {string | null} [color] свой цвет блоков из профиля (#rrggbb)
 * @returns {string[]} цвет для каждого значения клетки
 */
export function createPalette(color) {
    if (!/^#[0-9a-f]{6}$/i.test(color || '')) return GLAZES;
    const base = parse(color);
    return SHADES.map(k => {
        const target = k < 0 ? 0 : 255;
        return toHex(base.map(v => v + (target - v) * Math.abs(k)));
    });
}
