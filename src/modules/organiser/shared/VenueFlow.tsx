import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Sheet } from '../p3/screens/Sheet';
import { V2Sheet } from '../p3/v2/V2Sheet';
import { LookupCredit, VenueFactsCard, VenueTime, cityCountry, underCity, useAboveKeyboard, type VenueWhere } from './VenueEditSheet';
import { TownNeeded } from './TownNeeded';
import { typedAbroad, ukHit, whereOf, type Town } from './towns';
import { FLYER_PROBLEM_COPY, FlyerError, checkFlyerBytes, checkFlyerFile, reencodeFlyer, type EncodedFlyer } from './flyerModel';
import { venueOptionsQueryKey, type VenueOption } from './publicVenues';
import { PHOTO_TIMEOUT_MS, lookupErrorCopy, lookupPostcode, lookupSearch, nearbyAddress, classifyVenueInput, setVenueSaveInFlight, venueSaveInFlight, withTimeout, type NearbyVenue, type PickedVenue } from './venueAdd';
import { uploadVenuePhoto } from './venuePhotoApi';
import {
  askAround, cardFromMap, editFact, emptyCard, fetchOwnVenue, findVenues, fixDraft, keepDraft, mergeCard, newRequestId, newVenueDraft, ownVenueKey, readDraft, saveVenue, unpickTown, venuePayload, withAround,
  type Attempt, type Candidate, type FactKey, type FlowDraft, type OwnVenue, type SavedVenue, type VenueCard,
} from './venueLookup';
import '../p3/v2/venueFind.css';

type Phase = 'idle' | 'loading' | 'slow' | 'error' | 'none' | 'list';
interface FinderRow { id: string; name: string; address: string; photo?: string; ours?: boolean; where?: VenueWhere }
const NO_PHOTO = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 44 44"><path fill="#f7f4f1" d="M0 0h44v44H0z"/><path fill="none" stroke="#b9ada2" stroke-width="2" d="M12 15h20v15H12zM12 27l6-5 5 4 4-3 5 4"/></svg>')}`;
const canPaste = () => typeof navigator !== 'undefined' && typeof navigator.clipboard?.readText === 'function';

