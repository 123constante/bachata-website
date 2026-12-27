// MOCKUP ONLY. Made-up create drafts for the When step. Values are in the stored format (kind keys from CreateKind,
// dates as YYYY-MM-DD), built with the app's own kind and date rules. No real organiser, venue or person appears here.
// Dates are Saturdays in January 2027; "today" is the real London clock (useLondonToday), so the walk must run before
// 9 January 2027. The past case uses 26 December 2026, which is past for any walk made in the week before that.
import { blankCreate, changeKind, withFirstDate, type CreateDraft, type CreateKind } from '@/modules/organiser/p3/new/model';

const SEARCH_ID = '00000000-0000-4000-8000-0000000000c1';
const NEXT_SAT = '2027-01-09';
const THIRD_SAT = '2027-01-16';
const LATE_SAT = '2027-01-30';

/** A draft of the given kind with a first date, built with the app's own kind and date rules. */
export function draftOf(kind: CreateKind, firstDate: string, extra: Partial<CreateDraft> = {}): CreateDraft {
  const base: CreateDraft = { ...blankCreate('one_date', SEARCH_ID), name: 'Example Night' };
  return { ...withFirstDate(changeKind(base, kind), firstDate), ...extra };
}

export const WHEN = {
  empty: () => draftOf('one_date', ''),
  // "I pick the dates" with one date = a single night (silent decision 10).
  oneNight: () => draftOf('other_dates', NEXT_SAT),
  // "I pick the dates" with several picked dates, soonest first.
  manyDates: () => draftOf('other_dates', NEXT_SAT, { extraDates: [THIRD_SAT, LATE_SAT] }),
  everyWeek: () => draftOf('weekly', NEXT_SAT),
  everyMonth: () => draftOf('monthly', THIRD_SAT),
  past: () => draftOf('other_dates', '2026-12-26'),
  // Started from a flyer: the name and the first date are already on the draft. The flyer line itself is not drawn (see report).
  flyer: () => draftOf('other_dates', THIRD_SAT, { name: 'Example Flyer Night' }),
};
