import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { io } from 'socket.io-client';
import { BATTLE_HEIGHT, BATTLE_WIDTH, gridFromString } from '../game/engine';
import { feedback } from '../game/feedback';
import { createPalette } from '../game/palette';
import { useAuth } from '../lib/auth';
import { wakeBattleServer } from '../lib/battleServer';
import { SOCKET_URL } from '../lib/config';
import { MODES } from '../lib/modes';
import { getBlockColor } from '../lib/progress';
import { storage } from '../lib/storage';
import Dialog from '../ui/Dialog';
import GameView from '../ui/GameView';
import ModeArt from '../ui/ModeArt';
import SideStrip from '../ui/SideStrip';
import { useBackButton, useTopColor } from '../ui/hooks';

/** Чаще слать положение фигуры нет смысла: соперник видит её на маленькой карте. */
const SEND_EVERY = 80;

const BATTLE_COLOR = MODES.find(mode => mode.id === 'battle').color;

/** Если сервер битв не ответил за это время, значит, он спал и просыпается. */
const WAKE_NOTICE = 3000;

const Searching = ({ connected, onCancel }) => {
    const { t } = useTranslation();
    const [slow, setSlow] = useState(false);
    useEffect(() => {
        if (connected) return undefined;
        const timer = setTimeout(() => setSlow(true), WAKE_NOTICE);
        return () => clearTimeout(timer);
    }, [connected]);
    const waking = slow && !connected;
    useTopColor(BATTLE_COLOR);
    return (
        <main className="search pushed" style={{ '--mode': BATTLE_COLOR }}>
            <div className="search__status" role="status">
                <div className="radar" aria-hidden="true">
                    <ModeArt mode="battle" />
                </div>
                <h1 className="screen__title">{t(waking ? 'online.waking' : 'online.searching')}</h1>
                <p className="screen__text">{t(waking ? 'online.wakingHint' : 'online.searchingHint')}</p>
            </div>
            <section className="home__sheet">
                <ol className="rules">
                    <li>{t('help.battle.rule1')}</li>
                    <li>{t('help.battle.rule2')}</li>
                    <li>{t('help.battle.rule3')}</li>
                </ol>
                <button className="button" onClick={onCancel}>
                    {t('online.cancel')}
                </button>
            </section>
        </main>
    );
};

