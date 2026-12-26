// Stock example faces (randomuser.me placeholders). Live wall = public teacher and DJ photos.
const all = import.meta.glob('./faces/*.jpg', { eager: true, query: '?inline', import: 'default' }) as Record<string, string>;
export const FACES = Object.values(all);
