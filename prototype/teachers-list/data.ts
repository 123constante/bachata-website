// MOCKUP ONLY: made-up people. The counts copy real life (most teachers have no style yet); no real names or photos.
import type { CityChoice, DirectoryCard, OtherTeacher, TeacherFace } from '@/modules/teachers-directory/TeachersScreen';

const SKIN = ['#f1c9a5', '#d9a066', '#b5754a', '#8d5a3b', '#e8b48a'];
const BACK = ['#7a3b69', '#1f6f78', '#8a5a14', '#35508c', '#7d2e2e', '#2f6b45'];
const face = (i: number) => `data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80"><rect width="80" height="80" fill="${BACK[i % 6]}"/><ellipse cx="40" cy="32" rx="19" ry="21" fill="#2a1d18"/><circle cx="40" cy="36" r="15" fill="${SKIN[i % 5]}"/><path d="M14 80c2-20 14-27 26-27s24 7 26 27z" fill="${BACK[(i + 3) % 6]}" stroke="#fff" stroke-opacity=".25"/></svg>`,
)}`;

export const STYLE_ORDER = ['Bachata sensual', 'Dominican bachata', 'Moderna', 'Fusion', 'Salsa', 'Bachata', 'Body movement', 'Cha cha cha', 'Footwork', 'Ladies styling', 'Men styling', 'Musicality'];

const WITH_STYLES: string[][] = [
  ['Salsa'],
  ['Bachata sensual', 'Dominican bachata', 'Moderna', 'Fusion', 'Salsa'],
  STYLE_ORDER.filter((s) => s !== 'Salsa' && s !== 'Bachata' && s !== 'Cha cha cha'),
  ['Salsa', 'Cha cha cha', 'Bachata', 'Ladies styling', 'Body movement'],
  ['Bachata sensual', 'Musicality'],
  ['Dominican bachata', 'Footwork'],
  ['Bachata'],
  ['Moderna', 'Fusion'],
  ['Bachata sensual', 'Body movement'],
];
const FIRST = ['Marisol', 'Teo', 'Ines', 'Rafa', 'Nadia', 'Kofi', 'Lucia', 'Dario', 'Priya', 'Mateus', 'Elena', 'Jonah', 'Camila', 'Sami', 'Vera', 'Andres', 'Mei'];
const LAST = ['Varela', 'Okafor', 'Lindqvist'];

export const TEACHERS: TeacherFace[] = Array.from({ length: 51 }, (_, i) => ({
  key: `t${i}`,
  name: i === 11 ? 'Alexandrina Konstantinopoulou' : i % 4 === 3 ? FIRST[i % 17] : `${FIRST[i % 17]} ${LAST[i % 3]}`,
  photo: i % 7 === 5 ? null : face(i),
  styles: WITH_STYLES[i] ?? [],
  href: `/teachers/made-up-${i}`,
}));

export const CITIES: CityChoice[] = [{ slug: 'birmingham-gb', name: 'Birmingham' }, { slug: 'london-gb', name: 'London' }];

const ELSEWHERE = ['Barcelona', 'Madrid', 'Paris', 'Rome'];
export const OTHERS: OtherTeacher[] = Array.from({ length: 33 }, (_, i) => ({
  key: `o${i}`, name: `${FIRST[(i * 5) % 17]} ${LAST[(i + 1) % 3]}`, photo: face(i + 2), city: ELSEWHERE[i % 4], href: `/teachers/made-up-o${i}`,
}));

const pill = (n: number) => [0, 1, 2].map((j) => ({ key: `p${n}${j}`, name: FIRST[n + j], photo: face(n + j) }));
export const CARDS: DirectoryCard[] = [
  { id: 'dancers', title: 'Dancers', blurb: 'Meet the Community', href: '/dancers', faces: pill(0) },
  { id: 'djs', title: 'DJs', blurb: 'Who plays where, and their sets', href: '/djs', faces: pill(3) },
  { id: 'organisers', title: 'Organisers', blurb: 'Every night and festival host', href: '/organisers', faces: pill(6) },
];
