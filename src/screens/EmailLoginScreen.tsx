import { useEffect, useState, type FormEvent } from 'react';
import AuthShell from '../components/AuthShell';
import AuthCard from '../components/AuthCard';
import Logo from '../components/Logo';
import AuthField from '../components/AuthField';
import CodeField from '../components/CodeField';
import PasswordField from '../components/PasswordField';
import PasswordRequirements from '../components/PasswordRequirements';
import ConfirmSignUpCard from '../components/ConfirmSignUpCard';
import FederatedSignInOptions from '../components/FederatedSignInOptions';
import SuccessState from '../components/SuccessState';
import { storePasswordCredential } from '../credentials';
import BackButton from '../components/BackButton';
import { isPasswordValid } from '../passwordPolicy';
import { isPasswordLeaked } from '../leakedPassword';
import { useAuthKit } from '../AuthKitProvider';
import { authErrorCode } from '../adapter';

type Mode = 'login' | 'confirm-signup' | 'forgot-request' | 'forgot-confirm' | 'forgot-done' | 'leaked-warning' | 'leaked-done';

// The person is already signed in, so a slow check must not hold the app back for long.
const LEAK_CHECK_AFTER_SIGN_IN_MS = 2000;
const CHANGED_PASSWORD_PAUSE_MS = 1500;

function SpinnerIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
      <path d="M21 12a9 9 0 1 1-6.22-8.56" />
    </svg>
  );
}

