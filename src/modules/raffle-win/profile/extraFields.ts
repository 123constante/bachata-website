// Raffle winner journey: the 4 optional profile questions asked AFTER the lock, before the QR.
// Pure logic, no React, no network. Kept out of profileFields.ts on purpose: these are never
// "missing" for the lock, so they must not reach missingProfileFields / the server refusal list.
// ISOLATION: copied from dancer-app (modelV3 / constants), not imported (scripts/dancer-area-isolation-allowlist.json).

export type ExtraField = 'dance_started_year' | 'favorite_styles' | 'looking_for_partner' | 'bio';

export const EXTRA_ORDER: readonly ExtraField[] = ['dance_started_year', 'favorite_styles', 'looking_for_partner', 'bio'];

export const BIO_MAX = 1200;

export const YEAR_BANDS: ReadonlyArray<{ id: string; label: string; back: number }> = [
  { id: 'under-1', label: 'Under 1 year', back: 0 },
  { id: 'one-two', label: '1 to 2 years', back: 2 },
  { id: 'three-five', label: '3 to 5 years', back: 5 },
  { id: 'six-ten', label: '6 to 10 years', back: 10 },
  { id: 'over-10', label: 'Over 10 years', back: 16 },
];

export const STYLE_OPTIONS: readonly string[] = [
  'Bachata Sensual', 'Bachata Moderna', 'Bachata Tradicional', 'Salsa On1', 'Salsa On2', 'Kizomba', 'Zouk',
];

export const yearForBand = (id: string, now: number = new Date().getFullYear()): number | null => {
  const b = YEAR_BANDS.find((x) => x.id === id);
  return b ? now - b.back : null;
};

export const bandForYear = (year: unknown, now: number = new Date().getFullYear()): string | null => {
  if (typeof year !== 'number' || !Number.isFinite(year)) return null;
  const age = Math.max(0, now - year);
  if (age < 1) return 'under-1';
  if (age <= 2) return 'one-two';
  if (age <= 5) return 'three-five';
  if (age <= 10) return 'six-ten';
  return 'over-10';
};

export type ExtraValues = { band: string; styles: string[]; partner: '' | 'yes' | 'no'; bio: string };
export const EMPTY_EXTRAS: ExtraValues = { band: '', styles: [], partner: '', bio: '' };

/**
 * Which extras the profile already answers, plus the values to pre-fill.
 * Partner: the profile read returns looking_for_partner as COALESCE(..., false), so "No" looks like
 * "never answered": partner counts as answered only when true.
 */
export function extrasFrom(row: Record<string, unknown> | null | undefined): { missing: ExtraField[]; values: ExtraValues } {
  const r = row ?? {};
  const band = bandForYear(r.dance_started_year);
  const styles = Array.isArray(r.favorite_styles) ? (r.favorite_styles as unknown[]).filter((x): x is string => typeof x === 'string') : [];
  const partner = r.looking_for_partner === true;
  const bio = typeof r.bio === 'string' ? r.bio : '';
  const missing = EXTRA_ORDER.filter((f) => {
    if (f === 'dance_started_year') return band === null;
    if (f === 'favorite_styles') return styles.length === 0;
    if (f === 'looking_for_partner') return !partner;
    return bio.trim() === '';
  });
  return { missing, values: { band: band ?? '', styles, partner: partner ? 'yes' : '', bio } };
}

export const canContinueExtra = (f: ExtraField, v: ExtraValues): boolean => {
  if (f === 'dance_started_year') return v.band !== '';
  if (f === 'favorite_styles') return v.styles.length > 0;
  if (f === 'looking_for_partner') return v.partner !== '';
  return v.bio.trim() !== '' && v.bio.length <= BIO_MAX;
};

/** The save payload for one extra: only that field. */
export function payloadFor(f: ExtraField, v: ExtraValues, now: number = new Date().getFullYear()): Record<string, unknown> {
  if (f === 'dance_started_year') return { dance_started_year: yearForBand(v.band, now) };
  if (f === 'favorite_styles') return { favorite_styles: v.styles };
  if (f === 'looking_for_partner') return { looking_for_partner: v.partner === 'yes' };
  return { bio: v.bio.trim() };
}
