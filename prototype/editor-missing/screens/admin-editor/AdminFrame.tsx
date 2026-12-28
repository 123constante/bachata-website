// MOCKUP ONLY. The frame around the REAL R4Shell (and through it the REAL EditorV2). It adds the NEW parts only:
// the ADMIN bar above, and the dates panel on the left of a 560px column (900px and wider; a chip strip above it on a phone). Nothing inside the real
// screens is copied or changed. Tapping a date opens the real night screen by setting ?night= on the same address.
import { useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { raffleNightsQueryKey } from '@/modules/organiser/p3/events/raffle/raffleApi';
import { useEventWorkspace } from '@/modules/organiser/shared/runCommands';
import { londonTodayKey } from '@/lib/londonDate';
import { AdminBar } from './AdminBar';
import { AdminMore, AdminRaffle, type Post } from './AdminMore';
import { P3_PATHS } from '@/modules/organiser/p3/shell/paths';
import { BringBackCard, DeleteSheet, STATE_WORD, StatusSheet, TakeOffSheet, type LifeState, type Move } from './AdminStatus';
import { DatesPanel } from './DatesPanel';
import { DateCard } from './DateCard';
import { MoveDateSheet } from '@/modules/organiser/p3/v2/MoveDateSheet';
import { adminBarWords, upcomingRows } from './adminModel';
import { sceneOf } from './data';
import './admin-editor.css';

export function AdminFrame({ caseId, children }: { caseId: string; children: ReactNode }) {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  // The route's own param; read from the address because this frame sits above the matched event route.
  const seriesId = /\/events\/([^/?]+)/.exec(pathname)?.[1];
  const ws = useEventWorkspace(seriesId);
  const scene = sceneOf(caseId);
  const qc = useQueryClient();
  const [priority, setPriority] = useState<string[]>([]);
  const rows = ws.data ? upcomingRows(ws.data.dates ?? [], londonTodayKey()) : [];
  const selected = new URLSearchParams(search).get('night');
  // ?night= carries a date (a shared link) or a date's id (a tap in the panel).
  const selectedRow = rows.find((r) => r.id === selected || r.date === selected);
  const all = () => {
    navigate(`${pathname}?tab=every`);
  };
  // "Whole event" is highlighted whenever no date is picked, so the page must show the whole event too.
  useEffect(() => {
    const q = new URLSearchParams(search);
    if (rows.length > 1 && !q.get('night') && !q.get('tab')) navigate(`${pathname}?tab=every`, { replace: true });
  }, [rows.length, search, pathname, navigate]);
  const [sheet, setSheet] = useState<'status' | 'off' | 'delete' | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [state, setState] = useState<LifeState>(scene?.status ?? 'live');
  const bookedRow = rows.find((r) => r.booked > 0);
  const day = selectedRow ? scene?.dates.find((d) => d.date === selectedRow.date) : undefined;
  const [moving, setMoving] = useState(false);
  const [back, setBack] = useState<string[]>([]);
  // Cancel, put back and remove are the real night screen's own buttons and sheets.
  const tap = (id: string) => document.querySelector<HTMLElement>(`[data-testid=${id}]`)?.click();
  const count = (n: number | undefined, one: string, many: string) => (n ? [`${n} ${n === 1 ? one : many}`] : []);
  const changes = (day?.changes ?? []).filter((c) => !back.includes(`${day?.date}:${c.label}`));
  const finish = (next: LifeState, words: string) => { setState(next); setDone(words); setSheet(null); };
  const move = (m: Move) => {
    if (m === 'off') return setSheet('off');
    if (m === 'delete') return setSheet('delete');
    if (m === 'live' || m === 'live-anyway') return finish('live', 'It is live. Dancers can see it.');
    if (m === 'draft') return finish('draft', 'Back to draft. Dancers no longer see it.');
    // Pause, end and stop repeating use the organiser's own sheets.
    setSheet(null);
    document.querySelector<HTMLElement>('[data-testid=evs-link]')?.click();
  };
  // The end of the whole-event page: inside the real editor's own scroller, so it scrolls with the page.
  const [tail, setTail] = useState<Element | null>(null);
  const [raffleBox, setRaffleBox] = useState<Element | null>(null);
  useEffect(() => {
    const find = () => {
      setTail(document.querySelector('.ap-column [data-testid=ev2-page]'));
      setRaffleBox(document.querySelector('[data-testid=raffle-sheet]'));
    };
    find();
    const watch = new MutationObserver(find);
    watch.observe(document.body, { childList: true, subtree: true });
    return () => watch.disconnect();
  }, []);
  // The lock starts where the scene says it is, so the toggle and the raffle box never disagree.
  const [extra, setExtra] = useState({ featured: false, stopped: false, locked: scene?.raffle?.locked === true, wanted: 3, chat: '' });
  const [posts, setPosts] = useState<Post[]>(scene?.posts ?? []);
  const [differ, setDiffer] = useState(scene?.differ ?? []);
  const raffleAdmin = raffleBox && createPortal(
    <AdminRaffle
      locked={extra.locked} byHand={differ.find((x) => x.label === selectedRow?.label)}
      priority={selectedRow ? priority.includes(selectedRow.id) : false}
      onPriority={selectedRow ? () => setPriority((l) => (l.includes(selectedRow.id) ? l.filter((x) => x !== selectedRow.id) : [...l, selectedRow.id])) : undefined}
      onLocked={() => {
        // The fake server reads the scene's lock, so the box shows it at once.
        if (scene) scene.raffle = { ...scene.raffle, locked: !extra.locked };
        setExtra((x) => ({ ...x, locked: !x.locked }));
        if (seriesId) void qc.invalidateQueries({ queryKey: raffleNightsQueryKey(seriesId) });
      }}
      onClearNight={(id) => setDiffer((l) => l.filter((x) => x.id !== id))}
    />,
    raffleBox,
  );
  const more = tail && seriesId && !selectedRow && createPortal(
    <AdminMore
      {...extra} posts={posts}
      onFeatured={() => setExtra((x) => ({ ...x, featured: !x.featured }))}
      onStopped={() => setExtra((x) => ({ ...x, stopped: !x.stopped }))}
      onLog={(channel, note) => setPosts((l) => [{ id: String(l.length + 1), channel, note, when: 'Today' }, ...l])}
      onUndo={() => setPosts((l) => l.slice(1))}
      onWanted={(wanted) => setExtra((x) => ({ ...x, wanted }))}
      onCopy={() => setDone('Copy made. It is a draft in your event list.')}
      onHistory={() => navigate(P3_PATHS.eventHistory(seriesId))}
      onChat={(chat) => { setExtra((x) => ({ ...x, chat })); setDone('Saved'); }}
      onOld={() => setDone('The old editor opens in a new tab.')}
    />,
    tail,
  );
  return (
    <div className="ap-admin" data-testid="ap-admin">
      <AdminBar words={adminBarWords(scene?.organisers ?? [])} backHref="/admin" status={STATE_WORD[state]} onStatus={() => setSheet('status')} />
      <div className="ap-cols">
        <DatesPanel rows={rows} selectedId={selectedRow?.id ?? null} onPick={(id) => navigate(id ? `${pathname}?night=${encodeURIComponent(id)}` : pathname)} onAll={all} />
        <div className="ap-column">
          {selectedRow && day && (
            <DateCard
              key={selectedRow.id}
              label={selectedRow.label}
              numbers={[...count(day.booked, 'ticket sold', 'tickets sold'), ...count(day.guest, 'on the guest list', 'on the guest list'), ...count(day.raffle, 'raffle entry', 'raffle entries')]}
              cancelled={day.cancelled === true}
              byHand={day.byHand === true}
              course={scene?.course === true}
              changes={changes}
              others={rows.filter((r) => r.id !== selectedRow.id && r.tag !== 'cancelled').slice(0, 6)}
              onMove={() => setMoving(true)}
              onCancel={() => tap('cancel-open')}
              onPutBack={() => tap('bring-open')}
              onRemove={() => tap('remove-extra-open')}
              onBack={(what) => setBack((b) => [...b, `${day.date}:${what}`])}
              onBackAll={() => setBack((b) => [...b, ...changes.map((c) => `${day.date}:${c.label}`)])}
              onCopy={(from) => setDone(`${selectedRow.label} now looks like ${from}.`)}
            />
          )}
          {done && <p className="as-done" role="status">{done}</p>}
          {(state === 'ended' || state === 'archived') && !done && <BringBackCard state={state} onBack={(to) => finish(to, to === 'live' ? 'It is back on.' : to === 'draft' ? 'Back as a draft. Set its dates, then put it live.' : 'It shows as finished.')} />}
          {/* The organiser screen sends an admin with no pages away from an off-the-site event: the card stands alone. */}
          {scene?.status !== 'archived' && children}
        </div>
      </div>
      {moving && selectedRow && (
        <MoveDateSheet today={londonTodayKey()} current={selectedRow.date} taken={new Set(rows.map((r) => r.date))} initialPeople={{ counts: null }}
          onSend={async () => { setMoving(false); setDone('Date moved.'); return { ok: true, text: 'Date moved.' }; }} onClose={() => setMoving(false)} />
      )}
      {more}
      {raffleAdmin}
      {sheet === 'status' && <StatusSheet state={state} repeats={!scene?.picked} onMove={move} onClose={() => setSheet(null)} />}
      {sheet === 'off' && <TakeOffSheet ended={state === 'ended'} booked={bookedRow?.label ?? null} onDone={() => finish('archived', 'It is off the site.')} onClose={() => setSheet(null)} />}
      {sheet === 'delete' && <DeleteSheet name={scene?.name ?? ''} booked={bookedRow?.label ?? null} onDone={() => finish('archived', 'Deleted.')} onClose={() => setSheet(null)} />}
    </div>
  );
}
