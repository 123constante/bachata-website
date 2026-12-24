// PRO plan P1: ONE pure "what's left" answer drives the red marks, the button's number and the jump.
import type { GoLiveItem } from '@/modules/organiser/shared/goLiveCheck';
import { eventBlockers, goLiveLabel, UNKNOWN_ITEM_LABEL } from '@/modules/organiser/shared/goLiveKeys';
import { v2FixFor, type V2FixTarget } from '@/modules/organiser/p3/v2/goLiveFixV2';

export type PlaceKey = Exclude<V2FixTarget, 'prog'> | 'class' | `class:${number}` | 'other';
export interface Place { key: PlaceKey; words: string }
/** A class card the page knows is not right, by its index on the page. */
export interface BadClass { index: number; noStart: boolean; /** Said instead of the time words. */ words?: string }

const WORDS: Readonly<Record<string, string>> = {
  venue: 'Add a venue',
  city: 'Add a venue',
  no_payment: 'Add a way to pay',
  cover: 'Add a flyer',
  no_flyer: 'Add a flyer',
  first_date_past: 'Pick a new date',
  session: 'Add a class or party',
  no_session_first_date: 'Add a class or party on the first day',
  bad_session_times: 'Fix a class time',
  ticket_payouts: 'Set up payouts',
};

/**
 * Every red place on the page, one per spot, in the server's order.
 * autoFrom: the next date the draft goes live from; with it, a passed or missing date is not something left.
 */
export function whatsLeft(missing: readonly GoLiveItem[], badClasses: readonly BadClass[], autoFrom: string | null): Place[] {
  const places: Place[] = [];
  const seen = new Set<PlaceKey>();
  const add = (key: PlaceKey, words: string) => {
    if (seen.has(key)) return;
    seen.add(key);
    places.push({ key, words });
  };
  const addCards = () => badClasses.forEach((c) => add(`class:${c.index}`, c.words ?? (c.noStart ? 'Add a start time' : 'Fix the class time')));

  for (const { code } of eventBlockers(missing)) {
    if (autoFrom && (code === 'first_date_past' || code === 'upcoming_date')) continue;
    // Every date has passed: the server sends both codes, and the fix is one new date.
    if (code === 'upcoming_date' && missing.some((i) => i.code === 'first_date_past')) continue;
    const target = v2FixFor(code);
    const words = WORDS[code] ?? (target ? goLiveLabel(code) : UNKNOWN_ITEM_LABEL);
    if (!target) add('other', words);
    else if (target !== 'prog') add(target, words);
    else if (badClasses.length) addCards();
    else add('class', words);
  }
  // A bad card the server did not name still shows: the page never hides a class it cannot save.
  addCards();
  return places;
}

/**
 * The date a repeating draft goes live from when its first date has passed: the next scheduled one its rule makes, else null.
 * Null without a rule (series.restart_from would move or refuse), and a date added by hand is never picked (date_not_on_rule).
 */
export function autoFromOf(missing: readonly GoLiveItem[], dates: readonly { occurrence_date: string; lifecycle_status: string; added_by_hand?: boolean }[], today: string, hasRule: boolean): string | null {
  if (!hasRule || !missing.some((i) => i.code === 'first_date_past')) return null;
  return dates.filter((d) => d.lifecycle_status === 'scheduled' && d.added_by_hand !== true && d.occurrence_date >= today).map((d) => d.occurrence_date).sort()[0] ?? null;
}

export const putLiveLabel = (n: number): string =>
  n === 0 ? 'Put it live' : `Put it live \u00B7 ${n} ${n === 1 ? 'thing' : 'things'} left`;
