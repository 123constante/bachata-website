/** Saving one card: people check, picture upload, then one all-or-nothing call that also closes the card. */
import { supabase } from '@/integrations/supabase/client';
import { londonTodayKey } from '@/lib/londonDate';
import type { EventWorkspace } from '../events/eventModel';
import { uploadEventPicture } from '../events/media';
import { cityForVenue } from '../p3/data/details';
import { mapPauseError } from '../p3/data/pauseError';
import { checkVenuePeople, type VenuePeople, type VenueTarget } from '../p3/data/venueChange';
import { commandErrorMessage, isNetworkFailure, isServerRefusal, isVersionConflict, programmeErrorCopy } from '../shared/selfServeErrors';
import type { CommandEnvelope } from '../shared/seriesCommands';
import { fetchDateDetailBatched } from '../shared/selfServeApi';
import { addDateProblem, sendAddDate } from '../shared/addDate';
import { addRequest, dayPassed, type Adding } from './addDatePlan';
import { backOnPassed, nightWords, pauseEnvelope, type OffJob } from './pausePlan';
import type { DateDetail } from '../shared/seriesModel';
import { cancelEnvelope, dayWord, stillThere, type CancelJob } from './cancelPlan';
import { fetchCard, isUnread, offline } from './cardData';
import { commandsFor, type Plan, type PlanInput, type Ticked } from './changePlan';
import { askId, nameKey, passedSince, programmeWith, type GuestRow, type PeopleDraft, type ProgrammeItem, type Who } from './guestPlan';
import { addNamedPerson, type InboxCard } from './inboxApi';
import { newCommands, newSeriesIdFor, type NewSave } from './newEventPlan';
import { fetchDatePeople, samePeople as sameCounts, type DatePeople } from './soldRead';
import { shortLabel } from '../p3/v2/whenModel';
import { resolveCanonicalCity } from '@/lib/city-canonical';

type UntypedRpc = { rpc(fn: string, args: Record<string, unknown>): PromiseLike<{ data: unknown; error: unknown }> };

export type Applied =
  | { ok: true; replay: boolean; card: InboxCard | null }
  /** `reload`: what on screen is out of date. */
  | { ok: false; say: string; reload?: 'card' | 'event' | 'people'; card?: InboxCard };

export const targetOf = ({ scope, ws, detail }: PlanInput): VenueTarget =>
  (scope === 'one' && detail ? { occurrenceId: detail.occurrenceId } : { seriesId: ws.series.id });

const REFUSED: Record<string, { say: string; reload?: 'card' | 'event' }> = {
  not_found: { say: 'This flyer is no longer in the inbox. Nothing was saved.', reload: 'card' },
  stale_version: { say: 'This flyer changed on another phone. Here is the latest: check it, then save again.', reload: 'card' },
  not_ready: { say: 'This flyer is no longer waiting. Nothing was saved.', reload: 'card' },
  not_read: { say: 'This flyer could not be read, so it cannot be saved yet. Try reading it again.', reload: 'card' },
  stale_programme: { say: 'The event changed since you opened this. Here is the latest: check it, then save again.', reload: 'event' },
};

async function sendApply(card: InboxCard, commands: CommandEnvelope[], programmes: ProgrammeItem[]): Promise<Applied> {
  const { data, error } = await (supabase as unknown as UntypedRpc).rpc('flyer_inbox_apply_v1', {
    p_card_id: card.id, p_expected_version: card.version, p_items: commands.map((envelope) => ({ envelope })), p_programmes: programmes,
  });
  if (error) throw error;
  const r = data as { ok?: unknown; replay?: unknown; reason?: unknown; card?: InboxCard; dates?: { date?: string }[] } | null;
  if (r?.ok === true) return { ok: true, replay: r.replay === true, card: r.card ?? null };
  const said = String(r?.reason ?? '');
  // A failed card is "not ready" to the server for the same reason: it was not read.
  const reason = said === 'not_ready' && r?.card?.status !== 'binned' && isUnread(card) ? 'not_read' : said;
  if (reason === 'paid_tickets') {
    const dates = (r?.dates ?? []).flatMap((d) => (d.date ? [shortLabel(d.date)] : [])).join(', ');
    return { ok: false, say: `Tickets are sold for ${dates || 'this date'}, so nothing was saved. Open the event to sort them out first.`, card: r?.card };
  }
  return { ok: false, ...(REFUSED[reason] ?? { say: 'This could not be saved. Nothing was changed.' }), card: r?.card };
}

