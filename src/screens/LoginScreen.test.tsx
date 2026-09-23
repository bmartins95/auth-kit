import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import LoginScreen, { type LoginIntent } from './LoginScreen';
import { TestKit, adapter, navigateMock } from '../test/kit';

function renderScreen(intent?: LoginIntent) {
  render(
    <TestKit>
      <LoginScreen intent={intent} />
    </TestKit>
  );
}

describe('LoginScreen', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders Google, Facebook, and e-mail provider buttons', () => {
    renderScreen();
    expect(screen.getByRole('button', { name: /google/i })).toBeTruthy();
    expect(screen.getByRole('button', { name: /facebook/i })).toBeTruthy();
    expect(screen.getByRole('button', { name: /e-mail/i })).toBeTruthy();
  });

  it('routes to /login/email when the e-mail button is clicked with signin intent', () => {
    renderScreen();
    fireEvent.click(screen.getByRole('button', { name: /e-mail/i }));
    expect(navigateMock).toHaveBeenCalledWith('login-email');
  });

  it('routes to /signup when the e-mail button is clicked with signup intent', () => {
    renderScreen('signup');
    fireEvent.click(screen.getByRole('button', { name: /e-mail/i }));
    expect(navigateMock).toHaveBeenCalledWith('signup');
  });

  it('calls signInWithRedirect("Google") when the Google button is clicked', async () => {
    const { signInWithRedirect } = adapter;
    renderScreen();
    fireEvent.click(screen.getByRole('button', { name: /google/i }));
    await vi.waitFor(() => expect(signInWithRedirect).toHaveBeenCalledWith('Google'));
  });

  it('calls signInWithRedirect("Facebook") when the Facebook button is clicked', async () => {
    const { signInWithRedirect } = adapter;
    renderScreen();
    fireEvent.click(screen.getByRole('button', { name: /facebook/i }));
    await vi.waitFor(() => expect(signInWithRedirect).toHaveBeenCalledWith('Facebook'));
  });

  it('shows the loading state immediately on click, before signInWithRedirect resolves', async () => {
    const { signInWithRedirect } = adapter;
    let resolveRedirect: () => void = () => undefined;
    vi.mocked(signInWithRedirect).mockReturnValueOnce(
      new Promise<void>(resolve => { resolveRedirect = resolve; })
    );
    renderScreen();
    fireEvent.click(screen.getByRole('button', { name: /google/i }));
    expect(screen.getByText(/autenticando/i)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /google/i })).toBeNull();
    resolveRedirect();
  });

  it('reverts to the button view and shows an error when the social redirect fails', async () => {
    const { signInWithRedirect } = adapter;
    vi.mocked(signInWithRedirect).mockRejectedValueOnce(new Error('network'));
    renderScreen();
    fireEvent.click(screen.getByRole('button', { name: /google/i }));
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.getByRole('button', { name: /google/i })).toBeTruthy();
  });

  it('links the legal line to /terms and /privacy', () => {
    renderScreen();
    expect(screen.getByRole('link', { name: /termos/i }).getAttribute('href')).toBe('/terms');
    expect(screen.getByRole('link', { name: /privacidade/i }).getAttribute('href')).toBe('/privacy');
  });

  it('navigates home when the back button is clicked', () => {
    renderScreen();
    fireEvent.click(screen.getByRole('button', { name: /início/i }));
    expect(navigateMock).toHaveBeenCalledWith('home');
  });
});
