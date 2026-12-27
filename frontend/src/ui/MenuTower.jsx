import { useEffect, useRef } from 'react';
import { buildDemoGrid, buildPlaceDemo } from '../game/demo';
import { BATTLE_HEIGHT, BATTLE_WIDTH, HEIGHT, WIDTH } from '../game/engine';
import { PLACE_HEIGHT, PLACE_WIDTH } from '../game/place';
import { TowerRenderer } from '../game/renderer';
import { prefersReducedMotion } from './hooks';

const TURN_EVERY = 4500;
const TOWERS = {
    classic: { size: { width: WIDTH, height: HEIGHT }, build: () => buildDemoGrid() },
    place: { size: { width: PLACE_WIDTH, height: PLACE_HEIGHT }, build: buildPlaceDemo },
    battle: { size: { width: BATTLE_WIDTH, height: BATTLE_HEIGHT }, build: () => buildDemoGrid({ battle: true }) },
};

/** Башня выбранного режима в меню: время от времени сама поворачивается, и её можно крутить пальцем. */
const MenuTower = ({ mode, blockColor }) => {
    const canvasRef = useRef(null);
    const rendererRef = useRef(null);

    useEffect(() => {
        const canvas = canvasRef.current;
        const reducedMotion = prefersReducedMotion();
        let renderer;
        try {
            renderer = new TowerRenderer(canvas, { view: 'menu', blockColor, reducedMotion });
        } catch {
            return undefined; // меню работает и без 3D
        }
        rendererRef.current = renderer;
        // Пока открыта другая вкладка, экран спрятан и его размер нулевой.
        const observer = new ResizeObserver(([{ contentRect: { width, height } }]) => {
            if (width && height) renderer.resize(width, height);
        });
        observer.observe(canvas.parentElement);

        let grabbed = null;
        const down = event => {
            canvas.setPointerCapture(event.pointerId);
            grabbed = event.clientX;
        };
        const move = event => {
            if (grabbed === null) return;
            renderer.turn -= (event.clientX - grabbed) / (renderer.cellSize * renderer.columns);
            renderer.turnTarget = renderer.turn;
            renderer.dirty = true;
            grabbed = event.clientX;
        };
        const up = () => {
            grabbed = null;
            renderer.turnTarget = Math.round(renderer.turn);
        };
        canvas.addEventListener('pointerdown', down);
        canvas.addEventListener('pointermove', move);
        canvas.addEventListener('pointerup', up);
        canvas.addEventListener('pointercancel', up);

        let last = performance.now();
        let raf = requestAnimationFrame(function loop(now) {
            raf = requestAnimationFrame(loop);
            if (!canvas.offsetParent) return;
            renderer.frame(Math.min(now - last, 100) / 1000);
            last = now;
        });
        const turn = () => canvas.offsetParent && !document.hidden && grabbed === null && renderer.turnBy(1);
        const timer = reducedMotion ? 0 : setInterval(turn, TURN_EVERY);
        return () => {
            clearInterval(timer);
            cancelAnimationFrame(raf);
            observer.disconnect();
            canvas.removeEventListener('pointerdown', down);
            canvas.removeEventListener('pointermove', move);
            canvas.removeEventListener('pointerup', up);
            canvas.removeEventListener('pointercancel', up);
            renderer.dispose();
            rendererRef.current = null;
        };
    }, [blockColor]);

    useEffect(() => {
        const renderer = rendererRef.current;
        if (!renderer) return;
        const { size, build } = TOWERS[mode];
        renderer.setTower(size);
        renderer.setGrid(build());
        // Новая башня въезжает поворотом, чтобы смена режима была заметна.
        renderer.faceSide(renderer.reducedMotion ? 0 : -0.6);
        renderer.turnTarget = 0;
        canvasRef.current.dataset.ready = mode;
    }, [mode, blockColor]);

    return <canvas ref={canvasRef} className="home__canvas" aria-hidden="true" />;
};

export default MenuTower;
