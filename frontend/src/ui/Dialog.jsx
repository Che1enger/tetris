import { useEffect, useRef } from 'react';

/** Окно поверх игры. Фокус сразу попадает на главную кнопку. */
const Dialog = ({ title, children }) => {
    const ref = useRef(null);
    useEffect(() => {
        ref.current.querySelector('.button--primary')?.focus({ preventScroll: true });
    }, []);
    return (
        <div className="overlay">
            <div className="dialog" role="dialog" aria-modal="true" aria-label={title} ref={ref}>
                <h2 className="dialog__title">{title}</h2>
                {children}
            </div>
        </div>
    );
};

export default Dialog;