export interface VenueFinderProps {
  phase: Phase; text: string; onText: (t: string) => void; rows?: FinderRow[]; wider?: boolean; widerBusy?: boolean; busy?: boolean;
  /** Plain words instead of "Could not check"; a line under the box. */
  problem?: string | null; hint?: string | null;
  /** Opened from "Google Maps link": one tap reads the copied link. */
  paste?: boolean;
  /** Searching outside the UK: no postcode wording. */
  abroad?: boolean;
  onGo?: () => void; onPaste?: () => void; onRow?: (id: string) => void; onNone?: () => void; onWider?: () => void; onType?: () => void; onClose: () => void;
}
/** One box for a name, a postcode or a link, then "Which one?". Nothing is picked without a tap. */
export function VenueFinder({ phase, text, onText, rows = [], wider, widerBusy, busy: off, problem, hint, paste, abroad, onGo, onPaste, onRow, onNone, onWider, onType, onClose }: VenueFinderProps) {
  const root = useAboveKeyboard();
  const busy = phase === 'loading' || phase === 'slow';
  const pasteFirst = !!paste && !text.trim();
  return (
    <V2Sheet open title={phase === 'list' ? 'Which one?' : 'Find the venue'} closeWord="Close" onClose={onClose} className="vf-sheet vf-look">
      <div ref={root} className="vf-kb" data-testid="venue-find">
        <input className="vf-in vf-in-link" data-testid="vf-input" aria-label={abroad ? 'Venue name or Google Maps link' : 'Venue name, postcode or Google Maps link'} placeholder={abroad ? 'Name or Google Maps link' : 'Name, postcode or Google Maps link'} autoComplete="off" maxLength={2000} value={text} onChange={(e) => onText(e.target.value)} />
        {hint && <p className="vf-red" role="alert" data-testid="vf-type-first">{hint}</p>}
        {phase === 'error' && <p className="vf-red" role="alert" data-testid="vf-error">{problem ?? 'Could not check'}</p>}
        {phase === 'none' && <p className="vf-red" role="alert" data-testid="vf-error">{abroad ? 'Nothing found. Try a Google Maps link.' : 'Nothing found. Try the postcode or a Google Maps link.'}</p>}
        {phase !== 'list' && <button type="button" className="vf-main" data-testid="vf-go" disabled={busy} onClick={pasteFirst ? onPaste : onGo}>{busy ? 'Looking\u2026' : phase === 'error' ? 'Try again' : pasteFirst ? 'Paste link' : 'Find it'}</button>}
        {phase === 'idle' && <p className="vf-why">In Google Maps, tap Share, then Copy link, and paste it here.</p>}
        {phase === 'slow' && <p className="vf-why" role="status">This is taking longer than usual. Keep waiting, or type the venue in.</p>}
        {(phase === 'slow' || (onType && (phase === 'error' || phase === 'none'))) && <button type="button" className="vf-ghost" data-testid="vf-type" onClick={onType}>Type it in</button>}
        {phase === 'list' && (
          <>
            <div className="vf-ways" data-testid="vf-results">
              {rows.map((r) => (
                <button key={r.id} type="button" data-testid="vf-row" disabled={off} onClick={() => onRow?.(r.id)}>
                  <img src={r.photo || NO_PHOTO} alt="" width={44} height={44} style={{ flex: 'none', width: 44, height: 44, objectFit: 'cover', borderRadius: 10 }} loading="lazy" />
                  <span>{r.name}<small>{r.address}{r.ours && ' \u00b7 already on Bachata Calendar'}</small>{r.where?.abroad && <small>{cityCountry(r.where)}</small>}{r.where && underCity(r.where) && <small>{underCity(r.where)}</small>}</span><i aria-hidden="true">&rsaquo;</i>
                </button>
              ))}
            </div>
            <button type="button" className="vf-ghost" data-testid="vf-none" disabled={off} onClick={onNone}>None of these</button>
          </>
        )}
        {(phase === 'list' || (phase === 'none' && onWider)) && !wider && <button type="button" className="vf-link" data-testid="vf-wider" disabled={off || widerBusy} onClick={onWider}>{widerBusy ? 'Looking\u2026' : 'Search wider'}</button>}
        {phase === 'list' && <LookupCredit abroad={abroad} />}
      </div>
    </V2Sheet>
  );
}

/** "Is it X?": the save found a venue already there. */
export function VenueDuplicate({ matches, busy, error, photoNote, where, onUse, onDifferent, onClose }: { matches: NearbyVenue[]; busy?: boolean; error?: string | null; photoNote?: boolean; where?: VenueWhere; onUse?: (v: NearbyVenue) => void; onDifferent?: () => void; onClose: () => void }) {
  const one = matches.length === 1;
  return (
    <Sheet title="Add a venue" onClose={onClose}>
      <span className="vam-fresh" aria-hidden="true" />
      <div className="vam vam-stack" role="alert" data-testid="venue-add-nearby">
        <strong>{one ? `Is it ${matches[0].name}?` : 'Is it one of these?'}</strong>
        {where?.abroad && <p className="vam-why">{[cityCountry(where), underCity(where)].filter(Boolean).join(' \u00b7 ')}</p>}
        <VenueTime where={where} />
        {photoNote && <p className="vam-why">Your photo is only added to a new venue.</p>}
        {matches.map((m) => (
          <div key={m.id} className="p3-stack-s">
            <p className="vam-why">We already have a venue {Math.round(m.distance_m)} m away: {[m.name, nearbyAddress(m)].filter(Boolean).join(', ')}.</p>
            <button type="button" className="vam-main" disabled={busy} onClick={() => onUse?.(m)} data-testid="venue-add-use-nearby">{one ? 'Yes, use that one' : 'Yes, use this one'}</button>
          </div>
        ))}
        <button type="button" className="vam-ghost" disabled={busy} onClick={onDifferent} data-testid="venue-add-confirm-new">No, it is a different place</button>
        {error && <p className="vam-red" data-testid="venue-add-error">{error}</p>}
      </div>
    </Sheet>
  );
}

