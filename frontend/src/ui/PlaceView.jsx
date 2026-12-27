import { forwardRef, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { createPalette } from '../game/palette';
import { PLACE_HEIGHT, PLACE_WIDTH, SHAPES } from '../game/place';
import { PlaceSession } from '../game/placeSession';
import { getTheme } from '../lib/theme';
import Cheer, { useCheer } from './Cheer';
import Hud from './Hud';
import NoGraphics from './NoGraphics';
import { Blocks } from './PiecePreview';
import Ruler from './Ruler';
import SideStrip from './SideStrip';
import { prefersReducedMotion } from './hooks';
import '../styles/game.css';

const EMPTY = { score: 0, rings: 0, over: false, tray: [0, 0, 0], fits: [] };

/**
 * Экран «Расстановки»: башня, которую крутят пальцем, и лоток с тремя фигурами.
 * Через ref отдаёт партию (PlaceSession).
 */
const PlaceView = forwardRef(({ blockColor, saved, best, onChange, onPause, children }, ref) => {
    const { t } = useTranslation();
    const canvasRef = useRef(null);
    const stripRef = useRef(null);
    const rulerRef = useRef(null);
    const floating = useRef(null);
    const sessionRef = useRef(null);
    const [state, setState] = useState(EMPTY);
    const [held, setHeld] = useState(null); // какая фигура лотка в руке
    const [failed, setFailed] = useState(false);
    const [cheer, say] = useCheer();
    const palette = useMemo(() => createPalette(blockColor), [blockColor]);

    const handlers = useRef({});
    useEffect(() => {
        handlers.current = {
            onChange,
            onPause,
            onClear: ({ rings, points }) => say(`+${points}`, rings > 1 ? t('game.ringsAtOnce', { count: rings }) : ''),
        };
    });
    const initial = useRef({ blockColor, saved });

    useEffect(() => {
        let session;
        let grid = null;
        const drawStrip = column => {
            if (grid) stripRef.current?.draw(grid, { side: Math.floor(column / PLACE_WIDTH) });
        };
        try {
            session = new PlaceSession(canvasRef.current, {
                ...initial.current,
                reducedMotion: prefersReducedMotion(),
                theme: getTheme(),
                onChange: next => {
                    setState(next);
                    handlers.current.onChange?.(next);
                },
                onBoard: engine => {
                    grid = engine.grid;
                    rulerRef.current?.fill(grid);
                    drawStrip(sessionRef.current?.renderer.centerColumn ?? PLACE_WIDTH);
                },
                onTurn: column => {
                    rulerRef.current?.point(column);
                    drawStrip(column);
                },
                onDrag: drag => {
                    setHeld(drag ? drag.slot : null);
                    const { style } = floating.current ?? {};
                    if (!style || !drag) return;
                    style.transform = `translate(${drag.x}px, ${drag.y}px) translate(-50%, -50%)`;
                    style.visibility = drag.onTower ? 'hidden' : 'visible';
                    style.setProperty('--cell', `${sessionRef.current.renderer.cellSize * 0.85}px`);
                },
                onClear: clear => handlers.current.onClear(clear),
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

    const heldShape = SHAPES[state.tray[held] || 0];
    return (
        <main className="game game--place pushed">
            <div className="game__top">
                <Hud score={state.score} onPause={onPause}>
                    <SideStrip
                        ref={stripRef}
                        width={PLACE_WIDTH}
                        height={PLACE_HEIGHT}
                        cell={5.4}
                        palette={palette}
                        label={t('game.map')}
                        onPick={side => sessionRef.current?.showColumn((side + 0.5) * PLACE_WIDTH)}
                    />
                </Hud>
            </div>
            <div className="stage">
                <canvas ref={canvasRef} className="stage__canvas" />
                <Cheer cheer={cheer} />
            </div>
            <div className="game__bottom">
                <Ruler
                    ref={rulerRef}
                    width={PLACE_WIDTH}
                    height={PLACE_HEIGHT}
                    aside={best > 0 && t('game.best', { score: Math.max(best, state.score) })}
                    onTurn={column => sessionRef.current?.showColumn(column)}
                />
                <div className="tray">
                    {state.tray.map((id, slot) => {
                        const shape = SHAPES[id];
                        const blocked = Boolean(id) && !state.fits[slot];
                        return (
                            <button
                                key={slot}
                                className={`slot${blocked ? ' slot--blocked' : ''}${held === slot ? ' slot--held' : ''}`}
                                disabled={!id}
                                aria-label={t(blocked ? 'place.blocked' : 'place.take', { number: slot + 1 })}
                                onPointerDown={event => {
                                    if (event.button > 0) return;
                                    event.preventDefault();
                                    sessionRef.current?.grab(slot, event);
                                }}
                                onClick={event => event.detail === 0 && sessionRef.current?.pickSlot(slot)}
                                onContextMenu={event => event.preventDefault()}
                            >
                                {shape && <Blocks cells={shape.cells} color={palette[shape.color]} box={[6, 4.3]} />}
                            </button>
                        );
                    })}
                </div>
            </div>
            <div className="floating" ref={floating} hidden={!heldShape}>
                {heldShape && (
                    <div style={{ width: `calc(var(--cell) * ${heldShape.width})` }}>
                        <Blocks cells={heldShape.cells} color={palette[heldShape.color]} className="floating__shape" />
                    </div>
                )}
            </div>
            {children}
        </main>
    );
});
PlaceView.displayName = 'PlaceView';

export default PlaceView;
