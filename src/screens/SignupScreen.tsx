import { useState, type FormEvent } from 'react';
import AuthShell from '../components/AuthShell';
import AuthCard from '../components/AuthCard';
import Logo from '../components/Logo';
import AuthField from '../components/AuthField';
import PasswordField from '../components/PasswordField';
import PasswordRequirements from '../components/PasswordRequirements';
import ConfirmSignUpCard from '../components/ConfirmSignUpCard';
import FederatedSignInOptions from '../components/FederatedSignInOptions';
import { storePasswordCredential } from '../credentials';
import BackButton from '../components/BackButton';
import { isPasswordValid } from '../passwordPolicy';
import { isPasswordLeaked } from '../leakedPassword';
import { useAuthKit } from '../AuthKitProvider';
import { authErrorCode, type AuthErrorCode } from '../adapter';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function SignupScreen() {
  const { t, adapter, navigate, locale } = useAuthKit();
  const [step, setStep] = useState<'form' | 'confirm'>('form');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [linkedToProvider, setLinkedToProvider] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const signUpErrorMessage = (code: AuthErrorCode): string => {
    if (code === 'email-taken') return t.error_email_taken;
    if (code === 'password-rejected') return t.error_password_rejected;
    if (code === 'email-linked-provider') return t.error_email_linked_provider;
    return t.error_generic;
  };

  const validate = (): boolean => {
    const errors: Record<string, string> = {};
    if (!name.trim()) errors.name = t.error_required_field;
    if (!email.trim()) errors.email = t.error_required_field;
    else if (!EMAIL_RE.test(email)) errors.email = t.error_email_invalid;
    if (!password) errors.password = t.error_required_field;
    else if (!isPasswordValid(password)) errors.password = t.error_password_short;
    if (!confirmPassword) errors.confirmPassword = t.error_required_field;
    // Both operands are plain-text form input already visible to the user typing them,
    // not a secret comparison — not a timing-attack surface.
    // eslint-disable-next-line security/detect-possible-timing-attacks
    else if (confirmPassword !== password) errors.confirmPassword = t.error_password_mismatch;
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setLinkedToProvider(false);
    if (!validate()) return;
    setSubmitting(true);
    try {
      if (await isPasswordLeaked(password)) {
        setFieldErrors(errors => ({ ...errors, password: t.error_password_leaked }));
        return;
      }
      await adapter.signUp(name, email, password, locale);
      // The account now exists server-side with this password even though the email
      // is not yet confirmed — this is the success moment for the save-password offer.
      await storePasswordCredential(email, password);
      setStep('confirm');
    } catch (err) {
      const code = authErrorCode(err);
      setError(signUpErrorMessage(code));
      setLinkedToProvider(code === 'email-linked-provider');
    } finally {
      setSubmitting(false);
    }
  };

  if (step === 'confirm') {
    return (
      <AuthShell>
        <AuthCard>
          <ConfirmSignUpCard
            email={email}
            onConfirmed={async () => {
              await adapter.signIn(email, password);
              navigate('app');
            }}
          />
        </AuthCard>
      </AuthShell>
    );
  }

  return (
    <AuthShell>
      <AuthCard>
        <BackButton label={t.back} onClick={() => navigate('login-email')} />
        <div className="auth-brand">
          <Logo size={60} />
          <h1>{t.signup_title}</h1>
          <p>{t.signup_subtitle}</p>
        </div>
        <form onSubmit={handleSubmit} noValidate>
          <AuthField label={t.field_name} value={name} onChange={setName} error={fieldErrors.name} />
          <AuthField
            label={t.field_email}
            type="email"
            value={email}
            onChange={setEmail}
            autoComplete="email"
            error={fieldErrors.email}
          />
          <PasswordField
            label={t.field_password}
            value={password}
            onChange={value => {
              setPassword(value);
              setFieldErrors(errors => ({ ...errors, password: '' }));
            }}
            placeholder={t.signup_min_password}
            autoComplete="new-password"
            error={fieldErrors.password}
          />
          <PasswordRequirements password={password} />
          <PasswordField
            label={t.field_confirm_password}
            value={confirmPassword}
            onChange={setConfirmPassword}
            autoComplete="new-password"
            error={fieldErrors.confirmPassword}
          />
          {confirmPassword !== '' && confirmPassword === password && (
            <p className="auth-password-match" role="status">✓ {t.password_match}</p>
          )}
          {confirmPassword !== '' && confirmPassword !== password && (
            <p className="auth-password-mismatch" role="status">{t.password_mismatch}</p>
          )}
          {error && <p className="auth-field-error" role="alert">{error}</p>}
          <button type="submit" className="auth-btn auth-btn-primary" disabled={submitting}>
            {t.signup_submit}
          </button>
        </form>
        {linkedToProvider && <FederatedSignInOptions />}
        <p className="auth-foot">
          {t.have_account} <a onClick={() => navigate('login-email')}>{t.login_submit}</a>
        </p>
      </AuthCard>
    </AuthShell>
  );
}
