import { Suspense, lazy, useEffect, useReducer, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { wakeBattleServer } from '../lib/battleServer';
import { MODES } from '../lib/modes';
import { haptic } from '../lib/native';
import { clearSavedGame, getBest, getBlockColor, getLastMode, getSavedGame, setLastMode } from '../lib/progress';
import Dialog from '../ui/Dialog';
import Icon from '../ui/Icon';
import Logo from '../ui/Logo';
import ModeArt from '../ui/ModeArt';
import { useTopColor } from '../ui/hooks';

const MenuTower = lazy(() => import('../ui/MenuTower'));

/** Главный экран: башня на цвете режима, снизу панель с выбором режима и кнопкой «Играть». */
const Menu = ({ active }) => {
    const { t } = useTranslation();
    const { user } = useAuth();
    const navigate = useNavigate();
    const [mode, setMode] = useState(getLastMode);
    const [choosing, setChoosing] = useState(false);

    // Партия сохраняется, когда её экран закрылся, то есть уже после первой отрисовки меню. Поэтому читаем её ещё раз.
    const [, reread] = useReducer(count => count + 1, 0);
    useEffect(reread, [reread]);

    const { id, path, color } = mode;
    useTopColor(color, active);
    const saved = id === 'battle' ? null : getSavedGame(user, id);
    const best = id === 'battle' ? 0 : getBest(user, id);
    const target = id === 'battle' && !user ? `/login?next=${path}` : path;
    const action = id === 'battle' ? (user ? 'menu.findOpponent' : 'menu.signInToBattle') : saved ? 'menu.continue' : 'menu.play';

    // Будим сервер битв заранее, чтобы игрок меньше ждал.
    const battleAhead = active && id === 'battle' && Boolean(user);
    useEffect(() => {
        if (battleAhead) wakeBattleServer().catch(() => {});
    }, [battleAhead]);

    const choose = next => {
        if (next.id !== id) haptic('LIGHT');
        setMode(next);
        setLastMode(next.id);
    };

    return (
        <main className="home" hidden={!active} style={{ '--mode': color }}>
            <div className="home__stage">
                <div className="home__tower">
                    <Suspense fallback={null}>
                        <MenuTower mode={id} blockColor={getBlockColor(user)} />
                    </Suspense>
                </div>
                <header className="home__top">
                    <Logo />
                    {best > 0 && (
                        <p className="home__best" aria-label={`${t('menu.best')}: ${best}`}>
                            <Icon name="trophy" />
                            {best}
                        </p>
                    )}
                </header>
            </div>
            <section className="home__sheet">
                <div className="modes" role="group" aria-label={t('menu.modes')}>
                    {MODES.map(item => (
                        <button
                            key={item.id}
                            className="mode"
                            aria-pressed={item.id === id}
                            onClick={() => choose(item)}
                        >
                            <ModeArt mode={item.id} />
                            <span>{t(`modes.${item.id}.name`)}</span>
                        </button>
                    ))}
                </div>
                <p className="home__about">{t(`modes.${id}.about`)}</p>
                <div className="home__start">
                    <Link className="button button--primary" to={target} draggable="false">
                        {t(action)}
                    </Link>
                    {saved && (
                        <button
                            className="button button--square"
                            onClick={() => setChoosing(true)}
                            aria-label={t('menu.startOver')}
                        >
                            <Icon name="restart" />
                        </button>
                    )}
                </div>
            </section>
            {choosing && (
                <Dialog title={t('menu.startOverTitle')} onClose={() => setChoosing(false)}>
                    <p className="dialog__text">{t('menu.unfinished', { score: saved?.score ?? 0 })}</p>
                    <Link className="button button--primary" to={path}>
                        {t('menu.continue')}
                    </Link>
                    <button
                        className="button"
                        onClick={() => {
                            clearSavedGame(user, id);
                            navigate(path);
                        }}
                    >
                        {t('menu.startOver')}
                    </button>
                </Dialog>
            )}
        </main>
    );
};

export default Menu;
