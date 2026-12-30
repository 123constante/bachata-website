// MOCKUP ONLY. A made-up, unexpired signed-in organiser session, stored
// where the app's client looks for it (https://mockup.invalid).
// Imported first in main.tsx: the client reads the store when it is created.
import { onRpc } from './rpc';
const KEY = 'sb-mockup-auth-token';

// A finished dancer profile, so the site's "profile is missing" banner stays off every picture.
onRpc('_my_dancer_profile_id_v1', () => '00000000-0000-4000-8000-000000000003');
onRpc('profile_complete_v1', () => true);
const part = (v: unknown) => btoa(JSON.stringify(v)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');

export function seedSession(): void {
  const id = '00000000-0000-4000-8000-000000000002';
  const exp = Math.floor(Date.now() / 1000) + 10 * 365 * 24 * 3600;
  localStorage.setItem(KEY, JSON.stringify({
    access_token: [part({ alg: 'HS256', typ: 'JWT' }), part({ sub: id, role: 'authenticated', aud: 'authenticated', exp }), part('mockup')].join('.'),
    refresh_token: 'mockup', token_type: 'bearer', expires_in: exp - Math.floor(Date.now() / 1000), expires_at: exp,
    user: { id, aud: 'authenticated', role: 'authenticated', email: 'organiser@example.com', app_metadata: {}, user_metadata: {}, created_at: '2026-01-01T00:00:00Z' },
  }));
}

seedSession();
