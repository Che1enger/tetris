import {
    BoxGeometry,
    CanvasTexture,
    Color,
    DirectionalLight,
    Group,
    HemisphereLight,
    InstancedMesh,
    Matrix4,
    Mesh,
    MeshBasicMaterial,
    MeshLambertMaterial,
    PerspectiveCamera,
    PlaneGeometry,
    RepeatWrapping,
    Scene,
    SRGBColorSpace,
    WebGLRenderer,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { CELLS, HEIGHT, PIECES, SIDES, WIDTH, cellIndex } from './engine.js';
import { SIDE_LIGHTS, createPalette } from './palette.js';

const HALF_W = WIDTH / 2;
const HALF_H = HEIGHT / 2;
const TILE = 0.94;
const TILE_DEPTH = 0.55;
const TILE_Z = HALF_W + TILE_DEPTH / 2;
const QUARTER = Math.PI / 2;
const FOV = 26;
const CLEAR_TIME = 0.95;

const STONE = '#272a52';
const TRIM = '#565a96';

/** Для каждого вида: сколько клеток должно поместиться и откуда смотрим. */
const VIEWS = {
    game: { halfW: 7.1, halfH: 10.95, pitch: 0.075, yaw: 0, lean: 0.23, centerY: -0.1, markFullRows: true },
    menu: { halfW: 9.4, halfH: 12.6, pitch: 0.36, yaw: 0.6, lean: 0, centerY: -0.4 },
};

const matrix = new Matrix4();
const color = new Color();
const WHITE = new Color('#ffffff');

const easeInOut = t => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const clamp01 = t => Math.min(1, Math.max(0, t));
/** Плавное приближение к цели, не зависящее от частоты кадров. */
const follow = (value, target, speed, dt) => {
    const next = value + (target - value) * (1 - Math.exp(-speed * dt));
    return Math.abs(target - next) < 0.002 ? target : next;
};

/** Матрица плитки на грани side: сдвиг в плоскости грани, вынос наружу и масштаб. */
function placeTile(mesh, i, side, x, y, z, scale = 1) {
    const cos = [1, 0, -1, 0][side];
    const sin = [0, 1, 0, -1][side];
    const c = cos * scale;
    const s = sin * scale;
    matrix.set(c, 0, s, cos * x + sin * z, 0, scale, 0, y, -s, 0, c, cos * z - sin * x, 0, 0, 0, 1);
    mesh.setMatrixAt(i, matrix);
}

function canvasTexture(size, draw) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    draw(canvas.getContext('2d'), size);
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = 4;
    return texture;
}

/**
 * Рисует башню. Все плитки — это один InstancedMesh, то есть один вызов
 * отрисовки вместо сотен. Кадр рисуется, только если на экране что-то
 * изменилось, — это бережёт батарею телефона.
 */
export class TowerRenderer {
    constructor(canvas, { view = 'game', blockColor = null, reducedMotion = false } = {}) {
        this.view = VIEWS[view];
        this.reducedMotion = reducedMotion;
        this.setBlockColor(blockColor);

        this.gl = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
        this.pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
        this.gl.setPixelRatio(this.pixelRatio);
        this.camera = new PerspectiveCamera(FOV, 1, 1, 200);
        this.scene = new Scene();

        this.grid = new Uint8Array(CELLS);
        this.turn = 0; // текущий угол башни в четвертях оборота
        this.turnTarget = 0;
        this.lean = 0;
        this.thud = 0;
        this.spinFrom = 0;
        this.clearing = null;
        this.flash = null;
        this.piece = null;
        this.cells = new Float32Array(8);
        this.pieceVisible = false;
        this.slowFrames = 0;
        this.dirty = true;

        this.buildScene();
        this.onRestore = () => (this.dirty = true);
        canvas.addEventListener('webglcontextrestored', this.onRestore);
    }

