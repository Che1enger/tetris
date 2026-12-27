import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { isMuted, setMuted } from '../game/feedback';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { clearSavedGame, getBest, getBlockColor, getSavedGame, saveBest, saveGame } from '../lib/progress';
import { storage } from '../lib/storage';
import Dialog from '../ui/Dialog';
import GameView from '../ui/GameView';
import Help from '../ui/Help';
import PlaceView from '../ui/PlaceView';
import { useBackButton } from '../ui/hooks';

/** Рекорд и запись о партии. Сбой сети не мешает играть: рекорд уже сохранён на устройстве. */
async function submitResult(mode, score) {
    try {
        await api('/score/update', { score, mode });
        await api('/games', { score, mode, isMultiplayer: false });
    } catch (error) {
        console.warn('Результат не отправлен на сервер:', error.message);
    }
}

const VIEWS = { classic: GameView, place: PlaceView };
const HELP_SEEN = { classic: 'helpSeen', place: 'helpSeen_place' };

/** Одиночная партия: пауза, сохранение, правила и итог. Режим — 'classic' или 'place'. */
const SoloGame = ({ mode }) => {
    const { t } = useTranslation();
    const { user } = useAuth();
    const navigate = useNavigate();
    const session = useRef(null);
    const [saved] = useState(() => getSavedGame(user, mode));
    const [best, setBest] = useState(() => getBest(user, mode));
    // help | playing | paused | over
    const [phase, setPhase] = useState(() => (storage.get(HELP_SEEN[mode]) ? 'playing' : 'help'));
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
            const started = engine && (engine.score > 0 || engine.grid.some(Boolean));
            if (started && !engine.over) saveGame(user, mode, engine.save());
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
    }, [user, mode]);

    const handleChange = useCallback(
        state => {
            if (!state.over) return;
            clearSavedGame(user, mode);
            const { score, rings, assisted } = state;
            const isRecord = !assisted && saveBest(user, mode, score);
            setResult({ score, rings, isRecord, assisted });
            setBest(getBest(user, mode));
            setPhase('over');
            if (user && score > 0 && !assisted) submitResult(mode, score);
        },
        [user, mode],
    );

    const togglePause = () =>
        setPhase(current => ({ playing: 'paused', paused: 'playing' })[current] ?? current);

    useBackButton(togglePause, phase === 'playing');
    const toMenu = () => navigate('/');

    const closeHelp = () => {
        storage.set(HELP_SEEN[mode], '1');
        setPhase(helpFromPause ? 'paused' : 'playing');
        setHelpFromPause(false);
    };

    const restart = () => {
        clearSavedGame(user, mode);
        session.current.restart();
        setPhase('playing');
    };

    const toggleSound = () => {
        setMuted(!muted);
        setMutedState(!muted);
    };

    const View = VIEWS[mode];
    return (
        <View
            ref={session}
            blockColor={getBlockColor(user)}
            saved={saved}
            best={best}
            canFill
            onChange={handleChange}
            onPause={togglePause}
        >
            {phase === 'help' && (
                <Help mode={mode} onClose={closeHelp} action={t(helpFromPause ? 'help.close' : 'help.start')} />
            )}
            {phase === 'paused' && (
                <Dialog title={t('game.paused')} onBack={toMenu}>
                    <button className="button button--primary" onClick={togglePause}>
                        {t('game.resume')}
                    </button>
                    <div className="dialog__grid">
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
                        <button className="button" onClick={toMenu}>
                            {t('common.menu')}
                        </button>
                    </div>
                </Dialog>
            )}
            {phase === 'over' && (
                <Dialog title={t(result.isRecord ? 'game.newBest' : `game.over.${mode}`)} onBack={toMenu}>
                    <p className="dialog__score">{result.score}</p>
                    <p className="dialog__text">
                        {t('game.rings', { count: result.rings })}
                        {!result.isRecord && best > 0 && <span>{t('game.best', { score: best })}</span>}
                    </p>
                    {result.assisted && <p className="dialog__text">{t('game.assisted')}</p>}
                    <button className="button button--primary" onClick={restart}>
                        {t('game.playAgain')}
                    </button>
                    <button className="button" onClick={toMenu}>
                        {t('common.menu')}
                    </button>
                </Dialog>
            )}
        </View>
    );
};

export default SoloGame;
