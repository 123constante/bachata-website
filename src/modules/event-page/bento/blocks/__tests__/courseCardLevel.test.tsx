// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';

const seen = vi.hoisted(() => ({ level: undefined as string | null | undefined, levels: [] as string[] }));
vi.mock('@/modules/event-page/sections/EventScheduleGrid', () => ({
  useOccurrenceProgram: () => ({ isSuccess: true, data: [{ id: 's1', title: 'Class', type: 'class', cancelled: false, levels: seen.levels, people: [] }] }),
  useProgramItems: () => ({ data: [] }),
}));
vi.mock('@/modules/person-page/badges', () => ({ usePeopleBadges: () => ({ badges: new Map(), isLoading: false, isError: false }) }));
vi.mock('@/modules/event-page/bento/blocks/WeeksLadderBlock', () => ({
  WeeksLadderBlock: (p: { level?: string | null }) => { seen.level = p.level; return null; },
}));

import { CourseCard } from '@/modules/event-page/bento/blocks/CourseCard';

const card = (level: string | null) => render(<CourseCard eventId="e" occurrences={[]} course={null} currentOccurrenceId={null} level={level} />);

afterEach(cleanup);

describe('course card level', () => {
  it('reads the level of the classes when the series has none', () => {
    seen.levels = ['beginner'];
    card(null);
    expect(seen.level).toBe('Beginner');
  });
  it('shows nothing when no class has a level', () => {
    seen.levels = [];
    card(null);
    expect(seen.level).toBeNull();
  });
  it('keeps a series level when there is one', () => {
    seen.levels = ['beginner'];
    card('advanced');
    expect(seen.level).toBe('advanced');
  });
});
