import test from 'node:test';
import assert from 'node:assert/strict';
import { BATTLE_HEIGHT, BATTLE_WIDTH, Engine, GREY, MAX_CHARGES, WIDTH, HEIGHT, SIDES, PIECES, bestRow, gridFromString, gridToString } from '../src/game/engine.js';

const T = 1, O = 6, I = 7;
/** Генератор, который всегда выдаёт фигуру данного типа. */
const always = type => () => (type - 0.5) / 7;
const make = (type, events = []) =>
    new Engine({ random: always(type), onEvent: (name, data) => events.push({ name, ...data }) });
const cellIndex = (side, x, y) => (side * HEIGHT + y) * WIDTH + x;
const fillRow = (e, y, sides = [0, 1, 2, 3], skip = []) => {
    for (const s of sides) for (let x = 0; x < e.width; x++) if (!skip.includes(x)) e.grid[e.index(s, x, y)] = 1;
};

test('поворот по часовой стрелке и возврат через четыре поворота', () => {
    const e = make(T);
    const cells = r => {
        const c = PIECES[T].rotations[r];
        return [0, 2, 4, 6].map(i => `${c[i]},${c[i + 1]}`).sort();
    };
    assert.deepEqual(cells(1), ['1,0', '1,1', '1,2', '2,1']);
    for (let i = 0; i < 4; i++) e.rotate();
    assert.equal(e.piece.rot, 0);
    assert.equal(e.piece.x, (WIDTH - 3) / 2, 'фигура появляется посередине');
});

test('на краю грани фигура переходит на соседнюю, сохраняя столбец', () => {
    const e = make(O);
    while (e.piece.side === 0) e.move(1);
    assert.deepEqual([e.piece.side, e.piece.x], [1, WIDTH - 2]);
    e.move(1);
    e.move(1);
    e.move(1);
    assert.equal(e.piece.side, 0, 'полный круг возвращает на исходную грань');
});

test('переход влево с нулевой грани ведёт на последнюю', () => {
    const e = make(O);
    while (e.piece.side === 0) e.move(-1);
    assert.deepEqual([e.piece.side, e.piece.x], [SIDES - 1, 0]);
});

test('если соседняя грань занята, фигура остаётся на месте', () => {
    const e = make(O);
    while (e.piece.x < WIDTH - 2) e.move(1);
    fillRow(e, 0, [1]);
    fillRow(e, 1, [1]);
    assert.equal(e.move(1), false);
    assert.deepEqual([e.piece.side, e.piece.x], [0, WIDTH - 2]);
});

test('ряд, заполненный на трёх гранях, не исчезает', () => {
    const e = make(O);
    fillRow(e, HEIGHT - 1, [1, 2, 3]);
    fillRow(e, HEIGHT - 1, [0], [5, 6, 0]);
    e.hardDrop();
    assert.equal(e.score, 0);
});

test('замкнутое кольцо исчезает и даёт 100 очков', () => {
    const events = [];
    const e = make(O, events);
    fillRow(e, HEIGHT - 1, [1, 2, 3]);
    fillRow(e, HEIGHT - 1, [0], [5, 6]);
    e.hardDrop();
    assert.equal(e.score, 100);
    assert.deepEqual(events.find(x => x.name === 'clear').rows, [HEIGHT - 1]);
    // Верхняя половина квадрата опустилась на освободившийся ряд.
    assert.equal(e.grid.filter(Boolean).length, 2);
    assert.equal(e.grid[cellIndex(0, 5, HEIGHT - 1)], O);
});

test('два несмежных кольца убираются за раз, а ряд между ними остаётся', () => {
    const e = make(I);
    const [a, b, c] = [HEIGHT - 3, HEIGHT - 2, HEIGHT - 1];
    for (const y of [a, c]) {
        fillRow(e, y, [1, 2, 3]);
        fillRow(e, y, [0], [5]);
    }
    e.grid[cellIndex(2, 3, b)] = 4;
    e.hardDrop();
    assert.equal(e.score, 200);
    assert.equal(e.grid[cellIndex(2, 3, HEIGHT - 1)], 4, 'ряд между кольцами опустился вниз');
    assert.equal(e.grid.filter(Boolean).length, 3);
});

test('вертикальная палка поворачивается у обеих стен', () => {
    for (const dir of [-1, 1]) {
        for (const rot of [1, 3]) {
            const e = make(I);
            e.piece.rot = rot;
            // Прижимаем к стене, не переходя на соседнюю грань.
            while (!e.collides(e.piece.x + dir, e.piece.y, 0, rot)) e.piece.x += dir;
            assert.equal(e.rotate(), true);
        }
    }
});

