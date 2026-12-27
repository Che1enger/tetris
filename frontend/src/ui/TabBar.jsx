import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router-dom';
import { haptic } from '../lib/native';
import { TABS } from '../lib/tabs';
import Icon from './Icon';

/** Главное меню приложения. Повторное касание вкладки прокручивает экран наверх. */
const TabBar = () => {
    const { t } = useTranslation();
    const { pathname } = useLocation();
    const press = path => {
        haptic('LIGHT');
        if (path === pathname) document.querySelector('.screen')?.scrollTo({ top: 0, behavior: 'smooth' });
    };
    return (
        <nav className="tabs">
            {TABS.map(({ path, icon, name }) => (
                <Link
                    key={path}
                    className="tab"
                    to={path}
                    aria-current={path === pathname ? 'page' : undefined}
                    draggable="false"
                    onClick={() => press(path)}
                >
                    <span className="tab__icon">
                        <Icon name={icon} />
                    </span>
                    {t(`tabs.${name}`)}
                </Link>
            ))}
        </nav>
    );
};

export default TabBar;
