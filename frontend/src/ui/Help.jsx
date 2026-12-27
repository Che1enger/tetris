import { useTranslation } from 'react-i18next';
import Dialog from './Dialog';
import ModeArt from './ModeArt';
import { isTouch } from './hooks';

const Help = ({ mode, onClose, action }) => {
    const { t } = useTranslation();
    return (
        <Dialog title={t('help.title')} onBack={onClose}>
            <div className="help">
                <ModeArt mode={mode} />
                <div>
                    <p>{t(`help.${mode}.rule1`)}</p>
                    <p>{t(`help.${mode}.rule2`)}</p>
                    <p>{t(`help.${mode}.rule3`)}</p>
                </div>
            </div>
            <p className="help__controls">{t(`help.${mode}.${isTouch() ? 'touch' : 'keyboard'}`)}</p>
            <button className="button button--primary" onClick={onClose}>
                {action}
            </button>
        </Dialog>
    );
};

export default Help;
