// Paths of the person areas (people arc, pinned interface 5). One source for links, routes and sign-in landing.
export const AREA_PATHS = {
  areas: '/account/areas',
  teacher: '/account/t',
  dj: '/account/dj',
} as const;

export type AreaKey = keyof typeof AREA_PATHS;

/** The one-row screens of Edit details (/account/t/details/<row>), teacher and DJ. */
export const TEACHER_DETAIL_ROWS = ['photo', 'city', 'whatsapp', 'styles', 'years', 'lessons', 'who', 'area', 'ask', 'bio', 'dance', 'instagram', 'website', 'surname'] as const;
export const DJ_DETAIL_ROWS = ['photo', 'city', 'whatsapp', 'dj-name', 'music', 'soundcloud', 'mixcloud', 'pricing', 'bio', 'instagram', 'website', 'surname'] as const;
export type DetailRow = (typeof TEACHER_DETAIL_ROWS)[number] | (typeof DJ_DETAIL_ROWS)[number];

const ROLE_AREA_RE = new RegExp(
  `^/account/(?:t(?:/details(?:/(?:${TEACHER_DETAIL_ROWS.join('|')}))?|/classes|/share)?|dj(?:/details(?:/(?:${DJ_DETAIL_ROWS.join('|')}))?|/classes|/share)?|areas)/?$`, 'i',
);

/** Your areas and the teacher and DJ home, details, one-row, My classes and Share my page screens, which draw their own bar. Not /account/t/lessons. Not /account/t/lessons. */
export const isRoleAreaPath = (pathname: string): boolean => ROLE_AREA_RE.test(pathname);
