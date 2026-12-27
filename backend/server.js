import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import cors from 'cors';
import dotenv from 'dotenv';
import http from 'http';
import { Server } from 'socket.io';
import User from './models/User.js';
import Game from './models/Game.js';
import adminRoutes from './routes/admin.js';
import { attachRealtime } from './realtime.js';
import { connectDatabase, findProblem } from './database.js';

dotenv.config();

const app = express();
const server = http.createServer(app);
const allowedOrigins = [
    'http://localhost:5173',
    // Приложение на Capacitor открывает страницы с этих адресов
    'capacitor://localhost', // iOS
    'https://localhost', // Android
    ...(process.env.ALLOWED_ORIGINS || '').split(',').map(origin => origin.trim()).filter(Boolean)
];

// Часовой токен выбрасывал игрока из аккаунта посреди дня
const TOKEN_LIFETIME = process.env.JWT_EXPIRES_IN || '30d';

// Чужим сайтам не выдаём CORS-заголовки, и браузер сам блокирует их запросы.
// Ошибку не бросаем: браузер присылает Origin и тогда, когда сайт и сервер на одном адресе.
app.use(cors({
    origin: allowedOrigins,
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    exposedHeaders: ["Content-Type", "Authorization"],
    credentials: true,
    maxAge: 86400
}));

// Настройка Socket.IO с CORS
const io = new Server(server, {
    cors: {
        origin: allowedOrigins,
        methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
        allowedHeaders: ["Content-Type", "Authorization"],
        credentials: true
    }
});

app.use(express.json());

// Проверка настроек: открыть в браузере, чтобы увидеть, чего не хватает серверу
app.get('/api/health', async (req, res) => {
    const problem = await findProblem();
    res.set('Cache-Control', 'no-store').status(problem ? 503 : 200).json(problem ? { ok: false, problem } : { ok: true });
});

// Без базы или ключа отвечаем сразу, иначе регистрация создаст аккаунт и всё равно вернёт ошибку
app.use('/api', async (req, res, next) => {
    const problem = await findProblem();
    if (problem) return res.status(503).json({ message: 'SERVER_ERROR', code: 'errors.serverError', problem });
    next();
});

// Подключаем админ роуты
app.use('/api/admin', adminRoutes);

findProblem().then(problem => problem && console.error('Сервер не готов:', problem));


// Authenticate token middleware
const authenticateToken = async (req, res, next) => {
    const authHeader = req.header('Authorization');
    if (!authHeader) return res.status(401).json({ message: 'Access denied. No token provided.' });

    const token = authHeader.split(' ')[1];
    if (!token) return res.status(401).json({ message: 'Access denied. No token provided.' });

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        req.user = { 
            userId: decoded.id  
        };
        next();
    } catch (error) {
        console.error('Token verification error:', error);
        res.status(400).json({ message: 'Invalid token.' });
    }
};

// Регистрация
app.post('/api/register', async (req, res) => {
    try {
        const { username, email, password } = req.body;
        console.log('Registration attempt:', { username, email });

        // Проверка, существует ли пользователь с таким же именем или email
        const existingUser = await User.findOne({ $or: [{ username }, { email }] });
        if (existingUser) {
            console.log('User already exists:', { username, email });
            return res.status(400).json({
                message: 'USER_ALREADY_EXISTS',
                code: 'auth.userAlreadyExists'
            });
        }

        // Хэширование пароля
        const hashedPassword = await bcrypt.hash(password, 10);
        console.log('Password hashed for user:', username);

        // Создание нового пользователя
        const newUser = new User({
            username,
            email,
            password: hashedPassword
        });

        await newUser.save();
        console.log('User registered successfully:', username);

        // Генерация JWT-токена для нового пользователя
        const token = jwt.sign({ id: newUser._id }, process.env.JWT_SECRET, { expiresIn: TOKEN_LIFETIME });
        console.log('Token generated for new user:', username);

        // Возвращаем успешный ответ с токеном и данными пользователя
        res.status(201).json({
            token,
            user: {
                id: newUser._id,
                username: newUser.username,
                email: newUser.email
            }
        });
    } catch (error) {
        console.error('Registration error:', error);
        res.status(500).json({
            message: 'SERVER_ERROR',
            code: 'errors.serverError'
        });
    }
});


// Вход
app.post('/api/login', async (req, res) => {
    try {
        const { username, password } = req.body;
        console.log('Login attempt:', { username });

        const user = await User.findOne({ username });
        if (!user) {
            console.log('User not found:', username);
            return res.status(400).json({ 
                message: 'USER_NOT_FOUND',
                code: 'auth.userNotFound'
            });
        }

        const isMatch = await bcrypt.compare(password, user.password);
        console.log('Password match:', isMatch);
        
        if (!isMatch) {
            console.log('Invalid password for user:', username);
            return res.status(400).json({ 
                message: 'Invalid password',
                code: 'auth.invalidPassword'
            });
        }

        const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: TOKEN_LIFETIME });
        console.log('Token generated for user:', username);

        res.json({
            token,
            user: {
                id: user._id,
                username: user.username,
                email: user.email,
                isAdmin: user.isAdmin
            }
        });
    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({ 
            message: 'SERVER_ERROR',
            code: 'errors.serverError'
        });
    }
});


