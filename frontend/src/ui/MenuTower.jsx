import { useEffect, useRef } from 'react';
import { buildDemoGrid } from '../game/demo';
import { TowerRenderer } from '../game/renderer';
import { prefersReducedMotion } from './hooks';

const TURN_EVERY = 4500;

/** Башня в главном меню: время от времени поворачивается, и вместе с ней меняется небо. */
const MenuTower = ({ blockColor, onTurn }) => {
    const canvasRef = useRef(null);

    useEffect(() => {
        const canvas = canvasRef.current;
        const reducedMotion = prefersReducedMotion();
        let renderer;
        try {
            renderer = new TowerRenderer(canvas, { view: 'menu', blockColor, reducedMotion });
        } catch {
            return undefined; // меню работает и без 3D
        }
        renderer.setGrid(buildDemoGrid());
        const observer = new ResizeObserver(([entry]) =>
            renderer.resize(entry.contentRect.width, entry.contentRect.height),
        );
        observer.observe(canvas.parentElement);

        let last = performance.now();
        let raf = requestAnimationFrame(function loop(now) {
            raf = requestAnimationFrame(loop);
            renderer.frame(Math.min(now - last, 100) / 1000);
            last = now;
        });
        const turn = () => {
            if (document.hidden) return;
            renderer.turnBy(1);
            onTurn(renderer.side);
        };
        const timer = reducedMotion ? 0 : setInterval(turn, TURN_EVERY);
        canvas.dataset.ready = '';
        return () => {
            clearInterval(timer);
            cancelAnimationFrame(raf);
            observer.disconnect();
            renderer.dispose();
        };
    }, [blockColor, onTurn]);

    return <canvas ref={canvasRef} className="menu__canvas" aria-hidden="true" />;
};

export default MenuTower;