    buildScene() {
        const tile = new RoundedBoxGeometry(TILE, TILE, TILE_DEPTH, 1, 0.11);
        const glaze = new MeshLambertMaterial();
        const tiles = count => {
            const mesh = new InstancedMesh(tile, glaze, count);
            mesh.setColorAt(0, WHITE); // создаёт буфер цветов до первой компиляции шейдера
            mesh.frustumCulled = false;
            mesh.count = 0;
            return mesh;
        };

        this.tower = new Group();
        this.settled = tiles(CELLS);
        this.burst = tiles(WIDTH * SIDES * 4);
        this.active = tiles(4);

        const wallTexture = canvasTexture(64, (ctx, s) => {
            ctx.fillStyle = STONE;
            ctx.fillRect(0, 0, s, s);
            ctx.strokeStyle = '#3a3e70';
            ctx.lineWidth = 3;
            ctx.strokeRect(0, 0, s, s);
        });
        wallTexture.wrapS = wallTexture.wrapT = RepeatWrapping;
        wallTexture.repeat.set(WIDTH, HEIGHT);
        const wall = new MeshBasicMaterial({ map: wallTexture });
        const trim = new MeshLambertMaterial({ color: TRIM });
        const add = (geometry, material, x, y, z) => {
            const mesh = new Mesh(geometry, material);
            mesh.position.set(x, y, z);
            this.tower.add(mesh);
        };
        add(new BoxGeometry(WIDTH, HEIGHT, WIDTH), wall, 0, 0, 0);
        const slab = new BoxGeometry(WIDTH + 1.5, 0.5, WIDTH + 1.5);
        add(slab, trim, 0, -HALF_H - 0.25, 0);
        add(slab, trim, 0, HALF_H + 0.25, 0);
        const post = new BoxGeometry(0.5, HEIGHT, 0.5);
        for (const x of [-1, 1]) for (const z of [-1, 1]) add(post, trim, x * (HALF_W + 0.25), 0, z * (HALF_W + 0.25));

        const outline = canvasTexture(64, (ctx, s) => {
            ctx.strokeStyle = '#fff';
            ctx.lineWidth = 7;
            ctx.beginPath();
            ctx.roundRect(6, 6, s - 12, s - 12, 9);
            ctx.stroke();
        });
        this.ghost = new InstancedMesh(
            new PlaneGeometry(TILE, TILE),
            new MeshBasicMaterial({ map: outline, transparent: true, depthWrite: false }),
            4,
        );
        this.ghost.frustumCulled = false;

        this.sun = new DirectionalLight(SIDE_LIGHTS[0], 2.9);
        this.sun.position.set(-5, 9, 14);
        this.sunTarget = new Color(SIDE_LIGHTS[0]);
        this.tower.add(this.settled, this.burst);
        this.scene.add(this.tower, this.active, this.ghost, this.sun, new HemisphereLight('#ffffff', '#8580b8', 1.5));
    }

    setBlockColor(hex) {
        this.palette = createPalette(hex).map(c => new Color(c));
    }

    get busy() {
        return this.clearing !== null;
    }

    /** Размер клетки на экране — нужен для жестов. */
    get cellSize() {
        return this.cellPixels || 24;
    }

    resize(width, height) {
        if (!width || !height) return;
        this.width = width;
        this.height = height;
        this.gl.setSize(width, height, false);
        this.camera.aspect = width / height;
        this.camera.updateProjectionMatrix();
        const tan = Math.tan((FOV * Math.PI) / 360);
        const reach = Math.max(this.view.halfH / tan, this.view.halfW / (tan * this.camera.aspect));
        this.distance = reach + HALF_W;
        this.cellPixels = height / (2 * tan * reach);
        this.dirty = true;
    }

    // ——— Состояние ———

    setGrid(grid) {
        this.grid.set(grid);
        this.clearing = null;
        this.flash = null;
        this.burst.count = 0;
        this.drawSettled();
    }

    /** @param {number} ghostY строка приземления */
    setPiece(piece, ghostY, { snap = false } = {}) {
        const isNew = snap || !this.piece || this.piece.type !== piece.type;
        this.piece = { ...piece, ghostY };
        if (isNew) this.snapPiece();
        this.dirty = true;
    }

    snapPiece() {
        const { type, rot, x, y } = this.piece;
        const cells = PIECES[type].rotations[rot];
        for (let i = 0; i < 8; i += 2) {
            this.cells[i] = x + cells[i];
            this.cells[i + 1] = y + cells[i + 1];
        }
    }

    turnBy(dir) {
        this.turnTarget += dir;
        if (this.reducedMotion) this.turn = this.turnTarget;
        this.sunTarget.set(SIDE_LIGHTS[this.side]);
        this.dirty = true;
    }

    /** Мгновенно показать нужную грань (начало или загрузка партии). */
    faceSide(side) {
        this.turn = this.turnTarget = side;
        this.sunTarget.set(SIDE_LIGHTS[side]);
        this.sun.color.copy(this.sunTarget);
        this.dirty = true;
    }

    get side() {
        return ((Math.round(this.turnTarget) % SIDES) + SIDES) % SIDES;
    }

