import { forwardRef, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BATTLE_WIDTH, HEIGHT, PIECES, WIDTH } from '../game/engine';
import { createPalette } from '../game/palette';
import { GameSession } from '../game/session';
import { getTheme } from '../lib/theme';
import Cheer, { useCheer } from './Cheer';
import Hud from './Hud';
import Icon from './Icon';
import NoGraphics from './NoGraphics';
import PiecePreview from './PiecePreview';
import Ruler from './Ruler';
import SideStrip from './SideStrip';
import { prefersReducedMotion } from './hooks';
import '../styles/game.css';

/*
 * «Сбросить» нельзя отменить, поэтому эта кнопка стоит с краю и дальше всех от поворота.
 * Рядом с ней только «вниз»: промах между ними почти ничего не меняет.
 */
const CONTROLS = ['drop', 'down', 'left', 'right', 'rotate'];
const EMPTY = { score: 0, rings: 0, speed: 1, next: 0, over: false, pending: 0, side: 0 };

/** Середина фигуры в колонках кольца. */
function centerOf({ type, rot, x, side }, width) {
    const cells = PIECES[type].rotations[rot];
    return side * width + x + (cells[0] + cells[2] + cells[4] + cells[6]) / 4 + 0.5;
}

/**
 * Экран с падающими фигурами: башня, счёт, миниатюры граней, линейка и кнопки.
 * Через ref отдаёт партию (GameSession), которой управляют классика и битва.
 */
const GameView = forwardRef((props, ref) => {
    const { blockColor, saved, canFill, battle, onChange, onBoard, onAttack, onPause, opponent, children } = props;
    const { t } = useTranslation();
    const canvasRef = useRef(null);
    const stripRef = useRef(null);
    const rulerRef = useRef(null);
    const sessionRef = useRef(null);
    const [state, setState] = useState(EMPTY);
    const [failed, setFailed] = useState(false);
    const [cheer, say] = useCheer();
    const width = battle ? BATTLE_WIDTH : WIDTH;
    const palette = useMemo(() => createPalette(blockColor), [blockColor]);

    // Партия живёт дольше одного рендера, поэтому берёт обработчики через ref.
    const handlers = useRef({});
    useEffect(() => {
        handlers.current = {
            onChange,
            onBoard,
            onPause,
            onAttack,
            onClear: ({ rings, points }) => say(`+${points}`, rings > 1 ? t('game.ringsAtOnce', { count: rings }) : ''),
        };
    });
    const initial = useRef({ blockColor, saved, canFill, battle });

    useEffect(() => {
        let session;
        try {
            session = new GameSession(canvasRef.current, {
                ...initial.current,
                reducedMotion: prefersReducedMotion(),
                theme: getTheme(),
                onChange: next => {
                    setState(next);
                    handlers.current.onChange?.(next);
                },
                onBoard: (engine, boardChanged) => {
                    const { piece } = engine;
                    stripRef.current?.draw(engine.grid, { side: piece.side, piece: engine.over ? null : piece });
                    rulerRef.current?.point(centerOf(piece, engine.width));
                    if (boardChanged) rulerRef.current?.fill(engine.grid);
                    handlers.current.onBoard?.(engine, boardChanged);
                },
                onClear: clear => handlers.current.onClear(clear),
                onAttack: rows => handlers.current.onAttack?.(rows),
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

    if (failed) return <NoGraphics />;

    return (
        <main className="game">
            <div className="game__top">
                <Hud score={state.score} onPause={onPause}>
                    <SideStrip
                        ref={stripRef}
                        width={width}
                        height={HEIGHT}
                        cell={battle ? 2.5 : 2.25}
                        palette={palette}
                        label={t('game.map')}
                    />
                    <div className="hud__next">
                        <PiecePreview type={state.next} palette={palette} />
                        <span className="hud__label">{t('game.next')}</span>
                    </div>
                </Hud>
                {opponent}
            </div>
            <div className="stage">
                <canvas ref={canvasRef} className="stage__canvas" />
                <Cheer cheer={cheer} />
                {state.pending > 0 && (
                    <p className="incoming" role="status" aria-label={t('battle.incoming', { count: state.pending })}>
                        <strong>+{state.pending}</strong>
                        <span>{t('battle.rows', { count: state.pending })}</span>
                    </p>
                )}
            </div>
            <div className="game__bottom">
                <Ruler
                    ref={rulerRef}
                    width={width}
                    height={HEIGHT}
                    aside={t('game.speed', { speed: state.speed })}
                />
                <div className="controls">
                    {CONTROLS.map(action => (
                        <button
                            key={action}
                            className={`control control--${action}`}
                            aria-label={t(`game.${action}`)}
                            {...hold(action)}
                        >
                            <Icon name={action} />
                        </button>
                    ))}
                </div>
            </div>
            {children}
        </main>
    );
});
GameView.displayName = 'GameView';

export default GameView;
