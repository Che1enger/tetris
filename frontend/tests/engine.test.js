import test from 'node:test';
import assert from 'node:assert/strict';
import { BATTLE_WIDTH, Engine, GREY, WIDTH, HEIGHT, SIDES, PIECES, bestRow, gridFromString, gridToString } from '../src/game/engine.js';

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
    assert.equal(e.piece.x, 5);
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
    for (let i = 0; i < 5; i++) e.move(1);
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

test('заполнение ряда: только нижний ряд текущей грани, затем следующий', () => {
    const events = [];
    const e = make(O, events);
    e.grid[cellIndex(0, 3, HEIGHT - 1)] = T;
    assert.equal(e.fillRow(), true);
    assert.equal(e.grid[cellIndex(0, 3, HEIGHT - 1)], T, 'старый блок остаётся');
    assert.equal(events.find(event => event.name === 'fill').placed.length, WIDTH - 1);
    assert.deepEqual([0, 1, 2, 3].map(side => e.isRowFull(side, HEIGHT - 1)), [true, false, false, false]);
    e.fillRow();
    assert.equal(e.isRowFull(0, HEIGHT - 2), true);
    assert.equal(e.score, 0);
    assert.equal(e.assisted, true);
});

test('ряд, заполненный на четвёртой грани, замыкает кольцо', () => {
    const e = make(O);
    fillRow(e, HEIGHT - 1, [1, 2, 3]);
    e.grid[cellIndex(2, 5, HEIGHT - 2)] = T;
    e.fillRow();
    assert.deepEqual([e.score, e.rings, e.over], [100, 1, false]);
    assert.equal(e.grid.filter(Boolean).length, 1);
    assert.equal(e.grid[cellIndex(2, 5, HEIGHT - 1)], T, 'блок над кольцом опустился');
});

test('заполнение ряда приподнимает мешающую фигуру', () => {
    const e = make(O);
    e.piece.y = HEIGHT - 2;
    assert.equal(e.fillRow(), true);
    assert.equal(e.piece.y, HEIGHT - 3);
    assert.equal(e.collides(e.piece.x, e.piece.y, 0, 0), false);
});

test('заполнение рядов само по себе не заканчивает партию', () => {
    const e = make(O);
    let filled = 0;
    while (e.fillRow()) filled++;
    assert.equal(e.over, false);
    assert.equal(e.collides(e.piece.x, e.piece.y, 0, 0), false);
    assert.equal(filled, HEIGHT - 2, 'два верхних ряда заняты фигурой');
});

// ——— Битва ———

const battle = (events = []) =>
    new Engine({ random: always(O), battle: true, onEvent: (name, data) => events.push({ name, ...data }) });
const greyRow = (e, side, y) => [...e.grid.subarray(e.index(side, 0, y), e.index(side, 0, y) + e.width)];

test('битва начинается с четырёх серых рядов с просветом в две клетки', () => {
    const e = battle();
    for (let side = 0; side < SIDES; side++) {
        for (let y = HEIGHT - 4; y < HEIGHT; y++) {
            const row = greyRow(e, side, y);
            assert.equal(row.filter(v => v === 0).length, 2);
            assert.equal(row.filter(v => v === GREY).length, BATTLE_WIDTH - 2);
            assert.equal(row.indexOf(0) + 1, row.lastIndexOf(0), 'просвет сплошной');
        }
        assert.equal(greyRow(e, side, HEIGHT - 5).some(Boolean), false);
    }
    assert.equal(new Engine().grid.some(Boolean), false, 'в обычной игре их нет');
});

test('в битве кольцо отправляет ряд сопернику', () => {
    const events = [];
    const e = battle(events);
    e.grid.fill(0);
    fillRow(e, HEIGHT - 1, [1, 2, 3]);
    fillRow(e, HEIGHT - 1, [0], [3, 4]);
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
    assert.equal(greyRow(e, 0, HEIGHT - 5).some(Boolean), false, 'пока фигура летит, башня не меняется');
    e.hardDrop();
    assert.equal(e.pending, 0);
    assert.ok(greyRow(e, 2, HEIGHT - 6).includes(GREY));
    assert.equal(greyRow(e, 2, HEIGHT - 7).some(Boolean), false);
    assert.deepEqual(events.filter(x => x.name === 'rise'), [{ name: 'rise', rows: 2 }]);
});

test('своё кольцо сначала снимает ряды, идущие от соперника', () => {
    const events = [];
    const e = battle(events);
    e.grid.fill(0);
    e.receive(3);
    fillRow(e, HEIGHT - 1, [1, 2, 3]);
    fillRow(e, HEIGHT - 1, [0], [3, 4]);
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
    assert.deepEqual(gridFromString(gridToString(grid), BATTLE_WIDTH), grid);
    assert.equal(gridFromString(gridToString(grid)), null, 'поле классики другого размера');
});

test('линейка показывает самый заполненный ряд', () => {
    const e = make(O);
    assert.deepEqual(e.bestRow, { y: HEIGHT - 1, filled: 0 });
    fillRow(e, HEIGHT - 1, [0]);
    fillRow(e, HEIGHT - 3, [1, 2], [0]);
    assert.deepEqual(e.bestRow, { y: HEIGHT - 3, filled: 22 });
    fillRow(e, HEIGHT - 5, [1, 2], [0]);
    assert.equal(e.bestRow.y, HEIGHT - 3, 'при равенстве — нижний');
    assert.deepEqual(bestRow(new Uint8Array(160), 5, 8), { y: 7, filled: 0 });
});
