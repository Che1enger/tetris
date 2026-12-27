import { useEffect, useRef } from 'react';
import { isTouch, useBackButton } from './hooks';

/**
 * Окно поверх игры: на телефоне выезжает снизу. С клавиатурой фокус сразу попадает на поле или главную кнопку.
 * onClose закрывает его по Esc и касанию мимо, onBack — кнопкой «назад» (по умолчанию то же, что onClose).
 */
const Dialog = ({ title, onClose, onBack = onClose, children }) => {
    const ref = useRef(null);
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
                <h2 className="dialog__title">{title}</h2>
                {children}
            </div>
        </div>
    );
};

export default Dialog;
