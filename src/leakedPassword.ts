const RANGE_URL = 'https://api.pwnedpasswords.com/range/';
const DEFAULT_TIMEOUT_MS = 3000;

let lastResult: { hash: string; leaked: boolean } | null = null;

async function sha1Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('').toUpperCase();
}

// Have I Been Pwned's range API: only the hash's first 5 characters leave the browser.
// Padding rows (count 0) hide how many real matches the prefix has.
export async function isPasswordLeaked(password: string, timeoutMs = DEFAULT_TIMEOUT_MS): Promise<boolean> {
  try {
    const hash = await sha1Hex(password);
    // Both hashes come from passwords this browser's user typed, so the comparison reveals nothing to anyone else.
    // eslint-disable-next-line security/detect-possible-timing-attacks
    if (lastResult?.hash === hash) return lastResult.leaked;
    const res = await fetch(`${RANGE_URL}${hash.slice(0, 5)}`, {
      headers: { 'Add-Padding': 'true' },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) return false;
    const suffix = hash.slice(5);
    const leaked = (await res.text()).split('\n').some(line => {
      const [candidate, count] = line.trim().split(':');
      return candidate === suffix && Number(count) > 0;
    });
    lastResult = { hash, leaked };
    return leaked;
  } catch {
    // An unreachable check must never stop someone from choosing a password, so it lets this one through.
    return false;
  }
}
