# @bmartins95/auth-kit

A brandable React auth flow: login, email login, sign-up with email confirmation, password reset, social redirect callback, and an app-bootstrap gate. Screens are router-agnostic and backend-agnostic. You plug in:

- an **auth adapter** (a Cognito/Amplify adapter ships with the kit),
- a **`navigate`** function mapping the kit's five routes onto your router,
- a **logo**, **legal links** and **brand colour tokens**,
- a **locale** (10 bundled) and optional string overrides.

Extracted from [Datum](https://github.com/bmartins95/crypto-assist) (`web/src/auth/`), which is the reference consumer.

## Install

The package is private and published to GitHub Packages.

1. Create a GitHub personal access token (classic) with the `read:packages` scope.
2. Add it to your user-level `~/.npmrc` (never to a committed file):
   ```
   //npm.pkg.github.com/:_authToken=<YOUR_TOKEN>
   ```
3. In the app, commit a project `.npmrc`:
   ```
   @bmartins95:registry=https://npm.pkg.github.com
   ```
4. `npm install @bmartins95/auth-kit` (plus `aws-amplify` if you use the Cognito adapter).

**CI (GitHub Actions):** in the package's settings on GitHub → *Manage Actions access*, add the consuming repository with the *Read* role. Then give the job `permissions: packages: read` and use `actions/setup-node` with `registry-url: https://npm.pkg.github.com`, `scope: "@bmartins95"` and `NODE_AUTH_TOKEN: ${{ secrets.GITHUB_TOKEN }}` on `npm ci`.

## Wiring

```tsx
import '@bmartins95/auth-kit/styles.css';
import { AuthKitProvider, type AuthRoute } from '@bmartins95/auth-kit';
import { createCognitoAdapter } from '@bmartins95/auth-kit/cognito';

export const authAdapter = createCognitoAdapter(); // call Amplify.configure(...) before first use

const PATHS: Record<AuthRoute, string> = {
  home: '/',
  login: '/login',
  'login-email': '/login/email',
  signup: '/signup',
  app: '/dashboard',
};

function AuthSetup({ children }: { children: React.ReactNode }) {
  const navigate = useNavigate(); // your router
  const goTo = useCallback((route: AuthRoute) => navigate(PATHS[route]), [navigate]);
  return (
    <AuthKitProvider
      adapter={authAdapter}
      navigate={goTo}
      appName="Acme"
      renderLogo={renderLogo}
      renderWordmark={renderWordmark} // optional
      legalLinks={{ terms: '/terms', privacy: '/privacy' }}
      locale="en-US"
      socialSignIn={!insideWalletBrowser} // optional, defaults to true
      supportEmail="support@acme.com" // optional
    >
      {children}
    </AuthKitProvider>
  );
}
```

- `appName` fills "Return to {app}" on `AuthCallback`, which appears after 8s in case the OAuth round-trip landed somewhere else (for example Safari instead of an installed iOS web app).
- `socialSignIn={false}` hides the Google/Facebook buttons, e.g. inside an embedded browser where the providers block sign-in.
- `supportEmail` is where a disabled account writes to be restored. When a Google/Facebook sign-in comes back for a disabled user, `AuthCallback` says the account is scheduled for deletion and, with this set, links the address and an "Email support" button (subject "Restore my {appName} account", in English for support). Password sign-in still shows the neutral "incorrect email or password", and a password reset looks the same as for an active account.

Keep `navigate`, `renderLogo`, `renderWordmark`, `legalLinks` and `strings` referentially stable (module constants or `useCallback`/`useMemo`), since the provider memoises on them.

Then route to the screens:

| Route | Component | Notes |
|---|---|---|
| `login` | `<LoginScreen intent={'signin' \| 'signup'} />` | `intent` decides whether the email button goes to `signup` or `login-email`. |
| `login-email` | `<EmailLoginScreen />` | Includes unconfirmed-account confirmation and forgot-password. |
| `signup` | `<SignupScreen />` | |
| OAuth redirect URL | `<AuthCallback />` | Navigates to `app` on success; shows the scheduled-for-deletion message for a disabled account. |
| `app` (authenticated shell) | `<AppBootstrapGate run={loadData} persistKey="myapp:entered">` | Full-screen loader/error with retry and sign-out; `useBootstrapStatus()` inside reports `pending`/`ready`/`error`. |

Route guards are router-specific, so they live in the app. Call `authAdapter.isAuthenticated()` in your router's guard.

### Logo

`renderLogo(size)` is called with 60 (cards), 76 (loaders) and 30 (the phone brand bar). Give the root element the class `auth-logo` to get the loader's pulse animation. `renderWordmark()` is optional and shows beside the logo in the phone brand bar.

### Phone layout

Below 820px the screens drop the card and become one full-height column:
- the login screen gets a brand bar (logo and wordmark) that goes home;
- the other screens get a 44px chevron back button;
- titles are left-aligned; buttons are 52px and inputs 48px with 16px text (so iOS doesn't zoom);
- the eye toggle is 44px and the password rules sit in two columns;
- code fields draw six boxes over one `autocomplete="one-time-code"` input, so the OS can autofill the code.

Desktop is unchanged. Set `--ak-font-display` to give the phone titles and code boxes a display font.

### Theme tokens

`styles.css` reads these custom properties, defaulting to a teal light/dark palette via `prefers-color-scheme`:

`--ak-accent` `--ak-accent-dim` `--ak-accent-strong` `--ak-border` `--ak-border-soft` `--ak-surface` `--ak-surface-2` `--ak-surface-hover` `--ak-text` `--ak-text-muted` `--ak-text-dim` `--ak-danger` `--ak-success` `--ak-warn` `--ak-warn-dim`, and optionally `--ak-font-display`

Override them on `:root` (the defaults have zero specificity), e.g. map them to your own theme variables:

```css
:root {
  --ak-accent: var(--my-accent);
  --ak-surface: var(--my-surface);
}
```

### Strings

Bundled locales: `pt-BR` `en-US` `es-ES` `fr-FR` `de-DE` `zh-CN` `ja-JP` `ar-SA` `hi-IN` `ru-RU`. Pass `strings={{ welcome: 'Welcome to Acme' }}` to override any key; `confirm_resend_wait` must keep the `{seconds}` placeholder, `callback_return_app` the `{app}` placeholder and `pending_deletion_restore` the `{email}` placeholder.

Keys: `back` `back_home` `bootstrap_error_message` `bootstrap_error_title` `bootstrap_exit` `bootstrap_msg1`–`bootstrap_msg4` `bootstrap_retry` `bootstrap_retrying` `bootstrap_title` `callback_message` `callback_return` `callback_return_app` `callback_stuck` `callback_title` `confirm_code_label` `confirm_resend` `confirm_resend_wait` `confirm_submit` `confirm_subtitle` `confirm_title` `create_account` `divider_or` `email` `error_code_invalid` `error_email_invalid` `error_email_linked_provider` `error_email_taken` `error_generic` `error_invalid_credentials` `error_network` `error_no_password_account` `error_password_change_failed` `error_password_leaked` `error_password_mismatch` `error_password_rejected` `error_password_short` `error_required_field` `error_too_many_attempts` `facebook` `failed` `federated_add_password_hint` `field_confirm_password` `field_email` `field_name` `field_password` `forgot_code_label` `forgot_new_password_label` `forgot_password` `forgot_submit_confirm` `forgot_submit_request` `forgot_subtitle` `forgot_success` `forgot_title` `google` `have_account` `leaked_signin_done_message` `leaked_signin_done_title` `leaked_signin_skip` `leaked_signin_submit` `leaked_signin_subtitle` `leaked_signin_title` `legal_and` `legal_prefix` `login_submit` `login_subtitle` `login_title` `no_account` `password_hide` `password_match` `password_mismatch` `password_rule_length` `password_rule_lowercase` `password_rule_number` `password_rule_special` `password_rule_uppercase` `password_show` `password_strength_fair` `password_strength_good` `password_strength_strong` `password_strength_weak` `pending_deletion_email_support` `pending_deletion_message` `pending_deletion_restore` `pending_deletion_title` `privacy_link` `signup_min_password` `signup_submit` `signup_subtitle` `signup_title` `subtitle` `terms_link` `welcome`

## Adapter contract

Implement `AuthAdapter` to use another backend:

| Method | Contract |
|---|---|
| `signIn(email, password)` | Resolve `'done'` when signed in, `'confirm-signup'` when the account exists but is unconfirmed. Reject with `AuthError('invalid-credentials')` for a wrong email or password, `AuthError('too-many-attempts')` when the backend is locking out or throttling, and `AuthError('network')` when it can't be reached; any other rejection shows a generic error, never "wrong password". |
| `signUp(name, email, password, locale)` | `locale` is the language the screen shows; the Cognito adapter sends it as `clientMetadata.locale`, so a Custom Message trigger can write the code email in that language. Reject with `new AuthError('email-taken' \| 'password-rejected' \| 'email-linked-provider')` for those cases; any other rejection shows a generic error. `email-linked-provider` also offers the Google/Facebook buttons and a hint that a password can be added after signing in. |
| `confirmSignUp(email, code)` / `resendSignUpCode(email, locale)` | `locale` as in `signUp`. |
| `resetPassword(email, locale)` / `confirmResetPassword(email, code, newPassword)` | `locale` as in `signUp`. `resetPassword` resolves for a disabled account (the Cognito adapter swallows `NotAuthorizedException: User is disabled.`), so the screen can't tell it from an active one. Both may reject with `AuthError('too-many-attempts')` or `AuthError('network')`. Reject `resetPassword` with `AuthError('no-password-account')` when the email has no password sign-in (the Cognito adapter maps `UserNotFoundException`, which is also what a Google/Facebook-only account gets); the screen then offers the Google/Facebook buttons. Reject `confirmResetPassword` with `AuthError('password-rejected')` for a policy failure; its other rejections read as a bad code. |
| `changePassword(oldPassword, newPassword)` | Called by the leaked-password step right after a sign-in, with the password just used. Reject with `AuthError('password-rejected')` for a policy failure (shown at the field), `AuthError('too-many-attempts')` or `AuthError('network')`; any other rejection says the password wasn't changed. |
| `signInWithRedirect(provider)` | `'Google' \| 'Facebook'`; expected to navigate the browser away. |
| `signOut()` | Resolve `'redirecting'` if the backend is hard-navigating (the kit then won't navigate), else `'done'`. |
| `isAuthenticated()` / `getAccessToken()` / `fetchUserAttributes()` | |
| `onRedirectResult(listener)` | Call `listener('success' \| 'failure' \| 'account-disabled')` when an OAuth redirect completes; `'account-disabled'` is a sign-in the backend refused because the user is disabled. Return an unsubscribe function. |

The client-side password policy (`evaluatePasswordRules`: 8+ characters with upper, lower, number and special) mirrors Cognito's default; keep your backend's policy compatible.

### Leaked passwords

Sign-up and the reset step refuse a password found in [Have I Been Pwned](https://haveibeenpwned.com/Passwords). After an email sign-in with such a password, the screen asks for a new one ("Not now" opens the app) on every sign-in until it changes. `isPasswordLeaked(password, timeoutMs = 3000)` is exported for an app's own password forms.

- Only the first 5 characters of the password's SHA-1 hash leave the browser, with `Add-Padding: true`.
- The app's CSP must allow `connect-src https://api.pwnedpasswords.com`. When the API is blocked, slow or down, the check lets the password through, so a missing CSP entry fails silently.
- Mention the check in the app's privacy policy.

## Setting up a second app

A walkthrough for a new Vite + React Router app backed by its own Cognito pool.

1. **Install:** follow *Install* above, then `npm i @bmartins95/auth-kit aws-amplify react-router`.
2. **Configure Amplify** in `main.tsx` with the new pool's `userPoolId`, `userPoolClientId` and an OAuth block whose `redirectSignIn` is `${origin}/auth/callback`.
3. **Adapter:** `export const authAdapter = createCognitoAdapter();` in `src/auth.ts`.
4. **Provider:** render the `AuthSetup` component from *Wiring* inside the router's root layout, using React Router's `useNavigate` and your own `PATHS`.
5. **Routes:**
   ```tsx
   { path: '/login', element: <LoginRoute /> },            // reads ?intent= and renders <LoginScreen intent={...} />
   { path: '/login/email', element: <EmailLoginScreen /> },
   { path: '/signup', element: <SignupScreen /> },
   { path: '/auth/callback', element: <AuthCallback /> },
   { path: '/dashboard', loader: requireAuth, element: <AppBootstrapGate run={loadDashboard} persistKey="acme:entered"><Dashboard /></AppBootstrapGate> },
   ```
   with `async function requireAuth() { if (!(await authAdapter.isAuthenticated())) throw redirect('/login'); return null; }`.
6. **Brand:** import `@bmartins95/auth-kit/styles.css`, set the `--ak-*` tokens on `:root`, pass your logo via `renderLogo`, and override product-specific copy (`welcome`, `subtitle`, `bootstrap_*`) through `strings`.
7. **API calls:** send `Authorization: Bearer ${await authAdapter.getAccessToken()}`.

No kit code changes are needed for any of these steps.

## Development

```
npm ci
npm test          # vitest
npm run coverage  # ≥90% enforced
npm run lint
npm run build     # dist/ (ESM + .d.ts + styles.css)
```

## Releasing

1. Bump `version` in `package.json` on a PR and merge it.
2. Tag the merge commit `v<version>` and push the tag; `publish.yml` checks the tag matches, runs the checks, and publishes.
