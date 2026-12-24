import { buildSeoForRoute } from '@/lib/seo';
import type { TeachersCityCopy } from './teachersCity';

/** The list's head, for the client page and the server route: one copy. */
export function teachersListSeo(seo: TeachersCityCopy['seo']) {
  return {
    ...buildSeoForRoute('teachers', seo),
    description: `See who teaches bachata in ${seo.cityDisplay}, and pick yours.`,
  };
}
