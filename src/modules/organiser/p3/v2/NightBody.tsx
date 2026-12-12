import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { createPortal } from 'react-dom';
import type { EventWorkspace } from '../../events/eventModel';
import { dateDetailQueryKey, fetchDateDetail } from '../../shared/selfServeApi';
import { fullDate } from '../../shared/dateWords';
import { upsertCommand } from '../../shared/seriesCommands';
import type { WorkspaceDate } from '../../shared/seriesModel';
import { buildPayload, notEditableCopy, validateProgramme, type DraftSession } from '../../shared/programmeModel';
import { useVenueOptions } from '../../shared/publicVenues';
import { londonTodayKey } from '@/lib/londonDate';
import { venueOverridePatch } from '../../dates/venueOverride';
import { dateGalleryOf, dateGalleryPatch } from '../data/dateFields';
import { draftsOf, useDateProgramme, type SessForm } from '../data/sessions';
import { NightTimeline } from '../new/SheetSession';
import { Avatar } from './PeoplePickerScreen';
import { fetchUnclaimedTeachers, unclaimedKey } from './ClassInvites';
import { SessionSheetV2 } from './SessionSheetV2';
import { NightCancelArea, type CancelResult } from './CancelNight';
import { WhereSheet, savedLabel, venueListFor, type PickedCity } from './WhereSheet';
import { AboutSheet } from './AboutSheet';
import { FlyerSheet } from './FlyerSheet';
import { ownedKeys, backToUsualStep } from './NightCard';
import { nightSessionsOff, type WriteStep } from './editorModel';
import type { OnSave } from './WhenSheet';
import { V2 } from './copy';
import './nightBody.css';

const visible = (rows: DraftSession[]) => rows.filter((r) => !r.removed).sort((a, b) => a.start.localeCompare(b.start));
const formOf = (r: DraftSession): SessForm => ({
  type: r.type, title: r.title, start: r.start.slice(0, 5), end: r.end.slice(0, 5), levels: r.levels, roomId: null,
  people: (r.people ?? []).filter((p) => !p.removed).map((p) => ({ profileId: p.id, name: p.name, role: p.role ?? 'teaching' })),
});

/**
 * The night page body (flag organiserMatchEventPage): the night's classes and parties as a timeline, an add button,
 * the Venue / Tickets / Flyer / Video / Description chips, then the cancel night area. Reads and saves exactly as WhenSheet and NightCard do.
 */
