import { forwardRef, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { createPalette } from '../game/palette';
import { GameSession } from '../game/session';
import Icon from './Icon';
import PiecePreview from './PiecePreview';
import TowerMap from './TowerMap';
import { prefersReducedMotion, useSky } from './hooks';
import '../styles/game.css';

const CONTROLS = ['left', 'right', 'down', 'drop', 'rotate'];
const EMPTY = { score: 0, rings: 0, next: 0, over: false, side: 0 };

/**
 * Игровой экран: башня, счёт, карта граней и кнопки. Через ref отдаёт партию
 * (GameSession), которой управляют экраны одиночной и сетевой игры.
 */
const GameView = forwardRef(({ blockColor, saved, canFill, onChange, onBoard, onPause, opponent, children }, ref) => {
    const { t } = useTranslation();
    const canvasRef = useRef(null);
    const mapRef = useRef(null);
    const sessionRef = useRef(null);
    const [state, setState] = useState(EMPTY);
    const [failed, setFailed] = useState(false);
    const palette = useMemo(() => createPalette(blockColor), [blockColor]);

    // Партия живёт дольше одного рендера, поэтому берёт обработчики через ref.
    const handlers = useRef({});
    useEffect(() => {
        handlers.current = { onChange, onBoard, onPause };
    });
    const initial = useRef({ blockColor, saved, canFill });

    useEffect(() => {
        let session;
        try {
            session = new GameSession(canvasRef.current, {
                ...initial.current,
                reducedMotion: prefersReducedMotion(),
                onChange: next => {
                    setState(next);
                    handlers.current.onChange?.(next);
                },
                onBoard: (engine, boardChanged) => {
                    mapRef.current?.draw(engine.grid, engine.over ? null : engine.piece);
                    handlers.current.onBoard?.(engine, boardChanged);
                },
                onPause: () => handlers.current.onPause?.(),
            });
        } catch (error) {
            console.error('Не удалось запустить графику:', error);
            setFailed(true);
            return undefined;
        }
        sessionRef.current = session;
        ref.current = session;
        return () => session.dispose();
    }, [ref]);

    useSky(state.side);

    const hold = action => ({
        onPointerDown: event => {
            event.preventDefault();
            event.currentTarget.setPointerCapture(event.pointerId);
            sessionRef.current?.input.press(action);
        },
        onPointerUp: () => sessionRef.current?.input.release(action),
        onPointerCancel: () => sessionRef.current?.input.release(action),
        // Нажатие с клавиатуры или через программу чтения с экрана.
        onClick: event => event.detail === 0 && sessionRef.current?.act(action),
        onContextMenu: event => event.preventDefault(),
    });

    if (failed) {
        return (
            <main className="screen screen--center">
                <p className="notice">{t('game.noWebgl')}</p>
            </main>
        );
    }

    return (
        <main className="game">
            <header className="hud">
                <button className="icon-button" onClick={onPause} aria-label={t('game.pause')}>
                    <Icon name="pause" />
                </button>
                <div className="hud__score">
                    <span className="hud__label">{t('game.score')}</span>
                    <output className="hud__value">{state.score}</output>
                </div>
                <TowerMap ref={mapRef} cell={2.4} palette={palette} label={t('game.map')} />
                <div className="hud__next">
                    <span className="hud__label">{t('game.next')}</span>
                    <PiecePreview type={state.next} palette={palette} />
                </div>
            </header>
            {opponent}
            <div className="stage">
                <canvas ref={canvasRef} className="stage__canvas" />
            </div>
            <div className="controls">
                {CONTROLS.map(action => (
                    <button key={action} className="control" aria-label={t(`game.${action}`)} {...hold(action)}>
                        <Icon name={action} />
                    </button>
                ))}
            </div>
            {children}
        </main>
    );
});
GameView.displayName = 'GameView';

export default GameView;
