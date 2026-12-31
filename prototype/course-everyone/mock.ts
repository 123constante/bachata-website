// MOCKUP ONLY. No server: every call answers empty. A case with signed:true also gets a made-up session so the real header
// shows the signed-in icon. Imported first: the client reads the store when it is created.
import cases from './cases.json';

const c = cases.find((x) => x.k === decodeURIComponent(location.hash.slice(1)));
const KEY = 'sb-mockup-auth-token';
localStorage.removeItem(KEY);
if (c && 'f' in c && (c.f as { signed?: boolean }).signed) {
  const part = (v: unknown) => btoa(JSON.stringify(v)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
  const id = '00000000-0000-4000-8000-000000000002';
  const exp = Math.floor(Date.now() / 1000) + 3600 * 24;
  localStorage.setItem(KEY, JSON.stringify({
    access_token: [part({ alg: 'HS256', typ: 'JWT' }), part({ sub: id, role: 'authenticated', exp }), part('mockup')].join('.'),
    refresh_token: 'mockup', token_type: 'bearer', expires_in: 3600 * 24, expires_at: exp,
    user: { id, aud: 'authenticated', role: 'authenticated', email: 'maria@example.com', app_metadata: {}, user_metadata: {}, created_at: '2026-01-01T00:00:00Z' },
  }));
}
const real = window.fetch.bind(window);
window.fetch = async (input, init) => (String(input instanceof Request ? input.url : input).includes('mockup.invalid')
  ? new Response(String(input).includes('/rpc/') ? 'null' : '[]', { headers: { 'content-type': 'application/json' } })
  : real(input, init));

// Left out of app.html (aliased here by build.mjs): the live routes, and the signed-in reminders that read the server.
export const AnimatedRoutes = () => null;
export default function Nothing() { return null; }
