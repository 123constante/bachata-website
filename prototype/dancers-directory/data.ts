// Made-up people only.
import type { Dancer, OtherDancer } from './DancersScreen';

const face = (letter: string, hue: number) =>
  `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200"><rect width="200" height="200" fill="hsl(${hue} 45% 38%)"/><circle cx="100" cy="82" r="38" fill="#fff" opacity=".85"/><path d="M30 200c6-52 38-70 70-70s64 18 70 70z" fill="#fff" opacity=".85"/></svg>`)}`;

const NAMES = ['Amara', 'Ben', 'Chloe', 'Dev', 'Elena', 'Farid', 'Grace', 'Hugo', 'Isla', 'Jonas', 'Keiko', 'Luca', 'Maria-Fernanda', 'Noah', 'Oksana', 'Priya', 'Quentin', 'Rosa', 'Sunil', 'Tamika', 'Uchenna', 'Vera', 'Wojciech', 'Yusuf'];
const ROLES = ['Follow', 'Lead', 'Follow', 'Both'] as const;
const STYLES = [['Sensual'], ['Dominican'], ['Sensual', 'Traditional'], ['Moderna'], []];
const LANGS = [['English'], ['English', 'Spanish'], ['English', 'Polish'], [], ['English', 'French']];

export const DANCERS: Dancer[] = NAMES.map((name, i) => ({
  key: `d${i}`, name, photo: face(name[0], (i * 47) % 360), href: `/dancers/d${i}`,
  role: ROLES[i % 4], styles: STYLES[i % 5], languages: LANGS[i % 5],
  isNew: i < 7, tonight: i === 2 || i === 9, festival: [0, 3, 5, 8, 13].includes(i),
}));

export const OTHERS: OtherDancer[] = [['Ana', 'Manchester'], ['Bruno', 'Bristol'], ['Carmen', 'Leeds'], ['Diego', 'Birmingham'], ['Emi', 'Brighton'], ['Finn', 'Cardiff']]
  .map(([name, city], i) => ({ key: `o${i}`, name, city, photo: face(name[0], 200 + i * 23), href: `/dancers/o${i}` }));

export const CITIES = ['London', 'Manchester', 'Bristol', 'Leeds', 'Birmingham', 'Brighton', 'Cardiff'].map((name) => ({ slug: name.toLowerCase(), name }));

export const CARDS = [
  { id: 'teachers', title: 'Teachers', href: '/teachers' },
  { id: 'djs', title: 'DJs', href: '/djs' },
  { id: 'organisers', title: 'Organisers', href: '/organisers' },
];
