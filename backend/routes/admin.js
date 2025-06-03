import express from 'express';
import User from '../models/User.js';
import Game from '../models/Game.js';
import auth from '../middleware/auth.js';
import mongoose from 'mongoose';

const router = express.Router();

// Middleware для проверки прав администратора
const isAdmin = async (req, res, next) => {
    try {
        if (!req.headers.host.includes('localhost')) {
            return res.status(403).json({ message: 'Access denied' });
        }

        // Check if user is admin in database
        const user = await User.findById(req.user.userId);
        if (!user || !user.isAdmin) {
            return res.status(403).json({ message: 'Access denied. Admin privileges required.' });
        }

        next();
    } catch (error) {
        console.error('Admin middleware error:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

// Получить список всех пользователей
router.get('/users', [auth, isAdmin], async (req, res) => {
    try {
        const users = await User.find().select('-password');
        res.json(users);
    } catch (error) {
        res.status(500).json({ message: 'Server error' });
    }
});

// Получить детальную информацию о пользователе
router.get('/users/:userId', [auth, isAdmin], async (req, res) => {
    try {
        const user = await User.findById(req.params.userId).select('-password');
        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }
        res.json(user);
    } catch (error) {
        res.status(500).json({ message: 'Server error' });
    }
});

// Получить историю игр пользователя
router.get('/users/:userId/games', [auth, isAdmin], async (req, res) => {
    try {
        const games = await Game.find({
            $or: [
                { player1: req.params.userId },
                { player2: req.params.userId }
            ]
        })
        .populate('player1', 'username')
        .populate('player2', 'username')
        .populate('winner', 'username')
        .sort({ date: -1 })
        .limit(50);
        
        res.json(games);
    } catch (error) {
        console.error('Error fetching user games:', error);
        res.status(500).json({ message: 'Server error' });
    }
});

// Заблокировать/разблокировать пользователя
router.post('/users/:userId/block', [auth, isAdmin], async (req, res) => {
    try {
        const user = await User.findById(req.params.userId);
        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        user.blocked = req.body.blocked;
        await user.save();

        res.json({ message: 'User status updated successfully' });
    } catch (error) {
        res.status(500).json({ message: 'Server error' });
    }
});

// Назначить/снять администратора
router.post('/users/:userId/admin', [auth, isAdmin], async (req, res) => {
    try {
        const user = await User.findById(req.params.userId);
        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        // Prevent self-demotion
        if (user._id.toString() === req.user.userId && !req.body.isAdmin) {
            return res.status(400).json({ message: 'Cannot remove admin rights from yourself' });
        }

        user.isAdmin = req.body.isAdmin;
        await user.save();

        res.json({ message: 'Admin status updated successfully' });
    } catch (error) {
        res.status(500).json({ message: 'Server error' });
    }
});

// Получить общую статистику игры
router.get('/stats', [auth, isAdmin], async (req, res) => {
    try {
        const totalUsers = await User.countDocuments();
        const totalGames = await Game.countDocuments();
        const averageScore = await Game.aggregate([
            { $group: { _id: null, avg: { $avg: '$score' } } }
        ]);
        const averageDuration = await Game.aggregate([
            { $group: { _id: null, avg: { $avg: '$duration' } } }
        ]);

        res.json({
            totalUsers,
            totalGames,
            averageScore: averageScore[0]?.avg || 0,
            averageDuration: averageDuration[0]?.avg || 0
        });
    } catch (error) {
        res.status(500).json({ message: 'Server error' });
    }
});

// Получить статистику игр пользователя по дням
router.get('/users/:userId/stats/daily', [auth, isAdmin], async (req, res) => {
    try {
        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
        const userId = new mongoose.Types.ObjectId(req.params.userId);

        const games = await Game.aggregate([
            {
                $match: {
                    $or: [
                        { player1: userId },
                        { player2: userId }
                    ],
                    date: { $gte: thirtyDaysAgo }
                }
            },
            {
                $group: {
                    _id: { $dateToString: { format: "%Y-%m-%d", date: "$date" } },
                    gamesPlayed: { $sum: 1 },
                    totalScore: { $sum: "$score" },
                    wins: {
                        $sum: {
                            $cond: [
                                { $eq: ["$winner", userId] },
                                1,
                                0
                            ]
                        }
                    }
                }
            },
            { $sort: { "_id": 1 } }
        ]);

        // Заполняем пропущенные дни нулями
        const filledData = [];
        const currentDate = new Date(thirtyDaysAgo);
        const endDate = new Date();

        while (currentDate <= endDate) {
            const dateStr = currentDate.toISOString().split('T')[0];
            const existingData = games.find(g => g._id === dateStr);
            
            filledData.push({
                _id: dateStr,
                gamesPlayed: existingData ? existingData.gamesPlayed : 0,
                totalScore: existingData ? existingData.totalScore : 0,
                wins: existingData ? existingData.wins : 0
            });

            currentDate.setDate(currentDate.getDate() + 1);
        }

        res.json(filledData);
    } catch (error) {
        console.error('Error fetching user daily stats:', error);
        res.status(500).json({ message: 'Server error' });
    }
});

// Получить статистику производительности пользователя
router.get('/users/:userId/stats/performance', [auth, isAdmin], async (req, res) => {
    try {
        const userId = new mongoose.Types.ObjectId(req.params.userId);

        const stats = await Game.aggregate([
            {
                $match: {
                    $or: [
                        { player1: userId },
                        { player2: userId }
                    ]
                }
            },
            {
                $group: {
                    _id: null,
                    totalGames: { $sum: 1 },
                    averageScore: { $avg: "$score" },
                    maxScore: { $max: "$score" },
                    totalWins: {
                        $sum: {
                            $cond: [
                                { $eq: ["$winner", userId] },
                                1,
                                0
                            ]
                        }
                    }
                }
            }
        ]);

        const userStats = stats[0] || {
            totalGames: 0,
            averageScore: 0,
            maxScore: 0,
            totalWins: 0
        };

        // Добавляем статистику одиночных игр
        const singlePlayerStats = await Game.aggregate([
            {
                $match: {
                    player1: userId,
                    isMultiplayer: false
                }
            },
            {
                $group: {
                    _id: null,
                    maxScore: { $max: "$score" },
                    averageScore: { $avg: "$score" },
                    totalGames: { $sum: 1 }
                }
            }
        ]);

        if (singlePlayerStats.length > 0) {
            userStats.totalGames += singlePlayerStats[0].totalGames;
            userStats.maxScore = Math.max(userStats.maxScore, singlePlayerStats[0].maxScore);
            userStats.averageScore = (userStats.averageScore + singlePlayerStats[0].averageScore) / 2;
        }

        res.json(userStats);
    } catch (error) {
        console.error('Error fetching user performance stats:', error);
        res.status(500).json({ message: 'Server error' });
    }
});

// Получить системную статистику
router.get('/system-stats', [auth, isAdmin], async (req, res) => {
    try {
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        // Получаем количество активных игроков за сегодня (уникальных)
        const activePlayersToday = await Game.aggregate([
            {
                $match: {
                    date: { $gte: today }
                }
            },
            {
                $group: {
                    _id: null,
                    uniquePlayers: {
                        $addToSet: "$player1"
                    }
                }
            },
            {
                $project: {
                    dailyActiveUsers: { $size: "$uniquePlayers" }
                }
            }
        ]);

        // Получаем количество игр за сегодня
        const totalGamesPlayed = await Game.countDocuments({
            date: { $gte: today }
        });

        // Получаем количество новых пользователей за сегодня
        const newUsersToday = await User.countDocuments({
            createdAt: { $gte: today }
        });

        res.json({
            dailyActiveUsers: activePlayersToday[0]?.dailyActiveUsers || 0,
            totalGamesPlayed,
            newUsersToday
        });
    } catch (error) {
        console.error('Error fetching system stats:', error);
        res.status(500).json({ message: 'Server error' });
    }
});

export default router; 