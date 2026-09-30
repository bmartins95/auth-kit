interface BackButtonProps {
  label: string;
  onClick: () => void;
  // Replaced by the brand bar on phones.
  home?: boolean;
}

export default function BackButton({ label, onClick, home = false }: BackButtonProps) {
  return (
    <button type="button" className={`auth-back${home ? ' auth-back-home' : ''}`} onClick={onClick}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <path d="M19 12H5M12 19l-7-7 7-7" />
      </svg>
      <span className="auth-back-label">{label}</span>
    </button>
  );
}
