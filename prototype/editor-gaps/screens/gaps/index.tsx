// MOCKUP ONLY. The four gaps, each drawn over the real event page.
import { useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Route, Routes, useParams } from 'react-router-dom';
import { SiteFrame } from '../../shared/Frame';
import { onRpc } from '../../shared/rpc';
import { R4Shell } from '@/modules/organiser/p3/r4/R4Shell';
import { EditorV2 } from '@/modules/organiser/p3/v2/EditorV2';
import { RaffleSheet } from '@/modules/organiser/p3/events/raffle/RaffleSheet';
import type { Night } from '@/modules/organiser/p3/events/eventsModel';
import { useEventWorkspace } from '@/modules/organiser/shared/runCommands';
import '@/modules/organiser/p3/v2/eventStatus.css';
import '@/modules/organiser/p3/v2/adminBar.css';
import '../admin-editor/answers';
import { AdminOrgSheet } from './AdminOrgSheet';
import { AdminRaffleLock, RaffleLockedNote, AdminStatusDraft, RepeatSheetOften, type Often } from './GapSheets';
import { CASES, CURRENT, DATES, PAGES, WORDS, seriesIdOf, type Case } from './data';

let lockedNow = false;
let can = true; // the organiser cannot change a locked raffle
const read = (id: string) => ({
  ok: true, series_id: id, can_edit: true, role: 'admin', series_raffle_enabled: true, series_raffle_locked: lockedNow, series_raffle_audience: 'new_only',
  nights: [{ occurrence_id: `occ-${DATES[0]}`, date: DATES[0], chip: 'open', raffle_on: true, can_set: can, entries_count: 6, winners_count: 1, winner_role: null }],
});
onRpc('organiser_raffle_nights_v1', (a) => read((a as { p_series_id: string }).p_series_id));
onRpc('organiser_raffle_nights_batch_v1', (a) => Object.fromEntries(((a as { p_series_ids: string[] }).p_series_ids ?? []).map((id) => [id, read(id)])));

const noop = () => undefined;

function Org({ v, close }: { v: string; close: () => void }) {
  const query = v === 'search' ? 'dem' : v === 'many' ? 'e' : v === 'none' ? 'zzz' : '';
  const picked = v === 'empty' ? [] : ['picked', 'busy', 'fail'].includes(v) ? [PAGES[1]] : CURRENT;
  return <AdminOrgSheet current={CURRENT} pages={PAGES} startQuery={query} startPicked={picked} loading={v === 'loading'} loadFailed={v === 'loadfail'}
    blocked={v === 'tickets' ? 'Tickets are on sale for this event. Money from them goes to Ada Demo Crew. Stop sales first.' : null}
    busy={v === 'busy'} saveFailed={v === 'fail'} onRetryLoad={noop} onSave={close} onClose={close} />;
}

function Repeat({ v, close }: { v: string; close: () => void }) {
  const often: Often = v === 'weekly' || v === 'checking' || v === 'adds' ? 'weekly' : v === 'last' ? 'except_last' : 'fortnightly';
  return <RepeatSheetOften day={6} often={often} starts={[WORDS[0], WORDS[1]]}
    removes={often === 'fortnightly' ? [WORDS[1], WORDS[3], WORDS[5], WORDS[7]] : often === 'except_last' ? [WORDS[4]] : []} adds={v === 'adds' ? [WORDS[1], WORDS[3]] : []}
    booked={v === 'booked' ? [{ date: WORDS[1], words: '4 people booked' }, { date: WORDS[3], words: '2 raffle entries' }] : undefined}
    checking={v === 'checking'} saveFailed={v === 'fail'} onCancelDate={close} onSave={close} onClose={close} />;
}

function Raffle({ v, seriesId, close }: { v: string; seriesId: string; close: () => void }) {
  const [locked, setLocked] = useState(v === 'locked' || v === 'org');
  can = v !== 'org';
  const [box, setBox] = useState<Element | null>(null);
  useEffect(() => {
    const find = () => setBox(document.querySelector('[data-testid="raffle-sheet"]'));
    find();
    const o = new MutationObserver(find);
    o.observe(document.body, { childList: true, subtree: true });
    return () => o.disconnect();
  }, []);
  const night = { key: seriesId, seriesId, name: 'Example Saturday Social', date: DATES[0], dayLabel: WORDS[0], sub: WORDS[0], status: 'live', moreDates: 0 } as unknown as Night;
  return (
    <>
      <RaffleSheet night={night} onClose={close} />
      {box && createPortal(v === 'org' ? <RaffleLockedNote /> : <AdminRaffleLock locked={locked} failed={v === 'fail'} onToggle={() => { lockedNow = !locked; setLocked(!locked); }} />, box)}
    </>
  );
}

function Scene({ c }: { c: Case }) {
  const { seriesId = '' } = useParams<{ seriesId: string }>();
  const ws = useEventWorkspace(seriesId);
  const [open, setOpen] = useState(true);
  if (!ws.data) return <p style={{ padding: 24 }}>Loading the event&hellip;</p>;
  const close = () => setOpen(false);
  return (
    <>
      <EditorV2 ws={ws.data} />
      {open && (
        <div className="ev2">
          {c.kind === 'org' && <Org v={c.variant} close={close} />}
          {c.kind === 'repeat' && <Repeat v={c.variant} close={close} />}
          {c.kind === 'raffle' && <Raffle v={c.variant} seriesId={seriesId} close={close} />}
          {c.kind === 'draft' && <AdminStatusDraft word="Live" repeats step={c.variant === 'moves' ? 'moves' : 'confirm'} checking={c.variant === 'checking'}
            blocked={c.variant === 'blocked' ? '3 people have paid and 5 are on the guest list for coming dates. Pause it instead, so nobody new can book.' : null} failed={c.variant === 'fail'} onDraft={close} onClose={close} />}
        </div>
      )}
    </>
  );
}

const cases = CASES.map((c) => ({ id: c.id, label: c.label }));

function entry(caseId: string): string {
  return `/account/p3/events/${seriesIdOf(caseId)}?tab=every`;
}

function render(caseId: string): ReactNode {
  const c = CASES.find((x) => x.id === caseId);
  if (!c) return <p style={{ padding: 24 }}>No such case: {caseId}</p>;
  lockedNow = c.variant === 'locked';
  return (
    <SiteFrame>
      <Routes>
        <Route path="/account/p3" element={<R4Shell />}>
          <Route path="events/:seriesId" element={<Scene c={c} />} />
        </Route>
        <Route path="*" element={<p style={{ padding: 24 }}>Left the drawing.</p>} />
      </Routes>
    </SiteFrame>
  );
}

export default { cases, render, entry };
