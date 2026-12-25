import { useQuery } from '@tanstack/react-query';
import { useRef, useState, type ReactNode } from 'react';
import type { EventWorkspace } from '../../events/eventModel';
import { endRunCommand } from '../../events/eventModel';
import { fetchOrganiserPages } from '../../events/programmeSeriesApi';
import { lifecycleCommand, upsertCommand, type OwnerCommand } from '../../shared/seriesCommands';
import { V2 } from './copy';
import type { WriteStep } from './editorModel';
import { organisersPayload } from './editorModel';
import { WhenSheet, type OnSave } from './WhenSheet';
import { fullDate } from '../../shared/dateWords';
import { londonTodayKey } from '@/lib/londonDate';
import type { WorkspaceDate } from '../../shared/seriesModel';
import { savedLabel } from './WhereSheet';
import { NameSheet } from './NameSheet';
import { MusicSheet } from './MusicSheet';
import { OrgSheet } from './OrgSheet';
import { flags } from '@/lib/featureFlags';
import { EventStatus } from './useEventStatus';
import { EndCard, type LifeState } from './EndCard';
import { GoLiveBar, isDraftEvent } from './GoLiveBar';
import { goLiveFixOn, type V2FixTarget } from './goLiveFixV2';
import { StatusSheet } from './StatusSheets';
import { V2Sheet } from './V2Sheet';
import { useLeft, useLeftWords } from './leftMarks';
import type { PlaceKey } from './whatsLeft';

const E = V2.every;
const O = V2.oneOff;

/** One raised one-line row (prototype factLn). */
function Line({ id, label, value, onOpen }: { id: string; label: string; value: ReactNode; onOpen: () => void }) {
  return (
    <div className="fwrap" data-testid={`row-${id}`}>
      <button type="button" className="fbtn ln" onClick={onOpen}>
        <span className="lt">{label}</span>
        <span className="lv"><b>{value}</b></span>
        <span className="fgo">&rsaquo;</span>
      </button>
    </div>
  );
}

type OneOffSheet = 'name' | 'music' | 'orgs' | 'pause' | 'end' | null;

