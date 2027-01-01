// Paths of the person areas (people arc, pinned interface 5). One source for links, routes and sign-in landing.
export const AREA_PATHS = {
  areas: '/account/areas',
  teacher: '/account/t',
  dj: '/account/dj',
} as const;

export type AreaKey = keyof typeof AREA_PATHS;

const ROLE_AREA_RE = /^\/account\/(?:(?:t|dj)(?:\/(?:details|classes|share))?|areas)\/?$/i;

/** Your areas and the teacher and DJ home, details, My classes and Share my page screens, which draw their own bar. Not /account/t/lessons. */
export const isRoleAreaPath = (pathname: string): boolean => ROLE_AREA_RE.test(pathname);
