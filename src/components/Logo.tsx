import { useAuthKit } from '../AuthKitProvider';

interface LogoProps {
  size: number;
}

export default function Logo({ size }: LogoProps) {
  return <>{useAuthKit().renderLogo(size)}</>;
}