/** The ONE copy of the one-off save code: OneOffBody (flag off) and OneOffRows (flag on) both use it. */
function useOneOffSave(ws: EventWorkspace, saveNow: OnSave, busy?: boolean) {
  const s = ws.series;
  const [sheet, setSheet] = useState<OneOffSheet>(null);
  const [error, setError] = useState<string | null>(null);
  // One status save at a time: a double tap on "End it" / "Make it live again" must send ONE command (the parent's busy flag is not passed on the new page).
  const inFlight = useRef(false);
  const once = async (run: () => Promise<void>) => {
    if (inFlight.current) return;
    inFlight.current = true;
    try { await run(); } finally { inFlight.current = false; }
  };
  const closeSheet = () => { setSheet(null); setError(null); };
  const life: LifeState = s.lifecycle_status === 'archived' ? 'Archived' : s.lifecycle_status === 'rejected' ? 'Rejected' : s.lifecycle_status === 'cancelled' ? 'Cancelled' : s.lifecycle_status === 'paused' ? 'Paused' : s.lifecycle_status === 'ended' ? 'Ended' : 'Live';
  const orgIds = ws.organiserIds ?? [];
  const pages = useQuery({ queryKey: ['org-organiser-pages', ...orgIds], queryFn: () => fetchOrganiserPages(orgIds), enabled: orgIds.length > 0 });
  const label = savedLabel('oneOff', '');
  const name = s.name ?? '';
  const music = (ws.musicStyles ?? []).length ? ws.musicStyles.join(', ') : E.noneYet;
  const orgs = orgIds.length === 0 ? E.noneYet : pages.data?.length ? pages.data.map((p) => p.name).join(', ') : E.organisersN(orgIds.length);
  /** `ownLine`: the sheet shows a failed save itself; otherwise the editor's error bar does. */
  const send = async (part: string, payload: Record<string, unknown>, before: Record<string, unknown>, ownLine = false) => {
    const step: WriteStep = { part, target: 'series', id: s.id, version: s.version, command: upsertCommand({ name: s.name ?? '', ...payload }), order: 1 };
    const r = await saveNow([step], [{ name: s.name ?? '', ...before }], label, ownLine ? undefined : { showFail: true });
    if (r.ok) setSheet(null);
    return r;
  };
  const saveOrgs = async (command: OwnerCommand) => {
    const step: WriteStep = { part: E.organisers, target: 'series', id: s.id, version: s.version, command, order: 1 };
    const r = await saveNow([step], [organisersPayload(ws.organiserIds)], label, { showFail: true });
    if (r.ok) setSheet(null);
  };
  const setLife = (to: 'paused' | 'live', toast: string) => once(async () => {
    const step: WriteStep = { part: toast, target: 'series', id: s.id, version: s.version, command: lifecycleCommand(to), order: 1 };
    const r = await saveNow([step], [{ to: s.lifecycle_status ?? 'live' }], toast);
    if (r.ok) setSheet(null); else setError(r.error);
  });
  // End on a one-off: before stays { to } (no resume). A one-off has no saved repeat rule, so Undo is set_lifecycle back.
  const endDo = () => once(async () => {
    setError(null);
    const step: WriteStep = { part: E.toastEnded, target: 'series', id: s.id, version: s.version, command: endRunCommand(null), order: 1 };
    const r = await saveNow([step], [{ to: s.lifecycle_status ?? 'live' }], E.toastEnded);
    if (r.ok) setSheet(null); else setError(r.error);
  });
  const sheets = (
    <>
      {sheet === 'pause' && <StatusSheet to="Paused" from={life} lastNight="" tonight={false} error={error} onDo={() => setLife('paused', E.toastPaused)} onClose={closeSheet} />}
      {sheet === 'end' && (
        <V2Sheet open title={E.endTitle} onClose={closeSheet}>
          <div className="grp">
            <p className="txt">{O.endText}</p>
            {error && <p className="txt" role="alert" data-testid="status-error">{error}</p>}
            <button type="button" className="btn dan solid" data-testid="status-do" disabled={busy} onClick={() => void endDo()}>{E.endRow}</button>
            <button type="button" className="btn sec" data-testid="status-keep" onClick={closeSheet}>{E.keepIt(life)}</button>
          </div>
        </V2Sheet>
      )}
      {sheet === 'name' && <NameSheet current={name} day="" onSave={(v) => send(E.name, { name: v }, {}, true)} onClose={() => setSheet(null)} />}
      {sheet === 'music' && <MusicSheet current={ws.musicStyles ?? []} onSave={async (m) => { await send(E.music, { default_music_styles: m }, { default_music_styles: ws.musicStyles ?? [] }); }} onClose={() => setSheet(null)} />}
      {sheet === 'orgs' && <OrgSheet stored={orgIds} names={Object.fromEntries((pages.data ?? []).map((p) => [p.id, p.name]))} seriesId={s.id} lifecycle={s.lifecycle_status ?? ''} onSave={saveOrgs} onClose={() => setSheet(null)} />}
    </>
  );
  return { sheet, setSheet, error, setError, life, setLife, name, music, orgs, sheets };
}

/** A fact row of the new event page (frozen mockup): label over value, chevron, hairline under. Styles in nightBody.css. */
/** The rows a missing thing is fixed in, by row id. */
const ROW_PLACE: Readonly<Record<string, PlaceKey>> = { name: 'name', date: 'dates', organisers: 'orgs' };
export function FactRow({ id, label, value, onOpen, place = ROW_PLACE[id] }: { id: string; label: string; value: ReactNode; onOpen: () => void; place?: PlaceKey }) {
  const bad = useLeftWords(place ?? 'other');
  const red = place ? bad : null;
  return (
    <button type="button" className="nb-fact" data-testid={`nb-fact-${id}`} data-left={red ? place : undefined} onClick={onOpen}>
      <span className="nb-fact-main"><span className="nb-fact-l">{label}</span><span className="nb-fact-v">{red ?? value}</span></span>
      <span className="nb-fact-go" aria-hidden="true">&rsaquo;</span>
    </button>
  );
}

