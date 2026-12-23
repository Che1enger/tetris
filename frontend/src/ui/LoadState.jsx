import { useTranslation } from 'react-i18next';

/** Показывает загрузку или ошибку, а когда данные пришли — содержимое. */
const LoadState = ({ request, children }) => {
    const { t } = useTranslation();
    if (request.error) {
        return (
            <div className="load-error" role="alert">
                <p>{t(request.error)}</p>
                <button className="button" onClick={request.reload}>
                    {t('common.retry')}
                </button>
            </div>
        );
    }
    if (!request.data) return <p className="screen__text">{t('loading')}</p>;
    return children;
};

export default LoadState;
