import { Suspense, lazy, useEffect, useRef, useState, type InputHTMLAttributes, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Sheet } from '../p3/screens/Sheet';
import { useVenueOptions, venueOptionsQueryKey, type VenueOption } from './publicVenues';
import {
  FLOORS, WATER_FREE, WATER_NONE, addProblem, classifyVenueInput, clearDraft, createVenue, lookupErrorCopy, nearbyAddress, loadDraft, lookupLink, lookupPostcode,
  lookupSearch, lookupDetails, fillFromDetails, type AddressKey, cleanWebsite, saveDraft, setVenueSaveInFlight, withTimeout, PHOTO_TIMEOUT_MS, editAddress, pickTown, placeKey, setName, setPin, floorLabel, type Details, type Extras, type Facts, type MapResult, type NearbyVenue, type Place, type PickedVenue,
} from './venueAdd';
import { FLYER_ACCEPT, FLYER_PROBLEM_COPY, FlyerError, checkFlyerBytes, checkFlyerFile, reencodeFlyer, type EncodedFlyer } from './flyerModel';
import { setVenuePhoto, uploadVenuePhoto } from './venuePhotoApi';
import { flags } from '@/lib/featureFlags';
import { VenueFlow } from './VenueFlow';
import { TownNeeded } from './TownNeeded';
import { TownPicks } from './TownPicks';
import { whereOf } from './towns';
import { AskTown, VenueTime, cityCountry, underCity, type VenueWhere } from './VenueEditSheet';
import './venueAddMatch.css';

const VenueMiniMap = lazy(() => import('./VenueMiniMap'));
const TAP = { minHeight: 48 } as const;
const tap = (on: boolean) => `p3-btn${on ? '' : ' p3-btn-line'}`;
const norm = (s: string) => s.toLowerCase();

/** Hold mode (the organiser set-up, S19): the place is checked for a venue already nearby and handed back through onPickNew. Nothing is saved here. */
interface VenueHold { nearby: (lat: number, lng: number) => Promise<NearbyVenue[]> }
/** What onPickNew hands back in hold mode: the place itself (id ''), for the caller's own final save. `confirm_new`: the person said it is not one of the venues nearby. */
export interface HeldVenue extends PickedVenue { lat: number; lng: number; address: string; postcode: string; /** The listed town picked for it. */ town_key?: string; /** ISO code, when known. */ country?: string; confirm_new?: boolean }
export const isHeldVenue = (v: PickedVenue): v is HeldVenue => typeof (v as HeldVenue).lat === 'number' && typeof (v as HeldVenue).lng === 'number';

interface Props { /** Signed in: the event's venue is outside the UK, so the finder has no postcode wording. */ abroad?: boolean; onPickListed: (v: VenueOption) => void; onPickNew: (v: PickedVenue) => void; onPickNearby: (v: NearbyVenue) => void; onClose: () => void; initialQuery?: string; look?: 'match';
  /** Off by default: without it the sheet creates the venue exactly as before. */
  hold?: VenueHold;
  /** Match look: a place the organiser already picked on the "Which one is it?" list. Opens straight on "Is this it?" (draft ignored). */
  initialPlace?: Place;
  /** Match look: leave the add flow for the caller's own screen ("No, start again"). Without it, start again clears the place as before. */
  onRestart?: () => void;
  /** Hold mode: where the venue is, when it is not a plain London one. */
  where?: VenueWhere;
  /** Match look: open on the form rather than "Is this it?". */
  openDetails?: boolean;
  /** Hold mode: the save found no listed town near the pin, so the town is asked for whatever is in the box. `townSeed`: towns offered while it is empty. */
  townRefused?: boolean; townSeed?: string }

/** One box -> check card -> save. Every path ends at the check card; typed input survives every error. */
const WEB_BAD = 'That website doesn\u2019t look right';
const STILL_FAILED = 'Still didn\u2019t upload. Try again later or skip.';

/** Where the event page look is on, adding a venue is the new finder and card (VenueFlow). Sign-up (`hold`) keeps its own card: nothing is saved there. */
export function VenueAddSheet(props: Props) {
  if (flags.organiserMatchEventPage && !props.hold && !props.look) {
    return <VenueFlow initialText={props.initialQuery} onPickListed={props.onPickListed} onPickNew={props.onPickNew} onPickNearby={props.onPickNearby} onClose={props.onClose} onRestart={props.onRestart} abroad={props.abroad} />;
  }
  return <PlaceSheet {...props} />;
}