export interface SaveInput {
  card: InboxCard;
  input: PlanInput;
  plan: Plan;
  rows: Ticked['rows'];
  ownPictures: Ticked['ownPictures'];
  /** The picture to use, and the address it already has from a save that failed. */
  picture: { path: string; uploaded: string | null } | null;
  /** The people shown on screen for the new venue. */
  people: VenuePeople | null;
  onUploaded: (url: string) => void;
  /** The ticked dates that get a guest, and who the names are. */
  guests: GuestRow[];
  who: PeopleDraft;
  /** Keeps what was learnt about the people, so saving again never makes a second one. */
  onPeople: (who: PeopleDraft) => void;
}

const samePeople = (a: VenuePeople, b: VenuePeople | null) => !!b && a.holders === b.holders && a.guestList === b.guestList;

const passed = (row: GuestRow): Applied => ({ ok: false, say: `${shortLabel(row.date)} has passed, so nothing was saved. Check the dates, then save again.`, reload: 'event' });

/** Who each name is; the new ones are made now. An answer instead of ids: nothing more is saved. */
async function peopleFor(card: InboxCard, whos: readonly Who[], before: PeopleDraft, keep: (who: PeopleDraft) => void): Promise<Map<string, string> | Applied> {
  const ids = new Map<string, string>();
  let who = before;
  const fresh = new Map(whos.map((w) => [w.key, w]));
  const isNew = [...fresh.values()].filter((w) => !w.person?.id);
  if (isNew.length) {
    // Another phone may have saved this card already: then nobody is made for it.
    const live = await fetchCard(card.id);
    if (!live) return { ok: false, ...REFUSED.not_found };
    if (live.status === 'done') return { ok: true, replay: true, card: live };
    if (live.version !== card.version) return { ok: false, ...REFUSED.stale_version, card: live };
  }
  for (const w of fresh.values()) {
    if (!w.role || !w.person || w.need) return { ok: false, say: w.need ?? 'Say who the guest is first. Nothing was saved.' };
    if (w.person.id) { ids.set(w.key, w.person.id); continue; }
    const name = w.person.name.replace(/\s+/g, ' ').trim();
    const ask = askId(who, w);
    keep(who = ask.d);
    const seen = who.same?.[w.key];
    const out = await addNamedPerson(w.role, name, ask.id, !!seen && nameKey(seen.name) === nameKey(name));
    const pick = { ...who.pick };
    if ('same' in out) {
      delete pick[w.key];
      keep({ ...who, pick, same: { ...who.same, [w.key]: { name, hits: out.same } } });
      return { ok: false, say: `The site already has someone called ${name}, so nothing was saved. Pick them, or add a new person anyway.` };
    }
    ids.set(w.key, out.id);
    keep(who = { ...who, pick: { ...pick, [w.key]: { id: out.id, name, roles: [w.role] } } });
  }
  return ids;
}

/** The flyer's own picture. null: it could not be opened. Downloaded here, not taken from the link on screen: that one stops working after an hour. */
export async function pictureOf(path: string): Promise<File | null> {
  const { data, error } = await supabase.storage.from('flyer-inbox').download(path);
  return error || !data ? null : new File([data], path.split('/').pop() ?? 'flyer', { type: data.type });
}

/** That picture, copied to the event's folder. An answer instead of an address: nothing was uploaded. */
async function coverFor(seriesId: string, picture: { path: string; uploaded: string | null }, onUploaded: (url: string) => void): Promise<string | Applied> {
  if (picture.uploaded) return picture.uploaded;
  const file = await pictureOf(picture.path);
  if (!file) return { ok: false, say: offline() ? OFFLINE : 'The flyer picture could not be opened, so nothing was saved. Try again.' };
  try {
    const url = await uploadEventPicture(seriesId, file);
    onUploaded(url);
    return url;
  } catch (e) {
    return { ok: false, say: offline() ? OFFLINE : `${(e as Error).message} Nothing was saved.` };
  }
}

