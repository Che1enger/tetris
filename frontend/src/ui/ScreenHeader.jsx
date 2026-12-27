import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import Icon from './Icon';

/** Заголовок экрана. back — экран открыт поверх вкладок, и с него можно вернуться. */
const ScreenHeader = ({ title, back = false }) => {
    const { t } = useTranslation();
    return (
        <header className="screen__header">
            {back && (
                <Link className="icon-button" to="/" aria-label={t('common.back')} draggable="false">
                    <Icon name="back" />
                </Link>
            )}
            <h1 className="screen__title">{title}</h1>
        </header>
    );
};

export default ScreenHeader;
