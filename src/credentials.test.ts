import { describe, it, expect, vi, afterEach } from 'vitest';
import { storePasswordCredential } from './credentials';

class FakePasswordCredential {
  constructor(readonly data: { id: string; password: string }) {}
}

function installCredentialsApi(store: (credential: unknown) => Promise<unknown>) {
  Object.defineProperty(navigator, 'credentials', { value: { store }, configurable: true });
  // jsdom has no Credential Management API; a structural stand-in is all the helper touches.
  window.PasswordCredential = FakePasswordCredential as unknown as NonNullable<Window['PasswordCredential']>;
}

describe('storePasswordCredential', () => {
  afterEach(() => {
    Reflect.deleteProperty(navigator, 'credentials');
    window.PasswordCredential = undefined;
  });

  it('offers the credential to the browser after a successful auth operation', async () => {
    const store = vi.fn(async () => undefined);
    installCredentialsApi(store);
    await storePasswordCredential('user@example.com', 'Secret1!');
    expect(store).toHaveBeenCalledWith(expect.objectContaining({ data: { id: 'user@example.com', password: 'Secret1!' } }));
  });

  it('does nothing when the browser lacks the Credential Management API', async () => {
    await expect(storePasswordCredential('user@example.com', 'Secret1!')).resolves.toBeUndefined();
  });

  it('does nothing for an empty email or password', async () => {
    const store = vi.fn(async () => undefined);
    installCredentialsApi(store);
    await storePasswordCredential('', 'Secret1!');
    await storePasswordCredential('user@example.com', '');
    expect(store).not.toHaveBeenCalled();
  });

  it('never surfaces a browser store failure to the caller', async () => {
    installCredentialsApi(vi.fn(async () => { throw new Error('denied'); }));
    await expect(storePasswordCredential('user@example.com', 'Secret1!')).resolves.toBeUndefined();
  });
});
