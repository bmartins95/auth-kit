import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { AuthKitProvider, useAuthKit } from './AuthKitProvider';
import { AUTH_STRINGS, type AuthLocale } from './strings';
import { adapter, navigateMock } from './test/kit';

function Readout() {
  const { t } = useAuthKit();
  return <p>{t.login_title}|{t.back}</p>;
}

function renderWith(locale: AuthLocale, strings?: { back?: string }) {
  render(
    <AuthKitProvider
      adapter={adapter}
      navigate={navigateMock}
      appName="Datum"
      renderLogo={() => null}
      legalLinks={{ terms: '/t', privacy: '/p' }}
      locale={locale}
      strings={strings}
    >
      <Readout />
    </AuthKitProvider>
  );
}

describe('AuthKitProvider', () => {
  it('serves the bundled strings for the selected locale', () => {
    renderWith('en-US');
    expect(screen.getByText(`${AUTH_STRINGS['en-US'].login_title}|${AUTH_STRINGS['en-US'].back}`)).toBeInTheDocument();
  });

  it('lets an app override individual strings while keeping the rest of the locale', () => {
    renderWith('pt-BR', { back: 'Retornar' });
    expect(screen.getByText(`${AUTH_STRINGS['pt-BR'].login_title}|Retornar`)).toBeInTheDocument();
  });

  it('throws a descriptive error when a kit component renders outside the provider', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => render(<Readout />)).toThrow('useAuthKit must be used inside <AuthKitProvider>.');
  });

  it('bundles every string key for every locale', () => {
    const keys = Object.keys(AUTH_STRINGS['en-US']).sort();
    for (const strings of Object.values(AUTH_STRINGS)) {
      expect(Object.keys(strings).sort()).toEqual(keys);
      expect(Object.values(strings).every(v => v.trim() !== '')).toBe(true);
    }
  });
});
