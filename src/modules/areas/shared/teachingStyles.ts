// The ONE teaching style list: the name a teacher ticks and we store, its group,
// and the other spellings that mean the same style. Read by the teacher form,
// the P3 sign-up step and the public Styles boxes.

type Style = { name: string; old?: readonly string[] };

const GROUPS: readonly { name: string; options: readonly Style[] }[] = [
  {
    name: 'Bachata',
    options: [
      { name: 'Bachata sensual', old: ['Sensual'] },
      { name: 'Dominican bachata', old: ['Traditional', 'Dominican', 'Tradicional', 'Bachata tradicional'] },
      { name: 'Moderna', old: ['Bachata moderna'] },
      { name: 'Fusion', old: ['Bachata fusion'] },
      { name: 'Urban' },
      { name: 'BachaZouk' },
      { name: 'Influence', old: ['Bachata influence'] },
      { name: 'ConRi' },
      { name: 'Bachatango' },
    ],
  },
  { name: 'Salsa', options: [{ name: 'Salsa' }] },
  { name: 'Other dances', options: [{ name: 'Kizomba' }, { name: 'Zouk', old: ['Brazilian Zouk', 'BrazilianZouk'] }] },
  { name: 'Class skills', options: [{ name: 'Footwork' }, { name: 'Musicality' }, { name: 'Body movement' }, { name: 'Ladies styling' }, { name: 'Men styling' }] },
];

/** The other name people use, shown in brackets on the tick. Never stored. */
export const ALSO_CALLED: Record<string, string> = {
  'Dominican bachata': 'Traditional',
};

const key = (v: string) => v.trim().toLowerCase();

/** Every spelling (any letter case) -> its listed name and group. */
const LISTED = new Map(
  GROUPS.flatMap((g) => g.options.flatMap((o) => [o.name, ...(o.old ?? [])].map((s) => [key(s), { name: o.name, group: g.name }] as const))),
);

/** Every offered name, in list order. */
export const STYLE_NAMES: readonly string[] = GROUPS.flatMap((g) => g.options.map((o) => o.name));

/** Older spellings of a listed style count as that style, once. Other names stay as typed. */
export function tidyStyles(value: readonly string[]): string[] {
  return [...new Set(value.map((v) => LISTED.get(key(v))?.name ?? v))];
}

/** A listed bachata style, in any spelling. */
export const isBachataStyle = (v: string): boolean => LISTED.get(key(v))?.group === 'Bachata';

/** The fixed groups, plus any stored name that is not on the list (kept, never dropped) under Other dances. */
export function styleGroups(value: readonly string[]): { name: string; options: string[] }[] {
  const extra = value.filter((v) => !STYLE_NAMES.includes(v));
  return GROUPS.map((g) => ({ name: g.name, options: [...g.options.map((o) => o.name), ...(g.name === 'Other dances' ? extra : [])] }));
}

/** Ticks to start with for a teacher who has saved no styles yet. Unknown dancer values are not guessed. */
export function stylesFromDancer(favourites: readonly string[]): string[] {
  const plain = favourites.map((f) => (/^salsa on ?[12]$/.test(key(f)) ? 'Salsa' : f));
  return tidyStyles(plain).filter((s) => STYLE_NAMES.includes(s));
}
