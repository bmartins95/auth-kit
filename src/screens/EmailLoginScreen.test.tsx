import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import EmailLoginScreen from './EmailLoginScreen';
import { TestKit, adapter, navigateMock } from '../test/kit';
import { AuthError } from '../adapter';

function renderScreen() {
  render(
    <TestKit>
      <EmailLoginScreen />
    </TestKit>
  );
}

describe('EmailLoginScreen', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('signs in with the entered email and password, then navigates to /wallet', async () => {
    const { signIn } = adapter;
    renderScreen();
    fireEvent.change(screen.getByLabelText(/e-mail/i), { target: { value: 'user@example.com' } });
    fireEvent.change(screen.getByLabelText('Senha'), { target: { value: 'password123' } });
    fireEvent.click(screen.getByRole('button', { name: /entrar/i }));
    await vi.waitFor(() => expect(signIn).toHaveBeenCalledWith('user@example.com', 'password123'));
    await vi.waitFor(() => expect(navigateMock).toHaveBeenCalledWith('app'));
  });

  it('never navigates to the Cognito Hosted UI domain when signing in', async () => {
    renderScreen();
    fireEvent.change(screen.getByLabelText(/e-mail/i), { target: { value: 'user@example.com' } });
    fireEvent.change(screen.getByLabelText('Senha'), { target: { value: 'password123' } });
    const originalHref = window.location.href;
    fireEvent.click(screen.getByRole('button', { name: /entrar/i }));
    await vi.waitFor(() => expect(window.location.href).toBe(originalHref));
  });

  it('shows the wrong-credentials message and preserves the email on wrong password', async () => {
    const { signIn } = adapter;
    vi.mocked(signIn).mockRejectedValueOnce(new AuthError('invalid-credentials'));
    renderScreen();
    fireEvent.change(screen.getByLabelText(/e-mail/i), { target: { value: 'user@example.com' } });
    fireEvent.change(screen.getByLabelText('Senha'), { target: { value: 'wrong' } });
    fireEvent.click(screen.getByRole('button', { name: /entrar/i }));
    expect((await screen.findByRole('alert')).textContent).toBe('E-mail ou senha incorretos.');
    expect((screen.getByLabelText(/e-mail/i) as HTMLInputElement).value).toBe('user@example.com');
    expect(navigateMock).not.toHaveBeenCalled();
  });

  it.each([
    ['too-many-attempts' as const, 'Muitas tentativas. Aguarde alguns minutos e tente novamente.'],
    ['network' as const, 'Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.'],
  ])('shows a distinct message instead of wrong password when sign-in fails with %s', async (code, message) => {
    const { signIn } = adapter;
    vi.mocked(signIn).mockRejectedValueOnce(new AuthError(code));
    renderScreen();
    fireEvent.change(screen.getByLabelText(/e-mail/i), { target: { value: 'user@example.com' } });
    fireEvent.change(screen.getByLabelText('Senha'), { target: { value: 'Correct1!' } });
    fireEvent.click(screen.getByRole('button', { name: /entrar/i }));
    expect((await screen.findByRole('alert')).textContent).toBe(message);
    expect(navigateMock).not.toHaveBeenCalled();
  });

  it('shows a generic error, not wrong password, when sign-in fails for an unrecognised reason', async () => {
    const { signIn } = adapter;
    vi.mocked(signIn).mockRejectedValueOnce(new Error('InternalErrorException'));
    renderScreen();
    fireEvent.change(screen.getByLabelText(/e-mail/i), { target: { value: 'user@example.com' } });
    fireEvent.change(screen.getByLabelText('Senha'), { target: { value: 'Correct1!' } });
    fireEvent.click(screen.getByRole('button', { name: /entrar/i }));
    expect((await screen.findByRole('alert')).textContent).toBe('Algo deu errado. Tente novamente.');
  });

  it('shows the too-many-attempts message when requesting reset codes is throttled', async () => {
    const { resetPassword } = adapter;
    vi.mocked(resetPassword).mockRejectedValueOnce(new AuthError('too-many-attempts'));
    renderScreen();
    fireEvent.click(screen.getByText(/esqueci a senha/i));
    fireEvent.change(screen.getByLabelText(/e-mail/i), { target: { value: 'user@example.com' } });
    fireEvent.click(screen.getByRole('button', { name: /enviar código/i }));
    expect((await screen.findByRole('alert')).textContent).toBe('Muitas tentativas. Aguarde alguns minutos e tente novamente.');
  });

  it('shows the too-many-attempts message when confirming a reset is throttled', async () => {
    const { confirmResetPassword } = adapter;
    vi.mocked(confirmResetPassword).mockRejectedValueOnce(new AuthError('too-many-attempts'));
    renderScreen();
    fireEvent.click(screen.getByText(/esqueci a senha/i));
    fireEvent.change(screen.getByLabelText(/e-mail/i), { target: { value: 'user@example.com' } });
    fireEvent.click(screen.getByRole('button', { name: /enviar código/i }));
    await screen.findByLabelText(/código/i);
    fireEvent.change(screen.getByLabelText(/código/i), { target: { value: '123456' } });
    fireEvent.change(screen.getByLabelText(/nova senha/i), { target: { value: 'NewPassword1!' } });
    fireEvent.click(screen.getByRole('button', { name: /redefinir senha/i }));
    expect((await screen.findByRole('alert')).textContent).toBe('Muitas tentativas. Aguarde alguns minutos e tente novamente.');
  });

  it('tells an email with no password sign-in to use its provider, and offers it', async () => {
    vi.mocked(adapter.resetPassword).mockRejectedValueOnce(new AuthError('no-password-account'));
    renderScreen();
    fireEvent.click(screen.getByText(/esqueci a senha/i));
    fireEvent.change(screen.getByLabelText(/e-mail/i), { target: { value: 'user@example.com' } });
    fireEvent.click(screen.getByRole('button', { name: /enviar código/i }));
    expect((await screen.findByRole('alert')).textContent).toBe(
      'Não há login com senha para este e-mail. Se você se cadastrou com Google ou Facebook, entre por ele.',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Continuar com Facebook' }));
    expect(adapter.signInWithRedirect).toHaveBeenCalledWith('Facebook');
    expect(screen.getByText('Depois de entrar, você pode adicionar uma senha à sua conta.')).toBeTruthy();
  });

  it('keeps the social sign-ins off a reset that fails for another reason', async () => {
    vi.mocked(adapter.resetPassword).mockRejectedValueOnce(new AuthError('too-many-attempts'));
    renderScreen();
    fireEvent.click(screen.getByText(/esqueci a senha/i));
    fireEvent.change(screen.getByLabelText(/e-mail/i), { target: { value: 'user@example.com' } });
    fireEvent.click(screen.getByRole('button', { name: /enviar código/i }));
    await screen.findByRole('alert');
    expect(screen.queryByRole('button', { name: 'Continuar com Facebook' })).toBeNull();
  });

  it('requests a reset code, then confirms a new password', async () => {
    const { resetPassword, confirmResetPassword } = adapter;
    renderScreen();
    fireEvent.click(screen.getByText(/esqueci a senha/i));
    fireEvent.change(screen.getByLabelText(/e-mail/i), { target: { value: 'user@example.com' } });
    fireEvent.click(screen.getByRole('button', { name: /enviar código/i }));
    await vi.waitFor(() => expect(resetPassword).toHaveBeenCalledWith('user@example.com', 'pt-BR'));

    await screen.findByLabelText(/código/i);
    fireEvent.change(screen.getByLabelText(/código/i), { target: { value: '123456' } });
    fireEvent.change(screen.getByLabelText(/nova senha/i), { target: { value: 'NewPassword1!' } });
    fireEvent.click(screen.getByRole('button', { name: /redefinir senha/i }));
    await vi.waitFor(() =>
      expect(confirmResetPassword).toHaveBeenCalledWith('user@example.com', '123456', 'NewPassword1!')
    );
    expect(await screen.findByText(/sucesso/i)).toBeTruthy();
  });

  it('shows an error when the reset code is invalid', async () => {
    const { confirmResetPassword } = adapter;
    vi.mocked(confirmResetPassword).mockRejectedValueOnce(new Error('CodeMismatchException'));
    renderScreen();
    fireEvent.click(screen.getByText(/esqueci a senha/i));
    fireEvent.change(screen.getByLabelText(/e-mail/i), { target: { value: 'user@example.com' } });
    fireEvent.click(screen.getByRole('button', { name: /enviar código/i }));
    await screen.findByLabelText(/código/i);

    fireEvent.change(screen.getByLabelText(/código/i), { target: { value: 'bad' } });
    fireEvent.change(screen.getByLabelText(/nova senha/i), { target: { value: 'NewPassword1!' } });
    fireEvent.click(screen.getByRole('button', { name: /redefinir senha/i }));
    expect(await screen.findByText(/código inválido/i)).toBeTruthy();
  });

  it('shows a specific error when the server rejects the new password', async () => {
    const { confirmResetPassword } = adapter;
    vi.mocked(confirmResetPassword).mockRejectedValueOnce(new AuthError('password-rejected'));
    renderScreen();
    fireEvent.click(screen.getByText(/esqueci a senha/i));
    fireEvent.change(screen.getByLabelText(/e-mail/i), { target: { value: 'user@example.com' } });
    fireEvent.click(screen.getByRole('button', { name: /enviar código/i }));
    await screen.findByLabelText(/código/i);

    fireEvent.change(screen.getByLabelText(/código/i), { target: { value: '123456' } });
    fireEvent.change(screen.getByLabelText(/nova senha/i), { target: { value: 'NewPassword1!' } });
    fireEvent.click(screen.getByRole('button', { name: /redefinir senha/i }));
    expect(await screen.findByText(/vazamento de dados conhecido/i)).toBeTruthy();
  });

  it('blocks submission client-side and shows a length error for a weak new password', async () => {
    const { confirmResetPassword } = adapter;
    renderScreen();
    fireEvent.click(screen.getByText(/esqueci a senha/i));
    fireEvent.change(screen.getByLabelText(/e-mail/i), { target: { value: 'user@example.com' } });
    fireEvent.click(screen.getByRole('button', { name: /enviar código/i }));
    await screen.findByLabelText(/código/i);

    fireEvent.change(screen.getByLabelText(/código/i), { target: { value: '123456' } });
    fireEvent.change(screen.getByLabelText(/nova senha/i), { target: { value: 'short' } });
    fireEvent.click(screen.getByRole('button', { name: /redefinir senha/i }));
    expect(await screen.findByText(/pelo menos 8 caracteres/i)).toBeTruthy();
    expect(confirmResetPassword).not.toHaveBeenCalled();
  });

  it('shows the live requirements checklist once the user starts typing a new password', async () => {
    renderScreen();
    fireEvent.click(screen.getByText(/esqueci a senha/i));
    fireEvent.change(screen.getByLabelText(/e-mail/i), { target: { value: 'user@example.com' } });
    fireEvent.click(screen.getByRole('button', { name: /enviar código/i }));
    await screen.findByLabelText(/código/i);

    expect(screen.queryByText('Mínimo de 8 caracteres')).toBeNull();
    fireEvent.change(screen.getByLabelText(/nova senha/i), { target: { value: 'a' } });
    expect(screen.getByText('Mínimo de 8 caracteres')).toBeTruthy();
  });

  it('routes an unconfirmed account to the confirmation-code step and resends a code', async () => {
    const { signIn, resendSignUpCode } = adapter;
    vi.mocked(signIn).mockResolvedValueOnce('confirm-signup');
    renderScreen();
    fireEvent.change(screen.getByLabelText(/e-mail/i), { target: { value: 'user@example.com' } });
    fireEvent.change(screen.getByLabelText('Senha'), { target: { value: 'password123' } });
    fireEvent.click(screen.getByRole('button', { name: /entrar/i }));
    expect(await screen.findByLabelText(/código/i)).toBeTruthy();
    await vi.waitFor(() => expect(resendSignUpCode).toHaveBeenCalledWith('user@example.com', 'pt-BR'));
    expect(navigateMock).not.toHaveBeenCalled();
  });

  it('confirms the code, signs in again, and navigates to /wallet', async () => {
    const { signIn, confirmSignUp } = adapter;
    vi.mocked(signIn).mockResolvedValueOnce('confirm-signup');
    renderScreen();
    fireEvent.change(screen.getByLabelText(/e-mail/i), { target: { value: 'user@example.com' } });
    fireEvent.change(screen.getByLabelText('Senha'), { target: { value: 'password123' } });
    fireEvent.click(screen.getByRole('button', { name: /entrar/i }));
    await screen.findByLabelText(/código/i);

    fireEvent.change(screen.getByLabelText(/código/i), { target: { value: '123456' } });
    fireEvent.click(screen.getByRole('button', { name: /confirmar/i }));
    await vi.waitFor(() => expect(confirmSignUp).toHaveBeenCalledWith('user@example.com', '123456'));
    await vi.waitFor(() => expect(signIn).toHaveBeenCalledTimes(2));
    await vi.waitFor(() => expect(navigateMock).toHaveBeenCalledWith('app'));
  });

  it('returns to the login form from the confirmation step back button', async () => {
    const { signIn } = adapter;
    vi.mocked(signIn).mockResolvedValueOnce('confirm-signup');
    renderScreen();
    fireEvent.change(screen.getByLabelText(/e-mail/i), { target: { value: 'user@example.com' } });
    fireEvent.change(screen.getByLabelText('Senha'), { target: { value: 'password123' } });
    fireEvent.click(screen.getByRole('button', { name: /entrar/i }));
    await screen.findByLabelText(/código/i);

    fireEvent.click(screen.getByRole('button', { name: /voltar/i }));
    expect(await screen.findByRole('button', { name: /^entrar$/i })).toBeTruthy();
  });

  it('navigates to /signup from the create-account link', () => {
    renderScreen();
    fireEvent.click(screen.getByText(/criar conta/i));
    expect(navigateMock).toHaveBeenCalledWith('signup');
  });

  it('navigates to /login when the back button is clicked', () => {
    renderScreen();
    fireEvent.click(screen.getByRole('button', { name: /voltar/i }));
    expect(navigateMock).toHaveBeenCalledWith('login');
  });

  it('shows a generic error when the reset code request fails', async () => {
    const { resetPassword } = adapter;
    vi.mocked(resetPassword).mockRejectedValueOnce(new Error('network'));
    renderScreen();
    fireEvent.click(screen.getByText(/esqueci a senha/i));
    fireEvent.change(screen.getByLabelText(/e-mail/i), { target: { value: 'user@example.com' } });
    fireEvent.click(screen.getByRole('button', { name: /enviar código/i }));
    expect(await screen.findByRole('alert')).toBeTruthy();
  });

  it('returns to the login form from the forgot-confirm back button', async () => {
    renderScreen();
    fireEvent.click(screen.getByText(/esqueci a senha/i));
    fireEvent.change(screen.getByLabelText(/e-mail/i), { target: { value: 'user@example.com' } });
    fireEvent.click(screen.getByRole('button', { name: /enviar código/i }));
    await screen.findByLabelText(/código/i);
    fireEvent.click(screen.getByRole('button', { name: /voltar/i }));
    expect(await screen.findByRole('button', { name: /^entrar$/i })).toBeTruthy();
  });

  it('returns to the login form after a successful reset', async () => {
    renderScreen();
    fireEvent.click(screen.getByText(/esqueci a senha/i));
    fireEvent.change(screen.getByLabelText(/e-mail/i), { target: { value: 'user@example.com' } });
    fireEvent.click(screen.getByRole('button', { name: /enviar código/i }));
    await screen.findByLabelText(/código/i);
    fireEvent.change(screen.getByLabelText(/código/i), { target: { value: '123456' } });
    fireEvent.change(screen.getByLabelText(/nova senha/i), { target: { value: 'NewPassword1!' } });
    fireEvent.click(screen.getByRole('button', { name: /redefinir senha/i }));
    await screen.findByText(/sucesso/i);
    fireEvent.click(screen.getByRole('button', { name: /^entrar$/i }));
    expect(await screen.findByLabelText('Senha')).toBeTruthy();
  });
});
