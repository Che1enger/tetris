import { forwardRef, memo, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BATTLE_HEIGHT, BATTLE_WIDTH, HEIGHT, MAX_CHARGES, PIECES, WIDTH } from '../game/engine';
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
 * Кнопки стоят как стрелки на клавиатуре: сверху поворот, снизу «вниз». «Поставить» и
 * заливку нельзя отменить, поэтому они отдельно, а от поворота их отделяет стрелка.
 */
const PAD = ['left', 'rotate', 'down', 'right'];
const EMPTY = { score: 0, rings: 0, speed: 1, next: 0, over: false, pending: 0, charges: 0 };

/** Середина фигуры в колонках кольца. */
function centerOf({ type, rot, x, side }, width) {
    const cells = PIECES[type].rotations[rot];
    return side * width + x + (cells[0] + cells[2] + cells[4] + cells[6]) / 4 + 0.5;
}

/** Кнопки. Меняются только вместе с зарядами заливки, поэтому не перерисовываются с каждой фигурой. */
const Controls = memo(({ sessionRef, charges }) => {
    const { t } = useTranslation();
    // :active на телефоне срабатывает с задержкой, поэтому нажатие показывает свой класс.
    const hold = action => ({
        onPointerDown: event => {
            event.preventDefault();
            event.currentTarget.setPointerCapture(event.pointerId);
            event.currentTarget.classList.add('is-pressed');
            sessionRef.current?.input.press(action);
        },
        onPointerUp: () => sessionRef.current?.input.release(action),
        onPointerCancel: () => sessionRef.current?.input.release(action),
        onLostPointerCapture: event => event.currentTarget.classList.remove('is-pressed'),
        // Нажатие с клавиатуры или через программу чтения с экрана.
        onClick: event => event.detail === 0 && sessionRef.current?.act(action),
        onContextMenu: event => event.preventDefault(),
    });

    return (
        <div className="controls">
            <div className="controls__pad">
                {PAD.map(action => (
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
            <div className="controls__place">
                {charges !== null && (
                    <button
                        className="control control--fill"
                        aria-label={t('game.fillLeft', { count: charges })}
                        aria-disabled={!charges}
                        {...hold('fill')}
                    >
                        <span className="control__label">{t('game.fill')}</span>
                        <span className="charges" aria-hidden="true">
                            {Array.from({ length: MAX_CHARGES }, (_, i) => (
                                <i key={i} className={i < charges ? 'is-full' : undefined} />
                            ))}
                        </span>
                        <kbd className="control__key" aria-hidden="true">
                            G
                        </kbd>
                    </button>
                )}
                <button className="control control--drop" {...hold('drop')}>
                    <Icon name="drop" />
                    <span className="control__label">{t('game.drop')}</span>
                </button>
            </div>
        </div>
    );
});
Controls.displayName = 'Controls';

/**
 * Экран с падающими фигурами: башня, счёт, миниатюры граней, линейка и кнопки.
 * Через ref отдаёт партию (GameSession), которой управляют классика и битва.
 */
const GameView = forwardRef((props, ref) => {
    const { blockColor, saved, battle, onChange, onBoard, onAttack, onPause, opponent, children } = props;
    const { t } = useTranslation();
    const canvasRef = useRef(null);
    const stripRef = useRef(null);
    const rulerRef = useRef(null);
    const sessionRef = useRef(null);
    const [state, setState] = useState(EMPTY);
    const [failed, setFailed] = useState(false);
    const [cheer, say] = useCheer();
    const [width, height] = battle ? [BATTLE_WIDTH, BATTLE_HEIGHT] : [WIDTH, HEIGHT];
    const palette = useMemo(() => createPalette(blockColor), [blockColor]);

    // Партия живёт дольше одного рендера, поэтому берёт обработчики через ref.
    const handlers = useRef({});
    useEffect(() => {
        handlers.current = {
            onChange,
            onBoard,
            onPause,
            onAttack,
            onRow: ({ points }) => say(`+${points}`, '', 'small'),
            onClear: ({ rings, points }) => say(`+${points}`, rings > 1 ? t('game.ringsAtOnce', { count: rings }) : ''),
        };
    });
    const initial = useRef({ blockColor, saved, battle });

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
                onRow: row => handlers.current.onRow(row),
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

    if (failed) return <NoGraphics />;

    return (
        <main className="game pushed">
            <div className="game__top">
                <Hud score={state.score} onPause={onPause}>
                    <SideStrip
                        ref={stripRef}
                        width={width}
                        height={height}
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
                    height={height}
                    aside={t('game.speed', { speed: state.speed })}
                />
                <Controls sessionRef={sessionRef} charges={battle ? null : state.charges} />
            </div>
            {children}
        </main>
    );
});
GameView.displayName = 'GameView';

export default GameView;