export function NightBody({ ws, date, busy, onSave, onBack, onOpenTickets, onCancelNight, onBringBack, soldCount = 0 }: {
  ws: EventWorkspace; date: WorkspaceDate; busy?: boolean; soldCount?: number;
  onSave: OnSave; onBack: (step: WriteStep, before: Record<string, unknown> | null, label: string) => unknown;
  onOpenTickets?: () => void;
  onCancelNight: (reason: string) => Promise<CancelResult>; onBringBack: () => Promise<CancelResult>;
}) {
  const qc = useQueryClient();
  const s = ws.series;
  const oneOff = s.format === 'one_off';
  const today = londonTodayKey();
  const [sheet, setSheet] = useState<'where' | 'about' | 'flyer' | null>(null);
  const [editing, setEditing] = useState<{ row: DraftSession | null } | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const why = nightSessionsOff(date, today, false);
  const prog = useDateProgramme(why ? null : date.id);
  const readOnly = prog.data && !prog.data.editable ? notEditableCopy(prog.data.notEditableReason) : null;
  const blocked = why ?? readOnly;
  const original = prog.data ? draftsOf(prog.data) : [];
  const rows = visible(original);
  const long = fullDate(date.occurrence_date);
  const dateWords = fullDate(date.occurrence_date, today);
  const detail = useQuery({ queryKey: dateDetailQueryKey(date.id), queryFn: () => fetchDateDetail(date.id) });
  const dt = detail.data;
  const venues = useVenueOptions();
  const venueId = dt?.venueId ?? s.default_venue_id;
  const flyer = dt?.coverImageUrl ?? s.default_cover_image_url;
  const about = dt?.descriptionOverride ?? s.default_description;
  const mine = !oneOff;
  const own = { flyer: mine && ownedKeys(date, 'flyer').length > 0, where: mine && ownedKeys(date, 'where').length > 0, about: mine && ownedKeys(date, 'about').length > 0 };

  // "Not claimed" tag: the same read the session sheet uses for teachers nobody has claimed yet.
  const ids = [...new Set(rows.flatMap((r) => (r.people ?? []).filter((p) => !p.removed && p.role === 'teaching').map((p) => p.id)))];
  const unclaimed = useQuery({ queryKey: unclaimedKey(date.id, ids), queryFn: () => fetchUnclaimedTeachers(date.id, ids), enabled: ids.length > 0 && !blocked });
  const notClaimed = new Set((unclaimed.data ?? []).map((u) => u.profile_id));

  const save = async (next: DraftSession[]): Promise<boolean> => {
    if (!prog.data) return false;
    const bad = validateProgramme(next).rows[0];
    if (bad) { setProblem(bad.message); return false; }
    const step: WriteStep = { part: V2.nightSessions, target: 'programme', id: date.id, version: prog.data.version, command: null, payload: buildPayload(next), order: 2 };
    const r = await onSave([step], [{ payload: buildPayload(original) }], V2.session.savedNight(long));
    setProblem(r.ok ? null : r.error);
    return r.ok;
  };
  // The sheet stays open until the save returns ok, so typed input survives a failed save; an unchanged programme saves nothing.
  const onDone = async (row: DraftSession) => {
    const was = editing?.row;
    const next = was ? original.map((r) => (r.key === was.key ? row : r)) : [...original, row];
    if (JSON.stringify(buildPayload(next)) === JSON.stringify(buildPayload(original))) { setProblem(null); setEditing(null); return; }
    if (await save(next)) setEditing(null);
  };
  const onRemove = async (row: DraftSession) => {
    if (!row.original) { setEditing(null); return; }
    if (await save(original.map((r) => (r.key === row.key ? { ...r, removed: true } : r)))) setEditing(null);
  };

  const detailNow = () => dt ?? qc.fetchQuery({ queryKey: dateDetailQueryKey(date.id), queryFn: () => fetchDateDetail(date.id) });
  const back = (fact: 'where' | 'about' | 'flyer', part: string) => async () => {
    const b = backToUsualStep(date, fact, await detailNow(), part);
    return b ? onBack(b.step, b.before, V2.backToUsualFor(dateWords)) : undefined;
  };
  const saveVenue = async (id: string, picked?: PickedCity) => {
    const d = await detailNow();
    const patch = await venueOverridePatch(id === s.default_venue_id ? null : id, venueListFor(id, picked, venues.data));
    const prev = await venueOverridePatch(d.venueOverride, venues.data);
    const step: WriteStep = { part: V2.venue, target: 'occurrence', id: date.id, version: date.version, command: { kind: 'occurrence.set_override', payload: patch }, order: 1 };
    const r = await onSave([step], [prev], savedLabel('night', dateWords));
    if (r.ok) setSheet(null);
    return r;
  };
  const saveAbout = async (value: string | null) => {
    const d = await detailNow();
    const step: WriteStep = { part: V2.nightAbout, target: 'occurrence', id: date.id, version: date.version, command: { kind: 'occurrence.set_override', payload: { description: value } }, order: 1 };
    const r = await onSave([step], [{ description: d.descriptionOverride }], savedLabel('night', dateWords));
    if (r.ok) setSheet(null);
  };
  const mustSave = async (steps: WriteStep[], before: Parameters<OnSave>[1], label: string) => {
    const r = await onSave(steps, before, label);
    if (!r.ok) throw new Error(r.error ?? 'Not saved. Try again.');
  };
  const saveFlyer = async (url: string | null, label: string) => {
    const d = await detailNow();
    const step: WriteStep = { part: V2.flyer, target: 'occurrence', id: date.id, version: date.version, command: { kind: 'occurrence.set_override', payload: { cover_image_url: url ?? '' } }, order: 1 };
    const before = [{ cover_image_url: d.coverImageOverride }];
    // A one-off has no separate series flyer; a recurring one with no series cover takes its first night flyer as the cover (never overwritten, never cleared).
    if (oneOff || (url && !s.default_cover_image_url)) {
      const seriesStep: WriteStep = { part: V2.flyer, target: 'series', id: s.id, version: s.version, command: upsertCommand({ name: s.name ?? '', default_cover_image_url: url }), order: 2 };
      await mustSave([step, seriesStep], [...before, { name: s.name ?? '', default_cover_image_url: oneOff ? (s.default_cover_image_url ?? null) : null }], label);
      return;
    }
    await mustSave([step], before, label);
  };
  const saveGallery = async (next: string[], label: string) => {
    const d = await detailNow();
    const patch = dateGalleryPatch(ws, d, next);
    if (!patch) return;
    const step: WriteStep = { part: V2.gallery, target: 'occurrence', id: date.id, version: date.version, command: { kind: 'occurrence.set_override', payload: patch }, order: 1 };
    await mustSave([step], [{ gallery: d.galleryOverride }], label);
  };

  const Chip = ({ id, label, onOpen }: { id: string; label: string; onOpen: () => void }) => (
    <button type="button" className="nb-chip" data-testid={`nb-chip-${id}`} onClick={onOpen}>{label}</button>
  );
  const sessions = rows.map(formOf);
  return (
    <div className="nb-root" data-testid="night-body">
      {blocked && <p className="nb-why" data-testid="nb-why">{blocked}</p>}
      <NightTimeline sessions={sessions} disabled={!!blocked} onOpen={(i) => setEditing({ row: rows[i] })}
        person={(p) => (
          <span className="nb-person" data-testid="nb-person">
            <span className="nb-pill"><Avatar id={p.profileId} name={p.name} url={null} size={30} />{p.name}</span>
            {notClaimed.has(p.profileId) && <small className="nb-tag">Not claimed</small>}
          </span>
        )} />
      {!blocked && <button type="button" className="nb-add" data-testid="nb-add" disabled={!prog.data} onClick={() => setEditing({ row: null })}>+ Add a class or party</button>}
      {problem && <p className="nb-why" role="alert" data-testid="nb-problem">{problem}</p>}
      <div className="nb-chips" data-testid="nb-chips">
        <Chip id="venue" label="Venue" onOpen={() => setSheet('where')} />
        <Chip id="tickets" label="Tickets" onOpen={() => onOpenTickets?.()} />
        <Chip id="flyer" label="Flyer" onOpen={() => setSheet('flyer')} />
        <Chip id="video" label="Video" onOpen={() => setSheet('flyer')} />
        <Chip id="about" label="Description" onOpen={() => setSheet('about')} />
      </div>
      <NightCancelArea eventCancelled={s.lifecycle_status === 'cancelled'} nightCancelled={date.lifecycle_status === 'cancelled'}
        nightReason={dt?.cancellationReason} dateLong={fullDate(date.occurrence_date).replace(/ \d{4}$/, '')} soldCount={soldCount} busy={busy}
        onCancelNight={onCancelNight} onBringBack={onBringBack} />
      {editing && (
        <SessionSheetV2 row={editing.row} count={rows.length} ctx="night" dayLabel={long}
          invite={{ occurrenceId: date.id, eventName: s.name ?? 'the event', dateLabel: long, canForwardItem: false }}
          onDone={(r) => void onDone(r)} onRemove={(r) => void onRemove(r)} onClose={() => { setProblem(null); setEditing(null); }} />
      )}
      {editing && problem && createPortal(<p className="nb-fail" role="alert" data-testid="nb-fail">{problem}</p>, document.body)}
      {sheet === 'where' && (
        <WhereSheet current={venueId ?? null} mode="night" dateWords={dateWords} changed={own.where} onSave={saveVenue} onBack={back('where', V2.venue)} onClose={() => setSheet(null)} />
      )}
      {sheet === 'about' && (
        <AboutSheet current={about ?? ''} usual={s.default_description} mode="night" dateWords={dateWords} changed={own.about} onSave={saveAbout} onBack={back('about', V2.nightAbout)} onClose={() => setSheet(null)} />
      )}
      {sheet === 'flyer' && (
        <FlyerSheet seriesId={s.id} flyer={flyer ?? null} gallery={dateGalleryOf(ws, dt ?? null) ?? []} mode="night" dateWords={dateWords}
          dayName={fullDate(date.occurrence_date).split(' ')[0]} changed={own.flyer} onFlyer={saveFlyer} onGallery={saveGallery} onBackToUsual={back('flyer', V2.flyer)} onClose={() => setSheet(null)} />
      )}
    </div>
  );
}
