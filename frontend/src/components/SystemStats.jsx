import React, { useState, useEffect } from 'react';
import { API_URL } from '../config';
import './SystemStats.css';

const SystemStats = () => {
    const [stats, setStats] = useState({
        dailyActiveUsers: 0,
        totalGamesPlayed: 0,
        newUsersToday: 0,
        loading: true,
        error: null
    });

    useEffect(() => {
        const fetchStats = async () => {
            try {
                const token = localStorage.getItem('token');
                const response = await fetch(`${API_URL}/api/admin/system-stats`, {
                    headers: {
                        'Authorization': `Bearer ${token}`
                    }
                });

                if (!response.ok) {
                    throw new Error('Failed to fetch system stats');
                }

                const data = await response.json();
                setStats({
                    dailyActiveUsers: data.dailyActiveUsers,
                    totalGamesPlayed: data.totalGamesPlayed,
                    newUsersToday: data.newUsersToday,
                    loading: false,
                    error: null
                });
            } catch (error) {
                setStats(prev => ({
                    ...prev,
                    loading: false,
                    error: error.message
                }));
            }
        };

        fetchStats();
        // Обновляем статистику каждые 5 минут
        const interval = setInterval(fetchStats, 5 * 60 * 1000);
        return () => clearInterval(interval);
    }, []);

    if (stats.loading) {
        return <div className="system-stats loading">Загрузка...</div>;
    }

    if (stats.error) {
        return <div className="system-stats error">Ошибка: {stats.error}</div>;
    }

    return (
        <div className="system-stats">
            <h2>Системная статистика</h2>
            <div className="stats-grid">
                <div className="stat-card">
                    <h3>Активных игроков сегодня</h3>
                    <div className="stat-value">{stats.dailyActiveUsers}</div>
                </div>
                <div className="stat-card">
                    <h3>Игр сыграно сегодня</h3>
                    <div className="stat-value">{stats.totalGamesPlayed}</div>
                </div>
                <div className="stat-card">
                    <h3>Новых пользователей сегодня</h3>
                    <div className="stat-value">{stats.newUsersToday}</div>
                </div>
            </div>
        </div>
    );
};

export default SystemStats; 