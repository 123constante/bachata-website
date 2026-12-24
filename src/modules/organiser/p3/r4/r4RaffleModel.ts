import { TRACK, gate, stepOf, story, type Gate, type Story, type RaffleNight, type RaffleRead } from '../events/raffle/raffleModel';

/**
 * Board R4Raffle: the Open / Entries / Closed / Winner track, the status story, the Winner tile and the Locked
 * card. No number of people is ever shown: a dancer enters once, for every night. Every fact comes from raffleModel (organiser_raffle_nights_v1,
 * behind ORGANISER_RAFFLE_LIVE); nothing is drawn without a read. The Website never draws: the draw is ours.
 */
type StepState = 'done' | 'now' | 'next';

export type R4RaffleModel =
  | { kind: 'soon' }
  | { kind: 'none' }
  | {
    kind: 'night';
    chip: RaffleNight['chip'];
    steps: { word: string; state: StepState }[];
    /** The winner's first name once drawn ("Name not shown" without one); null before. */
    winner: string | null;
    /** The board's Locked card: a winner is picked, so it cannot be closed here. */
    locked: { title: string; body: string } | null;
    /** The status story of every shape but locked and drawn, which have their own card and tile. */
    story: Story | null;
    /** The one open / close / message move (through the confirmation sheet), or null. */
    action: Gate | null;
  };

export const RAFFLE_COPY = {
  lockedTitle: 'Raffle locked',
  lockedBody: 'We have picked a winner, so the raffle cannot be closed or changed. This keeps it fair for everyone.',
  noName: 'Name not shown',
} as const;

export function r4RaffleOf(live: boolean, n: RaffleNight | null, read: Pick<RaffleRead, 'canEdit' | 'viewOnlyReason'> | null): R4RaffleModel {
  if (!live) return { kind: 'soon' };
  if (!n || !read) return { kind: 'none' };
  const step = stepOf(n);
  const steps = TRACK.map((word, i) => ({ word, state: (i < step ? 'done' : i === step ? 'now' : 'next') as StepState }));
  const g = gate(n, read);
  return {
    kind: 'night',
    chip: n.chip,
    steps,
    winner: n.chip === 'drawn' ? n.winner?.firstName ?? RAFFLE_COPY.noName : null,
    locked: n.chip === 'locked' ? { title: RAFFLE_COPY.lockedTitle, body: RAFFLE_COPY.lockedBody } : null,
    story: n.chip === 'locked' || n.chip === 'drawn' ? null : story(n),
    action: g.action === 'none' ? null : g,
  };
}