/** A picked picture, checked and re-encoded, with its preview address. */
function usePhoto() {
  const [enc, setEnc] = useState<EncodedFlyer | null>(null);
  const [url, setUrl] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => () => { if (url && typeof URL.revokeObjectURL === 'function') URL.revokeObjectURL(url); }, [url]);
  const clear = () => { setEnc(null); setUrl(''); setProblem(null); };
  const pick = async (f: File) => {
    setProblem(null); setBusy(true);
    try {
      const bad = checkFlyerFile(f) ?? await checkFlyerBytes(f);
      if (bad) { setProblem(FLYER_PROBLEM_COPY[bad]); return; }
      const e = await reencodeFlyer(f);
      setEnc(e); setUrl(URL.createObjectURL(e.blob));
    } catch (e) { setProblem(FLYER_PROBLEM_COPY[e instanceof FlyerError ? e.problem : 'not_image']); } finally { setBusy(false); }
  };
  return { enc, url, problem, busy, pick, clear };
}
const cardWhere = (c: VenueCard) => whereOf({ city: c.facts.city.value, code: c.country, pin: c.pin });
const withPhoto = (c: VenueCard, url: string): VenueCard['facts'] => (url ? { ...c.facts, photo: { value: url } } : c.facts);
const SAVING_LAST = 'Saving your last venue\u2026 Try again in a moment.';
const PHOTO_FAILED = 'The photo didn\u2019t upload. Try again.';

