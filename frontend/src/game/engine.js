/**
 * Правила игры. Чистая логика: без DOM, React и Three.js, поэтому её можно
 * тестировать в Node и переиспользовать на любой платформе.
 *
 * Башня — это четыре грани по 12×20 клеток. Ряд исчезает, только когда он
 * замкнут по кругу, то есть заполнен на всех четырёх гранях сразу.
 */
export const WIDTH = 12;
export const HEIGHT = 20;
export const SIDES = 4;
export const CELLS = WIDTH * HEIGHT * SIDES;

const POINTS_PER_RING = 100;
const START_INTERVAL = 1000;
const MIN_INTERVAL = 100;
/** Во сколько раз ускоряется падение за каждое собранное кольцо. */
const SPEEDUP = 0.92;
/** Сколько минимум фигура лежит на опоре, прежде чем закрепиться. */
const LOCK_DELAY = 400;
/** Сдвиги, которые пробуем, если повороту мешает стена или блок. */
const KICKS = [0, 1, -1, 2, -2];

const SHAPES = [
    null,
    ['010', '111', '000'], // 1 T
    ['001', '111', '000'], // 2 L
    ['100', '111', '000'], // 3 J
    ['011', '110', '000'], // 4 S
    ['110', '011', '000'], // 5 Z
    ['11', '11'], // 6 O
    ['0100', '0100', '0100', '0100'], // 7 I
];
export const PIECE_TYPES = SHAPES.length - 1;

/**
 * PIECES[type] = { size, rotations: [[x0, y0, x1, y1, ...] × 4] }.
 * Порядок клеток при повороте сохраняется — на это опирается анимация.
 */
export const PIECES = SHAPES.map(shape => {
    if (!shape) return null;
    const size = shape.length;
    let cells = [];
    shape.forEach((row, y) => [...row].forEach((v, x) => v === '1' && cells.push(x, y)));
    const rotations = [cells];
    for (let r = 1; r < 4; r++) {
        const next = [];
        for (let i = 0; i < cells.length; i += 2) next.push(size - 1 - cells[i + 1], cells[i]);
        rotations.push(next);
        cells = next;
    }
    return { size, rotations };
});

export const cellIndex = (side, x, y) => (side * HEIGHT + y) * WIDTH + x;

export class Engine {
    /**
     * @param {object} [options]
     * @param {() => number} [options.random] источник случайности (0..1)
     * @param {(name: string, data?: object) => void} [options.onEvent]
     *   move | rotate | turn | lock | fill | clear | spawn | over
     */
    constructor({ random = Math.random, onEvent = () => {} } = {}) {
        this.random = random;
        this.emit = onEvent;
        this.reset();
    }

    reset() {
        this.grid = new Uint8Array(CELLS);
        this.score = 0;
        this.rings = 0;
        this.over = false;
        /** Игрок заполнял ряды клавишей: такая партия не идёт в рекорды. */
        this.assisted = false;
        this.clock = 0;
        this.next = this.randomType();
        this.piece = { type: 0, rot: 0, x: 0, y: 0, side: 0 };
        this.spawn();
    }

    randomType() {
        return 1 + Math.floor(this.random() * PIECE_TYPES);
    }

    get interval() {
        return Math.max(MIN_INTERVAL, START_INTERVAL * SPEEDUP ** this.rings);
    }

    collides(x, y, side, rot) {
        const cells = PIECES[this.piece.type].rotations[rot];
        for (let i = 0; i < 8; i += 2) {
            const cx = x + cells[i];
            const cy = y + cells[i + 1];
            if (cx < 0 || cx >= WIDTH || cy >= HEIGHT || this.grid[cellIndex(side, cx, cy)]) return true;
        }
        return false;
    }

    get grounded() {
        const { x, y, side, rot } = this.piece;
        return this.collides(x, y + 1, side, rot);
    }

    /** Строка, на которую фигура упадёт при мгновенном сбросе. */
    get landingY() {
        const { x, side, rot } = this.piece;
        let { y } = this.piece;
        while (!this.collides(x, y + 1, side, rot)) y++;
        return y;
    }

    /** Время идёт: фигура падает под действием гравитации. */
    tick(ms) {
        if (this.over) return;
        this.clock += ms;
        const limit = this.grounded ? Math.max(this.interval, LOCK_DELAY) : this.interval;
        if (this.clock >= limit) this.softDrop();
    }

    /**
     * Сдвиг влево (-1) или вправо (1). Если дальше пути нет, фигура переходит
     * на соседнюю грань, сохраняя столбец.
     */
    move(dir) {
        if (this.over) return false;
        const p = this.piece;
        if (!this.collides(p.x + dir, p.y, p.side, p.rot)) {
            p.x += dir;
            this.emit('move');
            return true;
        }
        const side = (p.side + dir + SIDES) % SIDES;
        if (this.collides(p.x, p.y, side, p.rot)) return false;
        p.side = side;
        if (!this.collides(p.x + dir, p.y, side, p.rot)) p.x += dir;
        this.emit('turn', { dir });
        return true;
    }

