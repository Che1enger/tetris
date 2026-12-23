import { useTranslation } from 'react-i18next';
import Dialog from './Dialog';
import { isTouch } from './hooks';

const Help = ({ onClose, action }) => {
    const { t } = useTranslation();
    return (
        <Dialog title={t('help.title')}>
            <div className="help">
                <p>{t('help.rule1')}</p>
                <p>{t('help.rule2')}</p>
                <p>{t('help.rule3')}</p>
                <p className="help__controls">{t(isTouch() ? 'help.touch' : 'help.keyboard')}</p>
            </div>
            <button className="button button--primary" onClick={onClose}>
                {action}
            </button>
        </Dialog>
    );
};

export default Help;
