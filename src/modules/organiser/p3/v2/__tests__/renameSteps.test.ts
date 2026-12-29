import { describe, expect, it } from 'vitest';
import type { EventWorkspace } from '@/modules/organiser/shared/seriesModel';
import { renameSteps } from '../renameSteps';

const item = (id: string, type: string, title: string) => ({ item: { id, type, title, start_time: '20:00:00', end_time: '21:00:00' }, people: [] });
const ws = (titles: string[], lifecycle = 'live', format = 'recurring') => ({
  series: { id: 's1', version: 4, name: 'Old Night', format, lifecycle_status: lifecycle },
  program: [{ day: { id: 'd1' }, sections: [{ section: { id: 'sec1', kind: 'classes' }, items: titles.map((t, i) => item(`i${i}`, 'class', t)) }] }],
}) as unknown as EventWorkspace;
const titlesOf = (days: unknown) => (days as { sections: { items: { title: string }[] }[] }[])[0].sections[0].items.map((i) => i.title);

describe('renameSteps', () => {
  it('renames a block titled like the old event name, in one all-or-nothing call, and leaves own titles', () => {
    const { steps, before } = renameSteps(ws(['Old Night', 'Beginners']), 'New Night', 'Name');
    expect(steps.map((s) => [s.command?.kind, s.together, s.version])).toEqual([['series.upsert', true, 4], ['series.set_program', true, 4]]);
    expect(titlesOf((steps[1].command?.payload as { days: unknown }).days)).toEqual(['New Night', 'Beginners']);
    expect(before[0]).toEqual({ name: 'Old Night' });
    expect(titlesOf(before[1].days)).toEqual(['Old Night', 'Beginners']);
  });

  it.each([
    ['no block has the old name', ws(['Beginners'])],
    ['the programme is closed (ended)', ws(['Old Night'], 'ended')],
    ['a festival', ws(['Old Night'], 'live', 'festival')],
  ])('sends the name only: %s', (_why, w) => {
    const { steps, before } = renameSteps(w, 'New Night', 'Name');
    expect(steps.map((s) => [s.command?.kind, s.together])).toEqual([['series.upsert', undefined]]);
    expect(before).toEqual([{ name: 'Old Night' }]);
  });
});
