import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import FederatedSignInOptions from './FederatedSignInOptions';
import { TestKit, adapter } from '../test/kit';

describe('FederatedSignInOptions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('signs in with the provider the user picks', () => {
    render(<TestKit locale="en-US"><FederatedSignInOptions /></TestKit>);
    fireEvent.click(screen.getByRole('button', { name: 'Continue with Google' }));
    expect(adapter.signInWithRedirect).toHaveBeenCalledWith('Google');
    expect(screen.getByText('Once you’re signed in, you can add a password to your account.')).toBeTruthy();
  });

  it('shows the generic error when the redirect cannot start, and clears it on the next try', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.mocked(adapter.signInWithRedirect).mockRejectedValueOnce(new Error('popup blocked'));
    render(<TestKit locale="en-US"><FederatedSignInOptions /></TestKit>);
    fireEvent.click(screen.getByRole('button', { name: 'Continue with Facebook' }));
    expect((await screen.findByRole('alert')).textContent).toBe('Something went wrong. Please try again.');
    fireEvent.click(screen.getByRole('button', { name: 'Continue with Facebook' }));
    await vi.waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
  });

  it('keeps only the hint inside a wallet browser, where social sign-in is off', () => {
    render(<TestKit locale="en-US" socialSignIn={false}><FederatedSignInOptions /></TestKit>);
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.getByText('Once you’re signed in, you can add a password to your account.')).toBeTruthy();
  });
});
