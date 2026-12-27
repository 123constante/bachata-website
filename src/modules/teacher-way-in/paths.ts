// Addresses and cache keys of the teacher way in: small, so the pages that only link to it stay light.
export const TEACH_PATH = '/teach';
export const teachYouHref = (profileId: string): string => `${TEACH_PATH}?${new URLSearchParams({ step: 'you', id: profileId })}`;
/** The public page: what is shared, and what "See my page" opens. */
export const teacherPageHref = (profileId: string): string => `/teachers/${profileId}`;
export const teachPageStateKey = (profileId: string, userId?: string) => ['teacher-page-state', profileId, userId ?? null] as const;
