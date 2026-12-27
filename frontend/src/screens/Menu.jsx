import { Suspense, lazy, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { wakeBattleServer } from '../lib/battleServer';
import { MODES } from '../lib/modes';
import { clearSavedGame, getBest, getBlockColor, getLastMode, getSavedGame, setLastMode } from '../lib/progress';
import { storage } from '../lib/storage';
import Dialog from '../ui/Dialog';
import Icon from '../ui/Icon';
import Logo from '../ui/Logo';
import ModeArt from '../ui/ModeArt';

const MenuTower = lazy(() => import('../ui/MenuTower'));

const Menu = () => {
    const { t } = useTranslation();
    const { user } = useAuth();
    const navigate = useNavigate();
    const [mode, setMode] = useState(getLastMode);
    const [choosing, setChoosing] = useState(false);
    const [placeIsNew, setPlaceIsNew] = useState(() => !storage.get('helpSeen_place'));

    const { id, path } = mode;
    const saved = id === 'battle' ? null : getSavedGame(user, id);
    const best = id === 'battle' ? 0 : getBest(user, id);
    const target = id === 'battle' && !user ? `/login?next=${path}` : path;
    const action = id === 'battle' ? (user ? 'menu.findOpponent' : 'menu.signInToBattle') : saved ? 'menu.continue' : 'menu.play';

    // Будим сервер битв заранее, чтобы игрок меньше ждал.
    const battleAhead = id === 'battle' && Boolean(user);
    useEffect(() => {
        if (battleAhead) wakeBattleServer().catch(() => {});
    }, [battleAhead]);

    const choose = next => {
        setMode(next);
        setLastMode(next.id);
        if (next.id === 'place') setPlaceIsNew(false);
    };

    return (
        <main className="menu">
            <header className="menu__header">
                <Logo />
                <Link className="icon-button" to="/leaderboard" aria-label={t('menu.leaderboard')}>
                    <Icon name="ranking" />
                </Link>
                <Link className="icon-button" to="/profile" aria-label={user ? t('menu.profile') : t('menu.settings')}>
                    <Icon name={user ? 'person' : 'settings'} />
                </Link>
            </header>
            <div className={`menu__picture menu__picture--${id}`}>
                <Suspense fallback={null}>
                    <MenuTower mode={id} blockColor={getBlockColor(user)} />
                </Suspense>
            </div>
            <div className="menu__panel">
                <div className="menu__about">
                    <p>{t(`modes.${id}.about`)}</p>
                    {best > 0 && (
                        <p className="menu__best">
                            <span>{t('menu.best')}</span>
                            <strong>{best}</strong>
                        </p>
                    )}
                </div>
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
                            {item.id === 'place' && placeIsNew && id !== 'place' && (
                                <em className="bubble">{t('menu.new')}</em>
                            )}
                        </button>
                    ))}
                </div>
                <div className="menu__start">
                    <Link className="button button--primary" to={target}>
                        {t(action)}
                    </Link>
                    {saved && (
                        <button
                            className="button button--primary button--square"
                            onClick={() => setChoosing(true)}
                            aria-label={t('menu.more')}
                        >
                            <Icon name="chevron" />
                        </button>
                    )}
                </div>
            </div>
            {choosing && (
                <Dialog title={t(`modes.${id}.name`)} onClose={() => setChoosing(false)}>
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
