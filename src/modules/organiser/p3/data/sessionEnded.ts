/**
 * The one "your sign-in ended" check (Delete, Resend, promo codes). Signed out = Postgres 42501 (anon has no
 * EXECUTE: "permission denied for function"), PostgREST PGRST301 / "JWT expired", or the not-signed-in wording.
 * A command's own refusal "permission_denied: ..." (a signed-in non-owner) is NOT signed out, even with code
 * 42501, except "permission_denied: authentication_required".
 */
export function isSessionEndedError(e: unknown): boolean {
  if (!e || typeof e !== 'object') return false;
  const { code, message } = e as { code?: unknown; message?: unknown };
  const m = typeof message === 'string' ? message.trim() : '';
  if (/^(permission_denied: )?authentication_required/.test(m)) return true;
  if (/^permission_denied:/.test(m)) return false;
  return code === '42501' || code === 'PGRST301' || /jwt expired/i.test(m) || /not signed in|^not_signed_in\b/i.test(m);
}
