import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { io } from 'socket.io-client';
import { gridFromString } from '../game/engine';
import { createPalette } from '../game/palette';
import { useAuth } from '../lib/auth';
import { SOCKET_URL } from '../lib/config';
import { getBlockColor } from '../lib/progress';
import { storage } from '../lib/storage';
import Dialog from '../ui/Dialog';
import GameView from '../ui/GameView';
import TowerMap from '../ui/TowerMap';
import { useSky } from '../ui/hooks';

/** Чаще слать положение фигуры нет смысла: соперник видит её на маленькой карте. */
const SEND_EVERY = 80;

const Searching = ({ onCancel }) => {
    const { t } = useTranslation();
    useSky(3);
    return (
        <main className="screen screen--center">
            <div className="searching" aria-hidden="true">
                <i />
                <i />
                <i />
                <i />
            </div>
            <h1 className="screen__title">{t('online.searching')}</h1>
            <p className="screen__text">{t('online.searchingHint')}</p>
            <button className="button" onClick={onCancel}>
                {t('online.cancel')}
            </button>
        </main>
    );
};

const Match = ({ socket, match, blockColor, result, onNext, onLeave }) => {
    const { t } = useTranslation();
    const session = useRef(null);
    const opponentMap = useRef(null);
    const [opponentScore, setOpponentScore] = useState(0);
    const [finished, setFinished] = useState(null);
    const [menuOpen, setMenuOpen] = useState(false);
    const [opponentColor, setOpponentColor] = useState(null);
    const opponentPalette = useMemo(() => createPalette(opponentColor), [opponentColor]);

    useEffect(() => {
        session.current?.resume();
    }, []);

    useEffect(() => {
        let grid = null;
        const onState = data => {
            grid = gridFromString(data.grid) ?? grid;
            if (grid) opponentMap.current?.draw(grid, data.piece);
            setOpponentScore(Number(data.score) || 0);
            if (data.color !== undefined) setOpponentColor(data.color);
        };
        socket.on('opponent-game-state', onState);
        return () => socket.off('opponent-game-state', onState);
    }, [socket]);

    const outbox = useRef({ timer: 0, grid: false });
    useEffect(() => {
        const box = outbox.current;
        return () => clearTimeout(box.timer);
    }, []);
    const handleBoard = useCallback(
        (engine, boardChanged) => {
            const box = outbox.current;
            box.grid ||= boardChanged;
            box.timer ||= setTimeout(() => {
                box.timer = 0;
                if (!session.current) return;
                socket.emit('opponent-game-state', {
                    gameId: match.gameId,
                    color: blockColor,
                    ...session.current.snapshot(box.grid),
                });
                box.grid = false;
            }, SEND_EVERY);
        },
        [socket, match.gameId, blockColor],
    );

    const handleChange = useCallback(
        state => {
            if (!state.over) return;
            setFinished(state.score);
            socket.emit('game-over', { gameId: match.gameId, score: state.score });
        },
        [socket, match.gameId],
    );

    useEffect(() => {
        if (result) session.current?.pause();
    }, [result]);

    const opponent = (
        <section className="opponent">
            <div className="opponent__info">
                <span className="opponent__name">{match.opponent}</span>
                <output className="opponent__score">{opponentScore}</output>
            </div>
            <TowerMap ref={opponentMap} cell={2.4} palette={opponentPalette} label={match.opponent} />
        </section>
    );

    return (
        <GameView
            ref={session}
            blockColor={blockColor}
            opponent={opponent}
            onChange={handleChange}
            onBoard={handleBoard}
            onPause={() => setMenuOpen(open => !open)}
        >
            {result ? (
                <Dialog title={result.won ? t('online.won') : t('online.lost', { name: match.opponent })}>
                    {result.forfeit && <p className="dialog__text">{t('online.forfeit', { name: match.opponent })}</p>}
                    <dl className="versus">
                        <div>
                            <dt>{t('online.you')}</dt>
                            <dd>{result.myScore}</dd>
                        </div>
                        <div>
                            <dt>{match.opponent}</dt>
                            <dd>{result.opponentScore}</dd>
                        </div>
                    </dl>
                    <button className="button button--primary" onClick={onNext}>
                        {t('online.next')}
                    </button>
                    <button className="button" onClick={onLeave}>
                        {t('common.menu')}
                    </button>
                </Dialog>
            ) : menuOpen ? (
                <Dialog title={t('common.menu')}>
                    <p className="dialog__text">{t('online.leaveHint')}</p>
                    <button className="button button--primary" onClick={() => setMenuOpen(false)}>
                        {t('online.keepPlaying')}
                    </button>
                    <button className="button" onClick={onLeave}>
                        {t('online.leave')}
                    </button>
                </Dialog>
            ) : (
                finished !== null && (
                    <div className="banner" role="status">
                        <strong>{t('online.waiting', { score: finished })}</strong>
                        <span>{t('online.waitingHint', { name: match.opponent })}</span>
                    </div>
                )
            )}
        </GameView>
    );
};

const OnlineGame = () => {
    const { t } = useTranslation();
    const { user, logout } = useAuth();
    const navigate = useNavigate();
    const [attempt, setAttempt] = useState(0);
    const [connection, setConnection] = useState(null);
    const [match, setMatch] = useState(null);
    const [result, setResult] = useState(null);
    const [failure, setFailure] = useState(null); // failed | expired
    const userId = user.id;

    useEffect(() => {
        const socket = io(SOCKET_URL || window.location.origin, {
            auth: { token: storage.get('token') },
            reconnection: false,
            // Сначала WebSocket: запросы polling на Vercel могут попасть на разные экземпляры сервера
            transports: ['websocket', 'polling'],
            tryAllTransports: true,
        });
        setConnection(socket);
        setMatch(null);
        setResult(null);
        setFailure(null);

        let settled = false;
        socket.on('connect', () => socket.emit('find-opponent'));
        socket.on('connect_error', error => setFailure(error.message === 'unauthorized' ? 'expired' : 'failed'));
        socket.on('opponent-found', data => setMatch({ gameId: data.gameId, opponent: data.opponent.username }));
        socket.on('game-over', data => {
            settled = true;
            const won = data.winnerId === userId;
            setResult({
                won,
                forfeit: data.forfeit,
                myScore: won ? data.winnerScore : data.loserScore,
                opponentScore: won ? data.loserScore : data.winnerScore,
            });
        });
        socket.on('disconnect', reason => {
            if (!settled && reason !== 'io client disconnect') setFailure('failed');
        });
        return () => socket.disconnect();
    }, [attempt, userId]);

    const toMenu = () => navigate('/');
    const retry = () => setAttempt(n => n + 1);

    if (failure) {
        return (
            <main className="screen screen--center">
                <p className="notice">{t(`online.${failure}`)}</p>
                {failure === 'expired' ? (
                    <button
                        className="button button--primary"
                        onClick={() => {
                            logout();
                            navigate('/login?next=/game/network');
                        }}
                    >
                        {t('online.signIn')}
                    </button>
                ) : (
                    <button className="button button--primary" onClick={retry}>
                        {t('common.retry')}
                    </button>
                )}
                <button className="button" onClick={toMenu}>
                    {t('common.menu')}
                </button>
            </main>
        );
    }
    if (!match) return <Searching onCancel={toMenu} />;
    return (
        <Match
            key={match.gameId}
            socket={connection}
            match={match}
            blockColor={getBlockColor(user)}
            result={result}
            onNext={retry}
            onLeave={toMenu}
        />
    );
};

export default OnlineGame;
