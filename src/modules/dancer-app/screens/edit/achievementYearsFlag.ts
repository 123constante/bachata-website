/**
 * Switch for the year box beside each achievement on the dancer's own Edit screen (dancer fields S5c part 1).
 * OFF = the Edit screen exactly as before (achievement chips, the legacy `achievements` key).
 * VITE_ENABLE_DANCER_ACHIEVEMENT_YEARS=true turns it on. Same pattern as public-page/dancerPageFieldsFlag.ts.
 */
export const achievementYearsFlag = {
  on: import.meta.env.VITE_ENABLE_DANCER_ACHIEVEMENT_YEARS === 'true',
};
