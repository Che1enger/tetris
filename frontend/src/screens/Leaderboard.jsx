import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { MODES } from '../lib/modes';
import { getBest, getLastMode } from '../lib/progress';
import { useApi } from '../lib/useApi';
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
            <ul className="stack">
                {MODES.filter(mode => mode.id !== 'battle').map(({ id, path }) => (
                    <li key={id}>
                        <Link className="stack__row" to={path}>
                            <ModeArt mode={id} />
                            <span className="stack__name">{t(`modes.${id}.name`)}</span>
                            <span className="stack__value">{getBest(null, id) || t('leaderboard.notPlayed')}</span>
                        </Link>
                    </li>
                ))}
            </ul>
            <p className="screen__text">{t('leaderboard.signIn')}</p>
            <Link className="button button--primary" to="/login?next=/leaderboard">
                {t('auth.login')}
            </Link>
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
                    <ol className="stack" aria-label={t(mode === 'battle' ? 'leaderboard.wins' : 'leaderboard.score')}>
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
                    <p className="screen__text">{t('leaderboard.empty')}</p>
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
