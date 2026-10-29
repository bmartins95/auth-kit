import { useAuthKit } from '../AuthKitProvider';

function UserOffIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M8.18 8.189a4.01 4.01 0 0 0 2.616 2.627m3.507-.545a4 4 0 1 0-5.59-5.552" />
      <path d="M6 21v-2a4 4 0 0 1 4-4h4c.412 0 .81.062 1.183.178m2.633 2.618c.12.38.184.785.184 1.204v2" />
      <path d="M3 3l18 18" />
    </svg>
  );
}

function MailIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z" />
      <path d="m3 7 9 6 9-6" />
    </svg>
  );
}

export default function AccountDisabledState() {
  const { t, navigate, appName, supportEmail } = useAuthKit();
  const [before, after] = t.pending_deletion_restore.split('{email}');
  // Support reads the subject, so it stays in English whatever the screen's language.
  const subject = encodeURIComponent(`Restore my ${appName} account`);

  return (
    <div className="auth-error-state" role="alert">
      <div className="auth-error-icon-wrap auth-error-icon-wrap--warn">
        <UserOffIcon />
      </div>
      <h2>{t.pending_deletion_title}</h2>
      <p>{t.pending_deletion_message}</p>
      {supportEmail && (
        <p>
          {before}
          <a className="auth-link auth-support-link" href={`mailto:${supportEmail}`} dir="ltr">{supportEmail}</a>
          {after}
        </p>
      )}
      <div className="auth-error-actions">
        {supportEmail && (
          <a className="auth-btn auth-btn-primary" href={`mailto:${supportEmail}?subject=${subject}`}>
            <MailIcon />
            <span>{t.pending_deletion_email_support}</span>
          </a>
        )}
        <button type="button" className="auth-btn auth-btn-ghost" onClick={() => navigate('login')}>
          {t.callback_return}
        </button>
      </div>
    </div>
  );
}
