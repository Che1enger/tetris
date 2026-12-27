import { Color, Vector3 } from 'three';
import { SIDES } from './engine.js';
import { PLACE_HEIGHT, PLACE_WIDTH, RING } from './place.js';
import { QUARTER, TILE_DEPTH, TowerRenderer, WHITE, follow, placeTile } from './renderer.js';

const UP = new Vector3(0, 1, 0);
const REFUSED = new Color('#8a8a86');
const color = new Color();
const near = new Vector3();
const origin = new Vector3();
/** За сколько рядов до края башни фигура уже прилипает к ней. */
const REACH = 1.6;

/** Башня режима «Расстановка»: крутится пальцем и показывает фигуру, которую примеряет игрок. */
export class PlaceRenderer extends TowerRenderer {
    constructor(canvas, options) {
        super(canvas, { ...options, view: 'place', size: { width: PLACE_WIDTH, height: PLACE_HEIGHT } });
        this.hover = null;
        this.lift = 0;
    }

    /** Колонка кольца, которая сейчас смотрит на игрока. */
    get centerColumn() {
        const column = this.turn * PLACE_WIDTH + PLACE_WIDTH / 2;
        return ((column % RING) + RING) % RING;
    }

    /** Крутит башню вслед за пальцем, без плавного догона. */
    spin(quarters) {
        this.turn += quarters;
        this.turnTarget = this.turn;
        this.dirty = true;
    }

    /** Доводит башню до ближайшей грани или угла. */
    settleTurn(velocity = 0) {
        this.turnTo(Math.round((this.turnTarget + velocity) * 2) / 2);
    }

    turnTo(target) {
        this.turnTarget = target;
        if (this.reducedMotion) this.turn = target;
        this.dirty = true;
    }

    /** Поворачивает к колонке кольца кратчайшим путём. */
    showColumn(column) {
        const wanted = (column - PLACE_WIDTH / 2) / PLACE_WIDTH;
        const turns = Math.round((this.turnTarget - wanted) / SIDES) * SIDES;
        this.turnTo(wanted + turns);
    }

    /**
     * Куда на башне указывает точка холста.
     * @returns {{ column: number, row: number } | null} дробные координаты или null мимо башни
     */
    pick(px, py) {
        this.camera.updateMatrixWorld();
        near.set((px / this.width) * 2 - 1, 1 - (py / this.height) * 2, 0.5).unproject(this.camera);
        origin.copy(this.camera.position);
        const direction = near.sub(origin);
        // Считаем в системе координат башни: там её стенки стоят ровно по осям.
        origin.applyAxisAngle(UP, this.turn * QUARTER);
        direction.applyAxisAngle(UP, this.turn * QUARTER);
        const edge = this.halfW + TILE_DEPTH / 2;
        const span = axis => {
            const a = (-edge - origin[axis]) / direction[axis];
            const b = (edge - origin[axis]) / direction[axis];
            return [Math.min(a, b), Math.max(a, b)];
        };
        const [x, z] = [span('x'), span('z')];
        const t = Math.max(x[0], z[0]);
        if (t > Math.min(x[1], z[1]) || t < 0) return null;
        const row = this.halfH - (origin.y + direction.y * t);
        if (row < -REACH || row > this.rows + REACH) return null;
        const [hitX, hitZ] = [origin.x + direction.x * t, origin.z + direction.z * t];
        let side;
        let along;
        if (x[0] > z[0]) [side, along] = direction.x < 0 ? [1, -hitZ] : [3, hitZ];
        else [side, along] = direction.z < 0 ? [0, hitX] : [2, -hitX];
        return { column: side * PLACE_WIDTH + (along / edge) * this.halfW + this.halfW, row };
    }

    /**
     * Фигура, которую примеряют к башне, или null.
     * @param {{ cells: number[], color: number, allowed: boolean, rows: number[] } | null} hover
     *   cells — пары «колонка кольца, ряд»; rows — ряды, которые замкнутся
     */
    setHover(hover) {
        if (!hover && !this.hover) return;
        if (!this.hover) this.lift = this.reducedMotion ? 0.35 : 1;
        this.hover = hover;
        const rows = hover?.rows?.length ? hover.rows : null;
        if (String(rows) !== String(this.hotRows ?? null)) {
            this.hotRows = rows;
            if (!this.clearing) this.drawSettled();
        }
        this.dirty = true;
    }

    animatePiece(dt) {
        const { hover } = this;
        this.active.visible = this.ghost.visible = Boolean(hover);
        if (!hover) return false;
        const moving = this.lift !== 0.35;
        this.lift = follow(this.lift, 0.35, 18, dt);

        color.copy(hover.allowed ? this.palette[hover.color] : REFUSED);
        if (hover.rows.length) color.lerp(WHITE, 0.4);
        const count = hover.cells.length / 2;
        for (let i = 0; i < count; i++) {
            const column = ((hover.cells[i * 2] % RING) + RING) % RING;
            const side = Math.floor(column / PLACE_WIDTH);
            const x = (column % PLACE_WIDTH) + 0.5 - this.halfW;
            const y = this.halfH - 0.5 - hover.cells[i * 2 + 1];
            placeTile(this.active, i, side, x, y, this.tileZ + this.lift);
            this.active.setColorAt(i, color);
            placeTile(this.ghost, i, side, x, y, this.halfW + 0.04, hover.allowed ? 1 : 0);
        }
        this.active.count = this.ghost.count = count;
        this.active.instanceMatrix.needsUpdate = this.active.instanceColor.needsUpdate = true;
        this.ghost.instanceMatrix.needsUpdate = true;
        this.ghost.material.color.copy(color);
        this.ghost.material.opacity = 0.9;
        // Фигура живёт в координатах башни, поэтому поворачивается вместе с ней.
        this.active.rotation.y = this.ghost.rotation.y = this.tower.rotation.y;
        return moving;
    }
}
