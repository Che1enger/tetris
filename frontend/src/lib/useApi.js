import { useCallback, useEffect, useState } from 'react';
import { api } from './api';

/** Загружает данные при открытии экрана. path === null — ничего не запрашивать. */
export function useApi(path) {
    const [state, setState] = useState({ data: null, error: null });
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
        if (!path) return undefined;
        let active = true;
        setState({ data: null, error: null });
        api(path)
            .then(data => active && setState({ data, error: null }))
            .catch(error => active && setState({ data: null, error: error.status ? 'errors.server' : 'errors.offline' }));
        return () => {
            active = false;
        };
    }, [path, attempt]);

    return { ...state, reload: useCallback(() => setAttempt(n => n + 1), []) };
}