    lockPiece(grid, placed, distance) {
        this.grid.set(grid);
        this.flash = { cells: new Set(placed), time: 0 };
        this.thud = this.reducedMotion ? 0 : Math.min(0.4, distance * 0.03);
        this.drawSettled();
    }

    clearRings(grid, { rows, before }) {
        this.after = grid.slice();
        this.grid.set(before);
        this.flash = null;
        this.spinFrom = this.turn;
        this.clearing = { rows, time: 0 };
        this.dirty = true;
    }

    // ——— Кадр ———

    /** @returns {boolean} нарисован ли кадр */
    frame(dt) {
        const moving = this.animate(dt);
        if (!this.dirty && !moving) return false;
        this.dirty = false;
        this.gl.render(this.scene, this.camera);
        this.adaptQuality(dt);
        return true;
    }

    animate(dt) {
        let moving = false;
        const step = (key, target, speed) => {
            if (this[key] === target) return;
            this[key] = follow(this[key], target, speed, dt);
            moving = true;
        };

        if (this.flash) {
            this.flash.time += dt / 0.22;
            if (this.flash.time >= 1) this.flash = null;
            this.drawSettled();
        }
        if (this.clearing) {
            this.animateClear(dt);
            moving = true;
        } else {
            step('turn', this.turnTarget, 13);
        }
        step('thud', 0, 16);

        if (!this.sun.color.equals(this.sunTarget)) {
            this.sun.color.lerp(this.sunTarget, 1 - Math.exp(-8 * dt));
            if (Math.abs(this.sun.color.r - this.sunTarget.r) + Math.abs(this.sun.color.b - this.sunTarget.b) < 0.004)
                this.sun.color.copy(this.sunTarget);
            moving = true;
        }

        const { view, piece } = this;
        this.tower.rotation.y = -this.turn * QUARTER;
        this.tower.position.y = -this.thud;

        const showPiece = this.pieceVisible && piece && !this.clearing;
        this.active.visible = this.ghost.visible = Boolean(showPiece);
        if (showPiece) moving = this.animatePiece(dt) || moving;

        // Камера чуть заглядывает за тот угол, к которому близка фигура.
        const center = showPiece && view.lean ? (this.cells[0] + this.cells[2] + this.cells[4] + this.cells[6]) / 4 : null;
        step('lean', center === null ? 0 : ((center + 0.5 - HALF_W) / HALF_W) * view.lean, 7);
        const yaw = view.yaw + this.lean;
        // На повороте башня шире: отъезжаем, чтобы её углы не обрезались.
        const d = this.distance + this.cornerLift * 2.2;
        this.camera.position.set(
            Math.sin(yaw) * Math.cos(view.pitch) * d,
            Math.sin(view.pitch) * d + view.centerY,
            Math.cos(yaw) * Math.cos(view.pitch) * d,
        );
        this.camera.lookAt(0, view.centerY, 0);
        return moving;
    }

    /** Насколько угол башни выступает вперёд, пока она поворачивается. */
    get cornerLift() {
        const angle = Math.abs(this.turn - Math.round(this.turn)) * QUARTER;
        return (HALF_W + TILE_DEPTH) * (Math.cos(angle) + Math.sin(angle) - 1);
    }

    animatePiece(dt) {
        const { type, rot, x, y, ghostY } = this.piece;
        const cells = PIECES[type].rotations[rot];
        let moving = false;
        for (let i = 0; i < 8; i++) {
            const target = cells[i] + (i % 2 ? y : x);
            if (this.cells[i] === target) continue;
            this.cells[i] = this.reducedMotion ? target : follow(this.cells[i], target, 30, dt);
            moving = true;
        }

        const lift = this.cornerLift; // держим фигуру над выступающим углом
        const settled = clamp01(1 - Math.abs(this.turn - this.turnTarget) * 4);

        color.copy(this.palette[type]).lerp(WHITE, 0.1);
        for (let i = 0; i < 4; i++) {
            const cx = this.cells[i * 2] + 0.5 - HALF_W;
            const cy = HALF_H - 0.5 - this.cells[i * 2 + 1];
            placeTile(this.active, i, 0, cx, cy, TILE_Z + 0.06 + lift);
            this.active.setColorAt(i, color);
            const gx = x + cells[i * 2] + 0.5 - HALF_W;
            const gy = HALF_H - 0.5 - (ghostY + cells[i * 2 + 1]);
            placeTile(this.ghost, i, 0, gx, gy, HALF_W + 0.04, ghostY === y ? 0 : 1);
        }
        this.active.count = 4;
        this.active.instanceMatrix.needsUpdate = this.active.instanceColor.needsUpdate = true;
        this.ghost.instanceMatrix.needsUpdate = true;
        this.ghost.material.color.copy(color);
        this.ghost.material.opacity = settled * 0.75;
        return moving;
    }

