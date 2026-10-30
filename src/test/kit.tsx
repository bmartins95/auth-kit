import { vi } from 'vitest';
import type { ReactNode } from 'react';
import { AuthKitProvider, type AuthRoute } from '../AuthKitProvider';
import type { AuthAdapter } from '../adapter';
import type { AuthLocale } from '../strings';

export const adapter = {
  signIn: vi.fn<AuthAdapter['signIn']>(async () => 'done'),
  signUp: vi.fn<AuthAdapter['signUp']>(async () => {}),
  confirmSignUp: vi.fn<AuthAdapter['confirmSignUp']>(async () => {}),
  resendSignUpCode: vi.fn<AuthAdapter['resendSignUpCode']>(async () => {}),
  resetPassword: vi.fn<AuthAdapter['resetPassword']>(async () => {}),
  confirmResetPassword: vi.fn<AuthAdapter['confirmResetPassword']>(async () => {}),
  changePassword: vi.fn<AuthAdapter['changePassword']>(async () => {}),
  signInWithRedirect: vi.fn<AuthAdapter['signInWithRedirect']>(async () => {}),
  signOut: vi.fn<AuthAdapter['signOut']>(async () => 'done'),
  isAuthenticated: vi.fn<AuthAdapter['isAuthenticated']>(async () => false),
  getAccessToken: vi.fn<AuthAdapter['getAccessToken']>(async () => 'token'),
  fetchUserAttributes: vi.fn<AuthAdapter['fetchUserAttributes']>(async () => ({ email: '', name: '' })),
  onRedirectResult: vi.fn<AuthAdapter['onRedirectResult']>(() => vi.fn()),
} satisfies AuthAdapter;

export const navigateMock = vi.fn<(route: AuthRoute) => void>();

const legalLinks = { terms: '/terms', privacy: '/privacy' };
const renderLogo = (size: number) => <span data-testid="logo" data-size={size} />;

interface TestKitProps {
  children: ReactNode;
  locale?: AuthLocale;
  socialSignIn?: boolean;
  wordmark?: boolean;
  supportEmail?: string;
}

const renderWordmark = () => <span data-testid="wordmark" />;

export function TestKit({ children, locale = 'pt-BR', socialSignIn, wordmark = false, supportEmail }: TestKitProps) {
  return (
    <AuthKitProvider
      adapter={adapter} navigate={navigateMock} appName="Datum" renderLogo={renderLogo}
      renderWordmark={wordmark ? renderWordmark : undefined} legalLinks={legalLinks} locale={locale} socialSignIn={socialSignIn}
      supportEmail={supportEmail}
    >
      {children}
    </AuthKitProvider>
  );
}
