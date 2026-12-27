/** Цвета блоков по типам фигур: T L J S Z O I, последним — серые ряды битвы. Индекс 0 — пустая клетка. */
const BLOCKS = ['#000000', '#fe8fd1', '#fb4b4d', '#2fcf8a', '#229cff', '#ff9248', '#b765d1', '#ffcf1f', '#a3a39b'];
const GREY_BLOCK = BLOCKS[8];

/** Грани башни узнаются по цвету: полоса у основания, подпись миниатюры и участок линейки. */
export const SIDE_COLORS = ['#fcba00', '#0ac267', '#229cff', '#f4511e'];

/** Готовые цвета для настройки «один цвет». */
export const SWATCHES = ['#fb4b4d', '#ff9248', '#ffcf1f', '#2fcf8a', '#3fd9c2', '#229cff', '#b765d1', '#fe8fd1'];

/** Оттенки одного цвета, чтобы соседние фигуры не сливались. */
const SHADES = [0, 0, 0.22, -0.16, 0.12, -0.08, 0.32, -0.24];

const parse = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
const toHex = rgb => '#' + rgb.map(v => Math.round(v).toString(16).padStart(2, '0')).join('');

/**
 * @param {string | null} [color] свой цвет блоков из профиля (#rrggbb)
 * @returns {string[]} цвет для каждого значения клетки
 */
export function createPalette(color) {
    if (!/^#[0-9a-f]{6}$/i.test(color || '')) return BLOCKS;
    const base = parse(color);
    const shades = SHADES.map(k => {
        const target = k < 0 ? 0 : 255;
        return toHex(base.map(v => v + (target - v) * Math.abs(k)));
    });
    return [...shades, GREY_BLOCK];
}