interface FlowProps {
  initialText?: string; paste?: boolean;
  onPickListed: (v: VenueOption) => void | Promise<unknown>; onPickNew: (v: PickedVenue) => void; onPickNearby: (v: NearbyVenue) => void; onClose: () => void;
  /** "Start again" leaves for the caller's own first step; without it, back to the empty box. */
  onRestart?: () => void;
  /** The event's venue is outside the UK: no postcode wording in the box. */
  abroad?: boolean;
}
/** Find box, "Which one?", "Is this it?" or "Type it in", then "Is it X?": the one way a new venue is added (venue_save_v3). */
export function VenueFlow({ initialText = '', paste, onPickListed, onPickNew: pickedNew, onPickNearby, onClose, onRestart, abroad }: FlowProps) {
  const qc = useQueryClient();
  const [draftKey] = useState(newVenueDraft);
  const [draft] = useState(() => readDraft<FlowDraft>(draftKey));
  const [text, setText] = useState(initialText || draft?.text || '');
  const [phase, setPhase] = useState<Phase>('idle');
  const [problem, setProblem] = useState<string | null>(null);
  const [hint, setHint] = useState<string | null>(null);
  const [found, setFound] = useState<Candidate[]>([]);
  const [base, setBase] = useState<VenueCard | null>(null);
  const [wide, setWide] = useState<'no' | 'busy' | 'done'>('no');
  const [mode, setMode] = useState<'isit' | 'typed'>(draft?.mode ?? 'isit');
  const [card, setCard] = useState<VenueCard | null>(draft?.card ?? null);
  const [around, setAround] = useState<{ busy: boolean; postcodes: string[]; note: string | null; slow: boolean }>({ busy: false, postcodes: [], note: null, slow: false });
  // The spot was just worked out: bring the map into view, so the pin is checked before the next tap saves.
  const [placed, setPlaced] = useState(false);
  useEffect(() => { if (placed) document.querySelector('[data-testid="venue-pin-note"]')?.scrollIntoView?.({ block: 'end' }); }, [placed]);
  const [dup, setDup] = useState<NearbyVenue[] | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<SavedVenue | null>(null);
  const [townRefused, setTownRefused] = useState(false);
  // Saved with no listed town near its pin: its town is asked for before it is handed back.
  const [townFor, setTownFor] = useState<SavedVenue | null>(null);
  const onPickNew = (v: SavedVenue) => { if (v.town_needed) { setSaved(null); setTownFor(v); } else pickedNew(v); };
  const photo = usePhoto();
  const req = useRef(draft?.requestId || newRequestId());
  const sent = useRef(draft?.sent);
  const seq = useRef(0); const aSeq = useRef(0); const lock = useRef(false); const gone = useRef(false); const uploaded = useRef('');
  useEffect(() => { const s = seq; const a = aSeq; gone.current = false; return () => { gone.current = true; s.current++; a.current++; }; }, []);

  // Kept until saved: the words in the box, and a card once something on it is the person's own (or a try may have landed).
  const mine = !!card && (mode === 'typed' || !!card.pinHand || Object.values(card.facts).some((f) => f.hand));
  const finished = useRef(false);
  const keep = () => {
    if (finished.current) return;
    const kept = mine || (card && sent.current) ? card : null;
    keepDraft(draftKey, text.trim() || kept ? { text, mode, card: kept, requestId: req.current, sent: kept ? sent.current : undefined } satisfies FlowDraft : null);
  };
  useEffect(keep);
  // Saved or picked: the draft goes for good, so the same venue cannot be made twice.
  const drop = () => { finished.current = true; keepDraft(draftKey, null); void qc.invalidateQueries({ queryKey: venueOptionsQueryKey }); };

  const look = async (c: VenueCard) => {
    const n = ++aSeq.current;
    setAround((a) => ({ ...a, busy: true, slow: false }));
    const a = await askAround(c);
    if (n !== aSeq.current) return;
    setCard((now) => (now ? withAround(now, a) : now));
    setAround({ busy: false, postcodes: a.postcodes, note: a.pinNote, slow: a.slow });
  };
  const openCard = (c: VenueCard, m: 'isit' | 'typed') => {
    // Another place is another save: a retry id never carries over to it.
    req.current = newRequestId(); sent.current = undefined;
    seq.current++; aSeq.current++;
    setMode(m); setCard(c); setError(null); setTownRefused(false); setAround({ busy: false, postcodes: [], note: null, slow: false });
    if (c.pin && c.ask) void look(c);
  };
  const typeIn = () => {
    const t = text.trim(); const kind = classifyVenueInput(t);
    // What the person typed is theirs; what the postcode or link said is only the start.
    openCard(base ?? emptyCard(kind === 'postcode' ? { postcode: t.toUpperCase() } : kind === 'search' ? { name: t } : {}, true), 'typed');
  };
  const find = async (given?: string) => {
    const q = (given ?? text).trim();
    if (!q) { setHint(paste ? 'Paste the link in the box first.' : 'Type it first.'); return; }
    const n = ++seq.current;
    setHint(null); setProblem(null); setPhase('loading'); setBase(null); setWide('no');
    const slow = setTimeout(() => { if (n === seq.current) setPhase('slow'); }, 4000);
    const r = await findVenues(q);
    clearTimeout(slow);
    if (n !== seq.current) return;
    setBase(r.base); setFound(r.candidates);
    if (r.problem) { setProblem(r.problem === 'failed' ? null : r.problem); setPhase('error'); return; }
    const only = r.candidates.length === 1 ? r.candidates[0] : null;
    if (only && !only.venueId && only.strong) { setPhase('list'); openCard(only.card, 'isit'); return; }
    // A link with its own pin and nothing else near: that place, to check.
    if (!r.candidates.length && r.base && classifyVenueInput(q) === 'link') { setPhase('none'); openCard(r.base, r.base.facts.name.value ? 'isit' : 'typed'); return; }
    setPhase(r.candidates.length ? 'list' : 'none');
  };
  const pasteLink = async () => {
    const n = ++seq.current;
    let t = '';
    try { t = (await navigator.clipboard.readText()).trim(); } catch { /* not allowed: paste by hand */ }
    if (n !== seq.current) return;
    if (!t) { setHint('Paste the link in the box first.'); return; }
    setText(t); void find(t);
  };
  // The phone's own search: misses, and anywhere outside London.
  const searchWider = async () => {
    const n = ++seq.current;
    setWide('busy'); setPhase(found.length ? 'list' : 'loading');
    const r = await lookupSearch(text.trim());
    if (n !== seq.current) return;
    const more = r.value.filter((m) => !found.some((f) => f.card.facts.name.value.toLowerCase() === m.name.toLowerCase() && f.card.pin && Math.abs(f.card.pin.lat - m.lat) < 0.001 && Math.abs(f.card.pin.lng - m.lng) < 0.001))
      .map((m, i): Candidate => ({ key: `w${i}`, venueId: null, strong: false, closed: false, card: cardFromMap({ ...m, name: m.name || m.street }) }));
    if (!r.ok) { setWide('no'); setProblem(r.reason === 'slow_down' ? lookupErrorCopy(r.reason) : null); setPhase('error'); return; }
    setWide('done'); setFound([...found, ...more]); setPhase(found.length + more.length ? 'list' : 'none');
  };
  const pickRow = async (id: string) => {
    const c = found.find((f) => f.key === id);
    if (!c || saving) return;
    if (!c.venueId) { openCard(c.card, 'isit'); return; }
    // One of ours: used as it is, nothing is saved over it.
    const f = c.card.facts;
    drop(); setSaving(true);
    try { await onPickListed({ id: c.venueId, name: f.name.value, neighbourhood: null, city_name: f.city.value || null, address: f.street.value || null, postcode: f.postcode.value || null }); } finally { if (!gone.current) setSaving(false); }
  };

  /** Typed in, no pin yet: find the spot, then show it. The next tap saves. */
  const place = async (c: VenueCard) => {
    const v = (k: FactKey) => c.facts[k].value.trim();
    const where = [v('street'), v('city'), v('postcode')].filter(Boolean).join(', ');
    if (!where) { setError('Add the street, city or postcode, so we can place it on the map.'); return; }
    const byCode = classifyVenueInput(v('postcode')) === 'postcode' ? await lookupPostcode(v('postcode')) : null;
    let wider = byCode?.ok ? null : await lookupSearch(where);
    const near = wider?.ok ? ukHit(wider.value, v('city')) : undefined;
    const abroad = byCode?.ok || near ? undefined : await typedAbroad(v('city'));
    if (abroad) wider = await lookupSearch(where, abroad);
    if (gone.current) return;
    const at = byCode?.ok ? byCode.value : near ?? (wider?.ok ? wider.value[0] : null);
    if (at && at.lat !== null && at.lng !== null) { const next = { ...c, pin: { lat: at.lat, lng: at.lng } }; setCard(next); setPlaced(true); void look(next); return; }
    const down = (wider && !wider.ok) || byCode?.reason === 'lookup_unavailable';
    setError(down ? 'Could not check where this is. What you typed is kept. Try again.' : 'We can\u2019t find that address on the map. Check it, or start again with a Google Maps link.');
  };
  // One id for every try, so a photo save whose answer was lost is answered again, not refused as out of date.
  const [photoReq] = useState(newRequestId);
  const attach = async (v: SavedVenue): Promise<boolean> => {
    if (!photo.enc) return true;
    try {
      uploaded.current ||= await withTimeout(uploadVenuePhoto(v.id, photo.enc), PHOTO_TIMEOUT_MS);
      const r = await saveVenue({ venueId: v.id, version: v.version, facts: { photo_url: [uploaded.current] }, sources: { photo_url: 'hand' }, requestId: photoReq });
      return r.kind === 'ok';
    } catch { return false; }
  };
  const save = async (differentPlace = false) => {
    if (!card || lock.current) return;
    if (venueSaveInFlight()) { setError(SAVING_LAST); return; }
    lock.current = true; setSaving(true); setError(null);
    let flagged = false; // only the sheet that raised the shared flag may lower it
    try {
      if (!card.pin) { await place(card); return; }
      setVenueSaveInFlight(true); flagged = true;
      const p = venuePayload(card, undefined, sent.current);
      const a: Attempt = { ...p, requestId: req.current, differentPlace, sent: sent.current };
      const r = await saveVenue(a);
      if (r.uncertain) sent.current ??= p.facts;
      if (r.kind === 'ok' && r.venue) {
        // Closed while saving: the venue is in the list, and the draft is gone so it cannot be made twice.
        drop();
        const ok = await attach(r.venue);
        if (gone.current) return;
        if (ok) onPickNew(r.venue); else { setSaved(r.venue); setSaving(false); }
        return;
      }
      if (gone.current) { keep(); return; }
      if (r.kind === 'nearby' && r.venues?.length) setDup(r.venues); else if (r.kind === 'town') { setDup(null); setTownRefused(true); setCard((c) => c && unpickTown(c)); setError(r.message ?? null); } else { setError(r.message ?? null); if (r.kind !== 'error') setError('Couldn\u2019t save the venue. What you typed is kept. Try again.'); }
    } finally { lock.current = false; if (flagged) setVenueSaveInFlight(false); if (!gone.current && !finished.current) setSaving(false); }
  };
  const retryPhoto = async () => {
    if (!saved || lock.current) return;
    lock.current = true; setSaving(true);
    const ok = await attach(saved);
    lock.current = false; setSaving(false);
    if (ok) onPickNew(saved);
  };
  const restart = () => {
    keepDraft(draftKey, null); photo.clear(); req.current = newRequestId(); sent.current = undefined;
    aSeq.current++; setCard(null); setError(null); setText(''); setPhase('idle'); setFound([]); setBase(null);
    onRestart?.();
  };

  if (townFor) return <TownNeeded venue={townFor} typed={card?.facts.city.value} country={card?.country} onDone={(v) => { void qc.invalidateQueries({ queryKey: venueOptionsQueryKey }); pickedNew(v); }} />;
  if (saved) {
    return (
      <Sheet title="Add a venue" onClose={() => onPickNew(saved)}>
        <div className="vam vam-stack" role="alert" data-testid="venue-add-photo-failed">
          <strong>Venue saved. The photo didn&rsquo;t upload.</strong>
          <button type="button" className="vam-main" disabled={saving} onClick={() => void retryPhoto()} data-testid="venue-add-photo-retry">Try again</button>
          <button type="button" className="vam-ghost" disabled={saving} onClick={() => onPickNew(saved)} data-testid="venue-add-photo-skip">Skip photo</button>
        </div>
      </Sheet>
    );
  }
  if (dup) return <VenueDuplicate matches={dup} where={card ? cardWhere(card) : undefined} busy={saving} error={error} photoNote={!!photo.enc} onUse={(v) => { drop(); onPickNearby(v); }} onDifferent={() => void save(true)} onClose={() => { setDup(null); setError(null); }} />;
  if (card) {
    const edit = (k: FactKey, value: string, town?: Town) => {
      if (k === 'photo') photo.clear();
      const c = editFact(card, k, value, town);
      // A spot worked out from the old address no longer fits.
      // A link's own pin stays; a postcode's pin only follows the postcode.
      const from = classifyVenueInput(text);
      const stale = mode === 'typed' && !townRefused && !card.pinHand && from !== 'link' && (from === 'postcode' ? ['postcode'] : ['street', 'city', 'postcode']).includes(k);
      setCard(stale ? { ...c, pin: null } : c);
      if (stale) { aSeq.current++; setPlaced(false); setAround({ busy: false, postcodes: [], note: null, slow: false }); }
    };
    return (
      <VenueFactsCard mode={mode} where={cardWhere(card)} townRefused={townRefused} facts={withPhoto(card, photo.url)} onEdit={edit} pin={card.pin}
        onPin={(lat, lng) => { const c = { ...card, pin: { lat, lng }, pinHand: true }; setCard(c); void look(c); }}
        pinNote={around.note ?? (mode === 'typed' && card.pin ? 'Drag the pin if it\u2019s in the wrong spot' : null)} postcodes={card.facts.postcode.value ? [] : around.postcodes} checking={around.busy} checkText={around.slow ? lookupErrorCopy('slow_down') : null}
        onPhoto={(f) => void photo.pick(f)} photoProblem={photo.problem} photoBusy={photo.busy}
        saving={saving} saveFailed={!!error} saveError={error} onRetry={() => void look(card)} onSave={() => void save()} onClose={onClose} onRestart={restart} />
    );
  }
  const shown: FinderRow[] = found.map(({ key, venueId, closed, card: c }) => ({
    id: key, name: c.facts.name.value, address: [[c.facts.street.value, c.facts.postcode.value].filter(Boolean).join(', ') || c.facts.city.value, closed ? 'may have closed' : ''].filter(Boolean).join(' \u00b7 '), photo: c.facts.photo.value, ours: !!venueId, where: cardWhere(c),
  }));
  return (
    <VenueFinder phase={phase} text={text} problem={problem} hint={hint} rows={shown} wider={wide === 'done'} widerBusy={wide === 'busy'} busy={saving} paste={paste && canPaste()} abroad={abroad}
      onText={(t) => { seq.current++; setText(t); setHint(null); setPhase('idle'); setWide('no'); }}
      onGo={() => void find()} onPaste={() => void pasteLink()} onRow={(id) => void pickRow(id)} onNone={typeIn} onType={typeIn} onWider={() => void searchWider()} onClose={onClose} />
  );
}

