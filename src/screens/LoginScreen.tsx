import { useState } from 'react';
import AuthShell from '../components/AuthShell';
import AuthCard from '../components/AuthCard';
import Logo from '../components/Logo';
import ProviderButton from '../components/ProviderButton';
import LoadingState from '../components/LoadingState';
import BackButton from '../components/BackButton';
import BrandBar from '../components/BrandBar';
import { useAuthKit } from '../AuthKitProvider';
import type { SocialProvider } from '../adapter';

export type LoginIntent = 'signin' | 'signup';

interface LoginScreenProps {
  intent?: LoginIntent;
}

export default function LoginScreen({ intent }: LoginScreenProps) {
  const { t, adapter, navigate, legalLinks, socialSignIn } = useAuthKit();
  const [error, setError] = useState('');
  const [redirecting, setRedirecting] = useState(false);
  const emailTarget = intent === 'signup' ? 'signup' : 'login-email';

  const handleSocial = async (provider: SocialProvider) => {
    setError('');
    // signInWithRedirect hard-navigates the browser away almost immediately on
    // success — there's no "loading" gap for a normal await to cover, so the
    // loading state has to go up before the call, not after it.
    setRedirecting(true);
    try {
      await adapter.signInWithRedirect(provider);
    } catch (err) {
      console.error('signInWithRedirect failed:', err);
      setRedirecting(false);
      setError(t.error_generic);
    }
  };

  if (redirecting) {
    return (
      <AuthShell>
        <AuthCard>
          <LoadingState title={t.callback_title} messages={[t.callback_message]} />
        </AuthCard>
      </AuthShell>
    );
  }

  return (
    <AuthShell>
      <AuthCard>
        <BackButton label={t.back_home} onClick={() => navigate('home')} home />
        <BrandBar label={t.back_home} onClick={() => navigate('home')} />
        <div className="auth-brand">
          <Logo size={60} />
          <h1>{t.welcome}</h1>
          <p>{t.subtitle}</p>
        </div>
        {socialSignIn && (
          <>
            <ProviderButton provider="google" label={t.google} onClick={() => handleSocial('Google')} />
            <ProviderButton provider="facebook" label={t.facebook} onClick={() => handleSocial('Facebook')} />
            <div className="auth-divider">{t.divider_or}</div>
          </>
        )}
        <ProviderButton provider="email" label={t.email} onClick={() => navigate(emailTarget)} />
        <p className="auth-foot auth-phone-only">
          {t.no_account} <a onClick={() => navigate('signup')}>{t.create_account}</a>
        </p>
        {error && (
          <p className="auth-field-error" role="alert" style={{ marginTop: 12, textAlign: 'center' }}>
            {error}
          </p>
        )}
        <p className="auth-legal">
          {t.legal_prefix}{' '}
          <a href={legalLinks.terms}>{t.terms_link}</a> {t.legal_and}{' '}
          <a href={legalLinks.privacy}>{t.privacy_link}</a>.
        </p>
      </AuthCard>
    </AuthShell>
  );
}
