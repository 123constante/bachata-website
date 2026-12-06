// Organiser analytics W1 -- capture `?ref=<code>` from the landing URL and hold
// it for the session so the two tracking writers can send it as `p_ref_code`.
//
// Contract (admin repo docs/organiser-analytics.md): the database stores a code
// only if it matches ^[a-z0-9]{6,12}$ exactly; anything else is stored untagged.
// So the client lower-cases, shape-checks, and sends nothing when absent or
// malformed. The code travels as `p_ref_code`, never inside `source`.

const REF_CODE_RE = /^[a-z0-9]{6,12}$/;
const STORAGE_KEY = 'bc_ref_code';

export function normalise(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const code = raw.toLowerCase();
  return REF_CODE_RE.test(code) ? code : null;
}

function read(): string | null {
  try {
    return normalise(window.sessionStorage.getItem(STORAGE_KEY));
  } catch {
    return null;
  }
}

/** The query string (`?ref=<code>`, or '') that keeps a valid code on a redirect target; no other keys. */
export function refQueryForRedirect(search: string | URLSearchParams): string {
  let code: string | null = null;
  try {
    const sp = typeof search === 'string' ? new URLSearchParams(search) : search;
    code = normalise(sp.get('ref'));
  } catch {
    code = null;
  }
  return code ? `?ref=${code}` : '';
}

/** Redirect query for the subdomain hop: valid occurrenceId and ref only. */
export function subdomainRedirectQuery(occurrenceId: string | null, search: string | URLSearchParams): string {
  const out = new URLSearchParams();
  if (occurrenceId) out.set('occurrenceId', occurrenceId);
  const ref = refQueryForRedirect(search);
  if (ref) out.set('ref', ref.slice(5));
  const s = out.toString();
  return s ? `?${s}` : '';
}

/** Reads `ref` from a query string; a valid code replaces the held one. */
export function captureRefCode(search: string): string | null {
  let code: string | null = null;
  try {
    code = normalise(new URLSearchParams(search).get('ref'));
  } catch {
    code = null;
  }
  if (!code) return read();
  try {
    window.sessionStorage.setItem(STORAGE_KEY, code);
  } catch {
    /* private mode / blocked storage -- never throw */
  }
  return code;
}

/** The held code, or null. Safe to call anywhere (SSR, private mode). */
export function refCodeForTracking(): string | null {
  if (typeof window === 'undefined') return null;
  return read();
}
