import {
  signIn as amplifySignIn,
  signUp as amplifySignUp,
  confirmSignUp as amplifyConfirmSignUp,
  resendSignUpCode as amplifyResendSignUpCode,
  resetPassword as amplifyResetPassword,
  confirmResetPassword as amplifyConfirmResetPassword,
  updatePassword as amplifyUpdatePassword,
  signInWithRedirect as amplifySignInWithRedirect,
  signOut as amplifySignOut,
  fetchAuthSession,
  fetchUserAttributes as amplifyFetchUserAttributes,
  getCurrentUser as amplifyGetCurrentUser,
} from 'aws-amplify/auth';
import { Hub } from 'aws-amplify/utils';
import { AuthError, type AuthAdapter, type SignInOutcome, type SignOutOutcome } from '../adapter';
import type { AuthLocale } from '../strings';

function errorName(err: unknown): string {
  return err instanceof Error ? err.name : '';
}

// Cognito gives a disabled user no error name of its own: only this message tells it apart.
function isDisabledUser(err: unknown): boolean {
  return err instanceof Error && err.message.includes('User is disabled');
}

function toAuthError(err: unknown): unknown {
  const name = errorName(err);
  if (name === 'UsernameExistsException') return new AuthError('email-taken');
  if (name === 'InvalidPasswordException') return new AuthError('password-rejected');
  // Thrown by a Pre Sign-up Lambda when this email already belongs to a confirmed
  // Google/Facebook account — Cognito wraps it as UserLambdaValidationException, and
  // the reason string is only reachable via .message.
  if (name === 'UserLambdaValidationException' && err instanceof Error && err.message.includes('linked-to-provider')) {
    return new AuthError('email-linked-provider');
  }
  if (name === 'TooManyRequestsException' || name === 'LimitExceededException') return new AuthError('too-many-attempts');
  // A WAF on the user pool answers a blocked IP with ForbiddenException.
  if (name === 'ForbiddenException') return new AuthError('too-many-attempts');
  if (name === 'NetworkError') return new AuthError('network');
  return err;
}

const INVALID_CREDENTIALS = new Set(['NotAuthorizedException', 'UserNotFoundException', 'EmptySignInUsername', 'EmptySignInPassword']);

function toSignInError(err: unknown): unknown {
  // Cognito's own lockout after repeated wrong passwords is also a NotAuthorizedException;
  // only the message tells it apart, and the correct password keeps failing until it lifts.
  if (errorName(err) === 'NotAuthorizedException' && err instanceof Error && err.message.includes('Password attempts exceeded')) {
    return new AuthError('too-many-attempts');
  }
  if (INVALID_CREDENTIALS.has(errorName(err))) return new AuthError('invalid-credentials');
  return toAuthError(err);
}

async function signIn(email: string, password: string): Promise<SignInOutcome> {
  // Amplify surfaces an unconfirmed user either as a CONFIRM_SIGN_UP next step or
  // as a thrown UserNotConfirmedException depending on flow — normalize both so
  // callers can route the user to the confirmation-code step instead of treating
  // the sign-in as a silent no-op.
  try {
    const result = await amplifySignIn({ username: email, password });
    if (result.nextStep.signInStep === 'CONFIRM_SIGN_UP') return 'confirm-signup';
    if (result.isSignedIn) return 'done';
    throw new Error(`Unsupported sign-in step: ${result.nextStep.signInStep}`);
  } catch (err) {
    if (errorName(err) === 'UserNotConfirmedException') return 'confirm-signup';
    throw toSignInError(err);
  }
}

async function signUp(name: string, email: string, password: string, locale: AuthLocale): Promise<void> {
  try {
    await amplifySignUp({ username: email, password, options: { userAttributes: { email, name }, clientMetadata: { locale } } });
  } catch (err) {
    throw toAuthError(err);
  }
}

async function confirmResetPassword(email: string, code: string, newPassword: string): Promise<void> {
  try {
    await amplifyConfirmResetPassword({ username: email, confirmationCode: code, newPassword });
  } catch (err) {
    throw toAuthError(err);
  }
}

async function changePassword(oldPassword: string, newPassword: string): Promise<void> {
  try {
    await amplifyUpdatePassword({ oldPassword, newPassword });
  } catch (err) {
    throw toAuthError(err);
  }
}

async function signOut(): Promise<SignOutOutcome> {
  // Amplify only hard-redirects through Cognito's hosted logout endpoint for
  // sessions created via signInWithRedirect. On 'done' the caller must navigate
  // itself; on 'redirecting' it must NOT, or it races the hard redirect and
  // double-loads the page. signInDetails is how the session was CREATED — Amplify
  // populates it for native (email/password) sign-ins only, never for hosted-UI
  // redirects. The id token's `identities` claim cannot distinguish this: accounts
  // linked across providers carry it even on email/password sessions.
  const currentUser = await amplifyGetCurrentUser().catch(() => null);
  await amplifySignOut();
  if (!currentUser) return 'done';
  return currentUser.signInDetails?.authFlowType ? 'done' : 'redirecting';
}

async function getAccessToken(): Promise<string> {
  const session = await fetchAuthSession();
  const token = session.tokens?.accessToken?.toString();
  if (!token) throw new Error('Session not found. Please log in again.');
  return token;
}

export function createCognitoAdapter(): AuthAdapter {
  return {
    signIn,
    signUp,
    confirmResetPassword,
    changePassword,
    signOut,
    getAccessToken,
    confirmSignUp: async (email, code) => {
      await amplifyConfirmSignUp({ username: email, confirmationCode: code });
    },
    resendSignUpCode: async (email, locale) => {
      await amplifyResendSignUpCode({ username: email, options: { clientMetadata: { locale } } });
    },
    resetPassword: async (email, locale) => {
      try {
        await amplifyResetPassword({ username: email, options: { clientMetadata: { locale } } });
      } catch (err) {
        // A Google/Facebook-only account has no password to reset; Cognito answers as if the email were unknown.
        if (errorName(err) === 'UserNotFoundException') throw new AuthError('no-password-account');
        // A disabled account must look like an active one here, so the screen goes on to the code step.
        if (errorName(err) === 'NotAuthorizedException' && isDisabledUser(err)) return;
        throw toAuthError(err);
      }
    },
    signInWithRedirect: async provider => {
      await amplifySignInWithRedirect({ provider });
    },
    isAuthenticated: async () => Boolean((await fetchAuthSession()).tokens),
    fetchUserAttributes: async () => {
      const attrs = await amplifyFetchUserAttributes();
      return { email: attrs.email ?? '', name: attrs.name ?? '' };
    },
    onRedirectResult: listener =>
      Hub.listen('auth', ({ payload }) => {
        if (payload.event === 'signInWithRedirect') listener('success');
        else if (payload.event === 'signInWithRedirect_failure') listener(isDisabledUser(payload.data.error) ? 'account-disabled' : 'failure');
      }),
  };
}
