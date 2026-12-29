// MOCKUP ONLY. Made-up events for the type change. Names are invented.
import { SCENES, type Scene, type SceneDate } from '../admin-editor/data';
import { TODAY, addDays, saturdaysFrom } from '../../shared/dates';
import type { TypeStep } from './TypeChange';

export type Case = { id: string; label: string; step: TypeStep; dates: SceneDate[]; status?: Scene['status']; oneOff?: boolean; festival?: boolean };

const coming = (n: number): SceneDate[] => saturdaysFrom(TODAY, n).map((date, i) => ({ date, booked: i === 1 ? 4 : i === 2 ? 7 : 0 }));
const four = coming(4);
const many = coming(52);
const ended: SceneDate[] = [21, 14, 7].map((n) => ({ date: addDays(TODAY, -n) }));
const one = coming(1);
const keep = `occ-${four[0].date}`;
const confirm = { kind: 'confirm', to: 'oneoff', keep } as const;

export const TYPES: Case[] = [
  { id: 'admin-tc-row', label: 'Type: the row', step: { kind: 'closed' }, dates: four },
  { id: 'admin-tc-choose', label: 'Type: repeating event', step: { kind: 'choose' }, dates: four },
  { id: 'admin-tc-pick', label: 'Type: pick the date to keep', step: { kind: 'pick', keep: null }, dates: four },
  { id: 'admin-tc-many', label: 'Type: pick from 52 dates', step: { kind: 'pick', keep: null }, dates: many },
  { id: 'admin-tc-confirm', label: 'Type: check before changing', step: confirm, dates: four },
  { id: 'admin-tc-busy', label: 'Type: saving', step: { ...confirm, busy: true }, dates: four },
  { id: 'admin-tc-failed', label: 'Type: no signal', step: { ...confirm, failed: 'Not saved. Check your connection, then try again.' }, dates: four },
  { id: 'admin-tc-fest-no', label: 'Type: festival refused', step: { kind: 'refused' }, dates: four },
  { id: 'admin-tc-ended', label: 'Type: ended event', step: { kind: 'choose' }, dates: ended, status: 'ended' },
  { id: 'admin-tc-oneoff', label: 'Type: one night event', step: { kind: 'choose' }, dates: one, oneOff: true },
  { id: 'admin-tc-repeat', label: 'Type: one night to repeats', step: { kind: 'repeat' }, dates: one, oneOff: true },
  { id: 'admin-tc-festival', label: 'Type: festival', step: { kind: 'choose' }, dates: one, festival: true },
  { id: 'admin-tc-alloff', label: 'Type: every date cancelled (no row)', step: { kind: 'closed' }, dates: four.map((d) => ({ ...d, cancelled: true })) },
];

export const seriesIdOf = (id: string) => `admin-series-${id}`;

for (const c of TYPES) {
  SCENES.push({
    id: c.id, label: c.label, seriesId: seriesIdOf(c.id), name: 'Example Saturday Social',
    organisers: ['Ada Demo Crew'], status: c.status ?? 'live', dates: c.dates, oneOff: c.oneOff, festival: c.festival,
  });
}
