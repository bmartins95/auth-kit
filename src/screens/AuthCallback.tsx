import { useEffect, useState } from 'react';
import AuthShell from '../components/AuthShell';
import AuthCard from '../components/AuthCard';
import LoadingState from '../components/LoadingState';
import AccountDisabledState from '../components/AccountDisabledState';
import { useAuthKit } from '../AuthKitProvider';
import type { RedirectResult } from '../adapter';

// Auth on localhost/warm backends can resolve in well under a second, which — combined
// with AppBootstrapGate's own loading screen right after — cut this screen's entrance
// animation off mid-fade and read as a flicker. A short minimum visible time lets each
// stage actually settle before the next one takes over.
const MIN_VISIBLE_MS = 400;
// In an installed iOS app the OAuth round-trip can land in Safari instead, leaving this screen waiting.
export const STUCK_AFTER_MS = 8000;

export default function AuthCallback() {
  const { t, adapter, navigate, appName } = useAuthKit();
  const [failed, setFailed] = useState<Exclude<RedirectResult, 'success'> | null>(null);
  const [stuck, setStuck] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setStuck(true), STUCK_AFTER_MS);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    let cancelled = false;
    let navigated = false;
    const mountedAt = Date.now();

    const proceed = () => {
      if (navigated) return;
      navigated = true;
      const wait = Math.max(0, MIN_VISIBLE_MS - (Date.now() - mountedAt));
      setTimeout(() => {
        if (!cancelled) navigate('app');
      }, wait);
    };

    const unsubscribe = adapter.onRedirectResult(result => {
      if (cancelled) return;
      if (result === 'success') proceed();
      else setFailed(result);
    });

    adapter.isAuthenticated().then(ok => {
      if (!cancelled && ok) proceed();
    });

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [adapter, navigate]);

  if (failed === 'account-disabled') {
    return (
      <AuthShell>
        <AuthCard>
          <AccountDisabledState />
        </AuthCard>
      </AuthShell>
    );
  }

  if (failed) {
    return (
      <AuthShell>
        <AuthCard>
          <div className="auth-error-state">
            <h2>{t.failed}</h2>
            <p>
              <a onClick={() => navigate('login')}>{t.callback_return}</a>
            </p>
          </div>
        </AuthCard>
      </AuthShell>
    );
  }

  return (
    <AuthShell>
      <AuthCard>
        <LoadingState title={t.callback_title} messages={[t.callback_message]} />
        {stuck && (
          <p className="auth-foot auth-stuck">
            {t.callback_stuck}{' '}
            <button type="button" className="auth-link" onClick={() => navigate('app')}>
              {t.callback_return_app.replace('{app}', appName)}
            </button>
          </p>
        )}
      </AuthCard>
    </AuthShell>
  );
}
