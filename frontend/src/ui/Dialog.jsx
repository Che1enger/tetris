import { useEffect, useRef } from 'react';
import { isTouch } from './hooks';

/** Окно поверх игры: на телефоне выезжает снизу. С клавиатурой фокус сразу попадает на главную кнопку. */
const Dialog = ({ title, onClose, children }) => {
    const ref = useRef(null);
    useEffect(() => {
        const target = isTouch() ? ref.current : ref.current.querySelector('.button--primary');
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
