import { Engine, HEIGHT, gridToString } from './engine.js';
import { feedback } from './feedback.js';
import { Input } from './input.js';
import { TowerRenderer } from './renderer.js';

/** Не даём одному долгому кадру (вкладка была в фоне) уронить фигуру на пол-башни. */
const MAX_FRAME = 100;
/** Битву нельзя остановить, свернув игру: в фоне время продолжает идти. */
const BACKGROUND_TICK = 500;

/**
 * Одна партия: связывает правила, графику, управление и звук в одном цикле.
 * React узнаёт о происходящем только через onChange — и только когда меняется
 * то, что он показывает, а не каждый кадр.
 */
export class GameSession {
    /**
     * @param {HTMLCanvasElement} canvas
     * @param {object} options
     * @param {(state: object) => void} options.onChange счёт, следующая фигура, грань, конец игры
     * @param {(engine: Engine, boardChanged: boolean) => void} [options.onBoard] что-то сдвинулось на поле
     * @param {() => void} [options.onPause] игрок нажал паузу
     * @param {object | null} [options.saved] сохранённая партия
     * @param {(clear: { rings: number, points: number }) => void} [options.onClear] кольцо замкнулось
     * @param {(rows: number) => void} [options.onAttack] битва: ряды уходят сопернику
     * @param {(row: { points: number }) => void} [options.onRow] закончен ряд на одной грани
     * @param {boolean} [options.battle] правила битвы
     */
    constructor(canvas, options) {
        const { blockColor, reducedMotion, theme, saved, battle = false } = options;
        this.onChange = options.onChange;
        this.onBoard = options.onBoard;
        this.onPause = options.onPause;
        this.onClear = options.onClear;
        this.onRow = options.onRow;
        this.onAttack = options.onAttack;
        this.running = false;
        this.moved = true;
        this.boardChanged = true;

        this.engine = new Engine({
            battle,
            foundation: !battle,
            onEvent: (name, data) => this.handle(name, data),
        });
        const size = { width: this.engine.width, height: HEIGHT };
        this.renderer = new TowerRenderer(canvas, { blockColor, reducedMotion, theme, size });
        this.renderer.pieceVisible = true;
        if (saved) this.engine.load(saved);
        this.sync();

        this.input = new Input(action => this.act(action));
        this.detachGestures = this.input.attachGestures(canvas, () => this.renderer.cellSize);
        this.observer = new ResizeObserver(([entry]) => {
            this.renderer.resize(entry.contentRect.width, entry.contentRect.height);
        });
        this.observer.observe(canvas.parentElement);
        if (battle) {
            this.background = setInterval(() => {
                if (!document.hidden || !this.running) return;
                const now = performance.now();
                this.engine.tick(now - this.lastTime);
                this.lastTime = now;
                this.publish();
            }, BACKGROUND_TICK);
        }

        this.lastTime = performance.now();
        this.loop = this.loop.bind(this);
        this.raf = requestAnimationFrame(this.loop);
    }

    loop(now) {
        this.raf = requestAnimationFrame(this.loop);
        const ms = Math.min(now - this.lastTime, MAX_FRAME);
        this.lastTime = now;
        if (this.running && !this.renderer.busy) {
            this.input.tick(ms);
            this.engine.tick(ms);
        }
        this.publish();
        this.renderer.frame(ms / 1000);
    }

    /** Сообщает о сдвигах не чаще раза за кадр. */
    publish() {
        if (!this.moved) return;
        this.moved = false;
        const { engine } = this;
        if (!engine.over) this.renderer.setPiece(engine.piece, engine.landingY);
        this.onBoard?.(engine, this.boardChanged);
        this.boardChanged = false;
    }

    /** Соперник прислал ряды. */
    receive(rows) {
        this.engine.receive(rows);
    }

    act(action) {
        if (action === 'pause') {
            this.onPause?.();
            return null;
        }
        if (!this.running || this.renderer.busy || this.engine.over) return null;
        const { engine } = this;
        const { side } = engine.piece;
        if (action === 'left') engine.move(-1);
        else if (action === 'right') engine.move(1);
        else if (action === 'rotate') engine.rotate();
        else if (action === 'down') engine.softDrop();
        else if (action === 'drop') engine.hardDrop();
        else if (action === 'fill' && !engine.battle) {
            if (engine.fillRow()) this.notify();
            else feedback('refuse');
        }
        return engine.piece.side === side ? null : 'turn';
    }

    handle(name, data) {
        const { engine, renderer } = this;
        if (!engine) return; // события из конструктора Engine
        this.moved = true;
        feedback(name);
        switch (name) {
            case 'turn':
                renderer.turnBy(data.dir);
                this.notify();
                break;
            case 'lock':
                this.boardChanged = true;
                this.input.pieceLocked();
                renderer.lockPiece(engine.grid, data.placed, data.distance);
                break;
            case 'fill':
                this.boardChanged = true;
                renderer.pour(engine.grid, data.pieces);
                break;
            case 'row':
                renderer.flashRows(data);
                this.onRow?.(data);
                break;
            case 'clear':
                renderer.clearRings(engine.grid, data);
                this.onClear?.({ rings: data.rows.length, points: data.points });
                break;
            case 'attack':
                this.onAttack?.(data.rows);
                break;
            case 'incoming':
                this.notify();
                break;
            case 'rise':
                renderer.rise(engine.grid, data.rows);
                this.notify();
                break;
            case 'spawn':
                renderer.setPiece(engine.piece, engine.landingY, { snap: true });
                this.notify();
                break;
            case 'over':
                renderer.pieceVisible = false;
                renderer.dirty = true;
                this.running = false;
                this.notify();
                break;
        }
    }

    notify() {
        const { score, rings, speed, next, over, pending, piece, charges } = this.engine;
        this.onChange({ score, rings, speed, next, over, pending, side: piece.side, charges });
    }

    /** Показать текущее состояние движка целиком, без анимации. */
    sync() {
        const { engine, renderer } = this;
        renderer.setGrid(engine.grid);
        renderer.faceSide(engine.piece.side);
        renderer.setPiece(engine.piece, engine.landingY, { snap: true });
        renderer.pieceVisible = true;
        this.moved = this.boardChanged = true;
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
        this.input.release();
    }

    /** Компактное состояние для соперника: поле передаётся, только когда изменилось. */
    snapshot(withGrid) {
        const { grid, piece, score } = this.engine;
        return { grid: withGrid ? gridToString(grid) : undefined, piece: { ...piece }, score };
    }

    dispose() {
        cancelAnimationFrame(this.raf);
        clearInterval(this.background);
        this.observer.disconnect();
        this.detachGestures();
        this.input.dispose();
        this.renderer.dispose();
    }
}
