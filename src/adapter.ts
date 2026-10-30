import type { AuthLocale } from './strings';

export type SocialProvider = 'Google' | 'Facebook';

export type SignInOutcome = 'done' | 'confirm-signup';

export type SignOutOutcome = 'redirecting' | 'done';

export type RedirectResult = 'success' | 'failure' | 'account-disabled';

export interface UserAttributes {
  email: string;
  name: string;
}

export type AuthErrorCode =
  | 'email-taken'
  | 'password-rejected'
  | 'email-linked-provider'
  | 'no-password-account'
  | 'invalid-credentials'
  | 'too-many-attempts'
  | 'network'
  | 'unknown';

export class AuthError extends Error {
  readonly code: AuthErrorCode;

  constructor(code: AuthErrorCode, message = code) {
    super(message);
    this.name = 'AuthError';
    this.code = code;
  }
}

export function authErrorCode(err: unknown): AuthErrorCode {
  return err instanceof AuthError ? err.code : 'unknown';
}

export interface AuthAdapter {
  signIn(email: string, password: string): Promise<SignInOutcome>;
  // `locale` is the language the screen shows, so the email the backend sends can match it.
  signUp(name: string, email: string, password: string, locale: AuthLocale): Promise<void>;
  confirmSignUp(email: string, code: string): Promise<void>;
  resendSignUpCode(email: string, locale: AuthLocale): Promise<void>;
  resetPassword(email: string, locale: AuthLocale): Promise<void>;
  confirmResetPassword(email: string, code: string, newPassword: string): Promise<void>;
  changePassword(oldPassword: string, newPassword: string): Promise<void>;
  signInWithRedirect(provider: SocialProvider): Promise<void>;
  signOut(): Promise<SignOutOutcome>;
  isAuthenticated(): Promise<boolean>;
  getAccessToken(): Promise<string>;
  fetchUserAttributes(): Promise<UserAttributes>;
  onRedirectResult(listener: (result: RedirectResult) => void): () => void;
}
