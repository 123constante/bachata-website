// Teaching style names (the same ones the organiser-side page offers) and the
// one mapping from the dancer's favourite styles onto them.

const GROUPS: readonly { name: string; options: readonly string[] }[] = [
  { name: 'Bachata', options: ['Bachata sensual', 'Dominican bachata', 'Traditional', 'Moderna', 'Fusion', 'Urban'] },
  { name: 'Salsa', options: ['Salsa'] },
  { name: 'Other dances', options: ['Kizomba', 'Zouk'] },
  { name: 'Skills', options: ['Footwork', 'Musicality', 'Body movement', 'Ladies styling', 'Men styling'] },
];

/** The fixed groups, plus any stored name that is not on the list (kept, never dropped) under Other dances. */
export function styleGroups(value: readonly string[]): { name: string; options: string[] }[] {
  const known = new Set(GROUPS.flatMap((g) => g.options));
  const extra = value.filter((v) => !known.has(v));
  return GROUPS.map((g) => ({ name: g.name, options: g.name === 'Other dances' ? [...g.options, ...extra] : [...g.options] }));
}

const FROM_DANCER: Record<string, string> = {
  'bachata sensual': 'Bachata sensual',
  'bachata moderna': 'Moderna',
  'bachata tradicional': 'Traditional',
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
