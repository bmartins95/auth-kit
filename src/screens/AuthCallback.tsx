import { useEffect, useState } from 'react';
import AuthShell from '../components/AuthShell';
import AuthCard from '../components/AuthCard';
import LoadingState from '../components/LoadingState';
import { useAuthKit } from '../AuthKitProvider';

// Auth on localhost/warm backends can resolve in well under a second, which — combined
// with AppBootstrapGate's own loading screen right after — cut this screen's entrance
// animation off mid-fade and read as a flicker. A short minimum visible time lets each
// stage actually settle before the next one takes over.
const MIN_VISIBLE_MS = 400;

export default function AuthCallback() {
  const { t, adapter, navigate } = useAuthKit();
  const [failed, setFailed] = useState(false);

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
      else setFailed(true);
    });

    adapter.isAuthenticated().then(ok => {
      if (!cancelled && ok) proceed();
    });

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [adapter, navigate]);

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
      </AuthCard>
    </AuthShell>
  );
}
