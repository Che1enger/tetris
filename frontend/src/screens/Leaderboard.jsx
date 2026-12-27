import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { MODES } from '../lib/modes';
import { getBest, getLastMode } from '../lib/progress';
import { useApi } from '../lib/useApi';
import Icon from '../ui/Icon';
import LoadState from '../ui/LoadState';
import ModeArt from '../ui/ModeArt';
import ScreenHeader from '../ui/ScreenHeader';
import Segmented from '../ui/Segmented';

const BOARDS = { classic: 'single', place: 'place', battle: 'network' };

/** Без аккаунта сравнить себя не с кем, поэтому показываем рекорды с этого устройства. */
const OwnRecords = () => {
    const { t } = useTranslation();
    return (
        <>
            <ul className="group__card">
                {MODES.filter(mode => mode.id !== 'battle').map(({ id, path }) => (
                    <li key={id}>
                        <Link className="stack__row" to={path} draggable="false">
                            <ModeArt mode={id} />
                            <span className="stack__name">
                                {t(`modes.${id}.name`)}
                                <small>{getBest(null, id) || t('leaderboard.notPlayed')}</small>
                            </span>
                            <Icon name="next" />
                        </Link>
                    </li>
                ))}
            </ul>
            <section className="invite">
                <ModeArt mode="battle" />
                <p>{t('leaderboard.signIn')}</p>
                <Link className="button button--primary" to="/login?next=/leaderboard" draggable="false">
                    {t('auth.login')}
                </Link>
            </section>
        </>
    );
};

const Ranking = ({ user }) => {
    const { t } = useTranslation();
    const [mode, setMode] = useState(() => getLastMode().id);
    const request = useApi(`/leaderboard/${BOARDS[mode]}`);
    const rows = (request.data?.data ?? [])
        .map(row => ({ name: row.username, value: mode === 'battle' ? row.wins : row.maxScore }))
        .filter(row => row.value > 0);

    return (
        <>
            <Segmented
                label={t('menu.modes')}
                value={mode}
                onChange={setMode}
                options={MODES.map(({ id }) => [id, t(`modes.${id}.name`)])}
            />
            <LoadState request={request}>
                {rows.length ? (
                    <ol className="group__card" aria-label={t(mode === 'battle' ? 'leaderboard.wins' : 'leaderboard.score')}>
                        {rows.map((row, i) => (
                            <li key={row.name} className={`stack__row${row.name === user.username ? ' is-me' : ''}`}>
                                <span className="stack__place">{i + 1}</span>
                                <span className="stack__name">{row.name}</span>
                                <span className="stack__value">
                                    {mode === 'battle' ? t('leaderboard.winCount', { count: row.value }) : row.value}
                                </span>
                            </li>
                        ))}
                    </ol>
                ) : (
                    <div className="group__card">
                        <p className="row row--note">{t('leaderboard.empty')}</p>
                    </div>
                )}
            </LoadState>
        </>
    );
};

const Leaderboard = () => {
    const { t } = useTranslation();
    const { user } = useAuth();
    return (
        <main className="screen">
            <ScreenHeader title={t('leaderboard.title')} />
            {user ? <Ranking user={user} /> : <OwnRecords />}
        </main>
    );
};

export default Leaderboard;
