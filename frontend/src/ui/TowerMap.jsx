import { forwardRef, useImperativeHandle, useRef } from 'react';
import { HEIGHT, PIECES, SIDES, WIDTH, cellIndex } from '../game/engine';
import { SIDE_COLORS } from '../game/palette';

const GAP = 1;
const FOOT = 2; // полоска под гранью: показывает, где сейчас фигура
const COLUMNS = SIDES * WIDTH + (SIDES - 1) * GAP;
const ROWS = HEIGHT + FOOT;

/** Развёртка башни: все четыре грани рядом. Рисуется по команде draw(grid, piece). */
const TowerMap = forwardRef(({ cell, palette, label }, ref) => {
    const canvasRef = useRef(null);

    useImperativeHandle(
        ref,
        () => ({
            draw(grid, piece) {
                const canvas = canvasRef.current;
                if (!canvas) return;
                const ratio = window.devicePixelRatio || 1;
                const size = Math.max(1, Math.round(cell * ratio));
                if (canvas.width !== COLUMNS * size) {
                    canvas.width = COLUMNS * size;
                    canvas.height = ROWS * size;
                    canvas.style.width = `${(COLUMNS * size) / ratio}px`;
                }
                const ctx = canvas.getContext('2d');
                ctx.clearRect(0, 0, canvas.width, canvas.height);
                for (let side = 0; side < SIDES; side++) {
                    const left = side * (WIDTH + GAP);
                    const current = piece?.side === side;
                    ctx.fillStyle = current ? '#1d2047' : 'rgba(29, 32, 71, 0.72)';
                    ctx.fillRect(left * size, 0, WIDTH * size, HEIGHT * size);
                    if (current) {
                        ctx.fillStyle = '#fff';
                        ctx.fillRect(left * size, (HEIGHT + 1) * size, WIDTH * size, size);
                    }
                    for (let y = 0; y < HEIGHT; y++) {
                        const start = cellIndex(side, 0, y);
                        let full = true;
                        for (let x = 0; full && x < WIDTH; x++) full = grid[start + x] !== 0;
                        for (let x = 0; x < WIDTH; x++) {
                            const value = grid[start + x];
                            if (!value) continue;
                            ctx.fillStyle = full ? '#fff' : palette ? palette[value] : SIDE_COLORS[side];
                            ctx.fillRect((left + x) * size, y * size, size, size);
                        }
                    }
                }
                const cells = PIECES[piece?.type]?.rotations[piece.rot];
                if (!cells) return;
                ctx.fillStyle = '#fff';
                for (let i = 0; i < 8; i += 2) {
                    const x = piece.side * (WIDTH + GAP) + piece.x + cells[i];
                    ctx.fillRect(x * size, (piece.y + cells[i + 1]) * size, size, size);
                }
            },
        }),
        [cell, palette],
    );

    return <canvas ref={canvasRef} className="tower-map" role="img" aria-label={label} />;
});
TowerMap.displayName = 'TowerMap';

export default TowerMap;
