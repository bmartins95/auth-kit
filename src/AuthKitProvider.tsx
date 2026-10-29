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
  appName: string;
  renderLogo: (size: number) => ReactNode;
  // Shown beside the logo in the phone layout's brand bar.
  renderWordmark?: () => ReactNode;
  legalLinks: LegalLinks;
  locale: AuthLocale;
  strings?: Partial<AuthStrings>;
  // False hides the Google/Facebook buttons, e.g. inside a wallet app's browser, where the providers block sign-in.
  socialSignIn?: boolean;
  // Where a disabled account writes to be restored; without it the callback only says the account is disabled.
  supportEmail?: string;
}

interface AuthKitContextValue extends Omit<AuthKitConfig, 'strings' | 'socialSignIn'> {
  t: AuthStrings;
  socialSignIn: boolean;
}

const AuthKitContext = createContext<AuthKitContextValue | null>(null);

interface AuthKitProviderProps extends AuthKitConfig {
  children: ReactNode;
}

export function AuthKitProvider({
  adapter, navigate, appName, renderLogo, renderWordmark, legalLinks, locale, strings, socialSignIn = true, supportEmail, children,
}: AuthKitProviderProps) {
  const value = useMemo<AuthKitContextValue>(
    () => ({
      adapter, navigate, appName, renderLogo, renderWordmark, legalLinks, socialSignIn, supportEmail, locale,
      t: { ...AUTH_STRINGS[locale], ...strings },
    }),
    [adapter, navigate, appName, renderLogo, renderWordmark, legalLinks, socialSignIn, supportEmail, locale, strings],
  );
  return <AuthKitContext.Provider value={value}>{children}</AuthKitContext.Provider>;
}

export function useAuthKit(): AuthKitContextValue {
  const ctx = useContext(AuthKitContext);
  if (!ctx) throw new Error('useAuthKit must be used inside <AuthKitProvider>.');
  return ctx;
}
