// Server-renders WeeksLadderBlock so the cancelled JSX branch is covered, not
// just the courseLadderModel arithmetic behind it. Uses renderToStaticMarkup --
// this repo has no testing-library and this needs none.
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { asWallClock } from '@/lib/time/wallClock';
import type { EventPageSnapshotOccurrence } from '@/modules/event-page/types';
import { WeeksLadderBlock } from '@/modules/event-page/bento/blocks/WeeksLadderBlock';

let n = 0;
const occ = (o: Partial<EventPageSnapshotOccurrence> = {}): EventPageSnapshotOccurrence => ({
  occurrenceId: `o${(n += 1)}`,
  startsAt: asWallClock('2026-09-10T20:00:00'),
  endsAt: asWallClock('2026-09-10T21:00:00'),
  localDate: asWallClock('2026-09-10T00:00:00'),
  timezone: 'Europe/London',
  isCancelled: false,
  cancellationReasonLabel: null,
  isLive: false,
  isPast: false,
  isUpcoming: true,
  lineup: { teachers: [], djs: [], dancers: [], vendors: [], videographers: [] },
  ...o,
});

const render = (occs: EventPageSnapshotOccurrence[]) =>
  renderToStaticMarkup(
    <MemoryRouter>
      <WeeksLadderBlock occurrences={occs} currentOccurrenceId={null} level="Improver" />
    </MemoryRouter>,
  );

const strip = (h: string) => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

// The three shapes this block can render. This is the SINGLE source: the tests
// below destructure it rather than rebuilding the same literals inline, so
// widening a shape widens what the headline gate sees too. Two copies would
// drift silently -- the gate would keep asserting over a shape the suite had
// stopped exercising, which is the exact failure this fixture exists to prevent.
const SHAPES: [string, EventPageSnapshotOccurrence[]][] = [
  ['clean', [occ(), occ(), occ(), occ()]],
  ['cancelled', [occ({ isPast: true }), occ({ isCancelled: true }), occ(), occ()]],
  ['finished', [occ({ isPast: true }), occ({ isCancelled: true })]],
];
const [CLEAN, CANCELLED, FINISHED] = SHAPES.map(([, occs]) => occs);

// The headline -- the card's claim about the course. Matched by its own classes; a MISS THROWS.
const headline = (html: string) => {
  const m = html.match(/text-\[18px\] font-extrabold"[^>]*>([\s\S]*?)<\/p>/);
  if (!m) throw new Error('headline not found -- the block changed shape; re-anchor this gate');
  return strip(m[1]);
};

describe('WeeksLadderBlock renders option A', () => {
  it('a clean course numbers every class and never says week', () => {
    const t = strip(render(CLEAN));
    expect(t).toContain('Class 1 of 4');
    expect(t).toContain('Class 4 of 4');
    expect(t).not.toMatch(/week/i);
    expect(t).not.toContain('Cancelled');
  });

  it('a cancelled class is unnumbered, says Cancelled, and drops the count', () => {
    const html = render(CANCELLED);
    const t = strip(html);
    // The row reads "Cancelled" where a class number would be, and the rest renumber.
    expect(t).toContain('Cancelled');
    expect(t).toContain('Class 1 of 3');
    expect(t).toContain('Class 3 of 3');
    expect(t).not.toContain('of 4');
    // No red Cancelled BADGE -- the word appears exactly once.
    expect(t.match(/Cancelled/g)).toHaveLength(1);
    // The dot node: a 7px circle, and no numbered pip for that row.
    expect(html).toContain('h-[7px] w-[7px] rounded-full');
    // The drawn card strikes the cancelled row's date through.
    expect(html).toContain('line-through');
  });

  it('says the course has finished when nothing is left to attend', () => {
    expect(strip(render(FINISHED))).toContain('This course has finished');
  });

  // THE GATE, stated as INCLUSION: the headline may only say when the course or the next class is,
  // or that it is over. Never "progressive" or any claim with no column behind it.
  const ALLOWED_HEADLINE = /^(?:Starts .+|Class \d+ of \d+ is .+|This course has finished)$/;

  it.each(SHAPES)('claims only the date or that it is over (%s course)', (_label, occs) => {
    const h = headline(render(occs));
    expect(h).toMatch(ALLOWED_HEADLINE);
    // Named separately so a regression reads as itself in the failure output,
    // and to cover the level slot, which ALLOWED_HEADLINE leaves open because
    // the level IS column-backed.
    expect(h).not.toMatch(/progressive/i);
  });
});
