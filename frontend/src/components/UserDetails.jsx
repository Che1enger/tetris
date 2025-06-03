import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { Line } from 'react-chartjs-2';
import {
    Chart as ChartJS,
    CategoryScale,
    LinearScale,
    PointElement,
    LineElement,
    Title,
    Tooltip,
    Legend
} from 'chart.js';
import { API_URL } from '../config';
import './UserDetails.css';

ChartJS.register(
    CategoryScale,
    LinearScale,
    PointElement,
    LineElement,
    Title,
    Tooltip,
    Legend
);

const UserDetails = () => {
    const { userId } = useParams();
    const navigate = useNavigate();
    const [user, setUser] = useState(null);
    const [games, setGames] = useState([]);
    const [dailyStats, setDailyStats] = useState([]);
    const [performance, setPerformance] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    useEffect(() => {
        const fetchData = async () => {
            try {
                const token = localStorage.getItem('token');
                const headers = {
                    Authorization: `Bearer ${token}`
                };

                const [userResponse, gamesResponse, dailyStatsResponse, performanceResponse] = await Promise.all([
                    axios.get(`${API_URL}/api/admin/users/${userId}`, { headers }),
                    axios.get(`${API_URL}/api/admin/users/${userId}/games`, { headers }),
                    axios.get(`${API_URL}/api/admin/users/${userId}/stats/daily`, { headers }),
                    axios.get(`${API_URL}/api/admin/users/${userId}/stats/performance`, { headers })
                ]);

                setUser(userResponse.data);
                setGames(gamesResponse.data);
                setDailyStats(dailyStatsResponse.data);
                setPerformance(performanceResponse.data);
                setLoading(false);
            } catch (err) {
                console.error('Error fetching user data:', err);
                setError(err.response?.data?.message || 'Ошибка при загрузке данных');
                setLoading(false);
            }
        };

        fetchData();
    }, [userId]);

    const dailyStatsData = {
        labels: dailyStats.map(stat => {
            const date = new Date(stat._id);
            return date.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit' });
        }),
        datasets: [
            {
                label: 'Количество игр',
                data: dailyStats.map(stat => stat.gamesPlayed),
                borderColor: 'rgb(75, 192, 192)',
                backgroundColor: 'rgba(75, 192, 192, 0.2)',
                tension: 0.1,
                fill: true
            },
            {
                label: 'Победы',
                data: dailyStats.map(stat => stat.wins),
                borderColor: 'rgb(255, 99, 132)',
                backgroundColor: 'rgba(255, 99, 132, 0.2)',
                tension: 0.1,
                fill: true
            },
            {
                label: 'Общий счет',
                data: dailyStats.map(stat => stat.totalScore),
                borderColor: 'rgb(53, 162, 235)',
                backgroundColor: 'rgba(53, 162, 235, 0.2)',
                tension: 0.1,
                fill: true,
                hidden: true
            }
        ]
    };

    const dailyStatsOptions = {
        responsive: true,
        plugins: {
            legend: {
                position: 'top',
                labels: {
                    color: '#fff'
                }
            },
            title: {
                display: true,
                text: 'Статистика игр по дням',
                color: '#fff',
                font: {
                    size: 16
                }
            }
        },
        scales: {
            y: {
                beginAtZero: true,
                grid: {
                    color: 'rgba(255, 255, 255, 0.1)'
                },
                ticks: {
                    color: '#fff'
                }
            },
            x: {
                grid: {
                    color: 'rgba(255, 255, 255, 0.1)'
                },
                ticks: {
                    color: '#fff'
                }
            }
        }
    };

    if (loading) return <div className="loading">Загрузка...</div>;
    if (error) return <div className="error">{error}</div>;
    if (!user) return <div className="error">Пользователь не найден</div>;

    return (
        <div className="user-details">
            <div className="user-details-header">
                <button onClick={() => navigate('/admin/dashboard')} className="back-btn">
                    Назад
                </button>
                <h1>Профиль пользователя: {user.username}</h1>
            </div>

            <div className="user-details-content">
                <div className="user-info-section">
                    <h2>Основная информация</h2>
                    <p>Email: {user.email}</p>
                    <p>Дата регистрации: {new Date(user.createdAt).toLocaleDateString()}</p>
                    <p>Статус: {user.blocked ? 'Заблокирован' : 'Активен'}</p>
                </div>

                <div className="stats-section">
                    <h2>Статистика</h2>
                    <div className="stats-grid">
                        <div className="stat-item">
                            <h3>Всего игр</h3>
                            <p>{performance?.totalGames || 0}</p>
                        </div>
                        <div className="stat-item">
                            <h3>Побед</h3>
                            <p>{performance?.totalWins || 0}</p>
                        </div>
                        <div className="stat-item">
                            <h3>Средний счет</h3>
                            <p>{Math.round(performance?.averageScore || 0)}</p>
                        </div>
                        <div className="stat-item">
                            <h3>Максимальный счет</h3>
                            <p>{performance?.maxScore || 0}</p>
                        </div>
                    </div>
                </div>

                <div className="charts-section">
                    <h2>Статистика по дням</h2>
                    <div className="chart-container">
                        <div className="chart">
                            <h3>Активность игрока</h3>
                            <Line data={dailyStatsData} options={dailyStatsOptions} />
                        </div>
                    </div>
                </div>

                <div className="game-history-section">
                    <h2>История игр</h2>
                    <div className="game-history-list">
                        {games.map((game) => (
                            <div key={game._id} className="game-history-item">
                                <p>Дата: {new Date(game.date).toLocaleDateString()}</p>
                                {game.isMultiplayer ? (
                                    <>
                                        <p>Тип: Сетевая игра</p>
                                        <p>Игроки: {game.player1?.username} vs {game.player2?.username}</p>
                                        <p>Результат: {game.winner?._id === userId ? 'Победа' : 'Поражение'}</p>
                                    </>
                                ) : (
                                    <>
                                        <p>Тип: Одиночная игра</p>
                                        <p>Счет: {game.score}</p>
                                    </>
                                )}
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default UserDetails; 