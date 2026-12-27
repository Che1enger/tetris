import { feedback } from './feedback.js';
import { PLACE_HEIGHT, PLACE_WIDTH, PlaceEngine, RING, SHAPES } from './place.js';
import { PlaceRenderer } from './placeRenderer.js';

/** Фигура держится над пальцем, чтобы он её не закрывал. С мышью это не нужно. */
const TOUCH_LIFT = 74;
/** У края экрана башня сама поворачивается к следующей грани. */
const EDGE = 0.14;
const EDGE_SPEED = 1.1;

/** Клавиши: 1–3 берут фигуру, стрелки двигают её, пробел ставит, Q и E крутят башню. */
const KEYS = {
    Digit1: ['pick', 0], Digit2: ['pick', 1], Digit3: ['pick', 2],
    ArrowLeft: ['move', -1, 0], KeyA: ['move', -1, 0],
    ArrowRight: ['move', 1, 0], KeyD: ['move', 1, 0],
    ArrowUp: ['move', 0, -1], KeyW: ['move', 0, -1],
    ArrowDown: ['move', 0, 1], KeyS: ['move', 0, 1],
    Space: ['put'], Enter: ['put'],
    KeyQ: ['turn', -0.5], KeyE: ['turn', 0.5],
    Escape: ['pause'], KeyP: ['pause'],
};

/** Партия в «Расстановку»: правила, башня, перетаскивание фигур и вращение. */
export class PlaceSession {
    /**
     * @param {HTMLCanvasElement} canvas
     * @param {object} options
     * @param {(state: object) => void} options.onChange счёт, лоток, конец игры
     * @param {(engine: PlaceEngine) => void} options.onBoard изменилось поле
     * @param {(column: number) => void} options.onTurn какая колонка кольца перед игроком
     * @param {(drag: { slot: number, x: number, y: number, onTower: boolean } | null) => void} options.onDrag
     * @param {(clear: { rings: number, points: number }) => void} [options.onClear]
     * @param {() => void} [options.onPause]
     */
    constructor(canvas, options) {
        this.canvas = canvas;
        this.options = options;
        this.running = false;
        this.held = null; // фигура в руке: { slot, id, column, row, … }
        this.renderer = new PlaceRenderer(canvas, options);
        this.engine = new PlaceEngine({ onEvent: (name, data) => this.handle(name, data) });
        if (options.saved) this.engine.load(options.saved);
        this.sync();

        this.observer = new ResizeObserver(([entry]) => {
            this.renderer.resize(entry.contentRect.width, entry.contentRect.height);
        });
        this.observer.observe(canvas.parentElement);
        this.listen();

        this.lastTime = performance.now();
        this.loop = this.loop.bind(this);
        this.raf = requestAnimationFrame(this.loop);
    }

    loop(now) {
        this.raf = requestAnimationFrame(this.loop);
        const dt = Math.min(now - this.lastTime, 100) / 1000;
        this.lastTime = now;
        if (this.held?.pointer !== undefined) this.dragFrame(dt);
        this.renderer.frame(dt);
        const column = this.renderer.centerColumn;
        if (column !== this.shownColumn) {
            this.shownColumn = column;
            this.options.onTurn(column);
        }
    }

    // ——— Управление ———

