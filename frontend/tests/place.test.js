import test from 'node:test';
import assert from 'node:assert/strict';
import { PLACE_HEIGHT, PLACE_WIDTH, PlaceEngine, RING, SHAPES, placeIndex } from '../src/game/place.js';

const find = (...rows) => {
    const cells = rows.flatMap((row, y) => [...row].flatMap((v, x) => (v === '1' ? [x, y] : [])));
    return SHAPES.findIndex(shape => shape && shape.cells.join() === cells.join());
};
const DOT = find('1');
const LINE = find('111');
const FIVE = find('11111');
const SQUARE = find('11', '11');
const BIG = find('111', '111', '111');

const make = (tray, events = []) => {
    const e = new PlaceEngine({ onEvent: (name, data) => events.push({ name, ...data }) });
    e.tray = tray;
    events.length = 0;
    return e;
};
const fillRing = (e, y, skip = []) => {
    for (let c = 0; c < RING; c++) if (!skip.includes(c)) e.grid[placeIndex(c, y)] = 1;
};

test('кольцо обходит все клетки ряда ровно один раз', () => {
    const seen = new Set();
    for (let y = 0; y < PLACE_HEIGHT; y++) for (let c = 0; c < RING; c++) seen.add(placeIndex(c, y));
    assert.equal(seen.size, RING * PLACE_HEIGHT);
    assert.equal(placeIndex(-1, 0), placeIndex(RING - 1, 0));
    assert.equal(placeIndex(RING, 3), placeIndex(0, 3));
});

test('фигуру можно поставить через угол башни', () => {
    const e = make([LINE, DOT, DOT]);
    assert.equal(e.place(0, PLACE_WIDTH - 1, 2), true);
    const sides = [...e.grid.keys()].filter(i => e.grid[i]).map(i => Math.floor(i / (PLACE_WIDTH * PLACE_HEIGHT)));
    assert.deepEqual(sides, [0, 1, 1]);
    assert.equal(e.score, 3);
    assert.deepEqual(e.tray, [0, DOT, DOT]);
});

test('и через угол между последней и первой гранью', () => {
    const e = make([LINE, DOT, DOT]);
    assert.equal(e.place(0, RING - 1, 0), true);
    assert.ok(e.grid[placeIndex(RING - 1, 0)] && e.grid[placeIndex(0, 0)] && e.grid[placeIndex(1, 0)]);
});

test('на занятое место и за край башни поставить нельзя', () => {
    const e = make([SQUARE, SQUARE, DOT]);
    assert.equal(e.place(0, 3, PLACE_HEIGHT - 1), false);
    assert.equal(e.place(0, 3, -1), false);
    assert.equal(e.place(0, 3, 0), true);
    assert.equal(e.place(1, 4, 1), false);
    assert.equal(e.place(0, 10, 0), false, 'пустая ячейка лотка');
    assert.deepEqual(e.tray, [0, SQUARE, DOT]);
});

test('замкнутое кольцо исчезает, ряды над ним остаются на месте', () => {
    const events = [];
    const e = make([LINE, DOT, DOT], events);
    fillRing(e, 5, [0, 1, 2]);
    e.grid[placeIndex(7, 4)] = 2;
    assert.deepEqual(e.ringsAfter(LINE, 0, 5), [5]);
    assert.deepEqual(e.ringsAfter(LINE, 0, 6), []);
    e.place(0, 0, 5);
    assert.equal(e.score, 103);
    assert.equal(e.rings, 1);
    assert.equal(e.grid[placeIndex(7, 4)], 2);
    assert.equal(e.grid.filter(Boolean).length, 1);
    const { rows, points, before } = events.find(x => x.name === 'clear');
    assert.deepEqual([rows, points], [[5], 100]);
    assert.equal(before.filter(Boolean).length, RING + 1);
});

test('два кольца одним ходом дороже, чем два подряд', () => {
    const e = make([SQUARE, DOT, DOT]);
    fillRing(e, 6, [0, 1]);
    fillRing(e, 7, [0, 1]);
    e.place(0, 0, 6);
    assert.equal(e.score, 4 + 400);
});

test('новый лоток приходит, когда поставлены все три фигуры', () => {
    const e = make([DOT, DOT, DOT]);
    e.place(0, 0, 0);
    e.place(1, 2, 0);
    assert.deepEqual(e.tray, [0, 0, DOT]);
    e.place(2, 4, 0);
    assert.equal(e.tray.filter(Boolean).length, 3);
});

test('игра кончается, когда ничего из лотка не помещается', () => {
    const events = [];
    const e = make([DOT, FIVE, BIG], events);
    // Шахматная доска: свободны только одиночные клетки.
    for (let y = 0; y < PLACE_HEIGHT; y++) for (let c = 0; c < RING; c++) if ((c + y) % 2) e.grid[placeIndex(c, y)] = 1;
    e.place(0, 0, 0);
    assert.equal(e.over, true);
    assert.equal(events.at(-1).name, 'over');
    assert.equal(e.place(1, 0, 0), false);
});

test('в новом лотке всегда есть фигура, которая помещается', () => {
    const e = make([DOT, 0, 0]);
    for (let y = 0; y < PLACE_HEIGHT; y++) for (let c = 0; c < RING; c++) if ((c + y) % 2) e.grid[placeIndex(c, y)] = 1;
    e.random = () => 0.9999; // самая большая фигура
    e.place(0, 0, 0);
    assert.equal(e.over, false);
    assert.ok(e.canContinue);
});

test('партию можно сохранить и продолжить', () => {
    const e = make([LINE, SQUARE, DOT]);
    e.place(0, 4, 3);
    const copy = new PlaceEngine();
    assert.equal(copy.load(JSON.parse(JSON.stringify(e.save()))), true);
    assert.deepEqual(copy.grid, e.grid);
    assert.deepEqual([copy.tray, copy.score, copy.rings], [e.tray, e.score, e.rings]);
});

test('испорченное сохранение не загружается', () => {
    const e = new PlaceEngine();
    const good = e.save();
    for (const bad of [null, {}, { ...good, grid: 'x' }, { ...good, tray: [99, 1, 1] }, { ...good, tray: [0, 0, 0] }]) {
        assert.equal(e.load(bad), false);
    }
});
