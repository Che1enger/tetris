const PATHS = {
    back: 'M14.5 5.5L8 12l6.5 6.5',
    left: 'M20 12H4M10 6l-6 6 6 6',
    right: 'M4 12h16M14 6l6 6-6 6',
    down: 'M12 4v16M6 14l6 6 6-6',
    drop: 'M12 3v12M6.5 9.5L12 15l5.5-5.5M5 20h14',
    rotate: 'M19.5 5v5h-5M19 10a7.5 7.5 0 1 0 .5 4',
    pause: 'M8.5 5v14M15.5 5v14',
    chevron: 'M6 9.5l6 6 6-6',
    ranking: 'M5 20v-7M12 20V4M19 20V10',
    person: 'M12 11.5a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20.5c.6-4 3.7-6 7.5-6s6.9 2 7.5 6',
    settings: 'M3.5 7.5h9M18 7.5h2.5M3.5 16.5H6M11.5 16.5h9M15.25 10.25a2.75 2.75 0 1 0 0-5.5 2.75 2.75 0 0 0 0 5.5zM8.75 19.25a2.75 2.75 0 1 0 0-5.5 2.75 2.75 0 0 0 0 5.5z',
    dropper: 'M13 6l5 5M11.5 7.5l5 5-8 8H4v-4.5zM15 4.5a2.5 2.5 0 0 1 4.5 4.5L18 11l-5-5z',
};

const Icon = ({ name }) => (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
        <path d={PATHS[name]} />
    </svg>
);

export default Icon;
