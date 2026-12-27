import { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './lib/auth';
import Menu from './screens/Menu';
import { useBackButton } from './ui/hooks';

// Меню открывается сразу, остальное подгружается отдельными файлами.
const SoloGame = lazy(() => import('./screens/SoloGame'));
const OnlineGame = lazy(() => import('./screens/OnlineGame'));
const Login = lazy(() => import('./screens/Login'));
const Profile = lazy(() => import('./screens/Profile'));
const Leaderboard = lazy(() => import('./screens/Leaderboard'));
const AdminLogin = lazy(() => import('./admin/AdminLogin'));
const AdminDashboard = lazy(() => import('./admin/AdminDashboard'));
const UserDetails = lazy(() => import('./admin/UserDetails'));

const SignedIn = ({ children }) => {
    const { user } = useAuth();
    const { pathname } = useLocation();
    return user ? children : <Navigate to={`/login?next=${pathname}`} replace />;
};

/** «Назад» с любого экрана ведёт в меню, а из меню сворачивает приложение. */
const BackToMenu = () => {
    const { pathname } = useLocation();
    const navigate = useNavigate();
    useBackButton(() => navigate('/'), pathname !== '/');
    return null;
};

const App = () => (
    <AuthProvider>
        <BrowserRouter>
            <BackToMenu />
            <Suspense fallback={null}>
                <Routes>
                    <Route path="/" element={<Menu />} />
                    <Route path="/login" element={<Login />} />
                    <Route path="/game/single" element={<SoloGame key="classic" mode="classic" />} />
                    <Route path="/game/place" element={<SoloGame key="place" mode="place" />} />
                    <Route path="/game/network" element={<SignedIn><OnlineGame /></SignedIn>} />
                    <Route path="/profile" element={<Profile />} />
                    <Route path="/leaderboard" element={<Leaderboard />} />
                    <Route path="/admin" element={<div className="admin"><AdminLogin /></div>} />
                    <Route path="/admin/dashboard" element={<div className="admin"><AdminDashboard /></div>} />
                    <Route path="/admin/users/:userId" element={<div className="admin"><UserDetails /></div>} />
                    <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
            </Suspense>
        </BrowserRouter>
    </AuthProvider>
);

export default App;
