import { createHash } from 'node:crypto';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { isPasswordLeaked } from './leakedPassword';

function hashParts(password: string) {
  const hash = createHash('sha1').update(password).digest('hex').toUpperCase();
  return { prefix: hash.slice(0, 5), suffix: hash.slice(5) };
}

function respond(body: string, init: ResponseInit = { status: 200 }) {
  const fetchMock = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(async () => new Response(body, init));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

// Each test uses its own password, because the last definite answer is cached per hash.
describe('isPasswordLeaked', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('sends only the first 5 characters of the hash, asking for padding', async () => {
    const { prefix, suffix } = hashParts('password');
    const fetchMock = respond(`${suffix}:10\r\n`);
    await isPasswordLeaked('password');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`https://api.pwnedpasswords.com/range/${prefix}`);
    expect(url).not.toContain(suffix);
    expect(init.headers).toEqual({ 'Add-Padding': 'true' });
    expect(init.signal).toBeInstanceOf(AbortSignal);
  });

  it('is true when the suffix appears with a count', async () => {
    const { suffix } = hashParts('Password1!');
    respond(`0018A45C4D1DEF81644B54AB7F969B88D65:1\r\n${suffix}:3861493\r\n`);
    expect(await isPasswordLeaked('Password1!')).toBe(true);
  });

  it('is false when the suffix is absent', async () => {
    respond('0018A45C4D1DEF81644B54AB7F969B88D65:1\r\n');
    expect(await isPasswordLeaked('Unseen-Pass-41!')).toBe(false);
  });

  it('ignores a padding row for the same suffix', async () => {
    const { suffix } = hashParts('Padded-Pass-42!');
    respond(`${suffix}:0\r\n`);
    expect(await isPasswordLeaked('Padded-Pass-42!')).toBe(false);
  });

  it('answers a repeat check of the same password without a new request', async () => {
    const { suffix } = hashParts('Repeat-Pass-43!');
    const fetchMock = respond(`${suffix}:2\r\n`);
    expect(await isPasswordLeaked('Repeat-Pass-43!')).toBe(true);
    expect(await isPasswordLeaked('Repeat-Pass-43!')).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('lets the password through when the API answers an error, and asks again next time', async () => {
    const fetchMock = respond('', { status: 503 });
    expect(await isPasswordLeaked('Error-Pass-44!')).toBe(false);
    expect(await isPasswordLeaked('Error-Pass-44!')).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('lets the password through when the API is unreachable or times out', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => {
      throw new DOMException('The operation timed out.', 'TimeoutError');
    }));
    expect(await isPasswordLeaked('Timeout-Pass-45!')).toBe(false);
  });

  it('waits 3 seconds by default, or the timeout the caller passes', async () => {
    const timeout = vi.spyOn(AbortSignal, 'timeout');
    respond('');
    await isPasswordLeaked('Default-Wait-46!');
    await isPasswordLeaked('Short-Wait-47!', 2000);
    expect(timeout.mock.calls).toEqual([[3000], [2000]]);
  });
});
