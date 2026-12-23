import { PIECES } from '../game/engine';

const PiecePreview = ({ type, palette }) => {
    if (!type) return null;
    const cells = PIECES[type].rotations[0];
    const xs = cells.filter((_, i) => i % 2 === 0);
    const ys = cells.filter((_, i) => i % 2 === 1);
    const [left, top] = [Math.min(...xs), Math.min(...ys)];
    const width = Math.max(...xs) - left + 1;
    const height = Math.max(...ys) - top + 1;
    return (
        <svg
            className="preview"
            viewBox={`${left - (4 - width) / 2} ${top - (4 - height) / 2} 4 4`}
            fill={palette[type]}
            aria-hidden="true"
        >
            {xs.map((x, i) => (
                <rect key={i} x={x + 0.05} y={ys[i] + 0.05} width="0.9" height="0.9" rx="0.16" />
            ))}
        </svg>
    );
};

export default PiecePreview;
