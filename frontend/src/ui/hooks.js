import { useEffect } from 'react';

/** Небо за башней: каждой грани соответствует своё время суток. */
export function useSky(side) {
    useEffect(() => {
        document.documentElement.dataset.side = side;
    }, [side]);
}

export const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
export const isTouch = () => window.matchMedia('(pointer: coarse)').matches;