    drawSettled(clearedRows = null, fall = 0) {
        const { grid, settled, flash } = this;
        let n = 0;
        for (let side = 0; side < SIDES; side++) {
            for (let y = 0; y < HEIGHT; y++) {
                if (clearedRows?.includes(y)) continue;
                const start = cellIndex(side, 0, y);
                let full = true;
                for (let x = 0; full && x < WIDTH; x++) full = grid[start + x] !== 0;
                const drop = clearedRows ? clearedRows.filter(row => row > y).length * fall : 0;
                for (let x = 0; x < WIDTH; x++) {
                    const value = grid[start + x];
                    if (!value) continue;
                    placeTile(settled, n, side, x + 0.5 - HALF_W, HALF_H - 0.5 - y - drop, TILE_Z);
                    color.copy(this.palette[value]);
                    // Готовый на своей грани ряд светлее: ему осталось сомкнуться по кругу.
                    if (full && this.view.markFullRows) color.lerp(WHITE, 0.5);
                    else color.multiplyScalar(0.92);
                    if (flash?.cells.has(start + x)) color.lerp(WHITE, 0.6 * (1 - flash.time));
                    settled.setColorAt(n++, color);
                }
            }
        }
        settled.count = n;
        settled.instanceMatrix.needsUpdate = settled.instanceColor.needsUpdate = true;
        this.dirty = true;
    }

    /** Кольцо вспыхивает волной по кругу и разлетается, пока башня делает оборот. */
    animateClear(dt) {
        const c = this.clearing;
        c.time += dt / (this.reducedMotion ? 0.35 : CLEAR_TIME);
        if (c.time >= 1) {
            this.turn = this.turnTarget;
            this.setGrid(this.after);
            return;
        }
        if (!this.reducedMotion) {
            const target = this.turnTarget - SIDES;
            this.turn = this.spinFrom + (target - this.spinFrom) * easeInOut(c.time);
        }

        const fall = clamp01((c.time - 0.55) / 0.35);
        this.drawSettled(c.rows, fall * fall);

        let n = 0;
        for (const y of c.rows) {
            for (let side = 0; side < SIDES; side++) {
                for (let x = 0; x < WIDTH; x++) {
                    const t = clamp01((c.time - ((side * WIDTH + x) / (WIDTH * SIDES)) * 0.3) / 0.6);
                    const fly = this.reducedMotion ? 0 : clamp01((t - 0.25) / 0.75);
                    const scale = this.reducedMotion ? 1 - t : 1 - fly * fly;
                    if (scale <= 0) continue;
                    const px = (x + 0.5 - HALF_W) * (1 + fly * 0.5);
                    const py = HALF_H - 0.5 - y + fly * 1.6 - fly * fly * 4;
                    placeTile(this.burst, n, side, px, py, TILE_Z + fly * 5, scale);
                    color.copy(this.palette[this.grid[cellIndex(side, x, y)]]).lerp(
                        WHITE,
                        (0.45 + 0.55 * clamp01(t * 6)) * (1 - fly * 0.85),
                    );
                    this.burst.setColorAt(n++, color);
                }
            }
        }
        this.burst.count = n;
        this.burst.instanceMatrix.needsUpdate = this.burst.instanceColor.needsUpdate = true;
    }

    /** На слабых устройствах снижаем разрешение, чтобы сохранить плавность. */
    adaptQuality(dt) {
        this.slowFrames = dt > 1 / 40 ? this.slowFrames + 1 : Math.max(0, this.slowFrames - 0.5);
        if (this.slowFrames < 45 || this.pixelRatio <= 1) return;
        this.slowFrames = 0;
        this.pixelRatio = Math.max(1, this.pixelRatio - 0.5);
        this.gl.setPixelRatio(this.pixelRatio);
        this.resize(this.width, this.height);
    }

    dispose() {
        this.gl.domElement.removeEventListener('webglcontextrestored', this.onRestore);
        this.scene.traverse(object => {
            object.geometry?.dispose();
            object.material?.map?.dispose();
            object.material?.dispose();
            if (object.isInstancedMesh) object.dispose();
        });
        this.gl.dispose();
    }
}
