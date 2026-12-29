import { useQuery } from '@tanstack/react-query';
import { useRef, useState, type ReactNode } from 'react';
import type { EventWorkspace } from '@/modules/organiser/events/eventModel';
import { endRunCommand } from '@/modules/organiser/events/eventModel';
import { fetchOrganiserPages } from '@/modules/organiser/events/programmeSeriesApi';
import { lifecycleCommand, upsertCommand, type OwnerCommand } from '@/modules/organiser/shared/seriesCommands';
import { V2 } from '@/modules/organiser/p3/v2/copy';
import type { WriteStep } from '@/modules/organiser/p3/v2/editorModel';
import { organisersPayload } from '@/modules/organiser/p3/v2/editorModel';
import { WhenSheet, type OnSave } from '@/modules/organiser/p3/v2/WhenSheet';
import { fullDate } from '@/modules/organiser/shared/dateWords';
import { londonTodayKey } from '@/lib/londonDate';
import type { WorkspaceDate } from '@/modules/organiser/shared/seriesModel';
import { savedLabel } from '@/modules/organiser/p3/v2/WhereSheet';
import { NameSheet } from '@/modules/organiser/p3/v2/NameSheet';
import { renameSteps } from '@/modules/organiser/p3/v2/renameSteps';
import { MusicSheet } from '@/modules/organiser/p3/v2/MusicSheet';
import { OrgSheet } from '@/modules/organiser/p3/v2/OrgSheet';
import { flags } from '@/lib/featureFlags';
import { EndCard, type LifeState } from '@/modules/organiser/p3/v2/EndCard';
import { isDraftEvent } from '@/modules/organiser/p3/v2/GoLiveBar';
import { StatusSheet } from '@/modules/organiser/p3/v2/StatusSheets';
import { V2Sheet } from '@/modules/organiser/p3/v2/V2Sheet';
import { dancerMessageUsUrl } from '@/lib/contactLinks';
import { festivalRangeWords } from '@/modules/organiser/p3/r4/festivalDays';
import { useFestivalDays } from '@/modules/organiser/p3/r4/useFestivalDays';
import { useLeft, useLeftWords } from '@/modules/organiser/p3/v2/leftMarks';
import type { PlaceKey } from '@/modules/organiser/p3/v2/whatsLeft';

const E = V2.every;
const O = V2.oneOff;

type OneOffSheet = 'name' | 'music' | 'orgs' | 'pause' | 'end' | null;

/** The one-off save code and its sheets, used by OneOffRows. */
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
  const saveName = async (v: string) => {
    const plan = renameSteps(ws, v, E.name);
    const r = await saveNow(plan.steps, plan.before, label); // the name sheet shows a failed save itself
    if (r.ok) setSheet(null);
    return r;
  };
  // Organisers is not closed mid-save (its answer has to be seen), and a second tap sends nothing.
  const savingOrgs = useRef(false);
  const saveOrgs = async (command: OwnerCommand, _ids: string[], ownLine = false) => {
    if (savingOrgs.current) return;
    savingOrgs.current = true;
    try {
      const step: WriteStep = { part: E.organisers, target: 'series', id: s.id, version: s.version, command, order: 1 };
      const r = await saveNow([step], [organisersPayload(ws.organiserIds)], label, ownLine ? { ranNothing: (raw) => !raw.network } : { showFail: true });
      if (r.ok) setSheet(null);
      return r;
    } finally { savingOrgs.current = false; }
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
      {sheet === 'name' && <NameSheet current={name} day="" onSave={saveName} onClose={() => setSheet(null)} />}
      {sheet === 'music' && <MusicSheet current={ws.musicStyles ?? []} onSave={async (m) => { await send(E.music, { default_music_styles: m }, { default_music_styles: ws.musicStyles ?? [] }); }} onClose={() => setSheet(null)} />}
      {sheet === 'orgs' && <OrgSheet stored={orgIds} names={Object.fromEntries((pages.data ?? []).map((p) => [p.id, p.name]))} seriesId={s.id} lifecycle={s.lifecycle_status ?? ''} onSave={saveOrgs} onClose={() => { if (!savingOrgs.current) setSheet(null); }} />}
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
  const [ask, setAsk] = useState(false);
  const festDays = useFestivalDays(ws, ws.series.format === 'festival' ? date.occurrence_date : null);
  const openDate = () => { if (!(places.some((p) => p.key === 'dates') && fix?.('dates'))) setWhenOpen(true); };
  return (
    <div className="nb-facts" data-testid="nb-facts">
      <FactRow id="name" label={E.name} value={o.name} onOpen={() => o.setSheet('name')} />
      {festDays
        ? <><FactRow id="date" label="Days" value={festivalRangeWords(festDays)} onOpen={() => setAsk(true)} />
          <V2Sheet open={ask} title="Festival days" closeWord="Close" onClose={() => setAsk(false)}><p className="txt">Festival days and sessions are set by the Bachata Calendar team. Ask them to change them.</p><a className="btn pri" data-testid="fest-ask" href={dancerMessageUsUrl(`Hi! Please help with the days of my festival: ${ws.series.name ?? ''}`)} target="_blank" rel="noopener noreferrer">Ask the team</a></V2Sheet></>
        : <FactRow id="date" label="Date" value={fullDate(date.occurrence_date)} onOpen={openDate} />}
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
