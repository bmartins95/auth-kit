import { useState, type FormEvent } from 'react';
import AuthShell from '../components/AuthShell';
import AuthCard from '../components/AuthCard';
import Logo from '../components/Logo';
import AuthField from '../components/AuthField';
import CodeField from '../components/CodeField';
import PasswordField from '../components/PasswordField';
import PasswordRequirements from '../components/PasswordRequirements';
import ConfirmSignUpCard from '../components/ConfirmSignUpCard';
import FederatedSignInOptions from '../components/FederatedSignInOptions';
import { storePasswordCredential } from '../credentials';
import BackButton from '../components/BackButton';
import { isPasswordValid } from '../passwordPolicy';
import { useAuthKit } from '../AuthKitProvider';
import { authErrorCode } from '../adapter';

type Mode = 'login' | 'confirm-signup' | 'forgot-request' | 'forgot-confirm' | 'forgot-done';

export default function EmailLoginScreen() {
  const { t, adapter, navigate, locale } = useAuthKit();
  const [mode, setMode] = useState<Mode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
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
    if (!isPasswordValid(newPassword)) {
      setError(t.error_password_short);
      return;
    }
    setSubmitting(true);
    try {
      await adapter.confirmResetPassword(email, code, newPassword);
      await storePasswordCredential(email, newPassword);
      setMode('forgot-done');
    } catch (err) {
      setError(errorMessage(err, t.error_code_invalid));
    } finally {
      setSubmitting(false);
    }
  };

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
              onChange={setNewPassword}
              autoComplete="new-password"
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
