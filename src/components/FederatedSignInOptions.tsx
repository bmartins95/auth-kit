import { useState } from 'react';
import ProviderButton from './ProviderButton';
import { useAuthKit } from '../AuthKitProvider';
import type { SocialProvider } from '../adapter';

// Shown when an email has no password sign-in: the way in is the provider it was created with.
export default function FederatedSignInOptions() {
  const { t, adapter, socialSignIn } = useAuthKit();
  const [failed, setFailed] = useState(false);

  const signInWith = async (provider: SocialProvider) => {
    setFailed(false);
    try {
      await adapter.signInWithRedirect(provider);
    } catch (err) {
      console.error('signInWithRedirect failed:', err);
      setFailed(true);
    }
  };

  return (
    <div className="auth-federated-options">
      {socialSignIn && (
        <>
          <ProviderButton provider="google" label={t.google} onClick={() => signInWith('Google')} />
          <ProviderButton provider="facebook" label={t.facebook} onClick={() => signInWith('Facebook')} />
        </>
      )}
      {failed && <p className="auth-field-error" role="alert">{t.error_generic}</p>}
      <p className="auth-federated-hint">{t.federated_add_password_hint}</p>
    </div>
  );
}
