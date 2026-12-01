import type { CSSProperties } from 'react';

/** Venue-add-top switch (VITE_ENABLE_VENUE_ADD_TOP). Read live so tests can vi.stubEnv; the flags entry in featureFlags.ts is for release tooling. */
export const venueAddTopEnabled = (): boolean => import.meta.env.VITE_ENABLE_VENUE_ADD_TOP === 'true';

/** The words on the button: the typed text when nothing matches it, otherwise the plain add line; while a save is running, the wait line. */
export function addVenueLabel(term: string, hasMatches: boolean, saving: boolean): string {
  if (saving) return 'Saving your last venue\u2026';
  const t = term.trim();
  return t && !hasMatches ? `+ Add ${t}` : '+ Add a new venue';
}

// Explicit px: the site's html font-size is about 13.5px on phones. Inline because the p3 and v2 sheets use different CSS systems.
const STYLE: CSSProperties = {
  display: 'block', width: '100%', boxSizing: 'border-box', minHeight: 48, padding: '0 14px', background: '#fff',
  border: '2px solid #C2410C', color: '#C2410C', fontWeight: 700, fontSize: 15, borderRadius: 10, cursor: 'pointer',
};

/** The one add-a-venue button for both Where sheets. Never copy its words or style into a sheet. */
export function AddVenueButton({ term, hasMatches, saving, onClick, testId }: {
  term: string; hasMatches: boolean; saving: boolean; onClick: () => void; testId?: string;
}) {
  return (
    <button type="button" style={{ ...STYLE, ...(saving ? { opacity: 0.6, cursor: 'default' } : null) }} disabled={saving} onClick={onClick} data-testid={testId}>
      {addVenueLabel(term, hasMatches, saving)}
    </button>
  );
}
