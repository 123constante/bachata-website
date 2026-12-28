import { useEffect, useRef, useState, type ReactNode } from 'react';
import { VenueFind } from '@/modules/organiser/p3/v2/VenueFind';
import { venueListFor } from '@/modules/organiser/p3/v2/WhereSheet';
import { useFormVenue, type PickedVenue } from '@/modules/organiser/p3/v2/VenueChange';
import { useVenueOptions, venueName, type VenueOption } from '@/modules/organiser/shared/publicVenues';
import { commandErrorMessage } from '@/modules/organiser/shared/selfServeErrors';
import { FLYER_ACCEPT, FLYER_PROBLEM_COPY, FlyerError, checkFlyerBytes, checkFlyerFile, reencodeFlyer } from '@/modules/organiser/shared/flyerModel';
import { uploadEventPicture } from '@/modules/organiser/events/media';
import { uploadFlyer } from '@/modules/organiser/shared/flyerUploadApi';
import { MAX_GALLERY, MUSIC_STYLES, type EventWorkspace } from '@/modules/organiser/events/eventModel';
import { londonTodayKey } from '@/lib/londonDate';
import { L, hasOneDate, kindWordStored, saveWordsFor } from '@/modules/organiser/p3/model';
import { differentDatesCount, datesAreCapped, differentLine, type DifferentField } from '@/modules/organiser/p3/model/differentDates';
import {
  DETAILS_SPECS, cityForVenue, detailsBlocker, detailsDraftOf, detailsLandedKeys, detailsPlan, detailsProblems, toggleMusic, videoList, type DetailsField,
} from '@/modules/organiser/p3/data/details';
import { trayLines } from '@/modules/organiser/p3/model/saveModel';
import { P3_PATHS } from '@/modules/organiser/p3/shell/paths';
import { EditTray, useBackToEvent, useEditForm, useEditLock, useKeptEdit, useSaveRun } from '@/modules/organiser/p3/screens/EditTray';
import { KEPT_COPY, dropKept, keepDraft } from '@/modules/organiser/p3/onboarding/keptDraft';
import { WorkspaceGate } from '@/modules/organiser/p3/screens/EventPage';
import { Sheet } from '@/modules/organiser/p3/screens/Sheet';
import { BrokenImage } from '@/modules/organiser/p3/screens/BrokenImage';
import { OnBody } from '@/modules/organiser/p3/screens/RepeatSheet';
import { ScopeSheet, useScopedRun, type ScopedDone } from '@/modules/organiser/p3/screens/ScopeSheet';
import { changedWord, scopedChangesOf } from '@/modules/organiser/p3/model/scopeAsk';
import { flags } from '@/lib/featureFlags';
import { WeekShell } from '@/modules/organiser/p3/v2/WeekShell';
import { PhotoOrderGrid } from '@/modules/organiser/p3/screens/PhotoOrderGrid';


/** The quiet "Different on N dates" line (null when no coming date owns the field). */
function Different({ id, line }: { id: DifferentField; line: string | null }) {
  return line ? <p className="p3-note" data-testid={`p3-different-on-${id}`}>{line}</p> : null;
}

function Field({ id, label, hint, problem, children }: { id: string; label: string; hint?: string; problem?: string | null; children: ReactNode }) {
  return (
    <div className="p3-stack-s" data-testid={`p3-field-${id}`}>
      <label className="p3-field" htmlFor={`p3-d-${id}`}>{label}</label>
      {children}
      {problem ? <p className="p3-error" role="alert" data-testid={`p3-problem-${id}`}>{problem}</p> : hint ? <p className="p3-note">{hint}</p> : null}
    </div>
  );
}

