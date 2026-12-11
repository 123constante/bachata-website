// @vitest-environment jsdom
/**
 * Done's way back (W2 walk fix 10), the pure part: `readDoneState` drops Done itself
 * and any unsafe `back` (external URL, `//evil`, `/\\evil`, `javascript:`) from a
 * crafted router state, and keeps a same-site one. Plus a source check that the
 * organisers screen saves through the one send and keeps the returnTo on Back.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import { readDoneState } from '@/modules/organiser/flows/doneState';
import { ORG_PATHS } from '@/modules/organiser/shell/paths';
import { A } from '@/modules/organiser/flows/add/__tests__/fixtures';

const EVENT = ORG_PATHS.event(A);

describe('Done: the way back is only ever a safe in-app path (pure, renders nothing)', () => {
  it('Done itself is never the way back', () => {
    expect(readDoneState({ title: 'Saved', message: 'Saved', seriesId: A, back: ORG_PATHS.done })).not.toHaveProperty('back');
  });

  it('a crafted router state with an unsafe back is dropped', () => {
    for (const back of ['//evil.example', 'https://evil.example', '/\\evil', 'javascript:alert(1)']) {
      expect(readDoneState({ title: 'Saved', message: 'Saved', seriesId: A, back })).not.toHaveProperty('back');
    }
    expect(readDoneState({ title: 'Saved', message: 'Saved', seriesId: A, back: EVENT })).toMatchObject({ back: EVENT });
  });
});

describe('the programme and organisers screens save through the one send', () => {
  it.each(['src/modules/organiser/events/SeriesOrganisers.tsx'])('%s', (file) => {
    const src = readFileSync(file, 'utf8');
    expect(src).toMatch(/useEventSend\(/);
    expect(src).not.toMatch(/goDone\(/);
    // Its Back keeps the returnTo too.
    expect(src).toMatch(/keepReturnTo\((ORG_PATHS\.eventDetails\(seriesId\)|back), search\)/);
  });
});