interface FixDraft { card: VenueCard; requestId: string; sent?: Record<string, unknown> }
const LOCKED: FactKey[] = ['name', 'street', 'city', 'postcode'];
/** "Fix venue details": the creator changes a saved venue. Only what changed is sent, with the version it was read at. */
export function VenueFix({ venue, onClose }: { venue: OwnVenue; onClose: () => void }) {
  const qc = useQueryClient();
  const key = fixDraft(venue.id);
  const [draft] = useState(() => readDraft<FixDraft>(key));
  const [from, setFrom] = useState(venue);
  const [card, setCard] = useState<VenueCard>(() => (draft ? rebase(draft.card, venue) : venue.card));
  const [state, setState] = useState<{ saving?: boolean; stale?: boolean; shared?: boolean; town?: boolean; error?: string | null }>({});
  const [townFor, setTownFor] = useState<SavedVenue | null>(null);
  const photo = usePhoto();
  const req = useRef(draft?.requestId || newRequestId());
  const sent = useRef(draft?.sent);
  const lock = useRef(false); const gone = useRef(false); const uploaded = useRef<{ enc: EncodedFlyer; url: string } | null>(null);
  useEffect(() => { gone.current = false; return () => { gone.current = true; }; }, []);
  const mine = !!card.pinHand || Object.values(card.facts).some((f) => f.hand);
  const finished = useRef(false);
  const keep = () => keepDraft(key, !finished.current && (mine || sent.current) ? { card, requestId: req.current, sent: sent.current } satisfies FixDraft : null);
  useEffect(keep);

  const refresh = () => [venueOptionsQueryKey, ownVenueKey(from.id), ['event-page-snapshot']].forEach((queryKey) => void qc.invalidateQueries({ queryKey }));
  const save = async () => {
    if (lock.current) return;
    lock.current = true; setState((s) => ({ ...s, saving: true, error: null }));
    let next: typeof state = {};
    try {
      const p = venuePayload(card, from, sent.current);
      const rest = from.raw.photos.slice(1);
      if (photo.enc) {
        if (uploaded.current?.enc !== photo.enc) {
          try { uploaded.current = { enc: photo.enc, url: await withTimeout(uploadVenuePhoto(from.id, photo.enc), PHOTO_TIMEOUT_MS) }; } catch { next = { error: PHOTO_FAILED }; return; }
        }
        p.facts.photo_url = [uploaded.current.url, ...rest];
      } else if (card.facts.photo.hand && !card.facts.photo.value && from.raw.photos.length) p.facts.photo_url = rest;
      else if (sent.current && 'photo_url' in sent.current) p.facts.photo_url = from.raw.photos;
      if ('photo_url' in p.facts) p.sources.photo_url = 'hand';
      // Nothing changed: nothing is sent (unless an earlier try may have landed).
      if (!Object.keys(p.facts).length && !sent.current) { keepDraft(key, null); onClose(); return; }
      const r = await saveVenue({ ...p, venueId: from.id, version: from.version, requestId: req.current, sent: sent.current });
      if (r.uncertain) sent.current ??= p.facts;
      if (r.kind === 'ok') {
        finished.current = true; keepDraft(key, null);
        refresh();
        if (!gone.current) { if (r.venue?.town_needed) setTownFor(r.venue); else onClose(); }
      } else if (r.kind === 'town' && state.shared) next = { error: 'This venue has no town we know, and its address is locked. Message us on WhatsApp.' };
      else if (r.kind === 'town') { setCard(unpickTown); next = { town: true, error: r.message ?? null }; }
      else if (r.kind === 'stale') next = { stale: true };
      else if (r.kind === 'shared') {
        // The server names the lock: put the locked facts back, keep the rest as typed.
        setCard((c) => ({ ...c, pin: from.card.pin, pinHand: false, facts: { ...c.facts, ...Object.fromEntries(LOCKED.map((k) => [k, from.card.facts[k]])) } }));
        next = { shared: true, error: 'The name, address and pin went back to how they were. Save again to keep your other changes.' };
      } else if (r.kind === 'nearby') next = { error: `${r.venues?.[0]?.name ?? 'Another venue'} is already on Bachata Calendar at this spot. Check the name and pin.` };
      else next = { error: r.message ?? null };
      if (gone.current && r.kind !== 'ok') keep();
    } finally { lock.current = false; if (!gone.current) setState((s) => ({ shared: s.shared, ...next })); }
  };
  const reload = async () => {
    setState((s) => ({ ...s, saving: true }));
    try {
      const fresh = await fetchOwnVenue(from.id, from.card.facts.city.value);
      if (!fresh) { setState((s) => ({ shared: s.shared, error: 'Only the person who added this venue can change it.' })); return; }
      setCard((c) => rebase(c, fresh)); setFrom(fresh); req.current = newRequestId(); sent.current = undefined;
      setState((s) => ({ shared: s.shared }));
    } catch { setState((s) => ({ ...s, saving: false, stale: true })); }
  };
  if (townFor) return <TownNeeded venue={townFor} typed={card.facts.city.value} country={card.country} onDone={() => { refresh(); onClose(); }} />;
  return (
    <VenueFactsCard mode="fix" where={cardWhere(card)} townRefused={state.town} facts={withPhoto(card, photo.url)} pin={card.pin} shared={state.shared} saving={state.saving} changed={state.stale} saveFailed={!!state.error} saveError={state.error}
      onEdit={(k, value, town) => { if (k === 'photo') photo.clear(); setCard((c) => editFact(c, k, value, town)); }} onPin={(lat, lng) => setCard((c) => ({ ...c, pin: { lat, lng }, pinHand: true }))}
      onPhoto={(f) => void photo.pick(f)} photoProblem={photo.problem} photoBusy={photo.busy} onSave={() => void save()} onReload={() => void reload()} onClose={onClose} />
  );
}
/** What was typed, over the venue as it is now. */
function rebase(typed: VenueCard, now: OwnVenue): VenueCard {
  const c = mergeCard(typed.facts, now.card);
  return typed.pinHand ? { ...c, pin: typed.pin, pinHand: true } : c;
}