function Details({ ws }: { ws: EventWorkspace }) {
  const kept = useKeptEdit(ws, 'details', detailsDraftOf);
  const form = useEditForm(ws, detailsDraftOf, DETAILS_SPECS, kept);
  const save = useSaveRun(ws.series.id);
  const words = saveWordsFor(hasOneDate(ws.dates.length, ws.total), ws.series.lifecycle_status);
  const back = useBackToEvent(ws.series.id, form.dirty);
  const lock = useEditLock(ws);
  const venues = useVenueOptions();
  const [picking, setPicking] = useState(false);
  const [pictures, setPictures] = useState(false);
  const [touched, setTouched] = useState<Partial<Record<DetailsField, boolean>>>({});
  const [photo, setPhoto] = useState<{ busy: boolean; error: string | null }>({ busy: false, error: null });
  const { draft, set } = form;
  const [picked, setPicked] = useState<{ id: string; city: PickedVenue } | null>(null);
  // a just-added venue is not in the cached list yet: its city travels with the pick (P1)
  const city = useVenueCity(form.changed.includes('venueId') ? draft.venueId : null,
    draft.venueId ? venueListFor(draft.venueId, picked?.id === draft.venueId ? picked.city : undefined, venues.data) : venues.data);
  const problems = detailsProblems(form.base, draft);
  const blocker = detailsBlocker(form.base, draft) ?? city.problem;
  const plan = detailsPlan(form.base, draft, city.id);
  const lines = trayLines(form.lines, plan, blocker);
  // a field's problem shows once it was touched or changed (a stored bad link shows too: it says what to fix)
  const shown = (f: DetailsField) => (touched[f] || form.changed.includes(f) || f === 'ticket' ? problems[f] ?? null : null);
  const touch = (f: DetailsField) => setTouched((t) => ({ ...t, [f]: true }));
  const uploading = photo.busy;

  const scoped = scopedChangesOf(plan, form.changed.includes('name'));
  const scopedRun = useScopedRun(ws.series.id);
  const [asking, setAsking] = useState(false);
  const askable = scoped.fields.length > 0 && !hasOneDate(ws.dates.length, ws.total);
  const venue = useFormVenue({ ws, venueId: draft.venueId, changed: form.changed.includes('venueId'), coverChanged: form.changed.includes('cover'), picked: picked?.id === draft.venueId ? picked?.city : undefined, plan, version: form.version, every: !hasOneDate(ws.dates.length, ws.total), onKeep: () => { setAsking(false); set({ venueId: form.base.venueId }); } });
  const busy = save.busy || venue.sending;
  const off = !!lock || busy;
  const [venueError, setVenueError] = useState<string | null>(null);
  /** Saved: the old flyer is asked about first when the venue changed. "Add new flyer" stays here, where the picture field is. */
  const leave = (said: string, occurrenceId?: string) => venue.afterSave((p) => back(p ? `${said} ${p}` : said), () => document.getElementById('p3-d-cover')?.scrollIntoView?.({ block: 'center' }), occurrenceId);

  const runPlain = async () => {
    setVenueError(null);
    const a = await venue.askAll();
    if (a.go === false) { setVenueError(a.error); return; }
    if (a.move.length) {
      const moved = await venue.sendMoved(a.move);
      if (moved.ok === false) { setVenueError(moved.error); if (moved.gated) keepDraft(ws.series.id, { screen: 'details', draft, base: form.base }); return; }
      dropKept(ws.series.id); form.saved(moved.version); leave(words.detailsSaved);
      return;
    }
    const res = await save.run(plan, form.version, (v, command) => form.landed(v, detailsLandedKeys(command)));
    // a gate refusal keeps the typing for this event, so the checklist's "Back to your event" brings it back
    if (res.gated) keepDraft(ws.series.id, { screen: 'details', draft, base: form.base });
    if (res.ok) { dropKept(ws.series.id); form.saved(res.version); leave(words.detailsSaved); }
  };
  // a scoped field changed on an event with several dates: ask which dates first (the sheet sends nothing until a choice)
  const onSave = async () => {
    if (askable) { setAsking(true); return; }
    await runPlain();
  };
  const scopedDone = (d: ScopedDone) => {
    setAsking(false);
    dropKept(ws.series.id);
    form.saved(d.scope === 'all_dates' ? d.reply.newVersion : null);
    leave(d.scope === 'this_date' && d.day ? words.savedDate(d.day) : [words.detailsSavedScoped(changedWord(scoped.fields)), d.keptLine].filter(Boolean).join(' '), d.occurrenceId);
  };

  const upload = async (file: File | undefined) => {
    if (!file) return;
    const quick = checkFlyerFile(file);
    if (quick) { setPhoto({ busy: false, error: FLYER_PROBLEM_COPY[quick] }); return; }
    setPhoto({ busy: true, error: null });
    try {
      const bad = await checkFlyerBytes(file);
      if (bad) throw new FlyerError(bad);
      const url = await uploadFlyer(ws.series.id, await reencodeFlyer(file));
      set({ cover: url });
      setPhoto({ busy: false, error: null });
    } catch (e) {
      setPhoto({ busy: false, error: e instanceof FlyerError ? FLYER_PROBLEM_COPY[e.problem] : commandErrorMessage(e) });
    }
  };

  const festival = ws.series.format === 'festival';
  const place = venueName(venues.data, draft.venueId);
  const counts = differentDatesCount(ws, londonTodayKey());
  const capped = datesAreCapped(ws);
  const diff = (f: DifferentField) => <Different id={f} line={differentLine(counts[f], capped)} />;
  return (
    <WeekShell back="Event" to={P3_PATHS.event(ws.series.id)} title={L.detailsTitle} small={ws.series.name} className="p3-edit" data-testid="p3-details">
      {lock && (
        <div className="p3-warn" data-testid="p3-details-lock">
          <p className="p3-plain">{lock}</p>
        </div>
      )}
      {kept && form.dirty && <p className="p3-note p3-kept" role="status" data-testid="p3-details-kept">{KEPT_COPY.line}</p>}
      <Field id="name" label={L.detailsName} problem={touched.name || form.changed.includes('name') ? problems.name : null}>
        <input id="p3-d-name" className="p3-in" value={draft.name} disabled={off} autoComplete="off"
          onChange={(e) => set({ name: e.target.value })} onBlur={() => touch('name')} data-testid="p3-d-name" />
        {diff('name')}
      </Field>
      <Field id="description" label={L.detailsAbout} hint={L.detailsAboutHint} problem={problems.description}>
        <textarea id="p3-d-description" className="p3-in" rows={6} value={draft.description} disabled={off}
          onChange={(e) => set({ description: e.target.value })} data-testid="p3-d-description" />
        {diff('about')}
      </Field>
      <div className="p3-stack-s" data-testid="p3-field-cover">
        <span className="p3-field">{L.detailsCover}</span>
        {draft.cover ? <BrokenImage className="p3-cover" src={draft.cover} loading="eager" /> : <p className="p3-note">{L.detailsCoverNone}</p>}
        {diff('cover')}
        <label className="nb-add p3-file" htmlFor="p3-d-cover" data-testid="p3-d-cover-btn">
          {draft.cover ? L.detailsCoverChange : `+ ${L.detailsCoverAdd}`}
          <input id="p3-d-cover" type="file" accept={FLYER_ACCEPT} disabled={off || photo.busy}
            onChange={(e) => void upload(e.target.files?.[0])} data-testid="p3-d-cover" />
        </label>
        {photo.busy && <p className="p3-note">{L.detailsUploading}</p>}
        {photo.error && <p className="p3-error" role="alert">{photo.error}</p>}
      </div>
      <div className="p3-stack-s" data-testid="p3-field-gallery">
        <span className="p3-field">{L.detailsPictures}</span>
        <p className="p3-note" data-testid="p3-d-pictures-count">{L.detailsPicturesCount(draft.gallery.length)}</p>
        {festival && <p className="p3-note" data-testid="p3-d-pictures-festival">{L.detailsPicturesFestival}</p>}
        {!festival && draft.gallery.length === 0 && <p className="p3-note">{L.detailsPicturesEmpty}</p>}
        <button type="button" className="nb-add" disabled={off || festival} onClick={() => setPictures(true)} data-testid="p3-d-pictures-open">
          {draft.gallery.length ? L.detailsPicturesEdit : `+ ${L.detailsPicturesAdd}`}
        </button>
        {problems.gallery && <p className="p3-error" role="alert">{problems.gallery}</p>}
      </div>
      <Field id="ticket" label={L.ticket} problem={shown('ticket')}>
        <input id="p3-d-ticket" className="p3-in" inputMode="url" value={draft.ticket} disabled={off} placeholder="https://"
          onChange={(e) => set({ ticket: e.target.value })} onBlur={() => touch('ticket')} data-testid="p3-d-ticket" />
        {diff('ticket')}
      </Field>
      <span className="p3-field">{L.music}</span>
      <div className="p3-chips" role="group" aria-label={L.music} data-testid="p3-d-music">
        {[...MUSIC_STYLES, ...draft.music.filter((m) => !MUSIC_STYLES.includes(m))].map((m) => (
          <button key={m} type="button" aria-pressed={draft.music.includes(m)} disabled={off}
            onClick={() => set({ music: toggleMusic(draft.music, m) })}>{m}</button>
        ))}
      </div>
      {diff('music')}
      <div className="p3-stack-s" data-testid="p3-field-venueId">
        <div className="nb-facts">
          <button type="button" className="nb-fact" disabled={off} onClick={() => setPicking(true)} data-testid="p3-d-pick-place">
            <span className="nb-fact-main">
              <span className="nb-fact-l">{L.detailsWhere}</span>
              <span className="nb-fact-v" data-testid="p3-d-place">{place ?? (draft.venueId ? L.detailsPlaceLoading : L.notSet)}</span>
            </span>
            <span className="nb-fact-go">{'\u203a'}</span>
          </button>
        </div>
        <p className="p3-note">{L.detailsCityNote}</p>
        {diff('where')}
        {problems.venueId && <p className="p3-error" role="alert">{problems.venueId}</p>}
        {city.failed && (
          <div className="p3-warn" data-testid="p3-d-city-fail">
            <p className="p3-plain">{L.detailsCityFail}</p>
            <button type="button" className="p3-link" onClick={city.retry} data-testid="p3-d-city-retry">{L.detailsCityRetry}</button>
          </div>
        )}
      </div>
      <Field id="instagram" label={L.instagram} hint={L.detailsInstagramHint} problem={shown('instagram')}>
        <input id="p3-d-instagram" className="p3-in" value={draft.instagram} disabled={off} autoComplete="off"
          onChange={(e) => set({ instagram: e.target.value })} onBlur={() => touch('instagram')} data-testid="p3-d-instagram" />
      </Field>
      <Field id="videos" label={L.detailsVideos} hint={L.detailsVideosHint} problem={shown('videos')}>
        <textarea id="p3-d-videos" className="p3-in p3-in-short" rows={3} value={draft.videos} disabled={off}
          onChange={(e) => set({ videos: e.target.value })} onBlur={() => touch('videos')} data-testid="p3-d-videos" />
        {videoList(draft.videos).length >= 2 && <p className="p3-note" data-testid="p3-d-videos-note">{L.detailsVideosNote}</p>}
      </Field>
      <Field id="chat" label={L.detailsChat} hint={L.detailsChatHint} problem={shown('chat')}>
        <input id="p3-d-chat" className="p3-in" inputMode="url" value={draft.chat} disabled={off} placeholder="https://chat.whatsapp.com/&hellip;"
          onChange={(e) => set({ chat: e.target.value })} onBlur={() => touch('chat')} data-testid="p3-d-chat" />
      </Field>
      <div data-testid="p3-d-kind">
        <div className="nb-facts"><div className="nb-fact"><span className="nb-fact-main">
          <span className="nb-fact-l">{L.detailsKind}</span>
          <span className="nb-fact-v">{kindWordStored(ws.series.format, ws.series.category)}</span>
        </span></div></div>
        <p className="p3-note" data-testid="p3-d-kind-hint">{festival ? L.detailsKindHintFestival : L.detailsKindHint}</p>
      </div>
      <EditTray lines={lines} elsewhere={form.elsewhere} problem={blocker} lock={lock} busy={busy} uploading={uploading} error={save.error ?? venueError}
        onSave={() => void onSave()} labels={words} onUndo={() => { form.undo(); save.clearError(); setPhoto({ busy: false, error: null }); }} onRestart={() => { form.restart(); save.forget(); scopedRun.forget(); }} />
      {asking && (
        <ScopeSheet seriesId={ws.series.id} fields={scoped.fields} changes={scoped.changes} unscopedChanged={scoped.unscopedChanged}
          seriesVersion={form.version} dateVersion={(id) => ws.dates.find((x) => x.id === id)?.version ?? null} run={venue.scopedSend(scopedRun.send)}
          onPlain={() => { setAsking(false); void runPlain(); }} onDone={scopedDone}
          onGated={() => { setAsking(false); keepDraft(ws.series.id, { screen: 'details', draft, base: form.base }); }} onClose={() => setAsking(false)} />
      )}
      {pictures && (
        <OnBody>
          <PicturesSheet seriesId={ws.series.id} gallery={draft.gallery} busy={off} onChange={(gallery) => set({ gallery })} onClose={() => setPictures(false)}
            cover={draft.cover} onPhotos={(p) => set({ cover: p.cover, gallery: p.gallery })} />
        </OnBody>
      )}
      {venue.node}
      {picking && (
        <VenueFind mode="usual" dateWords="" current={draft.venueId} onClose={() => setPicking(false)}
          onSave={(id, c) => { if (c) setPicked({ id, city: c }); set({ venueId: id }); setPicking(false); }} />
      )}
    </WeekShell>
  );
}

