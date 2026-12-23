import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { isMuted, setMuted } from '../game/feedback';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { clearSavedGame, getBlockColor, getSavedGame, saveBest, saveGame } from '../lib/progress';
import { storage } from '../lib/storage';
import Dialog from '../ui/Dialog';
import GameView from '../ui/GameView';
import Help from '../ui/Help';

/** Рекорд и запись о партии. Сбой сети не мешает играть: рекорд уже сохранён на устройстве. */
async function submitResult(score) {
    try {
        await api('/score/update', { score });
        await api('/games', { score, isMultiplayer: false });
    } catch (error) {
        console.warn('Результат не отправлен на сервер:', error.message);
    }
}

const SoloGame = () => {
    const { t } = useTranslation();
    const { user } = useAuth();
    const navigate = useNavigate();
    const session = useRef(null);
    const [saved] = useState(() => getSavedGame(user));
    // help | playing | paused | over
    const [phase, setPhase] = useState(() => (storage.get('helpSeen') ? 'playing' : 'help'));
    const [helpFromPause, setHelpFromPause] = useState(false);
    const [muted, setMutedState] = useState(isMuted);
    const [result, setResult] = useState(null);

    useEffect(() => {
        if (phase === 'playing') session.current?.resume();
        else session.current?.pause();
    }, [phase]);

    // Партия сохраняется, когда игрок уходит с экрана или сворачивает приложение.
    useEffect(() => {
        const keep = () => {
            const engine = session.current?.engine;
            if (engine && !engine.over && engine.grid.some(Boolean)) saveGame(user, engine.save());
        };
        const onHide = () => {
            if (!document.hidden) return;
            keep();
            setPhase(current => (current === 'playing' ? 'paused' : current));
        };
        document.addEventListener('visibilitychange', onHide);
        window.addEventListener('pagehide', keep);
        return () => {
            document.removeEventListener('visibilitychange', onHide);
            window.removeEventListener('pagehide', keep);
            keep();
        };
    }, [user]);

    const handleChange = useCallback(
        state => {
            if (!state.over) return;
            clearSavedGame(user);
            const { score, rings, assisted } = state;
            const isRecord = !assisted && saveBest(user, score);
            setResult({ score, rings, isRecord, assisted });
            setPhase('over');
            if (user && score > 0 && !assisted) submitResult(score);
        },
        [user],
    );

    const togglePause = () =>
        setPhase(current => ({ playing: 'paused', paused: 'playing' })[current] ?? current);

    const closeHelp = () => {
        storage.set('helpSeen', '1');
        setPhase(helpFromPause ? 'paused' : 'playing');
        setHelpFromPause(false);
    };

    const restart = () => {
        clearSavedGame(user);
        session.current.restart();
        setPhase('playing');
    };

    const toggleSound = () => {
        setMuted(!muted);
        setMutedState(!muted);
    };

    return (
        <GameView
            ref={session}
            blockColor={getBlockColor(user)}
            saved={saved}
            canFill
            onChange={handleChange}
            onPause={togglePause}
        >
            {phase === 'help' && <Help onClose={closeHelp} action={t(helpFromPause ? 'help.close' : 'help.start')} />}
            {phase === 'paused' && (
                <Dialog title={t('game.paused')}>
                    <button className="button button--primary" onClick={togglePause}>
                        {t('game.resume')}
                    </button>
                    <button className="button" onClick={restart}>
                        {t('game.restart')}
                    </button>
                    <button
                        className="button"
                        onClick={() => {
                            setHelpFromPause(true);
                            setPhase('help');
                        }}
                    >
                        {t('help.title')}
                    </button>
                    <button className="button" onClick={toggleSound}>
                        {t(muted ? 'game.soundOn' : 'game.soundOff')}
                    </button>
                    <button className="button" onClick={() => navigate('/')}>
                        {t('common.menu')}
                    </button>
                </Dialog>
            )}
            {phase === 'over' && (
                <Dialog title={t(result.isRecord ? 'game.newBest' : 'game.over')}>
                    <p className="dialog__score">{result.score}</p>
                    <p className="dialog__text">{t('game.rings', { count: result.rings })}</p>
                    {result.assisted && <p className="dialog__text">{t('game.assisted')}</p>}
                    <button className="button button--primary" onClick={restart}>
                        {t('game.playAgain')}
                    </button>
                    <button className="button" onClick={() => navigate('/')}>
                        {t('common.menu')}
                    </button>
                </Dialog>
            )}
        </GameView>
    );
};

export default SoloGame;
