const PATHS = {
    left: 'M15 5l-7 7 7 7',
    right: 'M9 5l7 7-7 7',
    down: 'M5 9l7 7 7-7',
    drop: 'M12 3v12M6 10l6 6 6-6M5 21h14',
    rotate: 'M20 5v5h-5M19.5 10A8 8 0 1 0 20 14',
    pause: 'M8 5v14M16 5v14',
    sound: 'M4 9.5v5h3.5L12 19V5L7.5 9.5zM16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11',
    muted: 'M4 9.5v5h3.5L12 19V5L7.5 9.5zM16.5 9.5l5 5M21.5 9.5l-5 5',
};

const Icon = ({ name }) => (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
        <path d={PATHS[name]} />
    </svg>
);

export default Icon;
