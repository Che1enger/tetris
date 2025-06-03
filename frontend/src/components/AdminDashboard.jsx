import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { API_URL } from '../config';
import SystemStats from './SystemStats';
import './AdminDashboard.css';

const AdminDashboard = () => {
    const [users, setUsers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [selectedUser, setSelectedUser] = useState(null);
    const [showSystemStats, setShowSystemStats] = useState(false);
    const navigate = useNavigate();
    const currentUser = JSON.parse(localStorage.getItem('user'));

    useEffect(() => {
        // Проверяем, запущено ли приложение локально
        if (!window.location.hostname.includes('localhost')) {
            navigate('/');
            return;
        }

        // Get user data from localStorage
        const userData = JSON.parse(localStorage.getItem('user'));
        if (!userData || !userData.isAdmin) {
            navigate('/admin');
            return;
        }

        fetchUsers();
    }, [navigate]);

    const fetchUsers = async () => {
        try {
            const response = await axios.get(`${API_URL}/api/admin/users`, {
                headers: {
                    Authorization: `Bearer ${localStorage.getItem('token')}`
                }
            });
            setUsers(response.data);
            setLoading(false);
        } catch (err) {
            console.error('Error fetching users:', err);
            setError(err.response?.data?.message || 'Ошибка при загрузке пользователей');
            setLoading(false);
        }
    };

    const handleUserBlock = async (userId, isBlocked) => {
        try {
            await axios.post(`${API_URL}/api/admin/users/${userId}/block`, 
                { blocked: isBlocked },
                {
                    headers: {
                        Authorization: `Bearer ${localStorage.getItem('token')}`
                    }
                }
            );
            fetchUsers();
        } catch (err) {
            setError(err.response?.data?.message || 'Ошибка при блокировке пользователя');
        }
    };

    const handleAdminToggle = async (userId, isAdmin) => {
        try {
            await axios.post(`${API_URL}/api/admin/users/${userId}/admin`,
                { isAdmin },
                {
                    headers: {
                        Authorization: `Bearer ${localStorage.getItem('token')}`
                    }
                }
            );
            fetchUsers();
        } catch (err) {
            setError(err.response?.data?.message || 'Ошибка при изменении прав администратора');
        }
    };

    const handleUserClick = (user) => {
        setSelectedUser(user);
        navigate(`/admin/users/${user._id}`);
    };

    const handleLogout = () => {
        localStorage.removeItem('user');
        localStorage.removeItem('token');
        navigate('/admin');
    };

    if (loading) return <div className="admin-loading">Загрузка...</div>;
    if (error) return <div className="admin-error">{error}</div>;

    return (
        <div className="admin-dashboard">
            <div className="admin-header">
                <h1>Панель администратора</h1>
                <div className="admin-controls">
                    <button 
                        onClick={() => setShowSystemStats(!showSystemStats)}
                        className="system-stats-btn"
                    >
                        {showSystemStats ? 'Скрыть системную статистику' : 'Показать системную статистику'}
                    </button>
                    <button onClick={handleLogout} className="logout-btn">Выйти</button>
                </div>
            </div>

            {showSystemStats && <SystemStats />}

            <div className="users-list">
                <h2>Список пользователей</h2>
                <div className="users-grid">
                    {users.map(user => (
                        <div key={user._id} className="user-card">
                            <div className="user-info" onClick={() => handleUserClick(user)}>
                                <h3>{user.username}</h3>
                                <p>
                                    <span>Email:</span>
                                    <span>{user.email}</span>
                                </p>
                                <p>
                                    <span>Игр сыграно:</span>
                                    <span>{user.gamesPlayed}</span>
                                </p>
                                <p>
                                    <span>Макс. очков (соло):</span>
                                    <span>{user.singlePlayerMaxScore}</span>
                                </p>
                                <p>
                                    <span>Побед в сети:</span>
                                    <span>{user.networkWins}</span>
                                </p>
                                <p>
                                    <span>Администратор:</span>
                                    <span>{user.isAdmin ? 'Да' : 'Нет'}</span>
                                </p>
                            </div>
                            <div className="user-actions">
                                <button 
                                    className={`admin-block-btn ${user.blocked ? 'unblock' : 'block'}`}
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        handleUserBlock(user._id, !user.blocked);
                                    }}
                                >
                                    {user.blocked ? 'Разблокировать' : 'Заблокировать'}
                                </button>
                                {currentUser._id !== user._id && (
                                    <button 
                                        className={`admin-btn ${user.isAdmin ? 'remove-admin' : 'make-admin'}`}
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            handleAdminToggle(user._id, !user.isAdmin);
                                        }}
                                    >
                                        {user.isAdmin ? 'Снять админа' : 'Сделать админом'}
                                    </button>
                                )}
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
};

export default AdminDashboard; 