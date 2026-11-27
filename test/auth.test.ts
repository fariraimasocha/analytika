import { Hono } from 'hono';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { googleStart, googleCallback, siteOwnerActive, userFromSubject } from '../src/worker/auth';
import type { AppEnv, Env, Site } from '../src/worker/env';
import { pkceChallenge } from '../src/worker/lib/crypto';

const account = { id: 'user-1', email: 'person@example.com', name: 'Person', avatar: null, plan_status: 'inactive', plan_until: null, plan: null };
const env = {
  GOOGLE_CLIENT_ID: 'test-client', GOOGLE_CLIENT_SECRET: 'test-secret', SESSION_SECRET: 'test-session-secret',
  DB: { prepare: vi.fn(() => ({ bind: vi.fn().mockReturnThis(), first: vi.fn(async () => account) })), batch: vi.fn(async () => []) },
} as unknown as Env;
const app = new Hono<AppEnv>();
app.get('/api/auth/google', googleStart);
app.get('/api/auth/google/callback', googleCallback);
afterEach(() => vi.unstubAllGlobals());

async function start() {
  const response = await app.request('https://analytics.example/api/auth/google', {}, env);
  const url = new URL(response.headers.get('location')!);
  const cookies = response.headers.get('set-cookie')!;
  const state = cookies.match(/ml_oauth=([^;]+)/)![1];
  const verifier = cookies.match(/ml_google_pkce=([^;]+)/)![1];
  return { response, url, state, verifier, cookie: `ml_oauth=${state}; ml_google_pkce=${verifier}` };
}

describe('Google sign-in', () => {
  it('uses state and PKCE, with a secure, HTTP-only temporary cookie', async () => {
    const { response, url, state, verifier } = await start();
    expect(response.status).toBe(302);
    expect(url.origin).toBe('https://accounts.google.com');
    expect(url.searchParams.get('state')).toBe(state);
    expect(url.searchParams.get('code_challenge')).toBe(await pkceChallenge(verifier));
    expect(url.searchParams.get('code_challenge_method')).toBe('S256');
    expect(url.searchParams.get('redirect_uri')).toBe('https://analytics.example/api/auth/google/callback');
    expect(response.headers.get('set-cookie')).toMatch(/HttpOnly/);
    expect(response.headers.get('set-cookie')).toMatch(/Secure/);
    expect(response.headers.get('location')).not.toContain('test-secret');
  });
  it('rejects forged callbacks before contacting Google', async () => {
    const fetch = vi.fn(); vi.stubGlobal('fetch', fetch);
    const response = await app.request('https://analytics.example/api/auth/google/callback?state=forged&code=bad', {}, env);
    expect(response.headers.get('location')).toContain('login_error=');
    expect(fetch).not.toHaveBeenCalled();
  });
  it('signs in a verified Google account and redirects home without checkout', async () => {
    const { state, verifier, cookie } = await start();
    const payload = { iss: 'https://accounts.google.com', aud: 'test-client', sub: 'google-id', email: account.email, email_verified: true, exp: Date.now() / 1000 + 3600 };
    const fetch = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) => Response.json({ id_token: `header.${btoa(JSON.stringify(payload))}.signature` }));
    vi.stubGlobal('fetch', fetch);
    const response = await app.request(`https://analytics.example/api/auth/google/callback?state=${state}&code=valid`, { headers: { cookie } }, env);
    expect(response.headers.get('location')).toBe('/');
    expect(response.headers.get('set-cookie')).toContain('__Host-oa_session=');
    expect(String(fetch.mock.calls[0]?.[1]?.body)).toContain(`code_verifier=${verifier}`);
  });
  it.each([{ email_verified: false }, { exp: 1 }, { aud: 'another-client' }])('rejects invalid Google identity claims: %s', async (invalid) => {
    const { state, cookie } = await start();
    const payload = { iss: 'https://accounts.google.com', aud: 'test-client', sub: 'google-id', email: account.email, email_verified: true, exp: Date.now() / 1000 + 3600, ...invalid };
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ id_token: `header.${btoa(JSON.stringify(payload))}.signature` })));
    const response = await app.request(`https://analytics.example/api/auth/google/callback?state=${state}&code=valid`, { headers: { cookie } }, env);
    expect(response.headers.get('location')).toContain('login_error=');
    expect(response.headers.get('set-cookie')).not.toContain('oa_session=');
  });
  it('shows a recoverable error if Google is unavailable', async () => {
    const { state, cookie } = await start();
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('Network unavailable'); }));
    const response = await app.request(`https://analytics.example/api/auth/google/callback?state=${state}&code=valid`, { headers: { cookie } }, env);
    expect(response.status).toBe(302);
    expect(response.headers.get('location')).toContain('login_error=');
  });
});

describe('access without payments', () => {
  it('gives an unpaid Google account access when billing is disabled', async () => {
    expect((await userFromSubject(env, 'u:user-1'))?.paid).toBe(true);
    expect(siteOwnerActive(env, { owner_id: account.id, owner_plan_status: 'inactive' } as unknown as Site)).toBe(true);
  });
  it('only enforces a paid plan if billing is explicitly enabled', async () => {
    const paidEnv = { ...env, BILLING_ENABLED: 'true' };
    expect((await userFromSubject(paidEnv, 'u:user-1'))?.paid).toBe(false);
    expect(siteOwnerActive(paidEnv, { owner_id: account.id, owner_plan_status: 'inactive' } as unknown as Site)).toBe(false);
  });
});
