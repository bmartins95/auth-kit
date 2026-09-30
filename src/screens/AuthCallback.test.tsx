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

  it('stops listening for redirect results on unmount', () => {
    const { unmount } = renderCallback();
    const unsubscribe = adapter.onRedirectResult.mock.results[0].value;
    unmount();
    expect(unsubscribe).toHaveBeenCalled();
  });
});
