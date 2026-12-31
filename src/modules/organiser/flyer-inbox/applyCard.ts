/** Saving one card: people check, picture upload, then one all-or-nothing call that also closes the card. */
import { supabase } from '@/integrations/supabase/client';
import { uploadEventPicture } from '../events/media';
import { cityForVenue } from '../p3/data/details';
import { checkVenuePeople, type VenuePeople, type VenueTarget } from '../p3/data/venueChange';
import { commandErrorMessage, isNetworkFailure, isVersionConflict } from '../shared/selfServeErrors';
import type { CommandEnvelope } from '../shared/seriesCommands';
import { offline } from './cardData';
import { commandsFor, type Plan, type PlanInput, type Ticked } from './changePlan';
import { saveStatus, type InboxCard } from './inboxApi';
import { shortLabel } from '../p3/v2/whenModel';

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
  not_read: { say: 'This flyer was never read, so it cannot be saved. Try reading it again.', reload: 'card' },
  stale_programme: { say: 'The event changed since you opened this. Here is the latest: check it, then save again.', reload: 'event' },
};

export async function sendApply(card: InboxCard, commands: CommandEnvelope[]): Promise<Applied> {
  const { data, error } = await (supabase as unknown as UntypedRpc).rpc('flyer_inbox_apply_v1', {
    p_card_id: card.id, p_expected_version: card.version, p_items: commands.map((envelope) => ({ envelope })), p_programmes: [],
  });
  if (error) throw error;
  const r = data as { ok?: unknown; replay?: unknown; reason?: unknown; card?: InboxCard; dates?: { date?: string }[] } | null;
  if (r?.ok === true) return { ok: true, replay: r.replay === true, card: r.card ?? null };
  const reason = String(r?.reason ?? '');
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
}

const samePeople = (a: VenuePeople, b: VenuePeople | null) => !!b && a.holders === b.holders && a.guestList === b.guestList;

/** Never throws. A refusal at any step means nothing on the calendar changed. */
export async function saveCard({ card, input, plan, rows, ownPictures, picture, people, onUploaded }: SaveInput): Promise<Applied> {
  try {
    let cityId: string | null = null;
    if (rows.has('venue') && plan.venueId) {
      const seen = await checkVenuePeople(targetOf(input), plan.venueId);
      if (!samePeople(seen, people)) return { ok: false, say: 'Who has a place changed while you looked. Check the number, then save again.', reload: 'people' };
      cityId = await cityForVenue(plan.venueId, input.venues);
    }
    let coverUrl = picture?.uploaded ?? null;
    if (picture && !coverUrl) {
      // Downloaded here, not taken from the link on screen: that one stops working after an hour.
      const { data, error } = await supabase.storage.from('flyer-inbox').download(picture.path);
      if (error || !data) return { ok: false, say: offline() ? OFFLINE : 'The flyer picture could not be opened, so nothing was saved. Try again.' };
      try {
        coverUrl = await uploadEventPicture(input.ws.series.id, new File([data], picture.path.split('/').pop() ?? 'flyer', { type: data.type }));
      } catch (e) {
        return { ok: false, say: offline() ? OFFLINE : `${(e as Error).message} Nothing was saved.` };
      }
      onUploaded(coverUrl);
    }
    const commands = commandsFor(input, plan, { rows, coverUrl, cityId, ownPictures });
    if (!commands.length) return { ok: false, say: 'Nothing is ticked, so nothing was saved.' };
    let ready = card;
    if (card.status === 'failed') {
      const out = await saveStatus(card, 'ready');
      if (!out.ok) return { ok: false, ...REFUSED.stale_version, card: out.card ?? undefined };
      ready = out.card;
    }
    const applied = await sendApply(ready, commands).catch((e: unknown) => refusal(e));
    return ready !== card && !applied.ok && !applied.card ? { ...applied, card: ready } : applied;
  } catch (e) {
    return refusal(e);
  }
}

const OFFLINE = 'No signal, so this is not saved yet. Your ticks are kept: save again when you have signal.';

function refusal(e: unknown): Applied {
  // The answer may be lost after the save landed. Saving again is safe: a card that is done answers without a second write.
  if (isNetworkFailure(e)) return { ok: false, say: OFFLINE };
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
