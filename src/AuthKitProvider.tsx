import { createContext, useContext, useMemo, type ReactNode } from 'react';
import type { AuthAdapter } from './adapter';
import { AUTH_STRINGS, type AuthLocale, type AuthStrings } from './strings';

export type AuthRoute = 'home' | 'login' | 'login-email' | 'signup' | 'app';

export interface LegalLinks {
  terms: string;
  privacy: string;
}

export interface AuthKitConfig {
  adapter: AuthAdapter;
  navigate: (route: AuthRoute) => void;
  renderLogo: (size: number) => ReactNode;
  legalLinks: LegalLinks;
  locale: AuthLocale;
  strings?: Partial<AuthStrings>;
}

interface AuthKitContextValue extends Omit<AuthKitConfig, 'locale' | 'strings'> {
  t: AuthStrings;
}

const AuthKitContext = createContext<AuthKitContextValue | null>(null);

interface AuthKitProviderProps extends AuthKitConfig {
  children: ReactNode;
}

export function AuthKitProvider({ adapter, navigate, renderLogo, legalLinks, locale, strings, children }: AuthKitProviderProps) {
  const value = useMemo<AuthKitContextValue>(
    () => ({ adapter, navigate, renderLogo, legalLinks, t: { ...AUTH_STRINGS[locale], ...strings } }),
    [adapter, navigate, renderLogo, legalLinks, locale, strings],
  );
  return <AuthKitContext.Provider value={value}>{children}</AuthKitContext.Provider>;
}

export function useAuthKit(): AuthKitContextValue {
  const ctx = useContext(AuthKitContext);
  if (!ctx) throw new Error('useAuthKit must be used inside <AuthKitProvider>.');
  return ctx;
}
