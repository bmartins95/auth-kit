import Logo from './Logo';
import { useAuthKit } from '../AuthKitProvider';

interface BrandBarProps {
  label: string;
  onClick: () => void;
}

export default function BrandBar({ label, onClick }: BrandBarProps) {
  const { renderWordmark } = useAuthKit();
  return (
    <button type="button" className="auth-brandbar" onClick={onClick} aria-label={label}>
      <Logo size={30} />
      {renderWordmark?.()}
    </button>
  );
}