/** The series pictures: the date sheet's picker and the same upload path; edits the draft, the ONE save sends them. */
function PicturesSheet({ seriesId, gallery, busy, onChange, onClose, cover, onPhotos }: {
  seriesId: string; gallery: string[]; busy: boolean; onChange: (g: string[]) => void; onClose: () => void;
  cover: string; onPhotos: (p: { cover: string; gallery: string[] }) => void;
}) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const latest = useRef(gallery);
  useEffect(() => { latest.current = gallery; });
  const add = async (files: File[]) => {
    setUploading(true);
    setError(null);
    try {
      for (const f of files.slice(0, Math.max(0, MAX_GALLERY - latest.current.length))) {
        const url = await uploadEventPicture(seriesId, f);
        latest.current = [...latest.current, url];
        onChange(latest.current);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : commandErrorMessage(e));
    } finally {
      setUploading(false);
    }
  };
  return (
    <Sheet title={L.detailsPictures} onClose={onClose} locked={uploading}>
      <p className="p3-note">{L.detailsPicturesHint}</p>
      {gallery.length === 0 && !(flags.organiserPhotoOrder && cover.trim()) && <p className="p3-note" data-testid="p3-pictures-empty">{L.detailsPicturesEmpty}</p>}
      {flags.organiserPhotoOrder ? (
        <PhotoOrderGrid photos={{ cover, gallery }} off={busy || uploading}
          onPhotos={(p) => { latest.current = p.gallery; onPhotos(p); }} />
      ) : (
        <div role="list" className="p3-photos" data-testid="p3-pictures">
          {gallery.map((url, i) => (
            <div role="listitem" key={`${url}-${i}`} className="p3-photo" data-testid="p3-picture">
              <img src={url} alt="" loading="lazy" />
              <button type="button" className="p3-photo-x" aria-label={`${L.detailsPicturesRemove} ${i + 1}`} disabled={busy || uploading}
                onClick={() => { latest.current = gallery.filter((_, j) => j !== i); onChange(latest.current); }} data-testid="p3-picture-remove">
                <span aria-hidden="true">&times;</span>
              </button>
            </div>
          ))}
        </div>
      )}
      <input ref={file} type="file" accept={FLYER_ACCEPT} multiple className="p3-sr" tabIndex={-1} aria-hidden="true"
        onChange={(e) => { const f = Array.from(e.target.files ?? []); e.target.value = ''; if (f.length) void add(f); }} data-testid="p3-pictures-file" />
      {gallery.length < MAX_GALLERY
        ? <button type="button" className="p3-btn p3-btn-line" style={{ minHeight: 44 }} disabled={busy || uploading} onClick={() => file.current?.click()} data-testid="p3-pictures-add">
            {uploading ? L.detailsUploading : L.detailsPicturesAdd}
          </button>
        : <p className="p3-note" data-testid="p3-pictures-max">{L.detailsPicturesMax(MAX_GALLERY)}</p>}
      {error && <p className="p3-error" role="alert" data-testid="p3-pictures-error">{error}</p>}
      <div className="p3-sheet-foot">
        <button type="button" className="p3-btn" style={{ minHeight: 44 }} disabled={uploading} onClick={onClose} data-testid="p3-pictures-done">{L.detailsPicturesDone}</button>
      </div>
    </Sheet>
  );
}