const Match = ({ socket, match, lastState, blockColor, result, onNext, onLeave }) => {
    const { t } = useTranslation();
    const session = useRef(null);
    const opponentStrip = useRef(null);
    const [menuOpen, setMenuOpen] = useState(false);
    const [opponentColor, setOpponentColor] = useState(null);
    const [hit, setHit] = useState(0); // сколько наших рядов летит к сопернику
    const opponentPalette = useMemo(() => createPalette(opponentColor), [opponentColor]);

    useEffect(() => {
        session.current?.resume();
    }, []);

    useEffect(() => {
        let grid = null;
        const onState = data => {
            grid = gridFromString(data.grid, BATTLE_WIDTH, BATTLE_HEIGHT) ?? grid;
            if (grid) opponentStrip.current?.draw(grid, { side: data.piece?.side, piece: data.piece });
            if (data.color !== undefined) setOpponentColor(data.color);
        };
        const onAttack = ({ rows }) => {
            feedback('incoming');
            session.current?.receive(rows);
        };
        // Соперник мог начать раньше, чем открылся этот экран.
        if (lastState.current) onState(lastState.current);
        socket.on('opponent-game-state', onState);
        socket.on('attack', onAttack);
        return () => {
            socket.off('opponent-game-state', onState);
            socket.off('attack', onAttack);
        };
    }, [socket, lastState]);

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
            if (state.over) socket.emit('game-over', { gameId: match.gameId, score: state.score });
        },
        [socket, match.gameId],
    );

    const handleAttack = useCallback(
        rows => {
            socket.emit('attack', { gameId: match.gameId, rows });
            setHit(rows);
        },
        [socket, match.gameId],
    );
    useEffect(() => {
        if (!hit) return undefined;
        const timer = setTimeout(() => setHit(0), 1800);
        return () => clearTimeout(timer);
    }, [hit]);

    useEffect(() => {
        if (result) session.current?.pause();
    }, [result]);

    const toggleMenu = () => setMenuOpen(open => !open);
    useBackButton(toggleMenu, !result && !menuOpen);

    const opponent = (
        <section className={`opponent${hit ? ' opponent--hit' : ''}`}>
            <p className="opponent__name">
                <span>{match.opponent}</span>
                <small>{hit ? t('battle.sent', { count: hit }) : t('battle.opponent')}</small>
            </p>
            <SideStrip
                ref={opponentStrip}
                width={BATTLE_WIDTH}
                height={BATTLE_HEIGHT}
                cell={1.8}
                palette={opponentPalette}
                label={match.opponent}
                small
            />
        </section>
    );

    return (
        <GameView
            ref={session}
            battle
            blockColor={blockColor}
            opponent={opponent}
            onChange={handleChange}
            onBoard={handleBoard}
            onAttack={handleAttack}
            onPause={toggleMenu}
        >
            {result ? (
                <Dialog title={t(result.won ? 'online.won' : 'online.lost')} onBack={onLeave}>
                    <p className="dialog__text">
                        {t(result.forfeit ? 'online.forfeit' : result.won ? 'online.wonHint' : 'online.lostHint', {
                            name: match.opponent,
                        })}
                    </p>
                    <dl className="versus">
                        <div className={result.won ? 'is-winner' : undefined}>
                            <dt>{t('online.you')}</dt>
                            <dd>{result.myScore}</dd>
                        </div>
                        <div className={result.won ? undefined : 'is-winner'}>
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
            ) : (
                menuOpen && (
                    <Dialog title={t('online.leaveTitle')} onBack={toggleMenu} onDrag={toggleMenu}>
                        <p className="dialog__text">{t('online.leaveHint')}</p>
                        <button className="button button--primary" onClick={() => setMenuOpen(false)}>
                            {t('online.keepPlaying')}
                        </button>
                        <button className="button" onClick={onLeave}>
                            {t('online.leave')}
                        </button>
                    </Dialog>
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
    const [connected, setConnected] = useState(false);
    const [match, setMatch] = useState(null);
    const [result, setResult] = useState(null);
    const [failure, setFailure] = useState(null); // failed | expired
    const userId = user.id;
    const lastState = useRef(null);

    useEffect(() => {
        const socket = io(SOCKET_URL || window.location.origin, {
            auth: { token: storage.get('token') },
            autoConnect: false,
            reconnection: false,
            // Сначала WebSocket: запросы polling на Vercel могут попасть на разные экземпляры сервера
            transports: ['websocket', 'polling'],
            tryAllTransports: true,
        });
        setConnection(socket);
        setConnected(false);
        setMatch(null);
        setResult(null);
        setFailure(null);
        lastState.current = null;

        let settled = false;
        let left = false;
        wakeBattleServer().then(
            () => !left && socket.connect(),
            () => !left && setFailure('failed'),
        );
        socket.on('connect', () => {
            setConnected(true);
            socket.emit('find-opponent');
        });
        socket.on('connect_error', error => setFailure(error.message === 'unauthorized' ? 'expired' : 'failed'));
        socket.on('opponent-found', data => setMatch({ gameId: data.gameId, opponent: data.opponent.username }));
        socket.on('opponent-game-state', data => {
            lastState.current = { ...data, grid: data.grid ?? lastState.current?.grid };
        });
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
        return () => {
            left = true;
            socket.disconnect();
        };
    }, [attempt, userId]);

    const toMenu = () => navigate('/');
    const retry = () => setAttempt(n => n + 1);

    if (failure) {
        return (
            <main className="screen screen--center pushed">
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
    if (!match) return <Searching connected={connected} onCancel={toMenu} />;
    return (
        <Match
            key={match.gameId}
            socket={connection}
            match={match}
            lastState={lastState}
            blockColor={getBlockColor(user)}
            result={result}
            onNext={retry}
            onLeave={toMenu}
        />
    );
};

export default OnlineGame;
