/**
 * Сетевые матчи. Каждый игрок строит свою башню, сервер пересылает состояние
 * сопернику и, когда оба закончили, объявляет победителя по очкам.
 *
 * Данные о матчах живут в памяти процесса, поэтому сервер должен работать
 * постоянно и в одном экземпляре (serverless-хостинг для этого не подходит).
 *
 * @param {import('socket.io').Server} io
 * @param {object} deps
 * @param {(token: string) => Promise<{ id: string, username: string } | null>} deps.authenticate
 * @param {(match: { winner: object, loser: object }) => Promise<void>} deps.saveMatch
 */
export function attachRealtime(io, { authenticate, saveMatch }) {
    let waiting = null;
    const matches = new Map();

    io.use(async (socket, next) => {
        const user = await Promise.resolve()
            .then(() => authenticate(socket.handshake.auth?.token))
            .catch(() => null);
        if (!user) return next(new Error('unauthorized'));
        socket.data.user = user;
        next();
    });

    const settle = async (match, winner, loser, forfeit) => {
        matches.delete(match.id);
        for (const player of match.players) player.socket.data.match = null;
        const result = {
            gameOver: true,
            forfeit,
            winner: winner.username,
            winnerId: winner.id,
            winnerScore: winner.score,
            loser: loser.username,
            loserId: loser.id,
            loserScore: loser.score
        };
        for (const player of match.players) player.socket.emit('game-over', result);
        try {
            const plain = ({ id, username, score }) => ({ id, username, score });
            await saveMatch({ winner: plain(winner), loser: plain(loser) });
        } catch (error) {
            console.error('Не удалось сохранить матч:', error);
        }
    };

    io.on('connection', socket => {
        const { user } = socket.data;
        const findSeats = () => {
            const match = socket.data.match;
            if (!match) return null;
            const me = match.players.find(player => player.socket === socket);
            const opponent = match.players.find(player => player.socket !== socket);
            return { match, me, opponent };
        };

        socket.on('find-opponent', () => {
            if (socket.data.match || waiting === socket) return;
            // Вторая вкладка того же игрока занимает его место в очереди, а не играет с ним.
            if (!waiting || waiting.data.user.id === user.id) {
                waiting = socket;
                socket.emit('waiting-for-opponent');
                return;
            }
            const match = {
                id: `${waiting.id}_${socket.id}`,
                players: [waiting, socket].map(s => ({ ...s.data.user, socket: s, score: 0, finished: false }))
            };
            waiting = null;
            matches.set(match.id, match);
            const [first, second] = match.players;
            first.socket.data.match = second.socket.data.match = match;
            first.socket.emit('opponent-found', { gameId: match.id, opponent: { username: second.username } });
            second.socket.emit('opponent-found', { gameId: match.id, opponent: { username: first.username } });
        });

        socket.on('opponent-game-state', data => {
            const seats = findSeats();
            if (!seats || seats.me.finished || typeof data !== 'object' || data === null) return;
            const { piece, color } = data;
            const grid = typeof data.grid === 'string' && data.grid.length === GRID_LENGTH ? data.grid : undefined;
            const score = toScore(data.score);
            seats.me.score = score;
            seats.opponent.socket.emit('opponent-game-state', { grid, piece, color, score });
        });

        socket.on('game-over', data => {
            const seats = findSeats();
            if (!seats || seats.me.finished) return;
            const { match, me, opponent } = seats;
            me.score = toScore(data?.score);
            me.finished = true;
            opponent.socket.emit('opponent-game-state', { score: me.score });
            if (!opponent.finished) return;
            // При равном счёте побеждает тот, кто продержался дольше, то есть закончил последним.
            if (me.score >= opponent.score) settle(match, me, opponent, false);
            else settle(match, opponent, me, false);
        });

        socket.on('disconnect', () => {
            if (waiting === socket) waiting = null;
            const seats = findSeats();
            if (!seats) return;
            const { match, me, opponent } = seats;
            // Доигравший до конца игрок может закрыть приложение: его результат уже учтён.
            if (me.finished) return;
            settle(match, opponent, me, true);
        });
    });

    return { matches };
}

/** 4 грани × 20 рядов × 12 столбцов, по символу на клетку. */
const GRID_LENGTH = 960;
const toScore = value => (Number.isFinite(value) && value > 0 ? Math.floor(value) : 0);
