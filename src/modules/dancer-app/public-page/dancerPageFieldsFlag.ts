/**
 * Switch for the public dancer page that shows every saved public field in the light "M1" list look.
 * OFF = the teal page exactly as before. VITE_ENABLE_DANCER_PAGE_FIELDS=true turns it on.
 * Lives here (not in src/lib/featureFlags.ts) so the dancer-area isolation check stays clean.
 */
export const dancerPageFieldsFlag = {
  on: import.meta.env.VITE_ENABLE_DANCER_PAGE_FIELDS === 'true',
};