// Проверка токена при запуске клиента
app.get('/api/verify-token', authenticateToken, async (req, res) => {
    try {
        const user = await User.findById(req.user.userId).select('username email isAdmin');
        if (!user) return res.status(401).json({ message: 'User not found' });
        res.json({
            user: {
                id: user._id,
                username: user.username,
                email: user.email,
                isAdmin: user.isAdmin
            }
        });
    } catch (error) {
        console.error('Error verifying token:', error);
        res.status(500).json({ message: 'Server error' });
    }
});

app.get('/test-cors', (req, res) => {
    res.json({ message: 'CORS is working!' });
});

// Получение лидерборда для одиночной игры
app.get('/api/leaderboard/single', authenticateToken, async (req, res) => {
    try {
        const topPlayers = await User.find()
            .sort({ singlePlayerMaxScore: -1 })
            .limit(5)
            .select('username singlePlayerMaxScore');
        
        console.log('Single Leaderboard Players:', topPlayers);
        
        res.json({ 
            success: true, 
            data: topPlayers.map(player => ({
                username: player.username,
                maxScore: player.singlePlayerMaxScore || 0
            }))
        });
    } catch (error) {
        console.error('Ошибка при получении лидерборда одиночной игры:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Получение лидерборда режима «Расстановка»
app.get('/api/leaderboard/place', authenticateToken, async (req, res) => {
    try {
        const topPlayers = await User.find()
            .sort({ placeMaxScore: -1 })
            .limit(5)
            .select('username placeMaxScore');

        res.json({
            success: true,
            data: topPlayers.map(player => ({
                username: player.username,
                maxScore: player.placeMaxScore || 0
            }))
        });
    } catch (error) {
        console.error('Ошибка при получении лидерборда расстановки:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

app.get('/test', (req, res) => {
    res.send('Server is working!');
});

// У каждого одиночного режима свой рекорд
const SCORE_FIELDS = { classic: 'singlePlayerMaxScore', place: 'placeMaxScore' };
// Обновление максимального счета для одиночной игры
app.post('/api/score/update', authenticateToken, async (req, res) => {
    try {
        const { score, mode = 'classic' } = req.body;
        const field = Object.hasOwn(SCORE_FIELDS, mode) ? SCORE_FIELDS[mode] : null;
        if (!field || !Number.isFinite(score)) return res.status(400).json({ message: 'Invalid score' });
        console.log('Updating score for user:', req.user.userId, 'New score:', score);

        const user = await User.findById(req.user.userId);
        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        // Обновляем максимальный счет только если новый счет выше
        if (score > (user[field] || 0)) {
            user[field] = score;
            await user.save();
        }

        return res.json({ 
            success: true, 
            maxScore: user[field]
        });
    } catch (error) {
        console.error('Error updating score:', error);
        res.status(500).json({ message: 'Server error' });
    }
});

// Получение лидерборда для сетевой игры
app.get('/api/leaderboard/network', authenticateToken, async (req, res) => {
    try {
        const topPlayers = await User.find()
            .sort({ networkWins: -1 })
            .limit(5)
            .select('username networkWins');
        
        console.log('Network Leaderboard Players:', topPlayers);
        
        res.json({ 
            success: true, 
            data: topPlayers.map(player => ({
                username: player.username,
                wins: player.networkWins || 0
            }))
        });
    } catch (error) {
        console.error('Ошибка при получении лидерборда сетевой игры:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Get user profile
app.get('/api/profile', authenticateToken, async (req, res) => {
    try {
        const user = await User.findById(req.user.userId);
        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        // Получаем количество сыгранных игр из коллекции Game
        const gamesPlayed = await Game.countDocuments({
            $or: [
                { player1: user._id },
                { player2: user._id }
            ]
        });

        // Получаем количество игр из поля пользователя
        const userGamesPlayed = user.gamesPlayed || 0;

        // Используем большее значение из двух источников
        const totalGamesPlayed = Math.max(gamesPlayed, userGamesPlayed);

        // Обновляем поле gamesPlayed в модели пользователя, если оно отличается
        if (totalGamesPlayed !== userGamesPlayed) {
            user.gamesPlayed = totalGamesPlayed;
            await user.save();
        }

        res.json({
            username: user.username,
            email: user.email,
            networkWins: user.networkWins || 0,
            singlePlayerMaxScore: user.singlePlayerMaxScore || 0,
            placeMaxScore: user.placeMaxScore || 0,
            networkMaxScore: user.networkMaxScore || 0,
            gamesPlayed: totalGamesPlayed
        });
    } catch (error) {
        console.error('Error fetching profile:', error);
        res.status(500).json({ message: 'Server error' });
    }
});

// Update block color
app.post('/api/profile/color', authenticateToken, async (req, res) => {
    try {
        const { blockColor } = req.body;
        const user = await User.findById(req.user.userId);
        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }
        user.blockColor = blockColor;
        await user.save();
        res.json({ message: 'Color updated successfully', blockColor });
    } catch (error) {
        console.error('Error updating block color:', error);
        res.status(500).json({ message: 'Server error' });
    }
});

// Удаление аккаунта самим игроком: этого требуют App Store и Google Play
app.post('/api/profile/delete', authenticateToken, async (req, res) => {
    try {
        const user = await User.findById(req.user.userId);
        if (!user) return res.status(404).json({ message: 'User not found' });

        const isMatch = await bcrypt.compare(String(req.body.password ?? ''), user.password);
        if (!isMatch) {
            return res.status(400).json({ message: 'Invalid password', code: 'auth.invalidPassword' });
        }

        // Битвы остаются в истории соперников, но уже без имени удалённого игрока
        await Game.deleteMany({ player1: user._id, isMultiplayer: { $ne: true } });
        await user.deleteOne();
        res.json({ success: true });
    } catch (error) {
        console.error('Error deleting account:', error);
        res.status(500).json({ message: 'Server error' });
    }
});

// Increment games played
app.post('/api/games/increment', authenticateToken, async (req, res) => {
    try {
        const user = await User.findById(req.user.userId);
        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }
        user.gamesPlayed += 1;
        await user.save();
        res.json({ message: 'Games played incremented', gamesPlayed: user.gamesPlayed });
    } catch (error) {
        console.error('Error incrementing games played:', error);
        res.status(500).json({ message: 'Server error' });
    }
});

// Get match history
app.get('/api/matches/history', authenticateToken, async (req, res) => {
    try {
        // Находим все игры, где пользователь был player1 или player2
        const games = await Game.find({
            $or: [
                { player1: req.user.userId },
                { player2: req.user.userId }
            ]
        })
        .sort({ date: -1 }) // Сортировка по дате (сначала новые)
        .limit(10) // Ограничиваем 10 последними играми
        .populate('player1', 'username')
        .populate('player2', 'username')
        .populate('winner', 'username');

        // Форматируем результаты для фронтенда
        const matches = games.map(game => {
            // У удалённых игроков вместо документа приходит null
            const isPlayer1 = game.player1?._id.toString() === req.user.userId;
            
            if (game.isMultiplayer) {
                const opponent = isPlayer1 ? game.player2 : game.player1;
                const result = game.winner && game.winner._id.toString() === req.user.userId ? 'WIN' : 'LOSS';
                return {
                    date: game.date,
                    opponentName: opponent?.username ?? null,
                    result: result,
                    score: game.score,
                    isMultiplayer: true
                };
            } else {
                return {
                    date: game.date,
                    score: game.score,
                    mode: game.mode,
                    isMultiplayer: false
                };
            }
        });

        res.json({ matches });
    } catch (error) {
        console.error('Error fetching match history:', error);
        res.status(500).json({ message: 'Internal server error' });
    }
});

// Создание записи об игре
app.post('/api/games', authenticateToken, async (req, res) => {
    try {
        const { score, isMultiplayer, mode } = req.body;
        const user = await User.findById(req.user.userId);
        
        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        // Создаем запись об игре
        const gameRecord = new Game({
            player1: user._id,
            score: score,
            isMultiplayer: isMultiplayer,
            mode: mode === 'place' ? 'place' : 'classic',
            duration: 0 // Можно добавить отслеживание длительности игры
        });
        await gameRecord.save();

        // Обновляем количество сыгранных игр
        user.gamesPlayed += 1;
        await user.save();

        res.json({ 
            success: true, 
            gameId: gameRecord._id,
            gamesPlayed: user.gamesPlayed
        });
    } catch (error) {
        console.error('Error creating game record:', error);
        res.status(500).json({ message: 'Server error' });
    }
});

// Сетевая игра: подбор соперника, обмен состоянием, определение победителя
attachRealtime(io, {
    async authenticate(token) {
        const { id } = jwt.verify(token, process.env.JWT_SECRET);
        await connectDatabase();
        const user = await User.findById(id).select('username');
        return user && { id: String(user._id), username: user.username };
    },
    async saveMatch({ winner, loser }) {
        await Promise.all([
            Game.create({
                player1: winner.id,
                player2: loser.id,
                winner: winner.id,
                score: winner.score,
                isMultiplayer: true
            }),
            User.updateOne({ _id: winner.id }, {
                $inc: { networkWins: 1, gamesPlayed: 1 },
                $max: { networkMaxScore: winner.score }
            }),
            User.updateOne({ _id: loser.id }, {
                $inc: { gamesPlayed: 1 },
                $max: { networkMaxScore: loser.score }
            })
        ]);
    }
});

// Запуск сервера
const PORT = process.env.PORT || 5000;
server.listen(PORT, '0.0.0.0', () => {
    console.log(`🚀 Сервер запущен на http://0.0.0.0:${PORT}`);
    console.log('👉 Доступные маршруты:');
    console.log(' - POST /api/login');
    console.log(' - POST /api/register');
    console.log(' - GET /api/verify-token');
    console.log(' - GET /api/profile');
    console.log(' - POST /api/profile/color');
    console.log(' - GET /api/leaderboard/single');
    console.log(' - GET /api/leaderboard/network');
});
