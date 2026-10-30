import { describe, it, expect, vi, beforeEach } from 'vitest';

const amplifyAuth = vi.hoisted(() => ({
  signIn: vi.fn(async () => ({ isSignedIn: true, nextStep: { signInStep: 'DONE' } })),
  signUp: vi.fn(async () => undefined),
  confirmSignUp: vi.fn(async () => undefined),
  resendSignUpCode: vi.fn(async () => undefined),
  resetPassword: vi.fn(async () => undefined),
  confirmResetPassword: vi.fn(async () => undefined),
  updatePassword: vi.fn(async () => undefined),
  signInWithRedirect: vi.fn(async () => undefined),
  signOut: vi.fn(async () => undefined),
  fetchAuthSession: vi.fn(async (): Promise<{ tokens?: unknown }> => ({ tokens: undefined })),
  fetchUserAttributes: vi.fn(async () => ({})),
  getCurrentUser: vi.fn(async (): Promise<Record<string, unknown>> => ({ username: 'u', userId: 'id' })),
}));

vi.mock('aws-amplify/auth', () => amplifyAuth);

import { createCognitoAdapter } from './cognito';
import { AuthError, authErrorCode } from '../adapter';

type HubPayload = { payload: { event: string; data?: { error?: Error } } };
type HubListener = (data: HubPayload) => void;
const hub = vi.hoisted(() => ({
  listener: null as ((data: HubPayload) => void) | null,
  unsubscribe: vi.fn(),
}));

vi.mock('aws-amplify/utils', () => ({
  Hub: {
    listen: (_channel: string, cb: HubListener) => {
      hub.listener = cb;
      return hub.unsubscribe;
    },
  },
}));

const {
  signIn,
  signUp,
  confirmSignUp,
  resendSignUpCode,
  resetPassword,
  confirmResetPassword,
  changePassword,
  signInWithRedirect,
  signOut,
  isAuthenticated,
  getAccessToken,
  fetchUserAttributes,
  onRedirectResult,
} = createCognitoAdapter();