function PlaceSheet({ onPickListed, onPickNew, onPickNearby, onClose, initialQuery, look, initialPlace, onRestart, hold, where: given, openDetails, townRefused, townSeed }: Props) {
  const match = look === 'match';  // Match look: no focus ring while the sheet opens; the first key press (keyboard use) brings the ring back.
  const [fresh, setFresh] = useState(true);
  useEffect(() => {
    if (!match) return;
    const off = () => setFresh(false);
    document.addEventListener('keydown', off, { once: true });
    return () => document.removeEventListener('keydown', off);
  }, [match]);
  // With initialPlace the stored draft is used only when it is that same place (also after its pin was dragged), so typed input survives a reopen.
  const draft = useRef((() => {
    const d = loadDraft();
    if (!initialPlace) return d;
    const a = d?.place;
    return a && (a.osm || a.lat !== null) && placeKey(a) === placeKey(initialPlace) ? d : null;
  })()).current;
  const qc = useQueryClient();
  const venues = useVenueOptions();
  const [q, setQ] = useState(draft ? draft.q : (initialQuery ?? ''));
  const [place, setPlace] = useState<Place | null>(draft?.place ?? initialPlace ?? null);
  const [hint, setHint] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  // The place itself says where it is (its country, else its pin); before one is picked, what the caller knows. A London place gets none.
  const placed = place && place.lat !== null ? whereOf({ city: place.city, code: place.country, pin: place }) : undefined;
  const where: VenueWhere | undefined = !place || place.lat === null ? given
    : !placed ? (given?.abroad ? undefined : given)
      : !place.country && given?.abroad ? { ...given, city: place.city.trim(), ...(place.city.trim() === given.city ? {} : { district: undefined }) } : { ...placed, ...(given?.abroad && given.city === placed.city && given.district ? { district: given.district } : {}) };
  const abroad = !!where?.abroad;
  const postWord = abroad ? 'Postal code' : 'Postcode';
  // Saved, but not public until it has a town.
  const [townFor, setTownFor] = useState<PickedVenue | null>(null);
  const [busy, setBusy] = useState(false);
  const [results, setResults] = useState<MapResult[] | null>(null);
  const [nearby, setNearby] = useState<NearbyVenue[] | null>(null);
  const [typeThis, setTypeThis] = useState(false);
  const [answer, setAnswer] = useState<{ key: string; value: Details | null } | null>(null);
  // The photo is picked and re-encoded on the card. The draft keeps text only (a blob is not stored); a failed create keeps it in state.
  const [photo, setPhoto] = useState<EncodedFlyer | null>(null);
  const [photoProblem, setPhotoProblem] = useState<string | null>(null);
  // Set once the venue exists but its photo did not go up. The venue is never created twice.
  const [savedVenue, setSavedVenue] = useState<PickedVenue | null>(null);
  // Public URL of an upload that worked, kept so a retry never uploads a second object.
  const [uploadedUrl, setUploadedUrl] = useState<string | null>(null);
  const [retryProblem, setRetryProblem] = useState<string | null>(null);
  // Preview object URL: made in the pick handler (not in render), revoked by the effect when it changes or the sheet unmounts.
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  useEffect(() => () => { if (photoUrl && typeof URL.revokeObjectURL === 'function') URL.revokeObjectURL(photoUrl); }, [photoUrl]);
  const setPicked = (enc: EncodedFlyer | null) => { setPhoto(enc); setPhotoUrl(enc && typeof URL.createObjectURL === 'function' ? URL.createObjectURL(enc.blob) : null); setUploadedUrl(null); };
  // Match look only: which small sheet is open over the form, and whether the "Is this it?" check was skipped.
  const [panel, setPanel] = useState<'photo' | 'web' | 'dancers' | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(!!openDetails);
  const fileRef = useRef<HTMLInputElement>(null);
  // Match look: the box to put the cursor in after a row was tapped. Set after the sheet's own focus step (a parent effect runs after its child's).
  const [focusId, setFocusId] = useState<string | null>(null);
  useEffect(() => { if (focusId) document.getElementById(focusId)?.focus(); }, [focusId, detailsOpen, panel]);
  const dSeq = useRef(0);
  // "Try again" after OpenStreetMap could not be checked.
  const [attempt, setAttempt] = useState(0);
  const box = useRef<HTMLInputElement>(null);
  const seq = useRef(0);
  const qRef = useRef(q);
  qRef.current = q;

  useEffect(() => { if (q || place) saveDraft({ q, place }); else clearDraft(); }, [q, place]);

  // Station, parking, website, phone, wheelchair for the pin. Never blocks: failure = "None found nearby".
  const pinLat = place?.lat ?? null; const pinLng = place?.lng ?? null; const pinOsm = place?.osm;
  const pinPost = place?.postcode;
  // A postcode the lookup itself filled must not check again; one from the organiser, the link or the search does.
  const keyPost = place && !place.osmFilled?.includes('postcode') ? place.postcode.trim() : '';
  // "Loading" is derived: the last answer is for another pin/postcode than the current one. The name is not in the key: the server ignores it.
  const pinName = place?.name.trim() ?? '';
  const detailsKey = pinLat === null || pinLng === null ? null : `${pinLat},${pinLng},${keyPost},${attempt}`;
  const details = answer && answer.key === detailsKey ? answer.value : null;
  const loadingDetails = detailsKey !== null && answer?.key !== detailsKey;
  useEffect(() => {
    if (pinLat === null || pinLng === null || nearby) return;
    const mine = ++dSeq.current;
    const key = `${pinLat},${pinLng},${keyPost},${attempt}`;
    const t = setTimeout(async () => {
      const r = await lookupDetails({ name: pinName, street: '', city: '', postcode: pinPost ?? '', lat: pinLat, lng: pinLng, osm: pinOsm });
      if (mine !== dSeq.current) return;
      setAnswer({ key, value: r });
      setPlace((p) => (p ? fillFromDetails(p, r) : p));
    }, 600);
    return () => { clearTimeout(t); dSeq.current++; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a filled postcode and the place id ride along; filling them must not check again
  }, [pinLat, pinLng, keyPost, attempt, nearby]);

  const kind = classifyVenueInput(q);
  useEffect(() => {
    setResults(null);
    if (kind !== 'search' || place) return;
    const mine = ++seq.current;
    const t = setTimeout(async () => {
      const r = await lookupSearch(q.trim(), ...(given?.abroad ? [{ city: given.city, code: given.code }] : []));
      if (mine !== seq.current) return;
      if (r.ok) { setResults(r.value); setError(null); } else { setResults([]); setError(lookupErrorCopy(r.reason)); }
    }, 400);
    return () => { clearTimeout(t); seq.current++; };
  }, [q, kind, place, given?.abroad, given?.city, given?.code]);

  const listed = kind === 'search' ? (venues.data ?? []).filter((v) => norm(v.name).includes(norm(q.trim()))).slice(0, 5) : [];

  async function go() {
    setError(null); setHint(null); setBusy(true);
    const sent = q.trim();
    const r = kind === 'link' ? await lookupLink(sent) : await lookupPostcode(sent);
    setBusy(false);
    if (qRef.current.trim() !== sent) return; // box changed while the answer was in flight
    if (!r.ok) { setError(lookupErrorCopy(r.reason)); return; }
    setPlace(r.value); setTypeThis(kind === 'postcode');
  }
  const fromResult = (r: MapResult) => { seq.current++; setPlace({ name: r.name, street: r.street, city: r.city, postcode: r.postcode, lat: r.lat, lng: r.lng, ...(r.osm ? { osm: r.osm } : {}), ...(r.country ? { country: r.country } : {}) }); setTypeThis(false); setError(null); };
  const focusBox = (text: string) => { setHint(text); box.current?.focus(); };
  const setFact = (patch: Facts) => setPlace((p) => (p ? { ...p, facts: { ...p.facts, ...patch } } : p));
  const setExtra = (patch: Partial<Extras>, key: 'website' | 'phone' | 'step') => setPlace((p) => (p ? { ...p, extras: { ...p.extras, ...patch, touched: [...new Set([...(p.extras?.touched ?? []), key])] } } : p));
  const edit = (patch: Partial<Pick<Place, AddressKey>>) => setPlace((p) => (p ? editAddress(p, patch) : p));

  const rename = (name: string) => setPlace((p) => (p ? setName(p, name) : p));

  async function pickPhoto(file: File | undefined) {
    if (!file) return;
    setPhotoProblem(null); setBusy(true);
    try {
      const bad = checkFlyerFile(file) ?? await checkFlyerBytes(file);
      if (bad) { setPhotoProblem(FLYER_PROBLEM_COPY[bad]); return; }
      setPicked(await reencodeFlyer(file));
    } catch (e) { setPhotoProblem(FLYER_PROBLEM_COPY[e instanceof FlyerError ? e.problem : 'not_image']); } finally { setBusy(false); }
  }

  const done = useRef(false);
  // Set when the sheet is closed (or unmounted) before anything is saved: a save that lands later must not hand the venue back.
  const closed = useRef(false);
  const inFlight = useRef(new Map<string, Promise<string>>());
  useEffect(() => { closed.current = false; return () => { closed.current = true; }; }, []);
  // Once only: Skip, a good retry and closing the sheet all end here, so the venue is never handed back twice.
  const finish = (v: PickedVenue) => { if (done.current) return; if (v.town_needed && !closed.current) { clearDraft(); setSavedVenue(null); setTownFor(v); return; } done.current = true; clearDraft(); void qc.invalidateQueries({ queryKey: venueOptionsQueryKey }); onPickNew(v); };
  // After the venue is saved, closing the sheet any way is the same as Skip photo.
  const closeSheet = () => { if (savedVenue) finish(savedVenue); else { closed.current = true; onClose(); } };
  /** Sheet already closed and the upload timed out: nobody is left to tap Try again, so attach the photo if the same upload lands later. Best effort, no state. */
  const lateAttach = (v: PickedVenue, up: Promise<string>) => { up.then((u) => setVenuePhoto(v.id, u)).catch(() => { /* best effort */ }); };
  /** Upload (only if no upload has worked yet) then attach. null = done; a string = why the venue still has no photo. */
  async function attachPhoto(v: PickedVenue, enc: EncodedFlyer, have: string | null): Promise<string | null> {
    let url = have;
    if (!url) {
      // An upload that timed out may still land: keep its promise per venue so Try again waits for it instead of uploading a second object.
      let up = inFlight.current.get(v.id);
      if (!up) {
        up = uploadVenuePhoto(v.id, enc);
        inFlight.current.set(v.id, up);
        const mine = up;
        mine.then((u) => { if (!closed.current) setUploadedUrl(u); }, () => { if (inFlight.current.get(v.id) === mine) inFlight.current.delete(v.id); });
      }
      try { url = await withTimeout(up, PHOTO_TIMEOUT_MS); } catch (e) { if (closed.current) lateAttach(v, up); return e instanceof FlyerError ? FLYER_PROBLEM_COPY[e.problem] : STILL_FAILED; }
    }
    try { return (await withTimeout(setVenuePhoto(v.id, url), PHOTO_TIMEOUT_MS)) ? null : STILL_FAILED; } catch { return STILL_FAILED; }
  }
  async function retryPhoto() {
    if (!savedVenue || !photo || busy) return;
    setBusy(true); setRetryProblem(null);
    const why = await attachPhoto(savedVenue, photo, uploadedUrl);
    setBusy(false);
    if (why === null) finish(savedVenue); else setRetryProblem(why);
  }

  // A "different place" save that timed out or threw may still have committed: the next save lets the server's nearby check run so it finds our own venue instead of making a second one.
  const confirmNewUncertain = useRef(false);
  async function save(wantConfirmNew: boolean) {
    if (!place || busy) return;
    if (hold) {
      // Hold mode never creates: a read-only nearby check, then the place goes back to the caller as it stands.
      if (place.lat === null || place.lng === null) return;
      const held: HeldVenue = { id: '', name: place.name.trim(), city_name: place.city.trim() || null, lat: place.lat, lng: place.lng, address: place.street.trim(), postcode: place.postcode.trim(), ...(place.cityKey ? { town_key: place.cityKey } : {}), ...(place.country ? { country: place.country } : {}), ...(wantConfirmNew ? { confirm_new: true } : {}) };
      setError(null); setBusy(true);
      try {
        const near = wantConfirmNew ? [] : await hold.nearby(place.lat, place.lng);
        if (closed.current) return;
        if (near.length > 0) setNearby(near); else finish(held);
      } catch { if (!closed.current) setError(lookupErrorCopy('')); } finally { setBusy(false); }
      return;
    }
    const confirmNew = wantConfirmNew && !confirmNewUncertain.current;
    setError(null); setBusy(true);
    setVenueSaveInFlight(true);
    try {
      const r = await createVenue(place, confirmNew, details);
      confirmNewUncertain.current = r.kind === 'error' && !!r.uncertain && (confirmNew || confirmNewUncertain.current);
      // Closed while saving: the venue (if made) still lands in "your venues", the draft is cleared so reopening cannot create it twice, and a chosen photo is still attached. No UI.
      const walkedAway = async () => {
        if (r.kind !== 'ok') return;
        clearDraft(); void qc.invalidateQueries({ queryKey: venueOptionsQueryKey });
        if (photo && r.venue.id) { try { await attachPhoto(r.venue, photo, null); } catch { /* best effort */ } }
      };
      if (closed.current) { await walkedAway(); return; }
      if (r.kind === 'ok' && photo && r.venue.id) {
        const why = await attachPhoto(r.venue, photo, null);
        if (closed.current) return;
        setBusy(false);
        // Saved but no photo: clear the draft so reopening the sheet cannot create the venue twice.
        if (why === null) finish(r.venue); else { clearDraft(); setSavedVenue(r.venue); setRetryProblem(why === STILL_FAILED ? null : why); void qc.invalidateQueries({ queryKey: venueOptionsQueryKey }); }
        return;
      }
      setBusy(false);
      if (r.kind === 'ok') finish(r.venue);
      else if (r.kind === 'nearby') setNearby(r.venues);
      else setError(r.message);
    } finally { setVenueSaveInFlight(false); }
  }

  // A missing or degraded answer means the map service did not answer: the server fills these after save. Only a real, empty answer says none.
  const notDone = !details || details.degraded ? <>We&rsquo;ll add this after you save</> : 'None found nearby';
  const ex = place?.extras ?? {};
  const problem = place ? addProblem(place) : null;
  const isThis = match && !!place && !detailsOpen && !typeThis && !!place.name.trim() && place.lat !== null && !panel;
  const matchTitle = savedVenue || (nearby && nearby.length > 0) ? 'Add a venue' : !place ? 'Add a venue' : panel === 'photo' ? 'Photo' : panel === 'web' ? 'Website and phone' : panel === 'dancers' ? 'For dancers' : isThis ? 'Is this it?' : 'Add a venue';
  const addr = place ? [place.street, place.postcode, place.city].filter(Boolean).join(', ') : '';
  const factsSet = Object.values(place?.facts ?? {}).filter((v) => v !== undefined).length + (ex.step ? 1 : 0);
  // Not while the lookup may still fill it.
  const askTown = !!place && !loadingDetails && ((!!where && !place.city.trim()) || (!!townRefused && !place.cityKey && place.city === (initialPlace?.city ?? '')));
  // Listed towns under the City box: once the person types there, or when the save asked for the town.
  const townPicks = place && !place.cityKey && (townRefused || askTown || (abroad && place.edited?.includes('city'))) ? <TownPicks text={place.city} seed={townSeed} first={place.country} onPick={(t) => setPlace((p) => (p ? pickTown(p, t) : p))} /> : null;
  const inCountry = (city: string) => (abroad && city ? cityCountry({ city, country: where?.country }) : city);
  const web = ex.website ?? details?.website ?? '';
  const phone = ex.phone ?? details?.phone ?? '';
  const webBad = !!ex.touched?.includes('website') && cleanWebsite(ex.website ?? '') === null;
  // What OpenStreetMap could and could not give. "Not checked" (no answer) is not the same as "Not found" (a real, empty answer).
  const checking = loadingDetails;
  // P801: a degraded answer means a source could not be checked, so a blank is never "Not found".
  const failed = detailsKey !== null && !checking && (!details || details.degraded);
  const blankOf = (value: string): 'ok' | 'wait' | 'fail' | 'none' => (value ? 'ok' : checking ? 'wait' : failed ? 'fail' : 'none');
  const BLANK = { wait: 'Checking\u2026', fail: 'Not checked', none: 'Not found' } as const;
  const osmAddr = (k: AddressKey) => !!place?.osmFilled?.includes(k);
  const osmWeb = (k: 'website' | 'phone', value: string) => !!value && !ex.touched?.includes(k);
  const anyOsm = !!details && (!!place?.osmFilled?.length || (!hold && (osmWeb('website', web) || osmWeb('phone', phone))));
  const shortWeb = web.replace(/^https?:\/\//i, '').replace(/\/$/, '');
  // Plain look: one line under the box.
  const mark = (value: string, osm: boolean, testid: string) => {
    const s = blankOf(value);
    if (s === 'wait' || (s === 'ok' && !osm)) return null;
    return <p className={`vam-mark${s === 'none' ? ' vam-missing' : ''}`} data-testid={testid}>{s === 'ok' ? <>From OpenStreetMap. Check it&rsquo;s right.</> : `${BLANK[s]}. Add it if you know it.`}</p>;
  };
  const addrMark = (k: AddressKey) => mark(place?.[k].trim() ?? '', osmAddr(k), `venue-add-mark-${k}`);
  const webMark = (k: 'website' | 'phone', value: string) => mark(value, osmWeb(k, value), `venue-add-mark-${k}`);
  const credit = anyOsm && <p className="vam-credit">&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap contributors</a></p>;
  // Match look: one small word beside the label or on the row, and one line that says what "Check" means.
  const stat = (value: string, osm: boolean, testid: string) => {
    const s = blankOf(value);
    if (s === 'ok') return osm ? <span className="vam-chk" data-testid={testid}>Check</span> : null;
    return <span className={`vam-blank${s === 'none' ? ' vam-missing' : ''}`} data-testid={testid}>{BLANK[s]}</span>;
  };
  const legend = anyOsm && <p className="vam-legend" data-testid="venue-add-legend"><span className="vam-chk">Check</span> Found on OpenStreetMap, not confirmed by the venue. &copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap contributors</a></p>;
  const checkFailed = failed && (
    <div className="vam-failed" role="status" data-testid="venue-add-check-failed">
      <span>Could not check all of this place&rsquo;s details. Add them yourself, or try again.</span>
      <button type="button" className="vam-link" onClick={() => setAttempt((n) => n + 1)} data-testid="venue-add-check-again">Try again</button>
    </div>
  );
  const postPick = !abroad && !!place && !place.postcode.trim() && !!details?.postcodes.length && (
    <div className="vam-posts" role="group" aria-label="Postcodes near the pin">
      <p className="vam-why">Postcodes near the pin. Tap one only if you&rsquo;re sure it&rsquo;s right.</p>
      <div className="vam-chips">{details.postcodes.map((c) => <button key={c} type="button" className="vam-chip" disabled={busy} onClick={() => edit({ postcode: c })}>{c}</button>)}</div>
    </div>
  );
  const openForm = (id: string | null) => { setDetailsOpen(true); setFocusId(id); };
  const openWeb = (id: string) => { setPanel('web'); setFocusId(id); };
  const closePanel = () => { setPanel(null); setFocusId(null); };
  // "Is this it?": one row per detail. A row opens the box where that detail is typed.
  const row = (label: string, value: string, osm: boolean, add: () => void, seen: ReactNode = value, title = label) => {
    const s = blankOf(value);
    return (
      <button type="button" className="vam-row-d" disabled={busy || s === 'wait'} onClick={add} data-testid={`venue-add-row-${label.toLowerCase()}`}>
        <span className="vam-row-l">{title}</span>
        <span className={`vam-row-v${s === 'ok' ? '' : ' vam-blank'}${s === 'none' ? ' vam-missing' : ''}`}>{s === 'ok' ? seen : BLANK[s]}</span>
        {s === 'ok' ? osm && <span className="vam-chk">Check</span> : s !== 'wait' && <span className="vam-add">Add</span>}
        {s !== 'wait' && <span className="vam-chev" aria-hidden="true">&rsaquo;</span>}
      </button>
    );
  };
  const addrRow = (label: string, k: AddressKey) => {
    const value = place?.[k].trim() ?? '';
    const seen = k === 'city' && where ? <>{inCountry(value)}{underCity(where) && <small>{underCity(where)}</small>}</> : value;
    return row(label, value, osmAddr(k), () => openForm(k === 'postcode' ? 'va-post' : `va-${k}`), seen, k === 'postcode' ? postWord : label);
  };
  // One short line under the name: what was found and what is still blank.
  const cardVals = place ? [place.street.trim(), ...(askTown ? [] : [place.city.trim()]), place.postcode.trim(), ...(hold ? [] : [web, phone])] : [];
  const lacking = cardVals.filter((v) => !v).length;
  const them = lacking === 1 ? 'it' : 'them';
  const sum = checking ? (lacking ? 'Looking up the address\u2026' : null) : failed ? null
    : lacking === 0 ? (anyOsm ? 'Check these details are right, then save.' : null)
      : lacking === cardVals.length ? 'We found the place but not its details. Add what you know.'
        : `${lacking} not found. Add ${them} now if you know ${them}.`;
  // Details form: a labelled box, with its status word beside the label.
  const fld = (id: string, label: string, value: string, max: number, onChange: (v: string) => void, testid: string, st?: ReactNode, more?: InputHTMLAttributes<HTMLInputElement>) => (
    <div className="vam-f">
      <div className="vam-labrow"><label className="vam-lab" htmlFor={id}>{label}</label>{st}</div>
      <input id={id} className="vam-in" value={value} maxLength={max} onChange={(e) => onChange(e.target.value)} data-testid={testid} {...more} />
    </div>
  );
  // Details form: the extras, one row each. `has` = what is filled, `lack` = what is named as blank.
  const extra = (key: 'photo' | 'web' | 'dancers', label: string, has: string, hint: string, lack = '') => (
    <button type="button" className="vam-row-d" disabled={busy} onClick={() => setPanel(key)} data-testid={`venue-add-tile-${key}`}>
      <span className="vam-row-v"><b>{label}</b>{(has || (!lack && hint)) && <small>{has || hint}</small>}{lack && <small className="vam-missing">{lack}</small>}</span>
      {!has || lack ? <span className="vam-add">Add</span> : <span className="vam-done">Added</span>}
      <span className="vam-chev" aria-hidden="true">&rsaquo;</span>
    </button>
  );
  if (townFor) return <TownNeeded venue={townFor} typed={place?.city} country={place?.country} onDone={(v) => finish({ id: v.id, name: v.name, city_name: v.city_name })} />;
  const word = failed ? 'not checked' : 'not found';
  const webLack = webBad ? WEB_BAD : checking || (web && phone) ? '' : !web && !phone ? `Website and phone ${word}` : !web ? `Website ${word}` : `Phone ${word}`;

  return (
    <Sheet title={match ? matchTitle : 'Add a venue'} onClose={closeSheet}>
      {match && fresh && <span className="vam-fresh" aria-hidden="true" />}
      {savedVenue ? (
        <div className="p3-card p3-warn p3-stack-s" role="alert" data-testid="venue-add-photo-failed">
          <strong>Venue saved. The photo didn&rsquo;t upload.</strong>
          {retryProblem && <p className="p3-error" data-testid="venue-add-photo-retry-problem">{retryProblem}</p>}
          <button type="button" className="p3-btn" style={TAP} disabled={busy} onClick={() => void retryPhoto()} data-testid="venue-add-photo-retry">Try again</button>
          <button type="button" className="p3-btn p3-btn-line" style={TAP} disabled={busy} onClick={() => finish(savedVenue)} data-testid="venue-add-photo-skip">Skip photo</button>
        </div>
      ) : nearby && nearby.length > 0 ? (
        <div className={match ? 'vam vam-stack' : 'p3-card p3-warn p3-stack-s'} role="alert" data-testid="venue-add-nearby">
          <strong>{nearby.length === 1 ? `Is it ${nearby[0].name}?` : 'Is it one of these?'}</strong>
          {photo && <p data-testid="venue-add-nearby-photo-note">Your photo is only added to a new venue.</p>}
          {nearby.map((near) => (
            <div key={near.id} className="p3-stack-s" data-testid="venue-add-nearby-row">
              <p className={match ? 'vam-why' : undefined}>We already have a venue {Math.round(near.distance_m)} m away: {near.name}{nearbyAddress(near) ? `, ${nearbyAddress(near)}` : ''}{abroad && near.city_name ? `, ${inCountry(near.city_name)}` : ''}.</p>
              <button type="button" className={match ? 'vam-main' : 'p3-btn'} style={match ? undefined : TAP} disabled={busy} onClick={() => { clearDraft(); onPickNearby(near); /* a photo picked on this card is dropped on purpose: the existing venue keeps its own */ }} data-testid="venue-add-use-nearby">{nearby.length === 1 ? 'Yes, use that one' : 'Yes, use this one'}</button>
            </div>
          ))}
          <button type="button" className={match ? 'vam-ghost' : 'p3-btn p3-btn-line'} style={match ? undefined : TAP} disabled={busy} onClick={() => void save(true)} data-testid="venue-add-confirm-new">No, it&rsquo;s a different place</button>
          {error && <p className={match ? 'vam-red' : 'p3-error'} data-testid="venue-add-error">{error}</p>}
        </div>
      ) : match && place ? (
        <div className="vam vam-stack" data-testid="venue-add-card" data-look="match">
          {panel === 'photo' ? (
            <>
              <input ref={fileRef} type="file" accept={FLYER_ACCEPT} disabled={busy} className="sr-only" tabIndex={-1} aria-hidden="true" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; void pickPhoto(f); }} data-testid="venue-add-photo-input" />
              <button type="button" className="vam-ghost" disabled={busy} onClick={() => (photo ? (setPicked(null), setPhotoProblem(null)) : fileRef.current?.click())} data-testid={photo ? 'venue-add-photo-remove' : 'venue-add-photo-pick'}>{photo ? 'Remove' : 'Add a photo'}</button>
              {photo && <p className="vam-why" data-testid="venue-add-photo-preview">Photo added</p>}
              {photoProblem && <p className="vam-red" data-testid="venue-add-photo-problem">{photoProblem}</p>}
              <button type="button" className="vam-main" onClick={closePanel} data-testid="venue-add-panel-done">Done</button>
            </>
          ) : panel === 'web' ? (
            <>
              <p className="vam-note" data-testid="venue-add-web-note">Dancers see the website and phone number on the venue page.</p>
              {fld('va-web', 'Website', web, 300, (v) => setExtra({ website: v }, 'website'), 'venue-add-website', stat(web, osmWeb('website', web), 'venue-add-mark-website'), { disabled: busy, inputMode: 'url', autoCapitalize: 'none', autoComplete: 'off', placeholder: 'Optional' })}
              {webBad && <p className="vam-red" data-testid="venue-add-website-bad">That website doesn&rsquo;t look right</p>}
              {fld('va-phone', 'Phone', phone, 40, (v) => setExtra({ phone: v }, 'phone'), 'venue-add-phone', stat(phone, osmWeb('phone', phone), 'venue-add-mark-phone'), { disabled: busy, type: 'tel', inputMode: 'tel', autoComplete: 'off', placeholder: 'Optional' })}
              <p className="vam-why">Use the venue&rsquo;s own public number, not a personal one.</p>
              {legend}
              <button type="button" className="vam-main" onClick={closePanel} data-testid="venue-add-panel-done">Done</button>
            </>
          ) : panel === 'dancers' ? (
            <>
              <div className="vam-sq"><button type="button" className={`vam-sqb${(ex.step ?? details?.wheelchair ?? false) ? ' on' : ''}`} aria-pressed={ex.step ?? details?.wheelchair ?? false} disabled={busy} onClick={() => setExtra({ step: !(ex.step ?? details?.wheelchair ?? false) }, 'step')} data-testid="venue-add-step">Step-free / wheelchair access</button></div>
              {([
                ['Floor', 'floor', FLOORS.map((v) => [floorLabel(v), v] as const)],
                ['Cloakroom', 'cloakroom', [['Yes', true], ['No', false]] as const],
                ['Bar', 'bar', [['Yes', true], ['No', false]] as const],
                ['Free water', 'water', [['Yes', WATER_FREE], ['No', WATER_NONE]] as const],
              ] as const).map(([label, key, opts]) => (
                <div key={key} role="group" aria-label={label} data-testid={`venue-add-fact-${key}`}>
                  <p className="vam-q"><b>{label}</b></p>
                  <div className="vam-sq vam-row">
                    {(opts as readonly (readonly [string, unknown])[]).map(([text, val]) => {
                      const on = place.facts?.[key] === val;
                      return <button key={text} type="button" className={`vam-sqb${on ? ' on' : ''}`} aria-pressed={on} disabled={busy} onClick={() => setFact({ [key]: on ? undefined : val } as Facts)} data-testid={`venue-add-fact-${key}-${text}`}>{text}</button>;
                    })}
                  </div>
                </div>
              ))}
              <p className="vam-why">Skip any you don&rsquo;t know. Skipped ones don&rsquo;t show to dancers.</p>
              <button type="button" className="vam-main" onClick={closePanel} data-testid="venue-add-panel-done">Done</button>
            </>
          ) : isThis ? (
            <>
              <div className="vam-it">
                <b>{place.name}</b>
                {sum && <p className="vam-why" data-testid="venue-add-summary">{sum}</p>}
                <VenueTime where={where} />
              </div>
              {askTown && <AskTown onClick={() => openForm('va-city')} />}
              {place.lat !== null && place.lng !== null && (
                <div className="vam-mapbox vam-mapbox-it">
                  <Suspense fallback={<div className="vam-map" aria-hidden="true" />}>
                    <VenueMiniMap lat={place.lat} lng={place.lng} busy={busy} onMove={(la, ln) => setPlace((p) => (p ? setPin(p, la, ln) : p))} />
                  </Suspense>
                </div>
              )}
              <div className="vam-rows" aria-live="polite">
                {addrRow('Street', 'street')}
                {addrRow('City', 'city')}
                {addrRow('Postcode', 'postcode')}
                {!hold && <p className="vam-cap">Contact for dancers</p>}
                {!hold && row('Website', shortWeb, osmWeb('website', web), () => openWeb('va-web'))}
                {!hold && webBad && <p className="vam-red" data-testid="venue-add-website-bad">{WEB_BAD}</p>}
                {!hold && row('Phone', phone, osmWeb('phone', phone), () => openWeb('va-phone'))}
              </div>
              {checkFailed}
              {legend}
              {error && <p className="vam-red" role="alert" data-testid="venue-add-error">{error}</p>}
              <button type="button" className="vam-main" disabled={busy || checking} onClick={() => void save(false)} data-testid="venue-add-save">{checking ? 'Checking\u2026' : 'Yes, save venue'}</button>
              <div className="vam-links">
                <button type="button" className="vam-link" disabled={busy} onClick={() => openForm(null)} data-testid="venue-add-details">Change or add details</button>
                <button type="button" className="vam-link vam-quiet" disabled={busy} onClick={() => { if (onRestart) { onRestart(); return; } setPlace(null); setDetailsOpen(false); }} data-testid="venue-add-restart">No, start again</button>
              </div>
            </>
          ) : (
            <>
              {place.lat !== null && place.lng !== null && (
                <>
                  <div className="vam-mapbox">
                    <Suspense fallback={<div className="vam-map" aria-hidden="true" />}>
                      <VenueMiniMap lat={place.lat} lng={place.lng} busy={busy} onMove={(la, ln) => setPlace((p) => (p ? setPin(p, la, ln) : p))} />
                    </Suspense>
                  </div>
                  <p className="vam-why">Drag the pin if it&rsquo;s in the wrong spot</p>
                  {!abroad && details?.postcodeMismatch && details.postcodeDistanceM !== null && <p className="vam-why" data-testid="venue-add-mismatch">The pin is {Math.round(details.postcodeDistanceM)} m from the postcode. Drag it if it&rsquo;s wrong.</p>}
                </>
              )}
              {askTown && <AskTown onClick={() => document.getElementById('va-city')?.focus()} />}
              {match && !abroad && initialPlace && !initialPlace.street && initialPlace.lat !== null && initialPlace.lng !== null && <p className="vam-why" data-testid="venue-add-postcode-hint">Type the venue name and street: postcodes don&rsquo;t include them.</p>}
              {fld('va-name', 'Name', place.name, 120, (v) => { setDetailsOpen(true); rename(v); }, 'venue-add-name')}
              {fld('va-street', 'Number and street', place.street, 300, (v) => edit({ street: v }), 'venue-add-street', stat(place.street.trim(), osmAddr('street'), 'venue-add-mark-street'))}
              <div className="vam-2">
                {fld('va-city', 'City', place.city, 80, (v) => edit({ city: v }), 'venue-add-city', stat(place.city.trim(), osmAddr('city'), 'venue-add-mark-city'))}
                {fld('va-post', postWord, place.postcode, 10, (v) => edit({ postcode: v }), 'venue-add-postcode', stat(place.postcode.trim(), osmAddr('postcode'), 'venue-add-mark-postcode'), { autoCapitalize: 'characters' })}
              </div>
              {townPicks}
              {abroad && place.city.trim() && <p className="vam-why">{[inCountry(place.city.trim()), where && underCity(where)].filter(Boolean).join(' \u00b7 ')}</p>}
              <VenueTime where={where} />
              {postPick}
              {checkFailed}
              {/* Hold mode saves only the place: the extras below (photo, website, dancer facts) need a saved venue, so they are not offered. */}
              {!hold && <div className="vam-rows">
                {extra('web', 'Website and phone', [shortWeb, phone].filter(Boolean).join(' \u00b7 '), 'Dancers see these', webLack)}
                {extra('photo', 'Photo', photo ? 'Photo added' : '', 'Shown on the venue page')}
                {extra('dancers', 'Floor, bar, cloakroom', factsSet ? `${factsSet} answered` : '', 'Quick taps for dancers')}
              </div>}
              {!hold && <p className="vam-why" aria-live="polite" data-testid="venue-add-facts-list">
                {!abroad && <span className="vam-line" data-testid="venue-add-station">Nearest station: {loadingDetails ? 'Looking\u2026' : details?.station ? `${details.station.name}, ${details.station.walkMinutes} min walk` : notDone}</span>}{' '}
                <span className="vam-line" data-testid="venue-add-parking">Parking nearby: {loadingDetails ? 'Looking\u2026' : details?.parking ?? notDone}</span>
              </p>}
              {legend}
              {problem && <p className="vam-red" data-testid="venue-add-reason">{problem}</p>}
              {error && <p className="vam-red" role="alert" data-testid="venue-add-error">{error}</p>}
              <button type="button" className="vam-main" disabled={!!problem || busy || checking} onClick={() => void save(false)} data-testid="venue-add-save">{checking ? 'Checking\u2026' : 'Save venue'}</button>
              <button type="button" className="vam-link vam-quiet" disabled={busy} onClick={() => { if (onRestart) { onRestart(); return; } setPlace(null); setDetailsOpen(false); }} data-testid="venue-add-restart">Start again</button>
            </>
          )}
        </div>
      ) : place ? (
        <div className="p3-stack-s" data-testid="venue-add-card">
          {place.lat !== null && place.lng !== null && (
            <>
              <Suspense fallback={<div style={{ height: 120 }} aria-hidden="true" />}>
                <VenueMiniMap lat={place.lat} lng={place.lng} busy={busy} onMove={(la, ln) => setPlace((p) => (p ? setPin(p, la, ln) : p))} />
              </Suspense>
              <p className="p3-note">Drag the pin if it&rsquo;s in the wrong spot</p>
              {details?.postcodeMismatch && details.postcodeDistanceM !== null && <p className="p3-note" data-testid="venue-add-mismatch">The pin is {Math.round(details.postcodeDistanceM)} m from the postcode. Drag it if it&rsquo;s wrong.</p>}
            </>
          )}
          <label className="p3-field" htmlFor="va-name">Name</label>
          <input id="va-name" className="p3-in" style={TAP} value={place.name} maxLength={120} onChange={(e) => rename(e.target.value)} data-testid="venue-add-name" />
          {typeThis && !place.name && <p className="p3-note">Type the venue name</p>}
          <label className="p3-field" htmlFor="va-street">Number and street</label>
          <input id="va-street" className="p3-in" style={TAP} value={place.street} maxLength={300} onChange={(e) => edit({ street: e.target.value })} data-testid="venue-add-street" />
          {addrMark('street')}
          {typeThis && !place.street && <p className="p3-note">Type this: postcodes don&rsquo;t include streets</p>}
          <label className="p3-field" htmlFor="va-city">City</label>
          <input id="va-city" className="p3-in" style={TAP} value={place.city} maxLength={80} onChange={(e) => edit({ city: e.target.value })} data-testid="venue-add-city" />
          {addrMark('city')}
          <label className="p3-field" htmlFor="va-post">Postcode</label>
          <input id="va-post" className="p3-in" style={TAP} value={place.postcode} maxLength={10} onChange={(e) => edit({ postcode: e.target.value })} data-testid="venue-add-postcode" />
          {addrMark('postcode')}
          {postPick}
          {checkFailed}
          <div className="p3-stack-s" aria-live="polite" data-testid="venue-add-facts-list">
            <p className="p3-field">Around the venue</p>
            <p className="p3-row-s" data-testid="venue-add-station"><strong>Nearest station</strong>: {loadingDetails ? 'Looking\u2026' : details?.station ? `${details.station.name} \u00b7 ${details.station.walkMinutes} min walk` : notDone}</p>
            <p className="p3-row-s" data-testid="venue-add-parking"><strong>Parking nearby</strong>: {loadingDetails ? 'Looking\u2026' : details?.parking ?? notDone}</p>
          </div>
          <label className="p3-field" htmlFor="va-web">Website (optional)</label>
          <input id="va-web" className="p3-in" style={{ ...TAP, fontSize: 16 }} disabled={busy} inputMode="url" autoCapitalize="none" value={web} maxLength={300} onChange={(e) => setExtra({ website: e.target.value }, 'website')} data-testid="venue-add-website" />
          {webMark('website', web)}
          {webBad && <p className="p3-error" data-testid="venue-add-website-bad">That website doesn&rsquo;t look right</p>}
          <label className="p3-field" htmlFor="va-phone">Phone (optional)</label>
          <input id="va-phone" className="p3-in" style={{ ...TAP, fontSize: 16 }} disabled={busy} inputMode="tel" value={phone} maxLength={40} onChange={(e) => setExtra({ phone: e.target.value }, 'phone')} data-testid="venue-add-phone" />
          {webMark('phone', phone)}
          <p className="p3-note">Dancers see the phone number on the venue page.</p>
          {credit}
          <p className="p3-field">Photo (optional)</p>
          <div className="p3-row-s" style={{ display: 'flex', alignItems: 'center', gap: 8 }} data-testid="venue-add-photo-row">
            {photoUrl && <img src={photoUrl} alt="Venue photo preview" style={{ width: 64, height: 48, objectFit: 'cover', borderRadius: 6 }} data-testid="venue-add-photo-preview" />}
            {photo && !photoUrl && <span data-testid="venue-add-photo-preview">Photo added</span>}
            <input ref={fileRef} type="file" accept={FLYER_ACCEPT} disabled={busy} className="sr-only" tabIndex={-1} aria-hidden="true" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; void pickPhoto(f); }} data-testid="venue-add-photo-input" />
            <button type="button" className="p3-btn p3-btn-line" style={TAP} disabled={busy} onClick={() => fileRef.current?.click()} data-testid="venue-add-photo-pick">{photo ? 'Change photo' : 'Add a photo'}</button>
            {photo && <button type="button" className="p3-btn p3-btn-line" style={TAP} disabled={busy} onClick={() => { setPicked(null); setPhotoProblem(null); }} data-testid="venue-add-photo-remove">Remove</button>}
          </div>
          {photoProblem && <p className="p3-error" data-testid="venue-add-photo-problem">{photoProblem}</p>}
          <label className="p3-row-s" style={{ ...TAP, display: 'flex', alignItems: 'center', gap: 8 }}>
            <input type="checkbox" disabled={busy} style={{ width: 24, height: 24 }} checked={ex.step ?? details?.wheelchair ?? false} onChange={(e) => setExtra({ step: e.target.checked }, 'step')} data-testid="venue-add-step" />
            Step-free / wheelchair access
          </label>
          <p className="p3-field">Quick taps for dancers</p>
          {([
            ['Floor', 'floor', FLOORS.map((v) => [floorLabel(v), v] as const)],
            ['Cloakroom', 'cloakroom', [['Yes', true], ['No', false]] as const],
            ['Bar', 'bar', [['Yes', true], ['No', false]] as const],
            ['Free water', 'water', [['Yes', WATER_FREE], ['No', WATER_NONE]] as const],
          ] as const).map(([label, key, opts]) => (
            <div key={key} className="p3-stack-s" role="group" aria-label={label} data-testid={`venue-add-fact-${key}`}>
              <span className="p3-row-s">{label}</span>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {(opts as readonly (readonly [string, unknown])[]).map(([text, val]) => {
                  const on = place.facts?.[key] === val;
                  return <button key={text} type="button" className={tap(on)} style={TAP} aria-pressed={on} disabled={busy} onClick={() => setFact({ [key]: on ? undefined : val } as Facts)} data-testid={`venue-add-fact-${key}-${text}`}>{text}</button>;
                })}
              </div>
            </div>
          ))}
          <p className="p3-note">Skip any you don&rsquo;t know. Skipped ones don&rsquo;t show to dancers.</p>
          {place.lat !== null && <p className="p3-note" data-testid="venue-add-pin">Pin placed</p>}
          {problem && <p className="p3-note" data-testid="venue-add-reason">{problem}</p>}
          {error && <p className="p3-error" data-testid="venue-add-error">{error}</p>}
          <button type="button" className="p3-btn" style={TAP} disabled={!!problem || busy || checking} onClick={() => void save(false)} data-testid="venue-add-save">{checking ? 'Checking\u2026' : 'Save venue'}</button>
          <button type="button" className="p3-btn p3-btn-line" style={TAP} onClick={() => setPlace(null)}>Start again</button>
        </div>
      ) : (
        <div className="p3-stack-s">
          <label className="p3-field" htmlFor="va-q">Where is it?</label>
          <input id="va-q" ref={box} className="p3-in" style={TAP} value={q} placeholder={abroad ? 'Venue name or Google Maps link' : 'Venue name, Google Maps link or postcode'} onChange={(e) => { seq.current++; setQ(e.target.value); setError(null); }} data-testid="venue-add-box" />
          {hint && <p className="p3-note" data-testid="venue-add-hint">{hint}</p>}
          {error && <p className="p3-error" data-testid="venue-add-error">{error}</p>}
          {(kind === 'link' || kind === 'postcode') && (
            <button type="button" className="p3-btn" style={TAP} disabled={busy} onClick={() => void go()} data-testid="venue-add-go">{kind === 'link' ? 'Check this link' : 'Check this postcode'}</button>
          )}
          {kind === 'search' && (
            <>
              {listed.length > 0 && (
                <ul className="p3-card p3-list" aria-label="On Bachata Calendar" data-testid="venue-add-listed">
                  <li><strong className="p3-row-s">On Bachata Calendar</strong></li>
                  {listed.map((v) => <li key={v.id}><button type="button" className="p3-new-row" style={TAP} onClick={() => { clearDraft(); onPickListed(v); }}><span className="p3-row-t">{v.name}</span>{abroad && v.city_name && <span className="p3-row-s"> {inCountry(v.city_name)}</span>}</button></li>)}
                </ul>
              )}
              {results && results.length > 0 && (
                <ul className="p3-card p3-list" aria-label="Map results" data-testid="venue-add-results">
                  <li><strong className="p3-row-s">Map results</strong></li>
                  {results.map((r, i) => (
                    <li key={i}><button type="button" className="p3-new-row" style={TAP} onClick={() => fromResult(r)}>
                      <span className="p3-row-t">{r.name || r.street}</span> <span className="p3-row-s">{[r.street, r.postcode, r.country ? cityCountry(whereOf({ city: r.city, code: r.country }) ?? { city: r.city }) : inCountry(r.city)].filter(Boolean).join(', ')}</span>
                    </button></li>
                  ))}
                </ul>
              )}
            </>
          )}
          {kind !== 'short' && kind !== 'link' && kind !== 'postcode' && (
            <ul className="p3-card p3-list" aria-label="Not there?">
              <li><strong className="p3-row-s">Not there?</strong></li>
              <li><button type="button" className="p3-new-row" style={TAP} onClick={() => focusBox('Paste the Google Maps link in the box above.')}>Paste a Google Maps link</button></li>
              {!abroad && <li><button type="button" className="p3-new-row" style={TAP} onClick={() => focusBox('Type the postcode in the box above.')}>Use postcode instead</button></li>}
            </ul>
          )}
        </div>
      )}
    </Sheet>
  );
}
