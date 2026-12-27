import { Suspense, lazy, useEffect, useLayoutEffect, useRef } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './lib/auth';
import { isTab } from './lib/tabs';
import Shell from './ui/Shell';
import { useBackButton } from './ui/hooks';

// Главный экран открывается сразу, остальное подгружается отдельными файлами.
const screens = {
    SoloGame: () => import('./screens/SoloGame'),
    OnlineGame: () => import('./screens/OnlineGame'),
    Login: () => import('./screens/Login'),
    Profile: () => import('./screens/Profile'),
    Leaderboard: () => import('./screens/Leaderboard'),
};
const SoloGame = lazy(screens.SoloGame);
const OnlineGame = lazy(screens.OnlineGame);
const Login = lazy(screens.Login);
const Profile = lazy(screens.Profile);
const Leaderboard = lazy(screens.Leaderboard);

// Панель администратора есть только на сайте: в приложение для магазинов она не попадает.
const HAS_ADMIN = import.meta.env.MODE !== 'app';
const AdminLogin = HAS_ADMIN ? lazy(() => import('./admin/AdminLogin')) : null;
const AdminDashboard = HAS_ADMIN ? lazy(() => import('./admin/AdminDashboard')) : null;
const UserDetails = HAS_ADMIN ? lazy(() => import('./admin/UserDetails')) : null;

const SignedIn = ({ children }) => {
    const { user } = useAuth();
    const { pathname } = useLocation();
    return user ? children : <Navigate to={`/login?next=${pathname}`} replace />;
};

/** Переходы между экранами: кнопка «назад» и направление, в котором въезжает новый экран. */
const Navigation = () => {
    const { pathname } = useLocation();
    const navigate = useNavigate();
    const previous = useRef(pathname);
    useBackButton(() => navigate('/'), pathname !== '/');

    useLayoutEffect(() => {
        if (previous.current === pathname) return;
        const [from, to] = [isTab(previous.current), isTab(pathname)];
        document.documentElement.dataset.nav = from === to ? 'tab' : to ? 'pop' : 'push';
        previous.current = pathname;
    }, [pathname]);

    // Остальные экраны загружаем заранее, чтобы они открывались без паузы.
    useEffect(() => {
        const timer = setTimeout(() => Object.values(screens).forEach(load => load().catch(() => {})), 1200);
        return () => clearTimeout(timer);
    }, []);
    return null;
};

const App = () => (
    <AuthProvider>
        <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
            <Navigation />
            <Suspense fallback={null}>
                <Routes>
                    <Route element={<Shell />}>
                        <Route path="/" element={null} />
                        <Route path="/profile" element={<Profile />} />
                        <Route path="/leaderboard" element={<Leaderboard />} />
                    </Route>
                    <Route path="/login" element={<Login />} />
                    <Route path="/game/single" element={<SoloGame key="classic" mode="classic" />} />
                    <Route path="/game/place" element={<SoloGame key="place" mode="place" />} />
                    <Route path="/game/network" element={<SignedIn><OnlineGame /></SignedIn>} />
                    {HAS_ADMIN && (
                        <>
                            <Route path="/admin" element={<div className="admin"><AdminLogin /></div>} />
                            <Route path="/admin/dashboard" element={<div className="admin"><AdminDashboard /></div>} />
                            <Route path="/admin/users/:userId" element={<div className="admin"><UserDetails /></div>} />
                        </>
                    )}
                    <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
            </Suspense>
        </BrowserRouter>
    </AuthProvider>
);

export default App;