describe('createCognitoAdapter', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('signIn forwards email/password to Amplify as username/password', async () => {
    const outcome = await signIn('user@example.com', 'pw');
    expect(amplifyAuth.signIn).toHaveBeenCalledWith({ username: 'user@example.com', password: 'pw' });
    expect(outcome).toBe('done');
  });

  it('signIn reports an unconfirmed account via the CONFIRM_SIGN_UP next step', async () => {
    amplifyAuth.signIn.mockResolvedValueOnce({ isSignedIn: false, nextStep: { signInStep: 'CONFIRM_SIGN_UP' } });
    expect(await signIn('user@example.com', 'pw')).toBe('confirm-signup');
  });

  it('signIn reports an unconfirmed account via a thrown UserNotConfirmedException', async () => {
    amplifyAuth.signIn.mockRejectedValueOnce(
      Object.assign(new Error('not confirmed'), { name: 'UserNotConfirmedException' })
    );
    expect(await signIn('user@example.com', 'pw')).toBe('confirm-signup');
  });

  it('signIn throws on an unsupported next step instead of faking success', async () => {
    amplifyAuth.signIn.mockResolvedValueOnce({
      isSignedIn: false,
      nextStep: { signInStep: 'CONFIRM_SIGN_IN_WITH_SMS_CODE' },
    });
    await expect(signIn('user@example.com', 'pw')).rejects.toThrow('Unsupported sign-in step');
  });

  it.each([
    ['NotAuthorizedException', 'Incorrect username or password.', 'invalid-credentials'],
    ['UserNotFoundException', 'User does not exist.', 'invalid-credentials'],
    ['EmptySignInUsername', 'username is required to signIn', 'invalid-credentials'],
    ['EmptySignInPassword', 'password is required to signIn', 'invalid-credentials'],
    ['NotAuthorizedException', 'Password attempts exceeded', 'too-many-attempts'],
    ['NotAuthorizedException', 'User is disabled.', 'invalid-credentials'],
    ['TooManyRequestsException', 'Too many requests', 'too-many-attempts'],
    ['ForbiddenException', 'Request not allowed due to WAF block.', 'too-many-attempts'],
    ['NetworkError', 'A network error has occurred.', 'network'],
  ])('signIn maps %s (%s) to the %s AuthError code', async (name, message, code) => {
    amplifyAuth.signIn.mockRejectedValueOnce(Object.assign(new Error(message), { name }));
    const err = await signIn('user@example.com', 'pw').catch((e: unknown) => e);
    expect(err).toBeInstanceOf(AuthError);
    expect(authErrorCode(err)).toBe(code);
  });

  it('signIn rethrows unrecognised failures unchanged so they are not reported as a wrong password', async () => {
    const original = Object.assign(new Error('boom'), { name: 'InternalErrorException' });
    amplifyAuth.signIn.mockRejectedValueOnce(original);
    const err = await signIn('user@example.com', 'pw').catch((e: unknown) => e);
    expect(err).toBe(original);
    expect(authErrorCode(err)).toBe('unknown');
  });

  it('signUp forwards name/email/password with email/name as user attributes and the locale as client metadata', async () => {
    await signUp('Bruno', 'user@example.com', 'pw', 'de-DE');
    expect(amplifyAuth.signUp).toHaveBeenCalledWith({
      username: 'user@example.com',
      password: 'pw',
      options: { userAttributes: { email: 'user@example.com', name: 'Bruno' }, clientMetadata: { locale: 'de-DE' } },
    });
  });

  it('confirmSignUp forwards email/code', async () => {
    await confirmSignUp('user@example.com', '123456');
    expect(amplifyAuth.confirmSignUp).toHaveBeenCalledWith({ username: 'user@example.com', confirmationCode: '123456' });
  });

  it('resendSignUpCode forwards email and the locale as client metadata', async () => {
    await resendSignUpCode('user@example.com', 'ar-SA');
    expect(amplifyAuth.resendSignUpCode).toHaveBeenCalledWith({
      username: 'user@example.com',
      options: { clientMetadata: { locale: 'ar-SA' } },
    });
  });

  it('resetPassword forwards email and the locale as client metadata', async () => {
    await resetPassword('user@example.com', 'en-US');
    expect(amplifyAuth.resetPassword).toHaveBeenCalledWith({
      username: 'user@example.com',
      options: { clientMetadata: { locale: 'en-US' } },
    });
  });

  it('confirmResetPassword forwards email/code/newPassword', async () => {
    await confirmResetPassword('user@example.com', '123456', 'newpw');
    expect(amplifyAuth.confirmResetPassword).toHaveBeenCalledWith({
      username: 'user@example.com',
      confirmationCode: '123456',
      newPassword: 'newpw',
    });
  });

  it('signInWithRedirect forwards the provider', async () => {
    await signInWithRedirect('Google');
    expect(amplifyAuth.signInWithRedirect).toHaveBeenCalledWith({ provider: 'Google' });
  });

  it('signOut reports done for an email/password session', async () => {
    amplifyAuth.getCurrentUser.mockResolvedValueOnce({
      username: 'u',
      userId: 'id',
      signInDetails: { loginId: 'user@example.com', authFlowType: 'USER_SRP_AUTH' },
    });
    expect(await signOut()).toBe('done');
    expect(amplifyAuth.signOut).toHaveBeenCalledTimes(1);
  });

  it('signOut reports redirecting for a session created via signInWithRedirect', async () => {
    // Amplify never populates signInDetails for hosted-UI/redirect sessions.
    amplifyAuth.getCurrentUser.mockResolvedValueOnce({ username: 'google_123', userId: 'id' });
    expect(await signOut()).toBe('redirecting');
    expect(amplifyAuth.signOut).toHaveBeenCalledTimes(1);
  });

  it('signOut reports done when no user session can be read', async () => {
    amplifyAuth.getCurrentUser.mockRejectedValueOnce(new Error('not signed in'));
    expect(await signOut()).toBe('done');
    expect(amplifyAuth.signOut).toHaveBeenCalledTimes(1);
  });

  it('isAuthenticated returns false when no session tokens exist', async () => {
    amplifyAuth.fetchAuthSession.mockResolvedValueOnce({ tokens: undefined });
    expect(await isAuthenticated()).toBe(false);
  });

  it('isAuthenticated returns true when session tokens exist', async () => {
    amplifyAuth.fetchAuthSession.mockResolvedValueOnce({ tokens: { accessToken: 'x' } });
    expect(await isAuthenticated()).toBe(true);
  });

  it('getAccessToken returns the access token string when present', async () => {
    amplifyAuth.fetchAuthSession.mockResolvedValueOnce({
      tokens: { accessToken: { toString: () => 'jwt-token' } },
    });
    expect(await getAccessToken()).toBe('jwt-token');
  });

  it('getAccessToken throws when no session exists', async () => {
    amplifyAuth.fetchAuthSession.mockResolvedValueOnce({ tokens: undefined });
    await expect(getAccessToken()).rejects.toThrow('Session not found. Please log in again.');
  });

  it('fetchUserAttributes returns email/name, defaulting to empty strings', async () => {
    amplifyAuth.fetchUserAttributes.mockResolvedValueOnce({ email: 'user@example.com', name: 'Bruno' });
    expect(await fetchUserAttributes()).toEqual({ email: 'user@example.com', name: 'Bruno' });
  });

  it('fetchUserAttributes defaults missing attributes to empty strings', async () => {
    amplifyAuth.fetchUserAttributes.mockResolvedValueOnce({});
    expect(await fetchUserAttributes()).toEqual({ email: '', name: '' });
  });

  it.each([
    ['UsernameExistsException', 'taken', 'email-taken'],
    ['InvalidPasswordException', 'weak', 'password-rejected'],
    ['UserLambdaValidationException', 'PreSignUp failed with error linked-to-provider.', 'email-linked-provider'],
    ['ForbiddenException', 'Request not allowed due to WAF block.', 'too-many-attempts'],
  ])('signUp maps %s to the %s AuthError code', async (name, message, code) => {
    amplifyAuth.signUp.mockRejectedValueOnce(Object.assign(new Error(message), { name }));
    const err = await signUp('Bruno', 'user@example.com', 'pw', 'en-US').catch((e: unknown) => e);
    expect(err).toBeInstanceOf(AuthError);
    expect(authErrorCode(err)).toBe(code);
  });

  it('signUp rethrows a Lambda validation failure that is not the linked-provider case unchanged', async () => {
    const original = Object.assign(new Error('PreSignUp failed with error blocked.'), { name: 'UserLambdaValidationException' });
    amplifyAuth.signUp.mockRejectedValueOnce(original);
    await expect(signUp('Bruno', 'user@example.com', 'pw', 'en-US')).rejects.toBe(original);
  });

  it('signUp rethrows unrecognised failures unchanged so callers treat them as unknown', async () => {
    const original = new Error('network down');
    amplifyAuth.signUp.mockRejectedValueOnce(original);
    const err = await signUp('Bruno', 'user@example.com', 'pw', 'en-US').catch((e: unknown) => e);
    expect(err).toBe(original);
    expect(authErrorCode(err)).toBe('unknown');
  });

  it('confirmResetPassword maps InvalidPasswordException to password-rejected', async () => {
    amplifyAuth.confirmResetPassword.mockRejectedValueOnce(Object.assign(new Error('weak'), { name: 'InvalidPasswordException' }));
    const err = await confirmResetPassword('user@example.com', '123456', 'newpw').catch((e: unknown) => e);
    expect(authErrorCode(err)).toBe('password-rejected');
  });

  it.each([
    ['LimitExceededException', 'too-many-attempts'],
    ['ForbiddenException', 'too-many-attempts'],
    ['NetworkError', 'network'],
  ])('resetPassword maps %s to the %s AuthError code', async (name, code) => {
    amplifyAuth.resetPassword.mockRejectedValueOnce(Object.assign(new Error('failed'), { name }));
    const err = await resetPassword('user@example.com', 'en-US').catch((e: unknown) => e);
    expect(authErrorCode(err)).toBe(code);
  });

  it('resetPassword reports an email with no password sign-in, which is how Cognito answers a Google/Facebook-only account', async () => {
    amplifyAuth.resetPassword.mockRejectedValueOnce(
      Object.assign(new Error('Username/client id combination not found.'), { name: 'UserNotFoundException' }),
    );
    const err = await resetPassword('user@example.com', 'en-US').catch((e: unknown) => e);
    expect(err).toBeInstanceOf(AuthError);
    expect(authErrorCode(err)).toBe('no-password-account');
  });

  it('resetPassword answers a disabled account as if the code were sent, so it looks like an active one', async () => {
    amplifyAuth.resetPassword.mockRejectedValueOnce(Object.assign(new Error('User is disabled.'), { name: 'NotAuthorizedException' }));
    await expect(resetPassword('user@example.com', 'en-US')).resolves.toBeUndefined();
  });

  it('resetPassword rethrows a NotAuthorizedException for any other reason unchanged', async () => {
    const original = Object.assign(new Error('User password cannot be reset in the current state.'), { name: 'NotAuthorizedException' });
    amplifyAuth.resetPassword.mockRejectedValueOnce(original);
    await expect(resetPassword('user@example.com', 'en-US')).rejects.toBe(original);
  });

  it('resetPassword rethrows unrecognised failures unchanged', async () => {
    const original = Object.assign(new Error('boom'), { name: 'InternalErrorException' });
    amplifyAuth.resetPassword.mockRejectedValueOnce(original);
    await expect(resetPassword('user@example.com', 'en-US')).rejects.toBe(original);
  });

  it('confirmResetPassword maps LimitExceededException to too-many-attempts', async () => {
    amplifyAuth.confirmResetPassword.mockRejectedValueOnce(Object.assign(new Error('limit'), { name: 'LimitExceededException' }));
    const err = await confirmResetPassword('user@example.com', '123456', 'newpw').catch((e: unknown) => e);
    expect(authErrorCode(err)).toBe('too-many-attempts');
  });

  it('changePassword sends the current and new password to Amplify', async () => {
    await changePassword('Old-Pass-1!', 'New-Pass-2!');
    expect(amplifyAuth.updatePassword).toHaveBeenCalledWith({ oldPassword: 'Old-Pass-1!', newPassword: 'New-Pass-2!' });
  });

  it.each([
    ['InvalidPasswordException', 'password-rejected'],
    ['LimitExceededException', 'too-many-attempts'],
    ['ForbiddenException', 'too-many-attempts'],
    ['NetworkError', 'network'],
  ])('changePassword maps %s to the %s AuthError code', async (name, code) => {
    amplifyAuth.updatePassword.mockRejectedValueOnce(Object.assign(new Error('failed'), { name }));
    const err = await changePassword('Old-Pass-1!', 'New-Pass-2!').catch((e: unknown) => e);
    expect(authErrorCode(err)).toBe(code);
  });

  it('changePassword rethrows an unrecognised failure unchanged', async () => {
    const original = Object.assign(new Error('boom'), { name: 'InternalErrorException' });
    amplifyAuth.updatePassword.mockRejectedValueOnce(original);
    await expect(changePassword('Old-Pass-1!', 'New-Pass-2!')).rejects.toBe(original);
  });

  it('confirmResetPassword rethrows a wrong code unchanged', async () => {
    const original = Object.assign(new Error('bad code'), { name: 'CodeMismatchException' });
    amplifyAuth.confirmResetPassword.mockRejectedValueOnce(original);
    await expect(confirmResetPassword('user@example.com', '123456', 'newpw')).rejects.toBe(original);
  });

  it('onRedirectResult reports success and failure redirect events and ignores the rest', () => {
    const listener = vi.fn();
    const unsubscribe = onRedirectResult(listener);
    hub.listener?.({ payload: { event: 'signInWithRedirect' } });
    hub.listener?.({ payload: { event: 'signInWithRedirect_failure', data: { error: new Error('access_denied') } } });
    hub.listener?.({ payload: { event: 'tokenRefresh' } });
    expect(listener.mock.calls).toEqual([['success'], ['failure']]);
    unsubscribe();
    expect(hub.unsubscribe).toHaveBeenCalledTimes(1);
  });

  it('onRedirectResult reports a disabled account apart from other redirect failures', () => {
    const listener = vi.fn();
    onRedirectResult(listener);
    hub.listener?.({ payload: { event: 'signInWithRedirect_failure', data: { error: new Error('User is disabled.') } } });
    hub.listener?.({ payload: { event: 'signInWithRedirect_failure', data: {} } });
    expect(listener.mock.calls).toEqual([['account-disabled'], ['failure']]);
  });
});
