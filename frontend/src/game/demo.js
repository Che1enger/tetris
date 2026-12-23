import { Engine, PIECES, PIECE_TYPES, SIDES, WIDTH } from './engine.js';

/** Складывает правдоподобную недостроенную башню для главного меню. */
export function buildDemoGrid(piecesPerSide = 33, seed = 11) {
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const engine = new Engine({ random });
    for (let i = 0; i < piecesPerSide * SIDES; i++) {
        const side = i % SIDES;
        const type = 1 + Math.floor(random() * PIECE_TYPES);
        let best = null;
        for (let rot = 0; rot < 4; rot++) {
            for (let x = -1; x < WIDTH; x++) {
                engine.piece = { type, rot, x, y: 0, side };
                if (engine.collides(x, 0, side, rot)) continue;
                const y = engine.landingY;
                const cells = PIECES[type].rotations[rot];
                let value = random() * 26;
                for (let c = 0; c < 8; c += 2) {
                    value += y + cells[c + 1];
                    engine.piece.y = y;
                    const below = y + cells[c + 1] + 1;
                    const covered = cells.some((v, k) => k % 2 === 0 && v === cells[c] && cells[k + 1] === cells[c + 1] + 1);
                    const hole = below < 20 && !covered && !engine.grid[(side * 20 + below) * WIDTH + x + cells[c]];
                    if (hole) value -= 5;
                }
                if (!best || value > best.value) best = { value, rot, x };
            }
        }
        if (!best) continue;
        engine.piece = { type, rot: best.rot, x: best.x, y: 0, side };
        engine.hardDrop();
        if (engine.over) break;
    }
    return engine.grid;
}
