import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import SignupScreen from './SignupScreen';
import { TestKit, adapter, navigateMock } from '../test/kit';
import { AuthError } from '../adapter';

const leakCheck = vi.hoisted(() => ({
  isPasswordLeaked: vi.fn<(password: string, timeoutMs?: number) => Promise<boolean>>(async () => false),
}));
vi.mock('../leakedPassword', () => leakCheck);

function renderScreen() {
  render(
    <TestKit>
      <SignupScreen />
    </TestKit>
  );
}

async function submitLeakedPassword() {
  leakCheck.isPasswordLeaked.mockResolvedValueOnce(true);
  renderScreen();
  fillValidForm();
  fireEvent.click(screen.getByRole('button', { name: /criar conta/i }));
  return screen.findByText('Esta senha apareceu em um vazamento de dados em outro serviço. Escolha outra senha.');
}

function fillValidForm() {
  fireEvent.change(screen.getByLabelText(/nome/i), { target: { value: 'Bruno' } });
  fireEvent.change(screen.getByLabelText(/e-mail/i), { target: { value: 'bruno@example.com' } });
  fireEvent.change(screen.getByLabelText('Senha'), { target: { value: 'Password123!' } });
  fireEvent.change(screen.getByLabelText(/confirmar senha/i), { target: { value: 'Password123!' } });
}

async function elapseResendCooldown() {
  // The countdown chains one setTimeout per second, each re-armed by a React
  // effect — advancing second by second (with effects flushed in between) is the
  // only way the chain actually progresses under fake timers.
  for (let i = 0; i < 40 && screen.queryByText(/reenviar código em \d+s/i); i++) {
    await act(async () => {
      vi.advanceTimersByTime(1000);
    });
  }
}