    listen() {
        const { canvas } = this;
        let spin = null;
        const down = event => {
            if (!this.running || spin || this.held || event.button > 0) return;
            canvas.setPointerCapture?.(event.pointerId);
            spin = { id: event.pointerId, x: event.clientX, trail: [] };
        };
        const move = event => {
            if (!spin || event.pointerId !== spin.id) return;
            const quarters = -(event.clientX - spin.x) / (this.renderer.cellSize * PLACE_WIDTH);
            spin.x = event.clientX;
            spin.trail.push({ quarters, time: event.timeStamp });
            this.renderer.spin(quarters);
        };
        const up = event => {
            if (!spin || event.pointerId !== spin.id) return;
            const recent = spin.trail.filter(step => event.timeStamp - step.time < 90);
            spin = null;
            // Короткий мах докручивает башню до следующего угла.
            this.renderer.settleTurn(recent.reduce((sum, step) => sum + step.quarters, 0) * 1.4);
        };
        this.dragMove = event => {
            if (event.pointerId !== this.held?.pointer) return;
            this.held.x = event.clientX;
            this.held.y = event.clientY;
        };
        this.dragEnd = event => {
            if (event.pointerId !== this.held?.pointer) return;
            this.held.x = event.clientX;
            this.held.y = event.clientY;
            if (event.type === 'pointerup') this.dragFrame(0);
            this.put(event.type === 'pointerup');
        };
        this.onKey = event => {
            const command = KEYS[event.code];
            if (!command || event.ctrlKey || event.metaKey || event.altKey) return;
            if (command[0] !== 'pause' && event.target.closest?.('[role="dialog"]')) return;
            // На кнопке, выбранной с клавиатуры, пробел и Enter должны её нажимать.
            if (command[0] === 'put' && !this.held && event.target.closest?.('button')) return;
            event.preventDefault();
            this.command(...command);
        };
        canvas.addEventListener('pointerdown', down);
        canvas.addEventListener('pointermove', move);
        canvas.addEventListener('pointerup', up);
        canvas.addEventListener('pointercancel', up);
        window.addEventListener('pointermove', this.dragMove);
        window.addEventListener('pointerup', this.dragEnd);
        window.addEventListener('pointercancel', this.dragEnd);
        window.addEventListener('keydown', this.onKey);
    }

    command(name, a, b) {
        if (name === 'pause') return this.options.onPause?.();
        if (!this.running || this.held?.pointer !== undefined) return undefined;
        if (name === 'turn') return this.turnBy(a);
        if (name === 'pick') return this.pickSlot(a);
        if (name === 'put') return this.held && this.put(true);
        if (name === 'move' && this.held) return this.moveHeld(a, b);
        return name === 'move' && a ? this.turnBy(a / 2) : undefined;
    }

    turnBy(quarters) {
        this.renderer.turnTo(Math.round((this.renderer.turnTarget + quarters) * 2) / 2);
    }

    /** Показать колонку кольца: линейка и миниатюры граней. */
    showColumn(column) {
        if (this.running) this.renderer.showColumn(column);
    }

    canTake(slot) {
        return this.running && !this.engine.over && Boolean(this.engine.tray[slot]);
    }

    /** Взять фигуру из лотка пальцем или мышью. */
    grab(slot, event) {
        if (this.held || !this.canTake(slot)) return false;
        const { pointerId: pointer, clientX: x, clientY: y, pointerType } = event;
        this.held = { slot, id: this.engine.tray[slot], pointer, x, y, lift: pointerType === 'mouse' ? 0 : TOUCH_LIFT };
        feedback('grab');
        this.dragFrame(0);
        return true;
    }

    /** Взять фигуру с клавиатуры: она появляется посередине видимой стороны. */
    pickSlot(slot) {
        if (!this.canTake(slot)) return;
        const id = this.engine.tray[slot];
        const { width, height } = SHAPES[id];
        const column = Math.round(this.renderer.centerColumn - width / 2);
        this.held = { slot, id, column, row: Math.round((PLACE_HEIGHT - height) / 2) };
        feedback('grab');
        this.moveHeld(0, 0);
    }

    moveHeld(dx, dy) {
        const { held } = this;
        const { width, height } = SHAPES[held.id];
        held.column = (held.column + dx + RING) % RING;
        held.row = Math.min(PLACE_HEIGHT - height, Math.max(0, held.row + dy));
        held.allowed = this.engine.fits(held.id, held.column, held.row);
        if (dx || dy) feedback('move');
        this.showHeld();
        if (dx) this.renderer.showColumn(held.column + width / 2);
    }

