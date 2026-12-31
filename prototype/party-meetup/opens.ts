// COPY of the opening rule in src/modules/dancer-app/screens/nights/partyWeekApi.ts for the meet-up drawing: the chat opens at 5 (was 7).
import type { JoinedLine } from '@/modules/dancer-app/screens/nights/partyWeekApi';

export const OPENS_AT = 5;
/** How many more dancers open the chat; null until three are in, or once it is full. */
export const moreToOpen = (joined: number | null): number | null =>
  joined !== null && joined >= 3 && joined < OPENS_AT ? OPENS_AT - joined : null;
export const joinedLine = (inNight: boolean, joined: number | null): JoinedLine => {
  if (!inNight) return { sticker: { num: String(OPENS_AT), label: 'to open' }, big: `Plan it together. Opens at ${OPENS_AT} dancers`, count: null };
  const left = moreToOpen(joined);
  if (left !== null) {
    return { sticker: { num: String(left), label: 'to go' }, big: `${left} more dancer${left === 1 ? '' : 's'} and it opens`, count: `${joined} of ${OPENS_AT} joined` };
  }
  return { sticker: { num: String(OPENS_AT), label: 'to open' }, big: `You\u2019re in. Opens at ${OPENS_AT} dancers`, count: null };
};
