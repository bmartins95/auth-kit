import { useAuthKit } from '../AuthKitProvider';

interface LogoProps {
  size: number;
}

export default function Logo({ size }: LogoProps) {
  return <span className="auth-logo-wrap">{useAuthKit().renderLogo(size)}</span>;
}
