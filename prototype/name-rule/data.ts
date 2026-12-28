// Drawing only: made-up people. No real person is here.
import type { ListedField } from './NotListedCard';

/** [name, city, role, finished] */
export const PEOPLE: [string, string | null, string, boolean][] = [
  ['Ana Silva', 'London', 'dancer', true], ['D', 'London', 'dancer', false], ['Bruno Costa', 'Leeds', 'dancer', true],
  ['Carla Nunez', 'Bristol', 'dancer', true], ['Jo', 'London', 'dancer', false], ['Dele Adams', 'Manchester', 'dancer', true],
  ['Elena Petrova', 'London', 'dancer', true], ['Kemi', null, 'dancer', false], ['Farid Khan', 'Birmingham', 'dancer', true],
  ['Grace Lee', 'London', 'dancer', true], ['Hugo Martin', 'Cardiff', 'dancer', true], ['Ines Duarte', 'London', 'dancer', true],
  ['Carlos Mendes', 'London', 'teacher', true], ['Mia Rossi', 'Leeds', 'teacher', true],
  ['DJ Rafa', 'London', 'dj', true], ['DJ Sol', 'Bristol', 'dj', true],
];

export const CITIES = ['London', 'Manchester', 'Birmingham', 'Madrid', 'Barcelona', 'Paris', 'Berlin', 'Lisbon'].map((name, i) => ({ id: `c${i}`, name }));

/** Who is looking at the Dancers page. */
export type Viewer =
  | { kind: 'visitor' }
  | { kind: 'unfinished'; missing: ListedField[]; nameTooShort: boolean }
  | { kind: 'listed'; firstName: string; fresh: boolean };

export const VIEWERS = {
  visitor: { kind: 'visitor' },
  /** "D": everything done but the name is one letter. */
  shortName: { kind: 'unfinished', missing: ['first_name'], nameTooShort: true },
  /** "Kemi": no city and no photo yet. */
  twoLeft: { kind: 'unfinished', missing: ['based_city_id', 'avatar_url'], nameTooShort: false },
  /** "D" after typing "Dana". */
  justFixed: { kind: 'listed', firstName: 'Dana', fresh: true },
} satisfies Record<string, Viewer>;

export const LONG_NAME = 'Anastasia-Maximiliana-Konstantinopoulou-Smith';
export const RAFFLE_NIGHT = { date: 'Sat 9 Jan', title: 'Made-up Bachata Night' };
