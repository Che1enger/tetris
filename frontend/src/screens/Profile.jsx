import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { isMuted, setMuted } from '../game/feedback';
import { PIECE_TYPES } from '../game/engine';
import { SWATCHES, createPalette } from '../game/palette';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { getBlockColor, setBlockColor } from '../lib/progress';
import { getThemeChoice, setThemeChoice } from '../lib/theme';
import { useApi } from '../lib/useApi';
import Dialog from '../ui/Dialog';
import Icon from '../ui/Icon';
import LoadState from '../ui/LoadState';
import PiecePreview from '../ui/PiecePreview';
import ScreenHeader from '../ui/ScreenHeader';
import Segmented from '../ui/Segmented';

const STATS = ['singlePlayerMaxScore', 'placeMaxScore', 'networkWins', 'gamesPlayed'];
const TYPES = Array.from({ length: PIECE_TYPES }, (_, i) => i + 1);

/** Цвет блоков: разноцветные, один из готовых или любой свой. */
const BlockColor = ({ user }) => {
    const { t } = useTranslation();
    const [color, setColor] = useState(() => getBlockColor(user));
    const syncTimer = useRef(0);
    const palette = createPalette(color);

    const change = value => {
        setColor(value);
        setBlockColor(user, value);
        if (!user || !value) return;
        // Палитра шлёт десятки событий, пока её двигают, — ждём, когда выбор сделан.
        clearTimeout(syncTimer.current);
        syncTimer.current = setTimeout(() => {
            api('/profile/color', { blockColor: value }).catch(() => {});
        }, 500);
    };

    const isCustom = Boolean(color) && !SWATCHES.includes(color);
    return (
        <section className="setting">
            <h2>{t('profile.blocks')}</h2>
            <div className="blocks-preview">
                {TYPES.map(type => (
                    <PiecePreview key={type} type={type} palette={palette} />
                ))}
            </div>
            <div className="swatches" role="group" aria-label={t('profile.blocks')}>
                <button
                    className="swatch swatch--multi"
                    aria-pressed={!color}
                    aria-label={t('profile.multicolor')}
                    onClick={() => change(null)}
                />
                {SWATCHES.map(hex => (
                    <button
                        key={hex}
                        className="swatch"
                        style={{ '--swatch': hex }}
                        aria-pressed={color === hex}
                        aria-label={t('profile.colorNumber', { number: SWATCHES.indexOf(hex) + 1 })}
                        onClick={() => change(hex)}
                    />
                ))}
                <label className={`swatch swatch--custom${isCustom ? ' is-chosen' : ''}`} style={{ '--swatch': color }}>
                    <Icon name="dropper" />
                    <input
                        type="color"
                        value={color || SWATCHES[0]}
                        aria-label={t('profile.ownColor')}
                        onChange={event => change(event.target.value)}
                    />
                </label>
            </div>
        </section>
    );
};

const Settings = ({ user }) => {
    const { t, i18n } = useTranslation();
    const [theme, setTheme] = useState(getThemeChoice);
    const [muted, setMutedState] = useState(isMuted);
    return (
        <>
            <BlockColor user={user} />
            <section className="setting">
                <h2>{t('profile.theme')}</h2>
                <Segmented
                    label={t('profile.theme')}
                    value={theme}
                    onChange={choice => {
                        setThemeChoice(choice);
                        setTheme(choice);
                    }}
                    options={['auto', 'light', 'dark'].map(choice => [choice, t(`profile.themes.${choice}`)])}
                />
            </section>
            <section className="setting">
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
            </section>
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
        </>
    );
};

const describeMatch = (match, t) => {
    if (!match.isMultiplayer) return [t(`modes.${match.mode === 'place' ? 'place' : 'classic'}.name`), match.score];
    return [match.opponentName ?? t('profile.deletedPlayer'), t(match.result === 'WIN' ? 'profile.win' : 'profile.loss')];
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
                            <dd>{profile.data?.[key] ?? 0}</dd>
                            <dt>{t(`profile.${key}`)}</dt>
                        </div>
                    ))}
                </dl>
            </LoadState>
            {!profile.error && (
                <section className="setting">
                    <h2>{t('profile.history')}</h2>
                    <LoadState request={history}>
                        {history.data?.matches?.length ? (
                            <ul className="history">
                                {history.data.matches.map((match, i) => {
                                    const [title, outcome] = describeMatch(match, t);
                                    return (
                                        <li key={i}>
                                            <span>{title}</span>
                                            <strong>{outcome}</strong>
                                        </li>
                                    );
                                })}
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

const DeleteAccount = ({ onClose }) => {
    const { t } = useTranslation();
    const { deleteAccount } = useAuth();
    const [error, setError] = useState(null);
    const [busy, setBusy] = useState(false);

    const submit = async event => {
        event.preventDefault();
        setBusy(true);
        setError(null);
        try {
            await deleteAccount(new FormData(event.currentTarget).get('password'));
        } catch (failure) {
            const wrong = failure.code === 'auth.invalidPassword';
            setError(wrong ? 'profile.wrongPassword' : failure.status ? 'errors.server' : 'errors.offline');
            setBusy(false);
        }
    };

    return (
        <Dialog title={t('profile.deleteTitle')} onClose={onClose}>
            <p className="dialog__text">{t('profile.deleteHint')}</p>
            <form className="form" onSubmit={submit}>
                <label className="field">
                    <span>{t('auth.password')}</span>
                    <input
                        name="password"
                        type="password"
                        autoComplete="current-password"
                        aria-invalid={Boolean(error)}
                        aria-describedby="delete-error"
                        required
                    />
                </label>
                <p id="delete-error" className="form__error" role="alert">
                    {error && t(error)}
                </p>
                <button className="button button--danger" disabled={busy}>
                    {busy ? t('loading') : t('profile.deleteForever')}
                </button>
                <button type="button" className="button" onClick={onClose}>
                    {t('profile.keepAccount')}
                </button>
            </form>
        </Dialog>
    );
};

const Profile = () => {
    const { t } = useTranslation();
    const { user, logout } = useAuth();
    const [deleting, setDeleting] = useState(false);

    return (
        <main className="screen">
            <ScreenHeader title={user ? user.username : t('profile.settings')} />
            {user && <Account />}
            <Settings key={user?.id} user={user} />
            {user ? (
                <>
                    <button className="button" onClick={logout}>
                        {t('profile.logout')}
                    </button>
                    <button className="link-button" onClick={() => setDeleting(true)}>
                        {t('profile.delete')}
                    </button>
                </>
            ) : (
                <section className="setting">
                    <h2>{t('profile.account')}</h2>
                    <p className="screen__text">{t('auth.why')}</p>
                    <Link className="button button--primary" to="/login?next=/profile">
                        {t('auth.login')}
                    </Link>
                </section>
            )}
            {user && deleting && <DeleteAccount onClose={() => setDeleting(false)} />}
        </main>
    );
};

export default Profile;