/** Never throws. A refusal at any step means nothing on the calendar changed. */
export async function saveCard({ card, input, plan, rows, ownPictures, picture, people, onUploaded, guests, who, onPeople }: SaveInput): Promise<Applied> {
  try {
    const old = passedSince(guests);
    if (old) return passed(old);
    let cityId: string | null = null;
    if (rows.has('venue') && plan.venueId) {
      const seen = await checkVenuePeople(targetOf(input), plan.venueId);
      if (!samePeople(seen, people)) return { ok: false, say: 'Who has a place changed while you looked. Check the number, then save again.', reload: 'people' };
      cityId = await cityForVenue(plan.venueId, input.venues);
    }
    const cover = picture && await coverFor(input.ws.series.id, picture, onUploaded);
    if (cover && typeof cover !== 'string') return cover;
    const coverUrl = typeof cover === 'string' ? cover : null;
    const commands = commandsFor(input, plan, { rows, coverUrl, cityId, ownPictures });
    const time = commands.some((c) => c.command.kind === 'occurrence.set_time') && plan.start ? { start: plan.start, end: plan.end } : null;
    const ids = await peopleFor(card, guests.flatMap((g) => g.plan.fresh), who, onPeople);
    if (!(ids instanceof Map)) return ids;
    const programmes = guests.flatMap((g) => (g.night ? [programmeWith(g.night, g.plan, ids, time)] : []));
    if (!commands.length && !programmes.length) return { ok: false, say: 'Nothing is ticked, so nothing was saved.' };
    return await sendApply(card, commands, programmes).catch((e) => refusal(e, guests));
  } catch (e) {
    return refusal(e);
  }
}

export interface NewEventInput extends NewSave {
  card: InboxCard;
  picture: { path: string; uploaded: string | null };
  onUploaded: (url: string) => void;
  who: PeopleDraft;
  onPeople: (who: PeopleDraft) => void;
}

/** Makes the event and puts it live in one all-or-nothing call that also closes the card. Never throws. */
export async function saveNew({ card, picture, onUploaded, who, onPeople, ...save }: NewEventInput): Promise<Applied> {
  if (offline()) return { ok: false, say: NOT_SENT };
  const { view } = save;
  if (dayPassed(view.date)) return { ok: false, say: 'The date has passed, so nothing was saved. Pick a coming date.', reload: 'event' };
  try {
    // Another phone may have made this event already: then no picture and no person is made for it.
    const live = await fetchCard(card.id);
    if (!live) return { ok: false, ...REFUSED.not_found };
    if (live.status === 'done') return { ok: true, replay: true, card: live };
    if (live.version !== card.version) return { ok: false, ...REFUSED.stale_version, card: live };
    const city = view.venue?.cityName ? await resolveCanonicalCity(view.venue.cityName) : null;
    if (!city?.cityId) return { ok: false, say: 'We could not find the city of this venue, so nothing was saved. Pick another venue.' };
    const cover = await coverFor(newSeriesIdFor(card.id), picture, onUploaded);
    if (typeof cover !== 'string') return cover;
    const ids = await peopleFor(card, view.who, who, onPeople);
    if (!(ids instanceof Map)) return ids;
    const commands = newCommands(card.id, save, ids, { coverUrl: cover, cityId: city.cityId, today: londonTodayKey() });
    if (!commands.length) return { ok: false, say: 'Something is still missing, so nothing was saved. Check the boxes, then try again.' };
    return await sendApply(card, commands, []).catch(newRefusal);
  } catch (e) {
    // The one call that saves was not made yet.
    return isNetworkFailure(e) || !isServerRefusal(e) ? { ok: false, say: offline() ? NOT_SENT : 'This could not be checked first, so nothing was saved. Try again.' } : newRefusal(e);
  }
}

function newRefusal(e: unknown): Applied {
  // No code from the server: it may have been saved all the same. The same event is asked for again, never a second one.
  if (isNetworkFailure(e) || !isServerRefusal(e)) return { ok: false, say: LOST };
  const text = String((e as { message?: unknown } | null)?.message ?? '');
  return /^stale_version/.test(text) ? { ok: false, ...REFUSED.stale_version } : { ok: false, say: `${commandErrorMessage(e)} Nothing was saved.` };
}