describe('SignupScreen', () => {
  it('refuses a leaked password at the field without creating the account', async () => {
    const error = await submitLeakedPassword();
    expect(leakCheck.isPasswordLeaked).toHaveBeenCalledWith('Password123!');
    expect(adapter.signUp).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Senha')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText('Senha')).toHaveAccessibleDescription(error.textContent ?? '');
  });

  it('clears the leaked-password error as soon as the password is edited', async () => {
    const error = await submitLeakedPassword();
    fireEvent.change(screen.getByLabelText('Senha'), { target: { value: 'Password123!x' } });
    expect(error).not.toBeInTheDocument();
  });

  it('never checks a password that fails the rules', () => {
    renderScreen();
    fillValidForm();
    fireEvent.change(screen.getByLabelText('Senha'), { target: { value: 'short' } });
    fireEvent.click(screen.getByRole('button', { name: /criar conta/i }));
    expect(leakCheck.isPasswordLeaked).not.toHaveBeenCalled();
  });

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows validation errors for an empty submission', () => {
    renderScreen();
    fireEvent.click(screen.getByRole('button', { name: /criar conta/i }));
    expect(screen.getAllByRole('alert').length).toBeGreaterThan(0);
  });

  it('shows an error for an invalid email', () => {
    renderScreen();
    fillValidForm();
    fireEvent.change(screen.getByLabelText(/e-mail/i), { target: { value: 'not-an-email' } });
    fireEvent.click(screen.getByRole('button', { name: /criar conta/i }));
    expect(screen.getByText(/e-mail válido/i)).toBeTruthy();
  });

  it('shows an error for a short password', () => {
    renderScreen();
    fillValidForm();
    fireEvent.change(screen.getByLabelText('Senha'), { target: { value: 'short' } });
    fireEvent.click(screen.getByRole('button', { name: /criar conta/i }));
    expect(screen.getByText(/pelo menos 8 caracteres/i)).toBeTruthy();
  });

  it('shows an error when passwords do not match', () => {
    renderScreen();
    fillValidForm();
    fireEvent.change(screen.getByLabelText(/confirmar senha/i), { target: { value: 'Different1!' } });
    fireEvent.click(screen.getByRole('button', { name: /criar conta/i }));
    const fieldError = screen.getAllByRole('alert').find(el => el.className === 'auth-field-error');
    expect(fieldError?.textContent).toMatch(/não coincidem/i);
  });

  it('submits a valid form and shows the confirmation-code step', async () => {
    const { signUp } = adapter;
    renderScreen();
    fillValidForm();
    fireEvent.click(screen.getByRole('button', { name: /criar conta/i }));
    await vi.waitFor(() =>
      expect(signUp).toHaveBeenCalledWith('Bruno', 'bruno@example.com', 'Password123!', 'pt-BR')
    );
    expect(await screen.findByLabelText(/código/i)).toBeTruthy();
  });

  it('sends the locale the screen shows, so the code email is in the same language', async () => {
    const { signUp } = adapter;
    render(
      <TestKit locale="en-US">
        <SignupScreen />
      </TestKit>
    );
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Bruno' } });
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'bruno@example.com' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'Password123!' } });
    fireEvent.change(screen.getByLabelText('Confirm password'), { target: { value: 'Password123!' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }));
    await vi.waitFor(() =>
      expect(signUp).toHaveBeenCalledWith('Bruno', 'bruno@example.com', 'Password123!', 'en-US')
    );
  });

  it('shows a specific error when the email is already registered', async () => {
    const { signUp } = adapter;
    vi.mocked(signUp).mockRejectedValueOnce(new AuthError('email-taken'));
    renderScreen();
    fillValidForm();
    fireEvent.click(screen.getByRole('button', { name: /criar conta/i }));
    expect(await screen.findByText(/já possui uma conta/i)).toBeTruthy();
  });

  it('shows a specific error when the server rejects the password', async () => {
    const { signUp } = adapter;
    vi.mocked(signUp).mockRejectedValueOnce(new AuthError('password-rejected'));
    renderScreen();
    fillValidForm();
    fireEvent.click(screen.getByRole('button', { name: /criar conta/i }));
    expect(await screen.findByText(/não atende aos requisitos/i)).toBeTruthy();
  });

  it('shows the generic error for an unrecognized server failure', async () => {
    const { signUp } = adapter;
    vi.mocked(signUp).mockRejectedValueOnce(new Error('network down'));
    renderScreen();
    fillValidForm();
    fireEvent.click(screen.getByRole('button', { name: /criar conta/i }));
    expect(await screen.findByText(/algo deu errado/i)).toBeTruthy();
  });

  it('shows the live requirements checklist once the user starts typing a password', () => {
    renderScreen();
    expect(screen.queryByText('Mínimo de 8 caracteres')).toBeNull();
    fireEvent.change(screen.getByLabelText('Senha'), { target: { value: 'a' } });
    expect(screen.getByText('Mínimo de 8 caracteres')).toBeTruthy();
  });

  it('shows a live match indicator once the confirm field matches the password', () => {
    renderScreen();
    fireEvent.change(screen.getByLabelText('Senha'), { target: { value: 'Password123!' } });
    fireEvent.change(screen.getByLabelText(/confirmar senha/i), { target: { value: 'Password123!' } });
    expect(screen.getByText(/senhas coincidem/i)).toBeTruthy();
    expect(screen.queryByText('As senhas não coincidem')).toBeNull();
  });

  it('shows a live mismatch indicator once the confirm field differs from the password', () => {
    renderScreen();
    fireEvent.change(screen.getByLabelText('Senha'), { target: { value: 'Password123!' } });
    fireEvent.change(screen.getByLabelText(/confirmar senha/i), { target: { value: 'Password123' } });
    expect(screen.getByText('As senhas não coincidem')).toBeTruthy();
  });

  it('shows neither match nor mismatch indicator while the confirm field is empty', () => {
    renderScreen();
    fireEvent.change(screen.getByLabelText('Senha'), { target: { value: 'Password123!' } });
    expect(screen.queryByText('As senhas coincidem')).toBeNull();
    expect(screen.queryByText('As senhas não coincidem')).toBeNull();
  });

  it('shows a specific error when the email is linked to a social provider', async () => {
    const { signUp } = adapter;
    vi.mocked(signUp).mockRejectedValueOnce(new AuthError('email-linked-provider'));
    renderScreen();
    fillValidForm();
    fireEvent.click(screen.getByRole('button', { name: /criar conta/i }));
    expect(await screen.findByText(/vinculado a uma conta do Google ou Facebook/i)).toBeTruthy();
  });

  it('offers the social sign-ins and the add-a-password hint when the email is linked to a provider', async () => {
    vi.mocked(adapter.signUp).mockRejectedValueOnce(new AuthError('email-linked-provider'));
    renderScreen();
    fillValidForm();
    fireEvent.click(screen.getByRole('button', { name: /criar conta/i }));
    fireEvent.click(await screen.findByRole('button', { name: 'Continuar com Google' }));
    expect(adapter.signInWithRedirect).toHaveBeenCalledWith('Google');
    expect(screen.getByRole('button', { name: 'Continuar com Facebook' })).toBeTruthy();
    expect(screen.getByText('Depois de entrar, você pode adicionar uma senha à sua conta.')).toBeTruthy();
  });

  it('drops the social sign-ins once a later attempt fails for another reason', async () => {
    vi.mocked(adapter.signUp)
      .mockRejectedValueOnce(new AuthError('email-linked-provider'))
      .mockRejectedValueOnce(new AuthError('email-taken'));
    renderScreen();
    fillValidForm();
    fireEvent.click(screen.getByRole('button', { name: /criar conta/i }));
    await screen.findByRole('button', { name: 'Continuar com Google' });
    fireEvent.click(screen.getByRole('button', { name: /criar conta/i }));
    await vi.waitFor(() => expect(screen.queryByRole('button', { name: 'Continuar com Google' })).toBeNull());
  });

  it('shows no social sign-ins for any other signup failure', async () => {
    vi.mocked(adapter.signUp).mockRejectedValueOnce(new AuthError('email-taken'));
    renderScreen();
    fillValidForm();
    fireEvent.click(screen.getByRole('button', { name: /criar conta/i }));
    await screen.findByRole('alert');
    expect(screen.queryByRole('button', { name: 'Continuar com Google' })).toBeNull();
  });

  it('confirms the code, signs in, and navigates to /wallet', async () => {
    const { confirmSignUp, signIn } = adapter;
    renderScreen();
    fillValidForm();
    fireEvent.click(screen.getByRole('button', { name: /criar conta/i }));
    await screen.findByLabelText(/código/i);
    fireEvent.change(screen.getByLabelText(/código/i), { target: { value: '123456' } });
    fireEvent.click(screen.getByRole('button', { name: /^confirmar$/i }));
    await vi.waitFor(() => expect(confirmSignUp).toHaveBeenCalledWith('bruno@example.com', '123456'));
    await vi.waitFor(() => expect(signIn).toHaveBeenCalledWith('bruno@example.com', 'Password123!'));
    await vi.waitFor(() => expect(navigateMock).toHaveBeenCalledWith('app'));
  });

  it('shows an error for an invalid confirmation code', async () => {
    const { confirmSignUp } = adapter;
    vi.mocked(confirmSignUp).mockRejectedValueOnce(new Error('CodeMismatchException'));
    renderScreen();
    fillValidForm();
    fireEvent.click(screen.getByRole('button', { name: /criar conta/i }));
    await screen.findByLabelText(/código/i);
    fireEvent.change(screen.getByLabelText(/código/i), { target: { value: 'bad' } });
    fireEvent.click(screen.getByRole('button', { name: /^confirmar$/i }));
    expect(await screen.findByRole('alert')).toBeTruthy();
  });

  it('shows a countdown instead of the resend link right after signup', async () => {
    const { resendSignUpCode } = adapter;
    renderScreen();
    fillValidForm();
    fireEvent.click(screen.getByRole('button', { name: /criar conta/i }));
    const countdown = await screen.findByText(/reenviar código em \d+s/i);
    fireEvent.click(countdown);
    expect(resendSignUpCode).not.toHaveBeenCalled();
  });

  it('resends the confirmation code after the cooldown and restarts it', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const { resendSignUpCode } = adapter;
    renderScreen();
    fillValidForm();
    fireEvent.click(screen.getByRole('button', { name: /criar conta/i }));
    await screen.findByText(/reenviar código em \d+s/i);

    await elapseResendCooldown();
    fireEvent.click(screen.getByText(/^reenviar código$/i));
    await vi.waitFor(() => expect(resendSignUpCode).toHaveBeenCalledWith('bruno@example.com', 'pt-BR'));
    expect(await screen.findByText(/reenviar código em \d+s/i)).toBeTruthy();
  });

  it('shows an error when resending the code fails', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const { resendSignUpCode } = adapter;
    vi.mocked(resendSignUpCode).mockRejectedValueOnce(new Error('network'));
    renderScreen();
    fillValidForm();
    fireEvent.click(screen.getByRole('button', { name: /criar conta/i }));
    await screen.findByText(/reenviar código em \d+s/i);

    await elapseResendCooldown();
    fireEvent.click(screen.getByText(/^reenviar código$/i));
    expect(await screen.findByRole('alert')).toBeTruthy();
  });

  it('navigates to /login/email when the back button is clicked', () => {
    renderScreen();
    fireEvent.click(screen.getByRole('button', { name: /voltar/i }));
    expect(navigateMock).toHaveBeenCalledWith('login-email');
  });

  it('navigates to /login/email from the "already have an account" link', () => {
    renderScreen();
    fireEvent.click(screen.getByText(/^entrar$/i));
    expect(navigateMock).toHaveBeenCalledWith('login-email');
  });
});
