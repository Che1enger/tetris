import { forwardRef, memo, useImperativeHandle, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { PIECES, SIDES } from '../game/engine';
import { SIDE_COLORS } from '../game/palette';

const SIDE_LIST = Array.from({ length: SIDES }, (_, i) => i);

/**
 * Лента миниатюр: четыре грани башни рядом, грань перед игроком — в рамке.
 * Рисуется по команде draw(grid, { side, piece }), без перерисовки React. Фигура сдвигается
 * часто, поэтому перерисовываем только те грани, на которых что-то изменилось.
 */
const SideStrip = forwardRef(({ width, height, cell, palette, label, onPick, small }, ref) => {
    const { t } = useTranslation();
    const root = useRef(null);

    useImperativeHandle(ref, () => {
        const drawn = []; // что сейчас нарисовано на каждой грани
        return {
            draw(grid, { side: current, piece }) {
                const frames = root.current?.children;
                if (!frames) return;
                const ratio = window.devicePixelRatio || 1;
                const size = Math.max(1, Math.round(cell * ratio));
                for (let side = 0; side < SIDES; side++) {
                    const frame = frames[side];
                    frame.classList.toggle('is-current', side === current);
                    const cells = piece?.side === side ? PIECES[piece.type]?.rotations[piece.rot] : null;
                    const content = [
                        size,
                        cells && [piece.type, piece.rot, piece.x, piece.y],
                        grid.subarray(side * height * width, (side + 1) * height * width),
                    ].join();
                    if (content === drawn[side]) continue;
                    drawn[side] = content;
                    const canvas = frame.querySelector('canvas');
                    if (canvas.width !== width * size) {
                        canvas.width = width * size;
                        canvas.height = height * size;
                        canvas.style.width = `${(width * size) / ratio}px`;
                    }
                    const ctx = canvas.getContext('2d');
                    ctx.fillStyle = '#1b1b1b';
                    ctx.fillRect(0, 0, canvas.width, canvas.height);
                    for (let y = 0; y < height; y++) {
                        const start = (side * height + y) * width;
                        let full = true;
                        for (let x = 0; full && x < width; x++) full = grid[start + x] !== 0;
                        for (let x = 0; x < width; x++) {
                            const value = grid[start + x];
                            if (!value) continue;
                            ctx.fillStyle = full ? '#fff' : palette[value];
                            ctx.fillRect(x * size, y * size, size, size);
                        }
                    }
                    if (!cells) continue;
                    ctx.fillStyle = '#fff';
                    for (let i = 0; i < 8; i += 2) {
                        ctx.fillRect((piece.x + cells[i]) * size, (piece.y + cells[i + 1]) * size, size, size);
                    }
                }
            },
        };
    }, [width, height, cell, palette]);

    const Frame = onPick ? 'button' : 'span';
    return (
        <div className={`strip${small ? ' strip--small' : ''}`} role="group" aria-label={label} ref={root}>
            {SIDE_LIST.map(side => (
                <Frame
                    key={side}
                    className="strip__frame"
                    style={{ '--side': SIDE_COLORS[side] }}
                    {...(onPick && { onClick: () => onPick(side), 'aria-label': t('game.showSide', { side: side + 1 }) })}
                >
                    <canvas width={width} height={height} style={{ width: width * cell }} aria-hidden="true" />
                    {!small && <i>{side + 1}</i>}
                </Frame>
            ))}
        </div>
    );
});
SideStrip.displayName = 'SideStrip';

export default memo(SideStrip);
