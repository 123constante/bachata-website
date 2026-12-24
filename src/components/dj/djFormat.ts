// DJ page formatting. Plain module, so the component files keep exporting components only.

// --- date helpers -------------------------------------------
// Times are stored naive ("local-as-UTC"); display exactly as stored,
// never Intl-convert. So parse the Y-M-D directly from the string.
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function parseDateParts(iso: string | null): { day: string; mon: string } | null {
  if (!iso) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!m) return null;
  const monIdx = Math.max(0, Math.min(11, parseInt(m[2], 10) - 1));
  const day = m[3];
  return { day, mon: MONTHS[monIdx] };
}

const IG_BARE = /^@?([A-Za-z0-9._]{1,30})$/;

/** An Instagram field as a link: a bare handle ("@djnadia") is a profile on instagram.com, else as normalizeUrl. */
export const instagramUrl = (raw: string | null | undefined): string | null => {
  const h = IG_BARE.exec(raw?.trim() ?? '');
  return h ? `https://instagram.com/${h[1]}` : normalizeUrl(raw);
};

// Schemes written without "//": with https:// in front they would still parse as a web address.
const OTHER_SCHEME = /^(javascript|data|vbscript|mailto|tel|file):/i;

/** A bare domain gets https:// (as the contact panel has always done); blank or not a web link = null. */
export const normalizeUrl = (raw: string | null | undefined) => {
  const t = raw?.trim();
  if (!t || OTHER_SCHEME.test(t)) return null;
  const href = /^[a-z][a-z0-9+.-]*:\/\//i.test(t) ? t : `https://${t}`;
  try {
    const { protocol } = new URL(href);
    return protocol === 'http:' || protocol === 'https:' ? href : null;
  } catch {
    return null;
  }
};