test('игра заканчивается, когда блок закрепился в верхнем ряду', () => {
    const events = [];
    const e = make(O, events);
    for (let i = 0; i < HEIGHT / 2 && !e.over; i++) e.hardDrop();
    assert.equal(e.over, true);
    assert.equal(events.filter(x => x.name === 'over').length, 1);
    assert.equal(e.move(1), false);
});

test('гравитация: раз в секунду, быстрее с каждым кольцом, но не быстрее 100 мс', () => {
    const e = make(T);
    e.tick(999);
    assert.equal(e.piece.y, 0);
    e.tick(1);
    assert.equal(e.piece.y, 1);
    e.rings = 5;
    assert.ok(e.interval < 1000);
    e.rings = 500;
    assert.equal(e.interval, 100);
});

test('сохранение и загрузка партии', () => {
    const e = make(T);
    e.hardDrop();
    e.move(1);
    const copy = make(O);
    assert.equal(copy.load(JSON.parse(JSON.stringify(e.save()))), true);
    assert.deepEqual(copy.save(), e.save());
    assert.equal(copy.load({ grid: 'мусор' }), false);
    assert.equal(gridFromString(gridToString(e.grid)).length, e.grid.length);
});

test('случайные партии не ломают поле', () => {
    let seed = 7;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let game = 0; game < 100; game++) {
        const e = new Engine({ random });
        let steps = 0;
        while (!e.over && steps++ < 5000) {
            const r = random();
            if (r < 0.3) e.move(1);
            else if (r < 0.6) e.move(-1);
            else if (r < 0.8) e.rotate();
            else if (r < 0.95) e.softDrop();
            else e.hardDrop();
            if (!e.over) assert.equal(e.collides(e.piece.x, e.piece.y, e.piece.side, e.piece.rot), false);
        }
        assert.equal(e.over, true);
    }
});

/** Башня без «висячих» клеток: под каждой стоит другая или пол. */
const isSolid = e =>
    [...e.grid].every((v, i) => !v || Math.floor(i / e.width) % HEIGHT === HEIGHT - 1 || e.grid[i + e.width]);
const seeded = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

test('заливка закрывает нижний ряд грани случайными фигурами и тратит заряд', () => {
    const kinds = new Set();
    for (let seed = 1; seed <= 60; seed++) {
        const events = [];
        const e = new Engine({ random: seeded(seed), onEvent: (name, data) => events.push({ name, ...data }) });
        e.grid[cellIndex(0, 3, HEIGHT - 1)] = GREY;
        assert.equal(e.fillRow(), true);
        assert.equal(e.grid[cellIndex(0, 3, HEIGHT - 1)], GREY, 'старый блок остаётся');
        assert.deepEqual([0, 1, 2, 3].map(side => e.isRowFull(side, HEIGHT - 1)), [true, false, false, false]);
        assert.ok(isSolid(e), 'под фигурами нет новых дыр');
        assert.deepEqual([e.charges, e.score], [1, 0]);
        for (const cells of events.find(event => event.name === 'fill').pieces) {
            assert.equal(cells.length, 4, 'в ряд встают целые фигуры');
            assert.equal(new Set(cells.map(cell => e.grid[cell])).size, 1);
            kinds.add(e.grid[cells[0]]);
        }
    }
    assert.equal(kinds.size, 7, 'встречаются все виды фигур');
});

test('дыру под блоком заливка закрывает одной клеткой', () => {
    const e = make(O);
    fillRow(e, HEIGHT - 1, [0], [4]);
    fillRow(e, HEIGHT - 2, [0], [9]);
    e.fillRow();
    assert.equal(e.isRowFull(0, HEIGHT - 1), true);
    assert.equal(e.isRowFull(0, HEIGHT - 2), false);
    assert.equal(e.grid.filter(Boolean).length, WIDTH * 2 - 1);
});

test('заливка на четвёртой грани замыкает кольцо и возвращает заряд', () => {
    const e = make(O);
    fillRow(e, HEIGHT - 1, [1, 2, 3]);
    fillRow(e, HEIGHT - 1, [0], [6, 7]);
    e.grid[cellIndex(2, 5, HEIGHT - 2)] = T;
    e.fillRow();
    assert.deepEqual([e.score, e.rings, e.over, e.charges], [100, 1, false, 2]);
    assert.equal(e.grid[cellIndex(2, 5, HEIGHT - 1)], T, 'блок над кольцом опустился');
});

