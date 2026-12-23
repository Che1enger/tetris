import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { getBest } from '../lib/progress';
import { useApi } from '../lib/useApi';
import LoadState from '../ui/LoadState';
import ScreenHeader from '../ui/ScreenHeader';
import Segmented from '../ui/Segmented';
import { useSky } from '../ui/hooks';

const Leaderboard = () => {
    const { t } = useTranslation();
    const { user } = useAuth();
    const [mode, setMode] = useState('single');
    const request = useApi(user ? `/leaderboard/${mode}` : null);
    useSky(1);

    const rows = (request.data?.data ?? [])
        .map(row => ({ name: row.username, value: mode === 'single' ? row.maxScore : row.wins }))
        .filter(row => row.value > 0);

    return (
        <main className="screen">
            <ScreenHeader title={t('leaderboard.title')} />
            {user ? (
                <>
                    <Segmented
                        label={t('leaderboard.title')}
                        value={mode}
                        onChange={setMode}
                        options={[
                            ['single', t('leaderboard.single')],
                            ['network', t('leaderboard.network')],
                        ]}
                    />
                    <LoadState request={request}>
                        {rows.length ? (
                            <ol className="ranking" aria-label={t(mode === 'single' ? 'leaderboard.score' : 'leaderboard.wins')}>
                                {rows.map((row, i) => (
                                    <li key={row.name} className={row.name === user.username ? 'is-me' : undefined}>
                                        <span className="ranking__place">{i + 1}</span>
                                        <span className="ranking__name">{row.name}</span>
                                        <span className="ranking__value">{row.value}</span>
                                    </li>
                                ))}
                            </ol>
                        ) : (
                            <p className="screen__text">{t('leaderboard.empty')}</p>
                        )}
                    </LoadState>
                </>
            ) : (
                <>
                    {getBest(null) > 0 && <p className="screen__text">{t('menu.best', { score: getBest(null) })}</p>}
                    <p className="screen__text">{t('leaderboard.signIn')}</p>
                    <Link className="button button--primary" to="/login?next=/leaderboard">
                        {t('auth.login')}
                    </Link>
                </>
            )}
        </main>
    );
};

export default Leaderboard;
