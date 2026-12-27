import { useEffect, useRef } from 'react';
import { isTouch, useBackButton } from './hooks';

/** Шторка закрывается, если её сдвинули вниз на столько или быстро смахнули. */
const CLOSE_AFTER = 90;
const CLOSE_SPEED = 0.6;

/** Шторку можно стянуть вниз за верхнюю часть. */
function useDragDown(sheet, onDrag) {
    const drag = useRef(null);
    if (!onDrag) return {};
    const settle = event => {
        const from = drag.current;
        if (!from) return;
        drag.current = null;
        const { style } = sheet.current;
        const shift = event.clientY - from.y;
        const speed = shift / Math.max(1, event.timeStamp - from.time);
        const closes = event.type === 'pointerup' && (shift > CLOSE_AFTER || (shift > 20 && speed > CLOSE_SPEED));
        style.transition = 'transform 0.2s ease-out';
        style.transform = closes ? 'translateY(100%)' : '';
        if (closes) setTimeout(onDrag, 180);
    };
    return {
        onPointerDown: event => {
            event.currentTarget.setPointerCapture(event.pointerId);
            drag.current = { y: event.clientY, time: event.timeStamp };
            sheet.current.style.transition = 'none';
        },
        onPointerMove: event => {
            if (!drag.current) return;
            sheet.current.style.transform = `translateY(${Math.max(0, event.clientY - drag.current.y)}px)`;
        },
        onPointerUp: settle,
        onPointerCancel: settle,
    };
}

/**
 * Шторка поверх экрана, на планшете и компьютере — окно. С клавиатурой фокус сразу попадает на поле или главную кнопку.
 * onClose закрывает её по Esc и касанию мимо, onBack — кнопкой «назад», onDrag — если стянуть вниз
 * (по умолчанию оба делают то же, что onClose).
 */
const Dialog = ({ title, onClose, onBack = onClose, onDrag = onClose, children }) => {
    const ref = useRef(null);
    const dragDown = useDragDown(ref, onDrag);
    useBackButton(onBack, Boolean(onBack));
    useEffect(() => {
        const target = isTouch() ? ref.current : ref.current.querySelector('input, .button--primary');
        target?.focus({ preventScroll: true });
    }, []);
    useEffect(() => {
        if (!onClose) return undefined;
        const onKey = event => event.key === 'Escape' && onClose();
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [onClose]);
    return (
        <div className="overlay" onClick={event => event.target === event.currentTarget && onClose?.()}>
            <div className="dialog" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={ref}>
                <div className={`dialog__head${onDrag ? ' dialog__head--drag' : ''}`} {...dragDown}>
                    <h2 className="dialog__title">{title}</h2>
                </div>
                {children}
            </div>
        </div>
    );
};

export default Dialog;