    rotate() {
        if (this.over) return false;
        const p = this.piece;
        const rot = (p.rot + 1) % 4;
        for (const kick of KICKS) {
            if (!this.collides(p.x + kick, p.y, p.side, rot)) {
                p.x += kick;
                p.rot = rot;
                this.emit('rotate');
                return true;
            }
        }
        return false;
    }

    /** На клетку вниз; если внизу опора — фигура закрепляется. */
    softDrop() {
        if (this.over) return;
        this.clock = 0;
        if (this.grounded) {
            this.lock(0);
        } else {
            this.piece.y++;
            this.emit('move');
        }
    }

    hardDrop() {
        if (this.over) return;
        const y = this.landingY;
        const distance = y - this.piece.y;
        this.piece.y = y;
        this.lock(distance);
    }

    lock(distance) {
        const { type, rot, x, y, side } = this.piece;
        const cells = PIECES[type].rotations[rot];
        const placed = [];
        for (let i = 0; i < 8; i += 2) {
            const index = cellIndex(side, x + cells[i], y + cells[i + 1]);
            this.grid[index] = type;
            placed.push(index);
        }
        this.clock = 0;
        this.emit('lock', { distance, placed });
        this.clearRings();

        const top = cellIndex(side, 0, 0);
        if (this.grid.subarray(top, top + WIDTH).some(Boolean)) this.finish();
        else this.spawn();
    }

    /**
     * Заполняет нижний незаконченный ряд на грани, где сейчас фигура. Если фигура
     * мешает, она приподнимается. Верхний ряд не трогаем: это был бы проигрыш.
     */
    fillRow() {
        if (this.over) return false;
        const { side, type } = this.piece;
        let y = HEIGHT - 1;
        while (y > 0 && this.isRowFull(side, y)) y--;
        if (y === 0) return false;

        const start = cellIndex(side, 0, y);
        const before = this.grid.slice(start, start + WIDTH);
        const placed = [];
        for (let i = start; i < start + WIDTH; i++) {
            if (this.grid[i]) continue;
            this.grid[i] = type;
            placed.push(i);
        }
        if (!this.raisePiece()) {
            this.grid.set(before, start);
            return false;
        }
        this.assisted = true;
        this.clock = 0;
        this.emit('fill', { placed });
        this.clearRings();
        // После сбора кольца ряды над ним опускаются и могут задеть фигуру.
        if (!this.raisePiece()) this.finish();
        return true;
    }

    /** Поднимает фигуру до первого свободного места. */
    raisePiece() {
        const p = this.piece;
        for (let { y } = p; y >= 0; y--) {
            if (!this.collides(p.x, y, p.side, p.rot)) {
                p.y = y;
                return true;
            }
        }
        return false;
    }

    isRowFull(side, y) {
        const start = cellIndex(side, 0, y);
        for (let i = start; i < start + WIDTH; i++) if (!this.grid[i]) return false;
        return true;
    }

    clearRings() {
        const rows = [];
        for (let y = 0; y < HEIGHT; y++) {
            let full = true;
            for (let side = 0; full && side < SIDES; side++) full = this.isRowFull(side, y);
            if (full) rows.push(y);
        }
        if (!rows.length) return;

        const before = this.grid.slice();
        // Сверху вниз: удаление верхнего ряда не сдвигает те, что ниже.
        for (const row of rows) {
            for (let side = 0; side < SIDES; side++) {
                const start = cellIndex(side, 0, 0);
                this.grid.copyWithin(start + WIDTH, start, start + row * WIDTH);
                this.grid.fill(0, start, start + WIDTH);
            }
        }
        this.rings += rows.length;
        this.score += rows.length * POINTS_PER_RING;
        this.emit('clear', { rows, before });
    }

    spawn() {
        const p = this.piece;
        p.type = this.next;
        p.rot = 0;
        p.x = (WIDTH >> 1) - (PIECES[p.type].size >> 1);
        p.y = 0;
        this.next = this.randomType();
        if (this.collides(p.x, p.y, p.side, p.rot)) this.finish();
        else this.emit('spawn');
    }

    finish() {
        this.over = true;
        this.emit('over');
    }

    /** Снимок партии — для продолжения после закрытия приложения. */
    save() {
        const { score, rings, next, piece, assisted } = this;
        return { grid: gridToString(this.grid), score, rings, next, piece: { ...piece }, assisted };
    }

    load(state) {
        const grid = gridFromString(state.grid);
        if (!grid || !PIECES[state.next] || !PIECES[state.piece?.type]) return false;
        this.grid = grid;
        this.score = state.score;
        this.rings = state.rings;
        this.next = state.next;
        this.piece = { ...state.piece };
        this.assisted = Boolean(state.assisted);
        this.over = false;
        this.clock = 0;
        return true;
    }
}

export const gridToString = grid => grid.join('');

export function gridFromString(text) {
    if (typeof text !== 'string' || text.length !== CELLS || /[^0-7]/.test(text)) return null;
    return Uint8Array.from(text, Number);
}
