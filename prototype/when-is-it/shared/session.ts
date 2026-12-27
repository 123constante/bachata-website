// MOCKUP ONLY. A made-up, unexpired sign-in for the organiser home and My events cases (hash home-* / events-*),
// stored where the app's client looks for it (https://mockup.invalid). Every other case stays signed out.
// Imported first in main.tsx: the client reads the store when it is created.
const KEY = 'sb-mockup-auth-token';
const part = (v: unknown) => btoa(JSON.stringify(v)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');

export function seedSession(): void {
  if (!/^#(home|events)-/.test(location.hash)) { localStorage.removeItem(KEY); return; }
  const id = '00000000-0000-4000-8000-000000000001';
  const exp = Math.floor(Date.now() / 1000) + 10 * 365 * 24 * 3600;
  localStorage.setItem(KEY, JSON.stringify({
    access_token: [part({ alg: 'HS256', typ: 'JWT' }), part({ sub: id, role: 'authenticated', aud: 'authenticated', exp }), part('mockup')].join('.'),
    refresh_token: 'mockup', token_type: 'bearer', expires_in: exp - Math.floor(Date.now() / 1000), expires_at: exp,
    user: { id, aud: 'authenticated', role: 'authenticated', email: 'organiser@example.com', app_metadata: {}, user_metadata: {}, created_at: '2026-01-01T00:00:00Z' },
  }));
}

seedSession();
