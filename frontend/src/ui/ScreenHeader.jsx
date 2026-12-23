import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import Icon from './Icon';

const ScreenHeader = ({ title }) => {
    const { t } = useTranslation();
    return (
        <header className="screen__header">
            <Link className="icon-button" to="/" aria-label={t('common.back')}>
                <Icon name="left" />
            </Link>
            <h1 className="screen__title">{title}</h1>
        </header>
    );
};

export default ScreenHeader;
