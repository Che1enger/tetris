import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { isMuted, setMuted } from '../game/feedback';
import { PIECE_TYPES } from '../game/engine';
import { createPalette } from '../game/palette';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { getBlockColor, setBlockColor } from '../lib/progress';
import { useApi } from '../lib/useApi';
import LoadState from '../ui/LoadState';
import PiecePreview from '../ui/PiecePreview';
import ScreenHeader from '../ui/ScreenHeader';
import Segmented from '../ui/Segmented';
import { useSky } from '../ui/hooks';

const STATS = ['singlePlayerMaxScore', 'networkMaxScore', 'networkWins', 'gamesPlayed'];
const DEFAULT_COLOR = '#00f0f0';
const TYPES = Array.from({ length: PIECE_TYPES }, (_, i) => i + 1);

const Settings = ({ user }) => {
    const { t, i18n } = useTranslation();
    const [color, setColor] = useState(() => getBlockColor(user));
    const [muted, setMutedState] = useState(isMuted);
    const syncTimer = useRef(0);
    const palette = createPalette(color);

    const changeColor = value => {
        setColor(value);
        setBlockColor(user, value);
        if (!user || !value) return;
        // Палитра шлёт десятки событий, пока её двигают, — ждём, когда выбор сделан.
        clearTimeout(syncTimer.current);
        syncTimer.current = setTimeout(() => {
            api('/profile/color', { blockColor: value }).catch(() => {});
        }, 500);
    };

    return (
        <section className="settings">
            <div className="setting">
                <h2>{t('profile.blocks')}</h2>
                <Segmented
                    label={t('profile.blocks')}
                    value={color ? 'one' : 'multi'}
                    onChange={mode => changeColor(mode === 'one' ? color || DEFAULT_COLOR : null)}
                    options={[
                        ['multi', t('profile.multicolor')],
                        ['one', t('profile.oneColor')],
                    ]}
                />
                <div className="swatches">
                    {TYPES.map(type => (
                        <PiecePreview key={type} type={type} palette={palette} />
                    ))}
                    {color && (
                        <input
                            type="color"
                            value={color}
                            aria-label={t('profile.oneColor')}
                            onChange={event => changeColor(event.target.value)}
                        />
                    )}
                </div>
            </div>
            <div className="setting">
                <h2>{t('profile.language')}</h2>
                <Segmented
                    label={t('profile.language')}
                    value={i18n.language}
                    onChange={language => i18n.changeLanguage(language)}
                    options={[
                        ['en', 'English'],
                        ['uk', 'Українська'],
                    ]}
                />
            </div>
            <label className="setting setting--row">
                <span>{t('profile.sound')}</span>
                <input
                    type="checkbox"
                    className="switch"
                    checked={!muted}
                    onChange={() => {
                        setMuted(!muted);
                        setMutedState(!muted);
                    }}
                />
            </label>
        </section>
    );
};

const Account = () => {
    const { t } = useTranslation();
    const profile = useApi('/profile');
    const history = useApi('/matches/history');
    return (
        <>
            <LoadState request={profile}>
                <dl className="stats">
                    {STATS.map(key => (
                        <div key={key}>
                            <dt>{t(`profile.${key}`)}</dt>
                            <dd>{profile.data?.[key] ?? 0}</dd>
                        </div>
                    ))}
                </dl>
            </LoadState>
            {!profile.error && (
                <section>
                    <h2>{t('profile.history')}</h2>
                    <LoadState request={history}>
                        {history.data?.matches?.length ? (
                            <ul className="history">
                                {history.data.matches.map((match, i) => (
                                    <li key={i}>
                                        <span>{match.isMultiplayer ? match.opponentName : t('profile.solo')}</span>
                                        <span>
                                            {match.isMultiplayer
                                                ? t(match.result === 'WIN' ? 'profile.win' : 'profile.loss')
                                                : match.score}
                                        </span>
                                    </li>
                                ))}
                            </ul>
                        ) : (
                            <p className="screen__text">{t('profile.noGames')}</p>
                        )}
                    </LoadState>
                </section>
            )}
        </>
    );
};

const Profile = () => {
    const { t } = useTranslation();
    const { user, logout } = useAuth();
    useSky(0);

    return (
        <main className="screen">
            <ScreenHeader title={user ? user.username : t('profile.settings')} />
            <Settings key={user?.id} user={user} />
            {user ? (
                <>
                    <Account />
                    <button className="button" onClick={logout}>
                        {t('profile.logout')}
                    </button>
                </>
            ) : (
                <section>
                    <p className="screen__text">{t('auth.why')}</p>
                    <Link className="button button--primary" to="/login?next=/profile">
                        {t('auth.login')}
                    </Link>
                </section>
            )}
        </main>
    );
};

export default Profile;