    /** Пока фигура в руке: примеряем её к башне и поворачиваем башню у края экрана. */
    dragFrame(dt) {
        const { held, renderer } = this;
        const box = this.canvas.getBoundingClientRect();
        const x = held.x - box.left;
        const y = held.y - held.lift - box.top;
        const near = Math.max(0, EDGE - x / box.width) - Math.max(0, x / box.width - 1 + EDGE);
        if (near && dt && y < box.height) renderer.spin((-near / EDGE) * EDGE_SPEED * dt);

        const spot = renderer.pick(x, y);
        held.column = undefined;
        if (spot) {
            const place = this.closestPlace(held.id, spot);
            Object.assign(held, place);
        }
        this.showHeld();
        this.options.onDrag({ slot: held.slot, x: held.x, y: held.y - held.lift, onTower: Boolean(spot) });
    }

    /** Место под пальцем, а если оно занято — свободное не дальше клетки от него. */
    closestPlace(id, spot) {
        const { width, height } = SHAPES[id];
        const wantedColumn = spot.column - width / 2;
        const wantedRow = Math.min(PLACE_HEIGHT - height, Math.max(0, spot.row - height / 2));
        const column = Math.round(wantedColumn);
        const row = Math.round(wantedRow);
        let best = null;
        for (let y = row - 1; y <= row + 1; y++) {
            for (let c = column - 1; c <= column + 1; c++) {
                const distance = Math.hypot(c - wantedColumn, y - wantedRow);
                if (distance > 1.05 || (best && distance >= best.distance)) continue;
                if (this.engine.fits(id, c, y)) best = { column: c, row: y, distance };
            }
        }
        return best ? { column: best.column, row: best.row, allowed: true } : { column, row, allowed: false };
    }

    showHeld() {
        const { held, engine } = this;
        if (held?.column === undefined) return this.renderer.setHover(null);
        const { cells, color } = SHAPES[held.id];
        return this.renderer.setHover({
            cells: cells.map((v, i) => v + (i % 2 ? held.row : held.column)),
            color,
            allowed: held.allowed,
            rows: held.allowed ? engine.ringsAfter(held.id, held.column, held.row) : [],
        });
    }

    /** Поставить фигуру; если нельзя, она возвращается в лоток. */
    put(wanted) {
        const { held } = this;
        const keyboard = held.pointer === undefined;
        const fits = wanted && held.column !== undefined && held.allowed;
        if (!fits && keyboard && wanted) return feedback('refuse'); // с клавиатуры можно искать место дальше
        this.held = null;
        this.renderer.setHover(null);
        if (fits) this.engine.place(held.slot, held.column, held.row);
        else if (wanted && held.column !== undefined) feedback('refuse');
        this.renderer.settleTurn();
        this.options.onDrag(null);
        return undefined;
    }

    // ——— События правил ———

    handle(name, data) {
        const { engine, renderer } = this;
        if (!engine) return; // события из конструктора
        if (name !== 'deal') feedback(name);
        if (name === 'place') {
            renderer.lockPiece(engine.grid, data.placed, 4);
        } else if (name === 'clear') {
            renderer.clearRings(engine.grid, data, false);
            this.options.onClear?.({ rings: data.rows.length, points: data.points });
        } else if (name === 'over') {
            this.running = false;
        }
        this.options.onBoard(engine);
        this.notify();
    }

    notify() {
        const { score, rings, over, tray } = this.engine;
        this.options.onChange({
            score,
            rings,
            over,
            tray: [...tray],
            fits: tray.map(id => Boolean(id) && this.engine.fitsAnywhere(id)),
        });
    }

    sync() {
        this.renderer.setGrid(this.engine.grid);
        this.renderer.faceSide(0.5); // с угла видно сразу две грани
        this.options.onBoard(this.engine);
        this.notify();
    }

    restart() {
        this.engine.reset();
        this.sync();
        this.resume();
    }

    resume() {
        this.running = !this.engine.over;
    }

    pause() {
        this.running = false;
        if (this.held) this.put(false);
    }

    dispose() {
        cancelAnimationFrame(this.raf);
        this.observer.disconnect();
        window.removeEventListener('pointermove', this.dragMove);
        window.removeEventListener('pointerup', this.dragEnd);
        window.removeEventListener('pointercancel', this.dragEnd);
        window.removeEventListener('keydown', this.onKey);
        this.renderer.dispose();
    }
}
