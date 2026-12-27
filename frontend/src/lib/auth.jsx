import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from './api';
import { forgetPlayer } from './progress';
import { storage } from './storage';

const AuthContext = createContext(null);

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(() => (storage.get('token') ? storage.getJSON('user') : null));

    const logout = useCallback(() => {
        storage.remove('token');
        storage.remove('user');
        setUser(null);
    }, []);

    const signIn = useCallback(async (path, credentials) => {
        const { token, user } = await api(path, credentials);
        storage.set('token', token);
        storage.setJSON('user', user);
        setUser(user);
    }, []);

    const deleteAccount = useCallback(
        async password => {
            await api('/profile/delete', { password });
            forgetPlayer(user);
            logout();
        },
        [user, logout],
    );

    // Интерфейс не ждёт этой проверки. Без сети или при сбое сервера игрок
    // остаётся в аккаунте; выходим, только если токен действительно отклонён.
    useEffect(() => {
        if (!storage.get('token')) return;
        api('/verify-token')
            .then(data => {
                storage.setJSON('user', data.user);
                setUser(data.user);
            })
            .catch(error => {
                if (error.status === 400 || error.status === 401) logout();
            });
    }, [logout]);

    const value = useMemo(
        () => ({
            user,
            logout,
            login: credentials => signIn('/login', credentials),
            register: credentials => signIn('/register', credentials),
            deleteAccount,
        }),
        [user, logout, signIn, deleteAccount],
    );
    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
