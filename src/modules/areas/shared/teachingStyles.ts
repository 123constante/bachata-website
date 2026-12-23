// Teaching style names (the same ones the organiser-side page offers) and the
// one mapping from the dancer's favourite styles onto them.

const GROUPS: readonly { name: string; options: readonly string[] }[] = [
  { name: 'Bachata', options: ['Bachata sensual', 'Dominican bachata', 'Moderna', 'Fusion', 'Urban', 'BachaZouk', 'Influence', 'ConRi', 'Bachatango'] },
  { name: 'Salsa', options: ['Salsa'] },
  { name: 'Other dances', options: ['Kizomba', 'Zouk'] },
  { name: 'Class skills', options: ['Footwork', 'Musicality', 'Body movement', 'Ladies styling', 'Men styling'] },
];

/** The other name people use, shown in brackets on the tick. Never stored. */
export const ALSO_CALLED: Record<string, string> = {
  'Dominican bachata': 'Traditional',
  BachaZouk: 'Zoukchata',
};

const SAME_STYLE: Record<string, string> = {
  traditional: 'Dominican bachata',
  sensual: 'Bachata sensual',
  'bachata sensual': 'Bachata sensual',
  'bachata fusion': 'Fusion',
  'bachata influence': 'Influence',
  'brazilian zouk': 'Zouk',
};

/** Older spellings of a listed style count as that style, once. Other names stay as typed. */
export function tidyStyles(value: readonly string[]): string[] {
  return [...new Set(value.map((v) => SAME_STYLE[v.trim().toLowerCase()] ?? v))];
}

/** The fixed groups, plus any stored name that is not on the list (kept, never dropped) under Other dances. */
export function styleGroups(value: readonly string[]): { name: string; options: string[] }[] {
  const known = new Set(GROUPS.flatMap((g) => g.options));
  const extra = value.filter((v) => !known.has(v));
  return GROUPS.map((g) => ({ name: g.name, options: g.name === 'Other dances' ? [...g.options, ...extra] : [...g.options] }));
}

const FROM_DANCER: Record<string, string> = {
  'bachata sensual': 'Bachata sensual',
  'bachata moderna': 'Moderna',
  'bachata tradicional': 'Dominican bachata',
  'bachata influence': 'Influence',
  'bachata fusion': 'Fusion',
  'salsa on1': 'Salsa',
  'salsa on2': 'Salsa',
  salsa: 'Salsa',
  kizomba: 'Kizomba',
  zouk: 'Zouk',
  footwork: 'Footwork',
  musicality: 'Musicality',
  'men styling': 'Men styling',
};

/** Ticks to start with for a teacher who has saved no styles yet. Unknown dancer values are not guessed. */
export function stylesFromDancer(favourites: readonly string[]): string[] {
  return [...new Set(favourites.map((f) => FROM_DANCER[f.trim().toLowerCase()]).filter((s): s is string => !!s))];
}