test('заряды кончаются, копятся за кольца и не превышают запаса', () => {
    const e = make(O);
    assert.deepEqual([e.fillRow(), e.fillRow(), e.fillRow()], [true, true, false]);
    assert.equal(e.charges, 0);
    e.grid.fill(0);
    for (let ring = 1; ring <= 5; ring++) {
        fillRow(e, HEIGHT - 1);
        e.clearRings();
        assert.equal(e.charges, Math.min(MAX_CHARGES, ring));
    }
    const fight = battle();
    fillRow(fight, BATTLE_HEIGHT - 1);
    fight.clearRings();
    assert.deepEqual([fight.charges, fight.fillRow()], [0, false], 'в битве заливки нет');
});

test('заливка приподнимает мешающую фигуру', () => {
    const e = make(O);
    e.piece.y = HEIGHT - 2;
    assert.equal(e.fillRow(), true);
    assert.ok(e.piece.y < HEIGHT - 2);
    assert.equal(e.collides(e.piece.x, e.piece.y, 0, 0), false);
});

test('заливка сама по себе не заканчивает партию', () => {
    for (let seed = 1; seed <= 20; seed++) {
        const e = new Engine({ random: seeded(seed) });
        const before = () => gridToString(e.grid);
        let last;
        do {
            e.charges = 1;
            last = before();
        } while (e.fillRow());
        assert.equal(e.over, false);
        assert.equal(e.charges, 1, 'если места нет, заряд остаётся');
        assert.equal(before(), last, 'и башня не меняется');
        assert.equal(e.collides(e.piece.x, e.piece.y, 0, e.piece.rot), false);
        assert.equal(e.grid.subarray(0, WIDTH).some(Boolean), false, 'верхний ряд пуст');
    }
});

test('основание: три ряда случайных фигур с просветом на каждой грани', () => {
    for (let seed = 1; seed <= 60; seed++) {
        const e = new Engine({ random: seeded(seed), foundation: true });
        for (let side = 0; side < SIDES; side++) {
            const row = y => [...e.grid.subarray(cellIndex(side, 0, y), cellIndex(side, 0, y) + WIDTH)];
            const gap = row(HEIGHT - 1).indexOf(0);
            for (let y = HEIGHT - 3; y < HEIGHT; y++) {
                assert.deepEqual(row(y).flatMap((v, x) => (v ? [] : x)), [gap, gap + 1]);
            }
            for (let y = 0; y < HEIGHT; y++) assert.equal(row(y)[gap] + row(y)[gap + 1], 0, 'просвет открыт сверху');
        }
        assert.ok(isSolid(e));
        assert.deepEqual([e.score, e.rings, e.over], [0, 0, false]);
    }
});

test('ряд, законченный на одной грани, приносит 10 очков', () => {
    const events = [];
    const e = make(O, events);
    fillRow(e, HEIGHT - 1, [0], [5, 6]);
    fillRow(e, HEIGHT - 2, [0], [5, 6]);
    e.hardDrop();
    assert.equal(e.score, 20);
    assert.deepEqual(events.filter(event => event.name === 'row'), [
        { name: 'row', side: 0, rows: [HEIGHT - 2, HEIGHT - 1], points: 20 },
    ]);
    e.hardDrop();
    assert.equal(e.score, 20, 'за готовые ряды второй раз не платят');
});

test('заряды сохраняются, а в партиях прежних версий они полные', () => {
    const e = make(O);
    e.fillRow();
    const copy = make(T);
    copy.load(JSON.parse(JSON.stringify(e.save())));
    assert.equal(copy.charges, 1);
    const { charges, ...old } = e.save();
    copy.load(old);
    assert.equal(copy.charges, charges + 1);
});

// ——— Битва ———

const battle = (events = []) =>
    new Engine({ random: always(O), battle: true, onEvent: (name, data) => events.push({ name, ...data }) });
const greyRow = (e, side, y) => [...e.grid.subarray(e.index(side, 0, y), e.index(side, 0, y) + e.width)];

test('битва начинается с четырёх серых рядов с просветом в две клетки', () => {
    const e = battle();
    for (let side = 0; side < SIDES; side++) {
        for (let y = BATTLE_HEIGHT - 4; y < BATTLE_HEIGHT; y++) {
            const row = greyRow(e, side, y);
            assert.equal(row.filter(v => v === 0).length, 2);
            assert.equal(row.filter(v => v === GREY).length, BATTLE_WIDTH - 2);
            assert.equal(row.indexOf(0) + 1, row.lastIndexOf(0), 'просвет сплошной');
        }
        assert.equal(greyRow(e, side, BATTLE_HEIGHT - 5).some(Boolean), false);
    }
    assert.equal(new Engine().grid.some(Boolean), false, 'в обычной игре их нет');
});

