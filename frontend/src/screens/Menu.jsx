import { Suspense, lazy, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { APP_NAME } from '../lib/config';
import { clearSavedGame, getBest, getBlockColor, getSavedGame } from '../lib/progress';
import { useSky } from '../ui/hooks';

const MenuTower = lazy(() => import('../ui/MenuTower'));

const Menu = () => {
    const { t } = useTranslation();
    const { user } = useAuth();
    const navigate = useNavigate();
    const [side, setSide] = useState(0);
    useSky(side);

    const best = getBest(user);
    const hasSaved = Boolean(getSavedGame(user));
    const startNew = () => {
        clearSavedGame(user);
        navigate('/game/single');
    };

    return (
        <main className="menu">
            <header className="menu__header">
                <h1 className="menu__title">{APP_NAME}</h1>
                {best > 0 && <p className="menu__best">{t('menu.best', { score: best })}</p>}
            </header>
            <div className="menu__tower">
                <Suspense fallback={null}>
                    <MenuTower blockColor={getBlockColor(user)} onTurn={setSide} />
                </Suspense>
            </div>
            <nav className="menu__actions">
                <Link className="button button--primary" to="/game/single">
                    {t(hasSaved ? 'menu.continue' : 'menu.play')}
                </Link>
                {hasSaved && (
                    <button className="button" onClick={startNew}>
                        {t('menu.newGame')}
                    </button>
                )}
                <Link className="button" to={user ? '/game/network' : '/login?next=/game/network'}>
                    {t('menu.online')}
                </Link>
                <div className="menu__row">
                    <Link className="button" to="/leaderboard">
                        {t('menu.leaderboard')}
                    </Link>
                    <Link className="button" to="/profile">
                        {user ? user.username : t('menu.settings')}
                    </Link>
                </div>
            </nav>
        </main>
    );
};

export default Menu;
