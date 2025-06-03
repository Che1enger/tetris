import React from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { AuthProvider } from './AuthContext';
import './App.css';
import './i18n'; 
import LoginRegistrationPage from './Form';
import MainMenu from './Menu';
import TetrisGame from './TetrisGame';
import ProtectedRoute from './ProtectedRoute';
import NetworkedTetris from './NetworkedTetris';
import ProfilePage from './pages/ProfilePage';
import Leaderboard from './components/Leaderboard';
import Profile from './components/Profile';

import AdminLogin from './components/AdminLogin';
import AdminDashboard from './components/AdminDashboard';
import UserDetails from './components/UserDetails';

const App = () => {
    return (
        <AuthProvider>
            <Router>
                <Routes>
                    <Route path="/" element={<LoginRegistrationPage />} />
                    <Route 
                        path="/menu" 
                        element={
                            <ProtectedRoute>
                                <MainMenu />
                            </ProtectedRoute>
                        } 
                    />
                    <Route 
                        path="/profile" 
                        element={
                            <ProtectedRoute>
                                <ProfilePage />
                            </ProtectedRoute>
                        } 
                    />
                    <Route 
                        path="/game/single" 
                        element={
                            <ProtectedRoute>
                                <TetrisGame/>
                            </ProtectedRoute>
                        } 
                    />
                    <Route 
                        path="/game/network" 
                        element={
                            <ProtectedRoute>
                                <NetworkedTetris/>
                            </ProtectedRoute>
                        } 
                    />
                    <Route path="/leaderboard" element={<Leaderboard />} />
                    <Route path="/admin" element={<AdminLogin />} />
                    <Route path="/admin/dashboard" element={<AdminDashboard />} />
                    <Route path="/admin/users/:userId" element={<UserDetails />} />
                </Routes>
            </Router>
        </AuthProvider>
    );
};

export default App;
