import { useCallback, useEffect, useRef, useState } from 'react';

const SHOWN = 1500;

/** Наклейка-реплика поверх башни. say(text, tone) показывает её на полторы секунды. */
// eslint-disable-next-line react-refresh/only-export-components
export function useCheer() {
    const [cheer, setCheer] = useState(null);
    const timer = useRef(0);
    useEffect(() => () => clearTimeout(timer.current), []);
    const say = useCallback((text, note, tone = 'sun') => {
        clearTimeout(timer.current);
        setCheer({ text, note, tone, key: Date.now() });
        timer.current = setTimeout(() => setCheer(null), SHOWN);
    }, []);
    return [cheer, say];
}

const Cheer = ({ cheer }) => (
    <div className="cheers" aria-live="polite">
        {cheer && (
            <p key={cheer.key} className={`cheer cheer--${cheer.tone}`}>
                <strong>{cheer.text}</strong>
                {cheer.note && <span>{cheer.note}</span>}
            </p>
        )}
    </div>
);

export default Cheer;
