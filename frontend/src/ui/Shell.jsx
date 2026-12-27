import { Suspense } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Menu from '../screens/Menu';
import TabBar from './TabBar';

/**
 * Экраны с нижней панелью. Главный экран не закрывается при смене вкладки, а прячется:
 * иначе башня каждый раз собиралась бы заново.
 */
const Shell = () => {
    const { pathname } = useLocation();
    return (
        <div className="shell">
            <div className="shell__view">
                <Menu active={pathname === '/'} />
                <Suspense fallback={null}>
                    <Outlet />
                </Suspense>
            </div>
            <TabBar />
        </div>
    );
};

export default Shell;
