import { forwardRef, memo, useImperativeHandle, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { SIDES, bestRow } from '../game/engine';
import { SIDE_COLORS } from '../game/palette';

const GAP = 6; // просвет между гранями, px
const SIDE_LIST = Array.from({ length: SIDES }, (_, i) => i);

/**
 * Развёрнутое кольцо: по делению на каждую колонку вокруг башни. Показывает ряд,
 * которому осталось меньше всего до замыкания: жёлтое — заполнено, деления — дыры.
 * Указатель стоит над фигурой, а в «Расстановке» его можно вести, чтобы крутить башню.
 */
const Ruler = forwardRef(({ width, height, aside, onTurn }, ref) => {
    const { t } = useTranslation();
    const total = width * SIDES;
    const [row, setRow] = useState({ filled: 0, marks: '0'.repeat(total) });
    const pointer = useRef(null);
    const track = useRef(null);

    useImperativeHandle(
        ref,
        () => ({
            fill(grid) {
                const { y, filled } = bestRow(grid, width, height);
                let marks = '';
                for (let side = 0; side < SIDES; side++) {
                    const start = (side * height + y) * width;
                    for (let x = 0; x < width; x++) marks += grid[start + x] ? '1' : '0';
                }
                setRow(current => (current.marks === marks ? current : { filled, marks }));
            },
            /** @param {number} column середина фигуры, в колонках кольца */
            point(column) {
                if (!pointer.current) return;
                const part = column / total;
                const side = Math.min(SIDES - 1, Math.floor(column / width));
                const shift = side * GAP - part * GAP * (SIDES - 1);
                pointer.current.style.transform = `translateX(calc(${part * 100}% + ${shift}px))`;
            },
        }),
        [width, height, total],
    );

    const turn = event => {
        const box = track.current.getBoundingClientRect();
        const part = Math.min(0.999, Math.max(0, (event.clientX - box.left) / box.width));
        onTurn(part * total);
    };
    const handlers = onTurn && {
        onPointerDown: event => {
            event.currentTarget.setPointerCapture(event.pointerId);
            turn(event);
        },
        onPointerMove: event => event.currentTarget.hasPointerCapture(event.pointerId) && turn(event),
    };

    return (
        <div className={`ruler${onTurn ? ' ruler--turns' : ''}`} {...handlers}>
            <div className="ruler__labels">
                <span>{t('game.ring', { filled: row.filled, total })}</span>
                <span>{aside}</span>
            </div>
            <div className="ruler__track" ref={track} aria-hidden="true">
                <span className="ruler__lane">
                    <i className="ruler__pointer" ref={pointer} />
                </span>
                {SIDE_LIST.map(side => (
                    <div key={side} className="ruler__side" style={{ '--side': SIDE_COLORS[side] }}>
                        {[...row.marks.slice(side * width, (side + 1) * width)].map((mark, x) => (
                            <b key={x} className={mark === '1' ? 'is-filled' : undefined} />
                        ))}
                    </div>
                ))}
            </div>
        </div>
    );
});
Ruler.displayName = 'Ruler';

export default memo(Ruler);
