import { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './lib/auth';
import Menu from './screens/Menu';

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

const App = () => (
    <AuthProvider>
        <div className="sky" aria-hidden="true">
            <i />
            <i />
            <i />
            <i />
        </div>
        <BrowserRouter>
            <Suspense fallback={null}>
                <Routes>
                    <Route path="/" element={<Menu />} />
                    <Route path="/login" element={<Login />} />
                    <Route path="/game/single" element={<SoloGame />} />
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
