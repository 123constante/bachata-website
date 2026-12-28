// MOCKUP ONLY. Made-up archived events. Names are invented.
import { SCENES, type Scene } from '../admin-editor/data';
import { TODAY, addDays } from '../../shared/dates';
import type { RestoreStep } from './ArchivedAdmin';

export type Case = { id: string; label: string; canRestore: boolean; step: RestoreStep; noDates?: boolean };

const done: RestoreStep = { kind: 'done', result: { lastNight: 'Sat 14 Nov', happened: 12, neverRan: 2, comingCancelled: 3 } };

export const ARCHIVED: Case[] = [
  { id: 'ar-can', label: 'Archived: can be restored', canRestore: true, step: { kind: 'closed' } },
  { id: 'ar-cannot', label: 'Archived: cannot be restored', canRestore: false, step: { kind: 'closed' } },
  { id: 'ar-nodates', label: 'Archived: no dates at all', canRestore: false, step: { kind: 'closed' }, noDates: true },
  { id: 'ar-confirm', label: 'Restore: check first', canRestore: true, step: { kind: 'confirm' } },
  { id: 'ar-busy', label: 'Restore: saving', canRestore: true, step: { kind: 'confirm', busy: true } },
  { id: 'ar-failed', label: 'Restore: no signal', canRestore: true, step: { kind: 'confirm', failed: 'Not saved. Check your connection, then try again.' } },
  { id: 'ar-today', label: 'Restore: a date is today', canRestore: true, step: { kind: 'today' } },
  { id: 'ar-done', label: 'Restore: finished', canRestore: true, step: done },
  { id: 'ar-refused', label: 'Restore: refused', canRestore: true, step: { kind: 'refused', why: 'This course has no number of classes saved, so it cannot be restored.' } },
];

export const seriesIdOf = (id: string) => `admin-series-${id}`;

const pastDates = Array.from({ length: 5 }, (_, i) => ({ date: addDays(TODAY, -7 * (5 - i)) }));

for (const c of ARCHIVED) {
  SCENES.push({
    id: c.id, label: c.label, seriesId: seriesIdOf(c.id), name: 'Example Saturday Social',
    organisers: ['Ada Demo Crew'], status: 'archived', dates: c.noDates ? [] : pastDates,
  } satisfies Scene);
}
