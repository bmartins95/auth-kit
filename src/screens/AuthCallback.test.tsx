import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, act, fireEvent } from '@testing-library/react';
import AuthCallback, { STUCK_AFTER_MS } from './AuthCallback';
import { TestKit, adapter, navigateMock } from '../test/kit';
import type { RedirectResult } from '../adapter';

function renderCallback() {
  return render(
    <TestKit>
      <AuthCallback />
    </TestKit>
  );
}

function emitRedirectResult(result: RedirectResult) {
  const listener = adapter.onRedirectResult.mock.calls[0][0];
  act(() => listener(result));
}

describe('AuthCallback', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('shows the branded loading state while the exchange is in progress', () => {
    renderCallback();
    expect(screen.getByText(/autenticando/i)).toBeTruthy();
  });

  it('offers a way back into the app once the sign-in seems stuck', () => {
    vi.useFakeTimers();
    try {
      renderCallback();
      act(() => { vi.advanceTimersByTime(STUCK_AFTER_MS - 1); });
      expect(screen.queryByText(/travou aqui\?/i)).toBeNull();
      act(() => { vi.advanceTimersByTime(1); });
      expect(screen.getByText(/travou aqui\?/i)).toBeTruthy();
      fireEvent.click(screen.getByRole('button', { name: 'Voltar ao Datum' }));
      expect(navigateMock).toHaveBeenCalledWith('app');
    } finally {
      vi.useRealTimers();
    }
  });

  it('navigates into the app when the redirect sign-in succeeds', async () => {
    renderCallback();
    emitRedirectResult('success');
    await vi.waitFor(() => expect(navigateMock).toHaveBeenCalledWith('app'));
  });

  it('shows a failure message and a way back to login when the redirect fails', () => {
    renderCallback();
    emitRedirectResult('failure');
    expect(screen.getByText(/falha na autenticação/i)).toBeTruthy();
    fireEvent.click(screen.getByText(/voltar para o login/i));
    expect(navigateMock).toHaveBeenCalledWith('login');
  });

  it('navigates into the app immediately if already authenticated on mount', async () => {
    adapter.isAuthenticated.mockResolvedValueOnce(true);
    renderCallback();
    await vi.waitFor(() => expect(navigateMock).toHaveBeenCalledWith('app'));
  });

  it('navigates only once when the session check and the redirect event both succeed', async () => {
    adapter.isAuthenticated.mockResolvedValueOnce(true);
    renderCallback();
    emitRedirectResult('success');
    await vi.waitFor(() => expect(navigateMock).toHaveBeenCalledWith('app'));
    await new Promise(resolve => setTimeout(resolve, 450));
    expect(navigateMock).toHaveBeenCalledTimes(1);
  });

  it('tells a disabled account it is scheduled for deletion and how to ask support to restore it', () => {
    render(
      <TestKit locale="en-US" supportEmail="support@example.com">
        <AuthCallback />
      </TestKit>
    );
    emitRedirectResult('account-disabled');
    expect(screen.getByRole('alert')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'This account is scheduled for deletion' })).toBeTruthy();
    expect(screen.queryByText('Authentication failed.')).toBeNull();
    const address = screen.getByRole('link', { name: 'support@example.com' });
    expect(address.getAttribute('href')).toBe('mailto:support@example.com');
    expect(address.parentElement?.textContent).toBe('To restore it, email support@example.com from the address on this account.');
    const write = screen.getByRole('link', { name: 'Email support' });
    expect(write.getAttribute('href')).toBe('mailto:support@example.com?subject=Restore%20my%20Datum%20account');
    fireEvent.click(screen.getByRole('button', { name: 'Back to sign in' }));
    expect(navigateMock).toHaveBeenCalledWith('login');
  });

  it('leaves out the restore line and button when the app gives no support address', () => {
    renderCallback();
    emitRedirectResult('account-disabled');
    expect(screen.getByRole('heading', { name: 'Esta conta está programada para exclusão' })).toBeTruthy();
    expect(screen.queryByRole('link')).toBeNull();
    expect(screen.getByRole('button', { name: 'Voltar para o login' })).toBeTruthy();
  });

  it('stops listening for redirect results on unmount', () => {
    const { unmount } = renderCallback();
    const unsubscribe = adapter.onRedirectResult.mock.results[0].value;
    unmount();
    expect(unsubscribe).toHaveBeenCalled();
  });
});
