import { LIFECYCLE_LABEL } from './selfServeApi';

/**
 * THE organiser lifecycle -> copy mapping. Everything is live (D4): a page is
 * live on creation and there is no review step, so the UI knows draft, live,
 * paused, ended and archived; anything else (an older pending_review or
 * rejected row) reads like a paused page: ask the team. series.upsert (create)
 * needs a live organiser, so New event is blocked for every state but live.
 */
export interface OrganiserStatusCopy {
  /** The status tag ("Live", "Paused"). */
  label: string;
  /** StatusTag tone (structurally the ui StatusTone). */
  tone: 'live' | 'draft' | 'neutral';
  /** The status line: where the page stands. */
  line: string | null;
  /** What the person can do now, or null when nothing is needed (live). */
  next: string | null;
  /** Why New event cannot work for this page, and what to do; null when it can. */
  newEventBlock: string | null;
  /** newEventBlock without the "ask the team" sentence (S2.3 start screen, which shows its own button); null when it can. */
  newEventWhy: string | null;
}

type OrganiserUiState = 'draft' | 'live' | 'paused' | 'ended' | 'archived';

const ASK = 'Ask the Bachata Calendar team.';
const blocked = (why: string) => ({ newEventWhy: why, newEventBlock: `${why} ${ASK}` });

export function organiserStatus(name: string, lifecycle: string): OrganiserStatusCopy {
  switch (lifecycle) {
    case 'live':
      return { label: LIFECYCLE_LABEL.live, tone: 'live', line: null, next: null, newEventBlock: null, newEventWhy: null };
    case 'draft':
      return {
        label: LIFECYCLE_LABEL.draft,
        tone: 'draft',
        line: 'Not live yet.',
        next: ASK,
        ...blocked(`${name} is not live yet, so it cannot take events.`),
      };
    case 'paused':
    case 'ended':
    case 'archived':
      return {
        label: LIFECYCLE_LABEL[lifecycle],
        tone: 'neutral',
        line: null,
        next: ASK,
        ...blocked(`${name} cannot take new events right now.`),
      };
    default:
      return {
        label: LIFECYCLE_LABEL.paused,
        tone: 'neutral',
        line: null,
        next: ASK,
        ...blocked(`${name} cannot take new events right now.`),
      };
  }
}
