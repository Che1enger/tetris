import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

const NoGraphics = () => {
    const { t } = useTranslation();
    return (
        <main className="screen screen--center">
            <p className="notice">{t('game.noWebgl')}</p>
            <Link className="button" to="/">
                {t('common.menu')}
            </Link>
        </main>
    );
};

export default NoGraphics;