export interface CancelInput {
  card: InboxCard;
  job: CancelJob;
  series: EventWorkspace['series'];
  detail: DateDetail;
  /** The counts the button was drawn from. */
  shown: DatePeople;
}

/** Cancels or moves the one date the button names. The server emails the people; nothing is sent from here. Never throws. */
export async function saveCancel({ card, job, series, detail, shown }: CancelInput): Promise<Applied> {
  if (offline()) return { ok: false, say: NOT_SENT };
  const day = job.date?.date;
  const today = londonTodayKey();
  if (!day || day < today || (job.to && job.to < today)) return { ok: false, say: 'The date has passed, so nothing was saved.', reload: 'event' };
  const command = cancelEnvelope(job, series, detail);
  if (!command) return { ok: false, ...REFUSED.stale_programme };
  let asked = false;
  try {
    const [now, people] = await Promise.all([fetchDateDetailBatched(detail.occurrenceId), fetchDatePeople(detail.occurrenceId)]);
    if (now.version !== detail.version || !stillThere(job, now)) {
      // It may be this very card that changed it: saved on another phone, or an answer that never came back.
      const live = await fetchCard(card.id);
      return live?.status === 'done' ? { ok: true, replay: true, card: live } : { ok: false, ...REFUSED.stale_programme };
    }
    if (!sameCounts(people, shown)) return { ok: false, say: 'Who has a place changed while you looked, so nothing was saved. Check the number, then try again.', reload: 'people' };
    asked = true;
    const out = await sendApply(card, [command], []).catch(cancelRefusal);
    // Tickets sold since the count: read it again, so the card shows them and the button goes.
    return out.ok === false && /^Tickets are sold/.test(out.say) ? { ...out, reload: 'people' } : out;
  } catch (e) {
    return asked || isServerRefusal(e) ? cancelRefusal(e) : { ok: false, say: 'We could not check this date first, so nothing was saved. Try again.' };
  }
}

/** Pauses the event until the day on the flyer. Nobody is emailed. Never throws. */
export async function savePause({ card, off, series }: { card: InboxCard; off: OffJob; series: EventWorkspace['series'] }): Promise<Applied> {
  if (offline()) return { ok: false, say: NOT_SENT };
  if (backOnPassed(off, londonTodayKey())) return { ok: false, say: 'The day it is back on has come, so nothing was saved.', reload: 'event' };
  const command = pauseEnvelope(off, series);
  if (!command) return { ok: false, ...REFUSED.stale_programme };
  try {
    return await sendApply(card, [command], []).catch(pauseRefusal);
  } catch (e) {
    return pauseRefusal(e);
  }
}

function pauseRefusal(e: unknown): Applied {
  const why = mapPauseError(String((e as { message?: unknown } | null)?.message ?? ''));
  if (why.kind === 'blocked' && why.nights?.length) {
    return { ok: false, say: `People have booked ${nightWords(why.nights.map((n) => n.date), londonTodayKey())}, so it was not paused. Open the event to sort that out first.` };
  }
  if (why.kind === 'retry') return { ok: false, say: 'We could not check who has booked, so it was not paused. Try again.' };
  if (why.kind === 'date') return { ok: false, say: `The back-on day must be ${why.why === 'tooFar' ? 'within a year' : 'after today'}, so it was not paused.`, reload: 'event' };
  return cancelRefusal(e);
}

export interface AddDateInput {
  card: InboxCard;
  series: EventWorkspace['series'];
  date: string;
  picture: { path: string; uploaded: string | null };
  adding: Adding | undefined;
  onUploaded: (url: string) => void;
  /** Kept on the phone before the date is asked for, so a lost answer is asked for again and not taken for somebody else's date. */
  onAdding: (adding: Adding | undefined) => void;
}

