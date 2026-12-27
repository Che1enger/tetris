import { useEffect, useRef } from 'react';
import { onBack } from '../lib/native';
import { setTopColor } from '../lib/theme';

export const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
export const isTouch = () => window.matchMedia('(pointer: coarse)').matches;

/** Кнопка «назад» в Android, пока открыт этот экран или окно. */
export function useBackButton(handler, active = true) {
    const latest = useRef(handler);
    useEffect(() => {
        latest.current = handler;
    });
    useEffect(() => (active ? onBack(() => latest.current()) : undefined), [active]);
}

/** Экран, цвет которого доходит до верхнего края: под него подстраиваются часы и заряд. */
export function useTopColor(color, active = true) {
    useEffect(() => {
        if (!active) return undefined;
        setTopColor(color);
        return () => setTopColor(null);
    }, [color, active]);
}