/**
 * The city of a newly picked place, looked up as soon as it is picked. While it is being found,
 * or when the lookup failed, `problem` holds the save (never a save that leaves the old place's
 * city behind); a failed lookup can be tried again (PR #1082 r1 #3).
 */
const CITY_LOOKUP_MS = 10_000;

/** The venue's city lookup the save needs (also R4EditNight's place field). */
export function useVenueCity(venueId: string | null, venues: VenueOption[] | undefined) {
  const [found, setFound] = useState<{ venueId: string; id: string | null; failed: boolean } | null>(null);
  const [attempt, setAttempt] = useState(0);
  // the latest list, without making a new list (each read of the venue query) a new lookup
  const list = useRef(venues);
  useEffect(() => { list.current = venues; });
  const ready = !!venues;
  useEffect(() => {
    if (!venueId || !ready) return undefined;
    let live = true;
    // a lookup that never settles turns into the failed state, with Try again (PR #1082 r2 #7)
    const slow = setTimeout(() => { if (live) setFound({ venueId, id: null, failed: true }); }, CITY_LOOKUP_MS);
    cityForVenue(venueId, list.current).then(
      (id) => { clearTimeout(slow); if (live) setFound({ venueId, id, failed: false }); },
      () => { clearTimeout(slow); if (live) setFound({ venueId, id: null, failed: true }); },
    );
    return () => { live = false; clearTimeout(slow); };
  }, [venueId, ready, attempt]);
  const mine = venueId && found?.venueId === venueId ? found : null;
  const failed = !!mine?.failed;
  const problem = !venueId ? null : !mine ? L.detailsCityBusy : failed ? L.detailsCityFail : null;
  const retry = () => { setFound(null); setAttempt((n) => n + 1); };
  return { id: mine && !failed ? mine.id : null, failed, problem, retry };
}

/** C3 "Name and details" (P3 W3a): every field of the event, one save for all dates. */
export function DetailsScreen() {
  return <WorkspaceGate>{(ws) => <Details key={ws.series.id} ws={ws} />}</WorkspaceGate>;
}
