import { PIECES } from '../game/engine';

/** Плоский рисунок фигуры. cells — пары x, y; box — поле [ширина, высота] в клетках, посередине которого она стоит. */
export const Blocks = ({ cells, color, box, className = 'preview' }) => {
    const xs = cells.filter((_, i) => i % 2 === 0);
    const ys = cells.filter((_, i) => i % 2 === 1);
    const [left, top] = [Math.min(...xs), Math.min(...ys)];
    const width = Math.max(...xs) - left + 1;
    const height = Math.max(...ys) - top + 1;
    const [w, h] = box ?? [width, height];
    return (
        <svg
            className={className}
            viewBox={`${left - (w - width) / 2} ${top - (h - height) / 2} ${w} ${h}`}
            fill={color}
            aria-hidden="true"
        >
            {xs.map((x, i) => (
                <rect key={i} x={x + 0.04} y={ys[i] + 0.04} width="0.92" height="0.92" rx="0.13" />
            ))}
        </svg>
    );
};

const PiecePreview = ({ type, palette }) =>
    type ? <Blocks cells={PIECES[type].rotations[0]} color={palette[type]} box={[4, 4]} /> : null;

export default PiecePreview;