test('в битве кольцо отправляет ряд сопернику', () => {
    const events = [];
    const e = battle(events);
    e.grid.fill(0);
    fillRow(e, BATTLE_HEIGHT - 1, [1, 2, 3]);
    fillRow(e, BATTLE_HEIGHT - 1, [0], [3, 4]);
    e.hardDrop();
    assert.deepEqual(events.filter(x => x.name === 'attack'), [{ name: 'attack', rows: 1 }]);
    assert.equal(e.score, 100);
});

test('в обычной игре кольцо никого не атакует', () => {
    const events = [];
    const e = make(O, events);
    fillRow(e, HEIGHT - 1, [1, 2, 3]);
    fillRow(e, HEIGHT - 1, [0], [5, 6]);
    e.hardDrop();
    assert.equal(events.some(x => x.name === 'attack'), false);
});

test('присланные ряды поднимают башню, когда фигура закрепилась', () => {
    const events = [];
    const e = battle(events);
    e.receive(2);
    assert.equal(e.pending, 2);
    assert.equal(greyRow(e, 0, BATTLE_HEIGHT - 5).some(Boolean), false, 'пока фигура летит, башня не меняется');
    e.hardDrop();
    assert.equal(e.pending, 0);
    assert.ok(greyRow(e, 2, BATTLE_HEIGHT - 6).includes(GREY));
    assert.equal(greyRow(e, 2, BATTLE_HEIGHT - 7).some(Boolean), false);
    assert.deepEqual(events.filter(x => x.name === 'rise'), [{ name: 'rise', rows: 2 }]);
});

test('своё кольцо сначала снимает ряды, идущие от соперника', () => {
    const events = [];
    const e = battle(events);
    e.grid.fill(0);
    e.receive(3);
    fillRow(e, BATTLE_HEIGHT - 1, [1, 2, 3]);
    fillRow(e, BATTLE_HEIGHT - 1, [0], [3, 4]);
    e.hardDrop();
    assert.equal(e.pending, 2);
    assert.equal(events.some(x => x.name === 'attack'), false);
    assert.equal(events.some(x => x.name === 'rise'), false, 'в ход с кольцом башня не поднимается');
});

test('если присланным рядам нет места, игра окончена', () => {
    const e = battle();
    fillRow(e, 1, [2], [0]);
    e.receive(4);
    e.hardDrop();
    assert.equal(e.over, true);
});

test('в битве скорость растёт со временем, в обычной игре — нет', () => {
    const [fast, plain] = [battle(), make(O)];
    fast.elapsed = plain.elapsed = 60000;
    assert.equal(fast.speed, 4);
    assert.equal(plain.speed, 1);
    assert.ok(fast.interval < plain.interval);
});

test('серые ряды переживают передачу по сети', () => {
    const { grid } = battle();
    assert.deepEqual(gridFromString(gridToString(grid), BATTLE_WIDTH, BATTLE_HEIGHT), grid);
    assert.equal(gridFromString(gridToString(grid)), null, 'поле классики другого размера');
});

test('размер поля: классика 11×19, битва 8×20', () => {
    const [solo, fight] = [new Engine(), battle()];
    assert.deepEqual([solo.width, solo.height, solo.grid.length], [11, 19, 11 * 19 * SIDES]);
    assert.deepEqual([fight.width, fight.height, fight.grid.length], [8, 20, 8 * 20 * SIDES]);
    const old = { ...solo.save(), grid: '0'.repeat(12 * 20 * SIDES) };
    assert.equal(solo.load(old), false, 'партию на прежнем поле продолжить нельзя');
});

test('линейка показывает самый заполненный ряд', () => {
    const e = make(O);
    assert.deepEqual(e.bestRow, { y: HEIGHT - 1, filled: 0 });
    fillRow(e, HEIGHT - 1, [0]);
    fillRow(e, HEIGHT - 3, [1, 2], [0]);
    assert.deepEqual(e.bestRow, { y: HEIGHT - 3, filled: (WIDTH - 1) * 2 });
    fillRow(e, HEIGHT - 5, [1, 2], [0]);
    assert.equal(e.bestRow.y, HEIGHT - 3, 'при равенстве — нижний');
    assert.deepEqual(bestRow(new Uint8Array(160), 5, 8), { y: 7, filled: 0 });
});
