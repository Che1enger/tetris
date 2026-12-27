const PATHS = {
    back: 'M14.5 5.5L8 12l6.5 6.5',
    left: 'M20 12H4M10 6l-6 6 6 6',
    right: 'M4 12h16M14 6l6 6-6 6',
    down: 'M12 4v16M6 14l6 6 6-6',
    drop: 'M12 3v12M6.5 9.5L12 15l5.5-5.5M5 20h14',
    rotate: 'M19.5 5v5h-5M19 10a7.5 7.5 0 1 0 .5 4',
    pause: 'M8.5 5v14M15.5 5v14',
    next: 'M9.5 6l6 6-6 6',
    external: 'M9 5.5H5.5v13h13V15M13.5 5h5.5v5.5M18.5 5.5L11 13',
    restart: 'M4.5 5v5h5M5 10a7.5 7.5 0 1 1-.5 4',
    tower: 'M12 3l8 3.6v10.8L12 21l-8-3.6V6.6zM4 6.6l8 3.6 8-3.6M12 10.2V21',
    trophy: 'M8 4h8v6a4 4 0 0 1-8 0zM8 5.5H4.5c0 3 1.2 4.8 3.8 5M16 5.5h3.5c0 3-1.2 4.8-3.8 5M12 14v4M8.5 20h7',
    person: 'M12 11.5a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20.5c.6-4 3.7-6 7.5-6s6.9 2 7.5 6',
    dropper: 'M13 6l5 5M11.5 7.5l5 5-8 8H4v-4.5zM15 4.5a2.5 2.5 0 0 1 4.5 4.5L18 11l-5-5z',
};

const Icon = ({ name }) => (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
        <path d={PATHS[name]} />
    </svg>
);

export default Icon;
