/** Миниатюры режимов: башня с угла, собранная из тех же блоков, что и в игре. */
const [PINK, RED, GREEN, BLUE, ORANGE, , YELLOW, GREY] = [
    '#fe8fd1', '#fb4b4d', '#2fcf8a', '#229cff', '#ff9248', '#b765d1', '#ffcf1f', '#a3a39b',
];

const SLOPE = 0.42;

/**
 * Клетка на видимой грани. Колонки считаются от угла: −1, −2… влево, 1, 2… вправо;
 * ряды — от нижнего.
 */
const Cell = ({ tower, column, row, fill, inset = 0.35, ...rest }) => {
    const { x, y, unit } = tower;
    const dir = Math.sign(column);
    const near = (Math.abs(column) - 1) * unit + inset;
    const far = near + unit - inset * 2;
    const at = (distance, height) => `${x + dir * distance},${y - distance * SLOPE - height}`;
    const [low, high] = [row * unit * 1.12 + inset, (row + 1) * unit * 1.12 - inset];
    return (
        <polygon
            points={[at(near, low), at(far, low), at(far, high), at(near, high)].join(' ')}
            fill={fill}
            {...rest}
        />
    );
};

const Tower = ({ tower, cells }) => {
    const { x, y, unit, width, height } = tower;
    const w = width * unit;
    const h = height * unit * 1.12;
    const lift = w * SLOPE;
    return (
        <g>
            <polygon points={`${x},${y} ${x - w},${y - lift} ${x - w},${y - lift - h} ${x},${y - h}`} fill="#1b1b1b" />
            <polygon points={`${x},${y} ${x + w},${y - lift} ${x + w},${y - lift - h} ${x},${y - h}`} fill="#0c0c0c" />
            <polygon
                points={`${x},${y - h} ${x - w},${y - lift - h} ${x},${y - lift * 2 - h} ${x + w},${y - lift - h}`}
                fill="#3a3a3a"
            />
            {cells.map(([column, row, fill]) => (
                <Cell key={`${column} ${row}`} tower={tower} column={column} row={row} fill={fill} />
            ))}
        </g>
    );
};

const ARTS = {
    classic: () => {
        const tower = { x: 40, y: 73, unit: 6.6, width: 4, height: 6 };
        const floor = [
            [-4, 0, BLUE], [-3, 0, BLUE], [-2, 0, RED], [-1, 0, RED], [1, 0, YELLOW], [2, 0, YELLOW], [4, 0, PINK],
            [-4, 1, BLUE], [-2, 1, RED], [1, 1, YELLOW], [2, 1, YELLOW],
        ];
        const falling = [[1, 4], [2, 4], [3, 4], [2, 3]].map(([c, r]) => [c, r, GREEN]);
        return <Tower tower={tower} cells={[...floor, ...falling]} />;
    },
    place: () => {
        const tower = { x: 40, y: 72, unit: 8.4, width: 3, height: 5 };
        const cells = [[-3, 0, RED], [-2, 0, RED], [-3, 1, RED], [2, 0, BLUE], [3, 0, BLUE], [3, 1, BLUE]];
        return (
            <>
                <Tower tower={tower} cells={cells} />
                {[[-2, 3], [-1, 3], [1, 3], [1, 2]].map(([c, r]) => (
                    <Cell
                        key={`${c} ${r}`}
                        tower={tower}
                        column={c}
                        row={r}
                        fill={YELLOW}
                        inset={0}
                        stroke="#fff"
                        strokeWidth="1.6"
                        strokeLinejoin="round"
                    />
                ))}
            </>
        );
    },
    battle: () => {
        const left = { x: 21, y: 70, unit: 5, width: 3, height: 8 };
        const right = { x: 59, y: 70, unit: 5, width: 3, height: 8 };
        const grey = [-3, -2, 1, 3].flatMap(c => [0, 1, 2].map(r => [c, r, GREY]));
        return (
            <>
                <Tower tower={left} cells={[[-3, 0, GREEN], [-2, 0, GREEN], [1, 0, PINK], [2, 0, PINK], [2, 1, PINK]]} />
                <Tower tower={right} cells={[...grey, [-3, 3, ORANGE], [-2, 3, ORANGE], [1, 3, BLUE], [1, 4, BLUE]]} />
                <path
                    d="M32 26h11v-6l12 10-12 10v-6H32z"
                    fill="#fff"
                    stroke="#121212"
                    strokeWidth="2"
                    strokeLinejoin="round"
                />
            </>
        );
    },
};

const ModeArt = ({ mode }) => {
    const Art = ARTS[mode];
    return (
        <svg className={`art art--${mode}`} viewBox="0 0 80 80" aria-hidden="true">
            <Art />
        </svg>
    );
};

export default ModeArt;