/** One-off rows on the new event page (flag organiserMatchEventPage): Name, Date, Music, Organisers. */
export function OneOffRows({ ws, date, saveNow, onDateSaved }: { ws: EventWorkspace; date: WorkspaceDate; saveNow: OnSave; onDateSaved?: (id: string) => void }) {
  const o = useOneOffSave(ws, saveNow);
  const off = !isDraftEvent(ws) && ws.series.lifecycle_status !== 'live';
  const [whenOpen, setWhenOpen] = useState(false);
  const { places, fix } = useLeft();
  // A passed date: the first date sheet (it moves a draft's date), else the date's own sheet.
  const openDate = () => { if (!(places.some((p) => p.key === 'dates') && fix?.('dates'))) setWhenOpen(true); };
  return (
    <div className="nb-facts" data-testid="nb-facts">
      <FactRow id="name" label={E.name} value={o.name} onOpen={() => o.setSheet('name')} />
      <FactRow id="date" label="Date" value={fullDate(date.occurrence_date)} onOpen={openDate} />
      <FactRow id="music" label={E.music} value={o.music} onOpen={() => o.setSheet('music')} />
      <FactRow id="organisers" label={E.organisers} value={o.orgs} onOpen={() => o.setSheet('orgs')} />
      {off && <EndCard oneOff status={o.life} endDate={null} reason={null}
        onLive={() => { o.setError(null); void o.setLife('live', E.toastLive); }} onPause={() => { o.setError(null); o.setSheet('pause'); }} onEnd={() => { o.setError(null); o.setSheet('end'); }} />}
      {off && o.error && !o.sheet && <p className="txt" role="alert" data-testid="status-error">{o.error}</p>}
      {o.sheets}
      {whenOpen && <WhenSheet date={date} laterDates={ws.dates} eventName={ws.series.name ?? undefined} oneOff today={londonTodayKey()} onSave={async (steps, before, label, opts) => { const r = await saveNow(steps, before, label, flags.organiserMatchEventPage && ws.series.lifecycle_status === 'live' && steps[0]?.target === 'occurrence' ? { ...opts, quiet: true } : opts); if (r.ok) onDateSaved?.(date.id); return r; }} onClose={() => setWhenOpen(false)} />}
    </div>
  );
}

/**
 * "The event" group of a one-off (slice 15, O-09..O-11): Name, Music, Tickets, Organisers (no Description, no Repeats),
 * then the End card (Pause / End / Make it live again; no Cancel the event). Every save toasts "Saved".
 */
export function OneOffBody({ ws, saveNow, busy, onOpenTickets }: { ws: EventWorkspace; saveNow: OnSave; busy?: boolean; onOpenTickets?: () => void }) {
  const s = ws.series;
  const { sheet, setSheet, error, setError, life, setLife, name, music, orgs, sheets } = useOneOffSave(ws, saveNow, busy);

  // Go-live blocker taps: only the sheets this body owns; the rest (where/about/flyer/dates/prog live on NightHub) use the old fix screen.
  const openFix = (t: V2FixTarget): boolean => {
    if (t === 'name' || t === 'orgs') { setSheet(t); return true; }
    if (t === 'tickets') { onOpenTickets?.(); return true; }
    return false;
  };
  return (
    <>
      <div className="grp" data-testid="oneoff-event">
        <div className="lab hd">{O.eventHead}</div>
        <div className="card"><div className="fb-list">
          <Line id="name" label={E.name} value={name} onOpen={() => setSheet('name')} />
          <Line id="music" label={E.music} value={music} onOpen={() => setSheet('music')} />
          <Line id="goTickets" label={V2.ticketsPay.rowLabel} value={O.ticketsValue} onOpen={() => onOpenTickets?.()} />
          <Line id="organisers" label={E.organisers} value={orgs} onOpen={() => setSheet('orgs')} />
        </div></div>
      </div>
      {isDraftEvent(ws) && <GoLiveBar ws={ws} onFix={goLiveFixOn() ? openFix : undefined} />}
      {!isDraftEvent(ws) && life === 'Live' && s.lifecycle_status === 'live' && flags.organiserMatchEventPage && (
        <EventStatus ws={ws} weekly={false} saveNow={saveNow} busy={busy} onOpenTickets={onOpenTickets} />
      )}
      {!isDraftEvent(ws) && !(life === 'Live' && s.lifecycle_status === 'live' && flags.organiserMatchEventPage) && <EndCard oneOff status={life} endDate={null} reason={null}
        onLive={() => { setError(null); void setLife('live', E.toastLive); }} onPause={() => { setError(null); setSheet('pause'); }} onEnd={() => { setError(null); setSheet('end'); }} />}
      {error && !sheet && <p className="txt" role="alert" data-testid="status-error">{error}</p>}
      {sheets}
    </>
  );
}