export default function EmailLoginScreen() {
  const { t, adapter, navigate, locale } = useAuthKit();
  const [mode, setMode] = useState<Mode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newPasswordError, setNewPasswordError] = useState('');
  const [error, setError] = useState('');
  const [noPassword, setNoPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const errorMessage = (err: unknown, fallback: string): string => {
    const code = authErrorCode(err);
    if (code === 'invalid-credentials') return t.error_invalid_credentials;
    if (code === 'password-rejected') return t.error_password_rejected;
    if (code === 'too-many-attempts') return t.error_too_many_attempts;
    if (code === 'network') return t.error_network;
    if (code === 'no-password-account') return t.error_no_password_account;
    return fallback;
  };

  useEffect(() => {
    if (mode !== 'leaked-done') return;
    const timer = setTimeout(() => navigate('app'), CHANGED_PASSWORD_PAUSE_MS);
    return () => clearTimeout(timer);
  }, [mode, navigate]);

  const editNewPassword = (value: string) => {
    setNewPassword(value);
    setNewPasswordError('');
  };

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const outcome = await adapter.signIn(email, password);
      if (outcome === 'confirm-signup') {
        setMode('confirm-signup');
        return;
      }
      await storePasswordCredential(email, password);
      if (await isPasswordLeaked(password, LEAK_CHECK_AFTER_SIGN_IN_MS)) {
        setMode('leaked-warning');
        return;
      }
      navigate('app');
    } catch (err) {
      setError(errorMessage(err, t.error_generic));
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotRequest = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setNoPassword(false);
    setSubmitting(true);
    try {
      await adapter.resetPassword(email, locale);
      setMode('forgot-confirm');
    } catch (err) {
      setError(errorMessage(err, t.error_generic));
      setNoPassword(authErrorCode(err) === 'no-password-account');
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotConfirm = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setNewPasswordError('');
    if (!isPasswordValid(newPassword)) {
      setError(t.error_password_short);
      return;
    }
    setSubmitting(true);
    try {
      // Checked before Cognito, so a refused password doesn't use up the code.
      if (await isPasswordLeaked(newPassword)) {
        setNewPasswordError(t.error_password_leaked);
        return;
      }
      await adapter.confirmResetPassword(email, code, newPassword);
      await storePasswordCredential(email, newPassword);
      setMode('forgot-done');
    } catch (err) {
      if (authErrorCode(err) === 'password-rejected') setNewPasswordError(t.error_password_rejected);
      else setError(errorMessage(err, t.error_code_invalid));
    } finally {
      setSubmitting(false);
    }
  };

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setNewPasswordError('');
    if (!isPasswordValid(newPassword)) {
      setNewPasswordError(t.error_password_short);
      return;
    }
    setSubmitting(true);
    try {
      if (await isPasswordLeaked(newPassword)) {
        setNewPasswordError(t.error_password_leaked);
        return;
      }
      await adapter.changePassword(password, newPassword);
      await storePasswordCredential(email, newPassword);
      setMode('leaked-done');
    } catch (err) {
      if (authErrorCode(err) === 'password-rejected') setNewPasswordError(t.error_password_rejected);
      else setError(errorMessage(err, t.error_password_change_failed));
    } finally {
      setSubmitting(false);
    }
  };

  if (mode === 'leaked-warning') {
    return (
      <AuthShell>
        <AuthCard>
          <div className="auth-brand">
            <Logo size={60} />
            <h1>{t.leaked_signin_title}</h1>
            <p>{t.leaked_signin_subtitle}</p>
          </div>
          <form onSubmit={handleChangePassword} noValidate>
            <PasswordField
              label={t.forgot_new_password_label}
              value={newPassword}
              onChange={editNewPassword}
              autoComplete="new-password"
              error={newPasswordError}
            />
            <PasswordRequirements password={newPassword} />
            {error && <p className="auth-field-error" role="alert">{error}</p>}
            <button
              type="submit"
              className={`auth-btn auth-btn-primary${submitting ? ' auth-btn-spinning' : ''}`}
              disabled={submitting}
              aria-busy={submitting}
            >
              {submitting && <SpinnerIcon />}
              <span>{t.leaked_signin_submit}</span>
            </button>
            <button type="button" className="auth-btn auth-btn-ghost" onClick={() => navigate('app')} disabled={submitting}>
              {t.leaked_signin_skip}
            </button>
          </form>
        </AuthCard>
      </AuthShell>
    );
  }

  if (mode === 'leaked-done') {
    return (
      <AuthShell>
        <AuthCard>
          <SuccessState title={t.leaked_signin_done_title} subtitle={t.leaked_signin_done_message} />
        </AuthCard>
      </AuthShell>
    );
  }

  if (mode === 'confirm-signup') {
    return (
      <AuthShell>
        <AuthCard>
          <BackButton label={t.back} onClick={() => setMode('login')} />
          <ConfirmSignUpCard
            email={email}
            resendOnMount
            onConfirmed={async () => {
              await adapter.signIn(email, password);
              await storePasswordCredential(email, password);
              navigate('app');
            }}
          />
        </AuthCard>
      </AuthShell>
    );
  }

  if (mode === 'forgot-request') {
    return (
      <AuthShell>
        <AuthCard>
          <BackButton label={t.back} onClick={() => setMode('login')} />
          <div className="auth-brand">
            <Logo size={60} />
            <h1>{t.forgot_title}</h1>
            <p>{t.forgot_subtitle}</p>
          </div>
          <form onSubmit={handleForgotRequest} noValidate>
            <AuthField label={t.field_email} type="email" value={email} onChange={setEmail} autoComplete="email" />
            {error && <p className="auth-field-error" role="alert">{error}</p>}
            <button type="submit" className="auth-btn auth-btn-primary" disabled={submitting}>
              {t.forgot_submit_request}
            </button>
          </form>
          {noPassword && <FederatedSignInOptions />}
        </AuthCard>
      </AuthShell>
    );
  }

  if (mode === 'forgot-confirm') {
    return (
      <AuthShell>
        <AuthCard>
          <BackButton label={t.back} onClick={() => setMode('login')} />
          <div className="auth-brand">
            <Logo size={60} />
            <h1>{t.forgot_title}</h1>
            <p>{t.forgot_subtitle}</p>
          </div>
          <form onSubmit={handleForgotConfirm} noValidate>
            <CodeField label={t.forgot_code_label} value={code} onChange={setCode} />
            <PasswordField
              label={t.forgot_new_password_label}
              value={newPassword}
              onChange={editNewPassword}
              autoComplete="new-password"
              error={newPasswordError}
            />
            <PasswordRequirements password={newPassword} />
            {error && <p className="auth-field-error" role="alert">{error}</p>}
            <button type="submit" className="auth-btn auth-btn-primary" disabled={submitting}>
              {t.forgot_submit_confirm}
            </button>
          </form>
        </AuthCard>
      </AuthShell>
    );
  }

  if (mode === 'forgot-done') {
    return (
      <AuthShell>
        <AuthCard>
          <div className="auth-brand">
            <Logo size={60} />
            <h1>{t.forgot_title}</h1>
            <p>{t.forgot_success}</p>
          </div>
          <button type="button" className="auth-btn auth-btn-primary" onClick={() => setMode('login')}>
            {t.login_submit}
          </button>
        </AuthCard>
      </AuthShell>
    );
  }

  return (
    <AuthShell>
      <AuthCard>
        <BackButton label={t.back} onClick={() => navigate('login')} />
        <div className="auth-brand">
          <Logo size={60} />
          <h1>{t.login_title}</h1>
          <p>{t.login_subtitle}</p>
        </div>
        <form onSubmit={handleLogin} noValidate>
          <AuthField label={t.field_email} type="email" value={email} onChange={setEmail} autoComplete="email" />
          <PasswordField
            label={t.field_password}
            value={password}
            onChange={setPassword}
            autoComplete="current-password"
          />
          <div className="auth-row-between">
            <span />
            <a onClick={() => setMode('forgot-request')}>{t.forgot_password}</a>
          </div>
          {error && <p className="auth-field-error" role="alert">{error}</p>}
          <button type="submit" className="auth-btn auth-btn-primary" disabled={submitting}>
            {t.login_submit}
          </button>
        </form>
        <p className="auth-foot">
          {t.no_account} <a onClick={() => navigate('signup')}>{t.create_account}</a>
        </p>
      </AuthCard>
    </AuthShell>
  );
}
