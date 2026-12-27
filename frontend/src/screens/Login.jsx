import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Navigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { MODES } from '../lib/modes';
import ModeArt from '../ui/ModeArt';
import ScreenHeader from '../ui/ScreenHeader';
import Segmented from '../ui/Segmented';

async function sendWelcomeEmail(email, content) {
    try {
        const { default: emailjs } = await import('@emailjs/browser');
        await emailjs.send(
            'service_qj1hnja',
            'template_wwap4eq',
            { to_email: email, content },
            { publicKey: '5MhyZb_CU-Keibatq' },
        );
    } catch (error) {
        console.warn('Письмо не отправлено:', error);
    }
}

/** @returns {{ field: string, message: string } | null} первая найденная ошибка */
function validate({ username, email, password, confirmPassword }) {
    if (username.trim().length < 3) return { field: 'username', message: 'auth.usernameShort' };
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { field: 'email', message: 'auth.invalidEmail' };
    if (password.length < 6) return { field: 'password', message: 'auth.passwordShort' };
    if (password !== confirmPassword) return { field: 'confirmPassword', message: 'auth.passwordsDoNotMatch' };
    return null;
}

function describe(error) {
    if (error.status === 0) return 'errors.offline';
    if (error.code === 'auth.userAlreadyExists') return 'auth.userExists';
    if (error.status === 400) return 'auth.invalidCredentials';
    return 'errors.server';
}

const Field = ({ name, type = 'text', autoComplete, invalid, ...props }) => {
    const { t } = useTranslation();
    return (
        <label className="field">
            <span>{t(`auth.${name}`)}</span>
            <input
                name={name}
                type={type}
                autoComplete={autoComplete}
                autoCapitalize="none"
                spellCheck="false"
                aria-invalid={invalid === name}
                aria-describedby={invalid === name ? 'form-error' : undefined}
                required
                {...props}
            />
        </label>
    );
};

const Login = () => {
    const { t } = useTranslation();
    const { user, login, register } = useAuth();
    const [params] = useSearchParams();
    const [isRegister, setIsRegister] = useState(false);
    const [error, setError] = useState(null);
    const [busy, setBusy] = useState(false);

    const next = params.get('next');
    if (user) return <Navigate to={next?.startsWith('/') && !next.startsWith('//') ? next : '/'} replace />;

    const submit = async event => {
        event.preventDefault();
        const form = Object.fromEntries(new FormData(event.currentTarget));
        const problem = isRegister ? validate(form) : null;
        setError(problem);
        if (problem) return;

        const { username, email, password } = form;
        setBusy(true);
        try {
            if (isRegister) {
                await register({ username: username.trim(), email: email.trim(), password });
                sendWelcomeEmail(email.trim(), t('auth.registrationSuccess', { username }));
            } else {
                await login({ username: username.trim(), password });
            }
        } catch (failure) {
            setError({ message: describe(failure) });
            setBusy(false);
        }
    };

    const title = t(isRegister ? 'auth.register' : 'auth.login');
    const invalid = error?.field;
    return (
        <main className="screen">
            <ScreenHeader title={t('auth.title')} />
            <div className="picture">
                {MODES.map(mode => (
                    <ModeArt key={mode.id} mode={mode.id} />
                ))}
            </div>
            <p className="screen__text">{t('auth.why')}</p>
            <Segmented
                label={t('auth.title')}
                value={isRegister ? 'register' : 'login'}
                onChange={tab => {
                    setIsRegister(tab === 'register');
                    setError(null);
                }}
                options={[
                    ['login', t('auth.login')],
                    ['register', t('auth.register')],
                ]}
            />
            <form className="form" onSubmit={submit} noValidate={isRegister}>
                <Field name="username" autoComplete="username" invalid={invalid} />
                {isRegister && <Field name="email" type="email" autoComplete="email" invalid={invalid} />}
                <Field
                    name="password"
                    type="password"
                    autoComplete={isRegister ? 'new-password' : 'current-password'}
                    invalid={invalid}
                />
                {isRegister && (
                    <Field name="confirmPassword" type="password" autoComplete="new-password" invalid={invalid} />
                )}
                <p id="form-error" className="form__error" role="alert">
                    {error && t(error.message)}
                </p>
                <button className="button button--primary" disabled={busy}>
                    {busy ? t('loading') : title}
                </button>
            </form>
        </main>
    );
};

export default Login;
