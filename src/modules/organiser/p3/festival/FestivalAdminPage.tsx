// The admin's festival page: reads the event workspace and wires the drawn screens to their saves.
import { useRef, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { flags } from '@/lib/featureFlags';
import { useLondonToday } from '@/hooks/useLondonToday';
import { MAX_GALLERY, type EventWorkspace } from '../../events/eventModel';
import { uploadEventPicture } from '../../events/media';
import { FLYER_ACCEPT } from '../../shared/flyerModel';
import { useGoLiveCheck, type GoLiveCheck } from '../../shared/goLiveCheck';
import { eventBlockers, goLiveLabel } from '../../shared/goLiveKeys';
import { linkProblem } from '../../shared/linkRules';
import { invalidatePublicEventCaches } from '../../shared/publicCache';
import { eventWorkspaceQueryKey } from '../../shared/runCommands';
import { isServerRefusal } from '../../shared/selfServeErrors';
import { cancelCommand, lifecycleCommand, setProgramCommand, uncancelCommand } from '../../shared/seriesCommands';
import type { Photos } from '../model/photoOrder';
import { useFestivalSales } from './useFestivalSales';
import { R4FestivalTop } from '../r4/R4FestivalTop';
import { P3_PATHS } from '../shell/paths';
import { AdminBar } from '../v2/AdminBar';
import { AdminOnly } from '../v2/AdminOnly';
import { V2Toast } from '../v2/V2Toast';
import { useSaveNow } from '../v2/saveNow';
import { PastedFlyer } from '../v2/PastedFlyerSheet';
import type { OnSave } from '../v2/WhenSheet';
import { FestivalDay } from './FestivalDay';
import { FestivalPictures } from './FestivalExtras';
import { FestivalPage } from './FestivalPage';
import { moveBlock, moveCommand, newCopyRun, notSaved, runCopy, upsertFor, useFestivalSave, type CopyRun } from './festivalApi';
import {
  addDay, canAddDay, daysOf, dropDay, dropSession, firstDayOf, programDays, putSession, treeOf,
  type FestSession, type Sheet, type Tree,
} from './festivalModel';
import '../v2/adminBar.css';
import '../v2/v2.css';

const PART = 'part';
type Edit = { s: FestSession; remove: boolean; offset: number };

/** What still stops it going live, in words; null when nothing does. */
function liveBlock(check: GoLiveCheck | undefined, unread: boolean): string | null {
  if (!check) return unread ? null : 'Checking what is left\u2026'; // unread: the tap asks the server, which checks again
  if (check.ready) return null;
  const left = eventBlockers(check.eventMissing).map((i) => goLiveLabel(i.code));
  return left.length ? `Still needed: ${left.join(', ')}.` : 'The organiser\u2019s profile is not finished yet.';
}

export function FestivalAdminPage({ ws }: { ws: EventWorkspace }) {
  const id = ws.series.id;
  const navigate = useNavigate();
  const qc = useQueryClient();
  const today = useLondonToday();
  const [params, setParams] = useSearchParams();
  const part = params.get(PART) ?? '';
  const { save, busy: saving } = useFestivalSave(id);
  // The status sheet's own saves (pause, end, take off), as on every other event.
  const status = useSaveNow(id, ws.series.version);
  // Held until the page has read the event again: the next save goes against the version that move left.
  const [settling, setSettling] = useState(false);
  const saveStatus: OnSave = async (...args) => {
    const out = await status.saveNow(...args);
    setSettling(true);
    void qc.invalidateQueries({ queryKey: eventWorkspaceQueryKey(id) }).finally(() => setSettling(false));
    return out;
  };
  const busy = saving || status.busy || settling;
  // From the new-festival form: the draft landed, but the rest of that save did not.
  const unfinished = (useLocation().state as { festivalUnfinished?: boolean } | null)?.festivalUnfinished === true;
  const [sheet, setSheet] = useState<Sheet>({ kind: 'closed' });
  const [open, setOpen] = useState<number | 'new' | null>(null);
  // A session whose save has not landed: kept as typed until it does, or until the person leaves it out.
  const [edit, setEdit] = useState<Edit | null>(null);
  const [typed, setTyped] = useState<FestSession | null>(null);
  /** The day `typed` was typed for: it stays that day's, whichever day is open. */
  const typedFor = useRef(0);
  const [stale, setStale] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const [liveFailed, setLiveFailed] = useState<string | null>(null);
  // Pictures chosen or moved but not saved yet.
  const [photoDraft, setPhotoDraft] = useState<Photos | null>(null);
  const [photoFailed, setPhotoFailed] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  const copy = useRef<CopyRun | null>(null);
  const copying = useRef(false);

  const s = ws.series;
  const draft = s.lifecycle_status === 'draft';
  const readOnly = ws.dates.length > 0 && ws.dates.every((d) => d.lifecycle_status === 'cancelled');
  const first = firstDayOf(ws) ?? today;
  const tree = treeOf(ws.program);
  const days = daysOf(tree, first);
  const photos: Photos = photoDraft ?? { cover: s.default_cover_image_url ?? '', gallery: ws.gallery };
  const check = useGoLiveCheck(id, draft);
  const sold = useFestivalSales(ws);
  const moveWhy = moveBlock(ws, today);

  const go = (to: string) => { if (!photoDraft) setPhotoFailed(null); setSheet({ kind: 'closed' }); setParams(to ? { [PART]: to } : {}); window.scrollTo?.(0, 0); };
  const close = () => { if (!busy) setSheet({ kind: 'closed' }); };
  const program = (typedAs: string, change: (t: Tree) => Tree) => save(typedAs, (w) => setProgramCommand(programDays(change(treeOf(w.program)))));

  const sendEdit = async (e: Edit) => {
    setOpen(null); setTyped(null); setEdit(e); setFailed(null);
    const out = await program(JSON.stringify(['session', e]), (t) => (e.remove ? dropSession(t, e.s.key) : putSession(t, e.offset, e.s)));
    if (out.ok) { setEdit(null); setStale(false); return; }
    if (out.busy) return;
    if (out.stale) setStale(true); else setFailed(notSaved(out.error));
  };

  const day = part.startsWith('day-') ? days.find((d) => `day-${d.offset}` === part) : undefined;
  if (day) {
    const drop = sheet.kind === 'dropDay' ? sheet : null;
    return (
      <FestivalDay day={day} index={days.indexOf(day)} readOnly={readOnly} stale={stale} open={open} confirmDrop={!!drop} typed={typed} busy={busy} failed={failed} dropFailed={drop?.failed}
        onBack={() => go('')} onOpen={(to) => { setTyped(null); setOpen(to); }}
        onDone={(x) => void sendEdit({ s: x, remove: false, offset: typed ? typedFor.current : day.offset })}
        onRemove={(x) => (x.key && x.key !== 'new' ? void sendEdit({ s: x, remove: true, offset: day.offset }) : setOpen(null))}
        onRetry={() => edit && void sendEdit(edit)} onForget={() => { setEdit(null); setFailed(null); }}
        onReload={() => {
          // The refused save already read the page again: open what was typed on top of the new programme.
          setStale(false);
          if (edit && !edit.remove) { typedFor.current = edit.offset; setTyped(edit.s); setOpen('new'); }
          setEdit(null);
        }}
        onAskDrop={(yes) => (yes ? setSheet({ kind: 'dropDay', date: day.date }) : close())}
        onDrop={async () => {
          const out = await program(`drop-${day.offset}`, (t) => dropDay(t, day.offset));
          if (out.ok) go('');
          else if (!out.busy) setSheet({ kind: 'dropDay', date: day.date, failed: notSaved(out.error) });
        }} />
    );
  }

  if (part === 'pictures') {
    const sendPhotos = async (next: Photos) => {
      setPhotoDraft(next); setPhotoFailed(null);
      const out = await save(JSON.stringify(['photos', next]), (w) => {
        const change = {
          ...(next.cover !== (w.series.default_cover_image_url ?? '') ? { default_cover_image_url: next.cover } : {}),
          ...(JSON.stringify(next.gallery) !== JSON.stringify(w.gallery) ? { default_gallery: next.gallery } : {}),
        };
        return Object.keys(change).length ? upsertFor(w, change) : null;
      });
      if (out.ok) { setPhotoDraft(null); return; }
      if (out.busy) return;
      // Someone else's pictures are loaded: sending this list again would wipe them, so it starts from theirs.
      if (out.stale) setPhotoDraft(null);
      setPhotoFailed(notSaved(out.error));
    };
    const add = async (files: File[]) => {
      if (!files.length) return;
      if (photos.gallery.length + files.length > MAX_GALLERY) { setPhotoFailed(`A festival can have ${MAX_GALLERY} pictures and a cover.`); return; }
      setUploading(true); setPhotoFailed(null);
      const urls: string[] = [];
      let why: string | null = null;
      for (const f of files) {
        try { urls.push(await uploadEventPicture(id, f)); } catch (e) { why = e instanceof Error ? e.message : 'That picture was not added.'; break; }
      }
      setUploading(false);
      if (urls.length) await sendPhotos(photos.cover ? { ...photos, gallery: [...photos.gallery, ...urls] } : { cover: urls[0], gallery: [...photos.gallery, ...urls.slice(1)] });
      if (why) setPhotoFailed(why);
    };
    return (
      <>
        <FestivalPictures photos={photos} readOnly={readOnly} busy={busy || uploading} failed={photoFailed} onRetry={photoDraft ? () => void sendPhotos(photoDraft) : null}
          onPhotos={(p) => void sendPhotos(p)} onAdd={() => picker.current?.click()} onBack={() => go('')} />
        <input ref={picker} type="file" accept={FLYER_ACCEPT} multiple hidden aria-label="Choose pictures" data-testid="fe-pictures-file"
          onChange={(e) => { const files = [...(e.target.files ?? [])]; e.target.value = ''; void add(files); }} />
      </>
    );
  }

  const makeCopy = async (to: string) => {
    if (copying.current) return;
    copying.current = true;
    copy.current ??= newCopyRun(to);
    const run = copy.current;
    setSheet({ kind: 'copy', to: run.to, busy: true });
    try {
      await runCopy(ws, run);
      invalidatePublicEventCaches(qc);
      setSheet({ kind: 'copy', to: run.to, done: true });
    } catch (e) {
      // The copy is made, or may be: the date stays as it was sent, so Try again finishes that same copy.
      const locked = !!run.id || !isServerRefusal(e);
      if (!locked) copy.current = null;
      setSheet({ kind: 'copy', to: run.to, locked, failed: run.id ? 'The copy is made, but its pictures are not in it yet. Try again to finish it.' : notSaved(e) });
    } finally { copying.current = false; }
  };
  const onSheet = (next: Sheet) => {
    if (busy || copying.current) return;
    const left = copy.current;
    if (next.kind === 'closed' && sheet.kind === 'copy' && sheet.done) copy.current = null;
    setSheet(next.kind === 'copy' && !next.to && left ? { kind: 'copy', to: left.to, locked: true, failed: 'The last copy did not finish. Try again to finish it.' } : next);
  };
  return (
    <div className="p3-screen fe-page">
      <AdminBar ws={ws} saveNow={saveStatus} busy={busy} />
      <V2Toast toast={status.toast} onDone={status.onToastDone} />
      <PastedFlyer ws={ws} saveNow={saveStatus} />
      <div className="ev2 ev2-look evs-page">
        <R4FestivalTop admin ws={ws} firstDay={first} ticketing={flags.organiserTicketing} headliners={flags.festivalHeadliners} sheetLink={null} cancelledNight={readOnly} />
      </div>
      {unfinished && (
        <div className="p3-card fe-gap" role="alert">
          <p className="p3-row-t">The draft is made, but the last part of the save did not finish.</p>
          <p className="p3-row-s">Check its days and pictures, and add what is missing here.</p>
        </div>
      )}
      <FestivalPage moveWhy={moveWhy} days={days} photos={(photos.cover ? 1 : 0) + photos.gallery.length} link={s.default_ticket_url ?? ''} draft={draft} readOnly={readOnly}
        today={today} busy={busy} canAdd={canAddDay(tree)} liveWhy={liveBlock(check.data, check.isError || check.fetchStatus === 'paused')} liveFailed={liveFailed}
        sheet={sheet} onSheet={onSheet} onDay={(i) => go(`day-${days[i].offset}`)} onPictures={() => go('pictures')}
        onOpenCopy={() => { const to = copy.current?.id; copy.current = null; setSheet({ kind: 'closed' }); if (to) navigate(P3_PATHS.event(to)); }}
        onAddDay={async () => {
          const out = await program(`add-${days.length}`, addDay);
          if (out.ok) setSheet({ kind: 'closed' }); else if (!out.busy) setSheet({ kind: 'addDay', failed: notSaved(out.error) });
        }}
        onMove={async (to) => {
          if (moveWhy) { setSheet({ kind: 'move', to, failed: moveWhy }); return; } // it started while the sheet was open
          setSheet({ kind: 'move', to, busy: true });
          const out = await save(`move-${to}`, (w) => moveCommand(w, to));
          setSheet(out.ok ? { kind: 'closed' } : { kind: 'move', to, ...(out.busy ? {} : { failed: notSaved(out.error) }) });
        }}
        onCopy={(to) => void makeCopy(to)}
        onLink={async (typedLink) => {
          const v = typedLink.trim();
          const bad = linkProblem('ticket', v);
          if (bad) { setSheet({ kind: 'link', failed: bad }); return; }
          const out = await save(`link-${v}`, (w) => (v === (w.series.default_ticket_url ?? '') ? null : upsertFor(w, { default_ticket_url: v })));
          if (out.ok) setSheet({ kind: 'closed' }); else if (!out.busy) setSheet({ kind: 'link', failed: notSaved(out.error) });
        }}
        onBringBack={async () => {
          const d = ws.dates.find((x) => x.lifecycle_status === 'cancelled');
          if (!d) { setSheet({ kind: 'closed' }); return; } // already back: the reply to an earlier try was lost
          setSheet({ kind: 'back', busy: true });
          const out = await saveStatus([{ part: 'Brought back', target: 'occurrence', id: d.id, version: d.version, command: uncancelCommand(), order: 1 }], [], 'It is back on', { noUndo: true });
          setSheet(out.ok ? { kind: 'closed' } : { kind: 'back', failed: out.error ?? 'Not saved. Try again.' });
        }}
        canCancel={!readOnly && s.lifecycle_status === 'live' && (days[days.length - 1]?.date ?? first) >= today}
        canBringBack={s.lifecycle_status !== 'archived'}
        sold={sold} onSeeBuyers={() => navigate(`${P3_PATHS.event(id)}/tickets`)}
        onCancel={async (reason) => {
          const d = ws.dates.find((x) => x.lifecycle_status !== 'cancelled');
          if (!d) { setSheet({ kind: 'closed' }); return { ok: true, error: null }; } // already cancelled (lost reply, or another admin)
          const out = await saveStatus([{ part: 'Cancelled', target: 'occurrence', id: d.id, version: d.version, command: cancelCommand(reason), order: 1 }], [], 'Festival cancelled', { noUndo: true });
          if (out.ok) setSheet({ kind: 'closed' });
          return { ok: out.ok, error: out.ok ? null : out.error ?? 'Not saved. Try again.' };
        }}
        onLive={async () => {
          setLiveFailed(null);
          const out = await save('live', () => lifecycleCommand('live'));
          if (!out.ok && !out.busy) { setLiveFailed(notSaved(out.error)); void check.refetch(); }
        }} />
      <div className="ev2 ev2-look">
        <AdminOnly ws={ws} />
      </div>
    </div>
  );
}
