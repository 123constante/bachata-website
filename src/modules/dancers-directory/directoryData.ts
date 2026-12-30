// What /dancers reads (get_dancers_directory_v1) and how it becomes the screen's props. A reply that is not the
// expected shape throws: the page then says it could not load, and never shows people the server did not list.
import { rpcLoose } from '@/integrations/supabase/rpcLoose';
import { optimizedImageUrl } from '@/lib/imageCdn';
import { cleanLanguages, cleanStyles } from './knownLists';
import type { Dancer, OtherDancer, Role } from './DancersScreen';

export type ListedDancer = {
  id: string; firstName: string; photo: string | null; cityId: string | null; cityName: string | null; cityActive: boolean;
  role: Role | null; styles: string[]; languages: string[]; joinedAt: string | null;
};
/** ids is null when signed out: the server sends numbers only. */
type Going = { count: number; ids: string[] | null };
export type Directory = { dancers: ListedDancer[]; tonight: Going; festival: (Going & { name: string }) | null };
export type CityRow = { id: string; name: string; slug: string };

const NEW_MS = 48 * 60 * 60 * 1000;
const PHOTO_PX = 160;
const ROLES: Record<string, Role> = { Leader: 'Lead', Follower: 'Follow', 'Lead and Follow': 'Both' };

type Loose = Record<string, unknown>;
const bad = (): never => { throw new Error('bad dancers reply'); };
const obj = (v: unknown): Loose => (v !== null && typeof v === 'object' && !Array.isArray(v) ? (v as Loose) : bad());
const text = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v.trim() : null);
const words = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);

const going = (v: unknown): Going => {
  const g = obj(v);
  if (typeof g.count !== 'number' || (g.ids !== null && !Array.isArray(g.ids))) bad();
  return { count: g.count as number, ids: g.ids === null ? null : words(g.ids) };
};

const parseDirectory = (data: unknown): Directory => {
  const d = obj(data);
  if (!Array.isArray(d.dancers)) bad();
  const dancers = (d.dancers as unknown[]).map((raw): ListedDancer => {
    const r = obj(raw);
    return {
      id: text(r.id) ?? bad(), firstName: text(r.first_name) ?? bad(), photo: text(r.avatar_url),
      cityId: text(r.city_id), cityName: text(r.city_name), cityActive: r.city_active === true,
      role: ROLES[text(r.dance_role) ?? ''] ?? null, styles: cleanStyles(words(r.favorite_styles)), languages: cleanLanguages(words(r.languages)),
      joinedAt: text(r.joined_at),
    };
  });
  if (d.plans === null) return { dancers, tonight: { count: 0, ids: null }, festival: null };
  const plans = obj(d.plans);
  const name = plans.festival === null ? null : text(obj(plans.festival).name);
  return { dancers, tonight: going(plans.tonight), festival: name ? { ...going(plans.festival), name } : null };
};

export const fetchDirectory = async (cityId: string | null): Promise<Directory> => {
  const { data, error } = await rpcLoose('get_dancers_directory_v1', cityId ? { p_city_id: cityId } : undefined);
  if (error) throw error;
  return parseDirectory(data);
};

/** The page's people: this city's by plan, role, style and language; everyone else under Other cities. */
export const directoryView = (d: Directory, cityId: string, cities: readonly CityRow[], now: number = Date.now()) => {
  const tonight = new Set(d.tonight.ids);
  const festival = new Set(d.festival?.ids);
  const photo = (x: ListedDancer) => (x.photo ? optimizedImageUrl(x.photo, PHOTO_PX) || null : null);
  const href = (x: ListedDancer) => `/dancers/${x.id}`;
  const inCity = (id: string) => d.dancers.filter((x) => x.cityId === id);
  return {
    dancers: inCity(cityId).map((x): Dancer => ({
      key: x.id, name: x.firstName, photo: photo(x), href: href(x), role: x.role, styles: x.styles, languages: x.languages,
      isNew: x.joinedAt !== null && now - Date.parse(x.joinedAt) <= NEW_MS, tonight: tonight.has(x.id), festival: festival.has(x.id),
    })),
    others: d.dancers.filter((x) => x.cityId !== cityId).map((x): OtherDancer => ({ key: x.id, name: x.firstName, photo: photo(x), city: x.cityName ?? '', href: href(x) })),
    // Only a switched-on city somebody is listed in can be picked. Biggest first.
    cities: cities
      .map((c) => ({ slug: c.slug, name: c.name, count: inCity(c.id).filter((x) => x.cityActive).length }))
      .filter((c) => c.count > 0)
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)),
    festival: d.festival?.name ?? null,
    counts: { tonight: d.tonight.count, festival: d.festival?.count ?? 0 },
  };
};
