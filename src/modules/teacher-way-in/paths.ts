// Addresses and cache keys of the teacher way in: small, so the pages that only link to it stay light.
export const TEACH_PATH = '/teach';
export const teachYouHref = (profileId: string): string => `${TEACH_PATH}?${new URLSearchParams({ step: 'you', id: profileId })}`;
export const teacherPageHref = (profileId: string): string => `/teachers/${profileId}`;
/** The same key as the public page, so it opens on what was just saved. */
export const teacherPageKey = (id: string) => ['teacher-profile', id] as const;
export const teachPageStateKey = (profileId: string, userId?: string) => ['teacher-page-state', profileId, userId ?? null] as const;