/** Adds the date with the flyer as its picture, then closes the card. The second save never adds twice. Never throws. */
export async function saveAddDate({ card, series, date, picture, adding, onUploaded, onAdding }: AddDateInput): Promise<Applied> {
  if (offline()) return { ok: false, say: NOT_SENT };
  const mine: Adding = { series: series.id, date };
  let added = !!adding?.added && adding.series === series.id && adding.date === date;
  const day = dayWord(date, londonTodayKey());
  const stillOpen = `${day} is on the calendar with this picture, but the flyer is still open. Tap again to close it: no second date is added.`;
  if (!added && dayPassed(date)) return { ok: false, say: `${day} has passed, so nothing was saved.`, reload: 'event' };
  try {
    // The add is a call of its own, so another phone's save of this card is looked for first.
    const live = await fetchCard(card.id);
    if (!live) return { ok: false, ...REFUSED.not_found };
    if (live.status === 'done') return { ok: true, replay: true, card: live };
    if (live.version !== card.version) return { ok: false, ...REFUSED.stale_version, card: live };
    if (!added) {
      const cover = await coverFor(series.id, picture, onUploaded);
      if (typeof cover !== 'string') return cover;
      onAdding(mine);
      try {
        const out = await sendAddDate(addRequest(card.id, series, date, cover));
        if (!out.ok) return { ok: false, say: LOST };
      } catch (e) {
        if (isNetworkFailure(e) || !isServerRefusal(e)) return { ok: false, say: LOST };
        onAdding(undefined);
        if (isVersionConflict(e)) return { ok: false, ...REFUSED.stale_programme };
        const why = addDateProblem(e, date);
        // Somebody else's date keeps its own picture: nothing here writes to it.
        if (why.action === 'open' || why.action === 'bring_back') return { ok: false, say: `${why.line.replace(/\.$/, '')} on the calendar, so nothing was saved and its picture stays. Open the event to change it.` };
        return { ok: false, say: why.line.replace(/ Your changes are kept\./, ''), reload: 'event' };
      }
      added = true;
      onAdding({ ...mine, added: true });
    }
    const closed = await sendApply(card, [], []).catch((): Applied => ({ ok: false, say: stillOpen }));
    return closed.ok === true ? closed : { ...closed, say: stillOpen };
  } catch {
    return { ok: false, say: added ? stillOpen : 'This could not be checked first, so nothing was saved. Try again.' };
  }
}

const NOT_SENT = 'No signal, so nothing was sent. Try again when you have signal.';
const LOST = 'The answer never came back, so we cannot tell if it is saved. Try again: it is never done twice.';

function cancelRefusal(e: unknown): Applied {
  // No code from the server (a dropped line, a gateway that gave up): it may have been saved all the same.
  if (isNetworkFailure(e) || !isServerRefusal(e)) return { ok: false, say: LOST };
  const out = refusal(e);
  // Every refusal here means the date is not as it was shown, so it is read again.
  return out.ok === true || out.reload ? out : { ...out, reload: 'event' };
}

const OFFLINE = 'No signal, so this is not saved yet. Your ticks are kept: save again when you have signal.';

function refusal(e: unknown, guests: GuestRow[] = []): Applied {
  // The answer may be lost after the save landed. Saving again is safe: a card that is done answers without a second write.
  if (isNetworkFailure(e)) return { ok: false, say: OFFLINE };
  const item = /^programme_item:(\d+)$/.exec(String((e as { details?: unknown } | null)?.details ?? ''));
  if (item) {
    const row = guests.filter((g) => g.night)[Number(item[1])];
    return { ok: false, say: `${row ? `${shortLabel(row.date)}: ` : ''}${programmeErrorCopy(e).message} Nothing was saved.`, reload: 'event' };
  }
  const text = String((e as { message?: unknown } | null)?.message ?? '');
  if (/^stale_version/.test(text)) return { ok: false, ...REFUSED.stale_version };
  if (isVersionConflict(e)) return { ok: false, ...REFUSED.stale_programme };
  if (/^(not_found|series_not_found|invalid_payload: occurrence not found)/.test(text)) {
    return { ok: false, say: 'That event or date is no longer there, so nothing was saved. Pick the event again.', reload: 'event' };
  }
  if (/^venue_has_people/.test(text)) return { ok: false, say: 'People have a place on this date. Check the number, then save again.', reload: 'people' };
  if (/^venue_check/.test(text)) return { ok: false, say: 'We could not check who has a place, so nothing was saved. Try again.', reload: 'people' };
  return { ok: false, say: commandErrorMessage(e) };
}
