import { useTranslation } from 'react-i18next';
import Icon from './Icon';

/** Верхняя строка игры: пауза, счёт и то, что передаст экран (миниатюры граней, следующая фигура). */
const Hud = ({ score, onPause, children }) => {
    const { t } = useTranslation();
    return (
        <header className="hud">
            <button className="icon-button icon-button--key" onClick={onPause} aria-label={t('game.pause')}>
                <Icon name="pause" />
            </button>
            <div className="hud__score">
                <output className="hud__value">{score}</output>
                <span className="hud__label">{t('game.score')}</span>
            </div>
            {children}
        </header>
    );
};

export default Hud;
