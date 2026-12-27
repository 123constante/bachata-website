import { useContext, useEffect, useMemo, useState, type CSSProperties } from 'react';
import { QueryClientContext } from '@tanstack/react-query';
import { ORGANISER_HOME_KEY, type OrganiserHome } from '@/modules/organiser/shared/selfServeApi';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import { HomeNotices, RemovedToast } from '@/modules/organiser/p3/r4/r4Notices';
import { P3_PATHS } from '@/modules/organiser/p3/shell/paths';
import type { EventChoice } from '@/modules/organiser/p3/r4/EventChoice';
import { R4Chevron } from '@/modules/organiser/p3/r4/R4Shell';
import { r4EventsOf, type R4EventRow } from '@/modules/organiser/p3/r4/r4EventsModel';
import { flags } from '@/lib/featureFlags';
import { L } from '@/modules/organiser/p3/model';
import { DeleteDraftSheet } from '@/modules/organiser/p3/r4/DeleteDraftSheet';
// NEW (home prompt, approved grid row 6): the same "When is it?" sheet as Home, from the editor drawing.
import { WhenSheet } from '../../../editor/WhenSheet';
import { homeSceneOf } from '../data';

/** Organiser Events tab, new look (flag organiserLookEvents). All styles inline, light only (.claude/rules/dashboard-look.md). */
const CARD: CSSProperties = { background: '#fff', border: '1px solid #e4dbd2', borderRadius: 20, padding: '22px 20px 20px', color: '#1d0a03' };
const BTN: CSSProperties = { display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', minHeight: 52, marginTop: 20, border: 0, borderRadius: 99, background: '#1d0a03', color: '#ffffff', fontSize: 17, fontWeight: 600, fontFamily: 'inherit', textDecoration: 'none', boxSizing: 'border-box' };
const KICKER: CSSProperties = { color: '#a8461a', fontSize: 14, fontWeight: 600, margin: '0 0 6px' };
const HEAD: CSSProperties = { color: '#5f5248', fontSize: 14, fontWeight: 600, margin: '0 0 4px' };
const NOTE: CSSProperties = { fontSize: 16, color: '#5f5248', margin: '8px 0 0' };
const ROW: CSSProperties = { display: 'flex', alignItems: 'center', gap: 12, minHeight: 56, padding: '6px 0', color: 'inherit', textDecoration: 'none', boxSizing: 'border-box', width: '100%', background: 'none', border: 0, fontFamily: 'inherit', textAlign: 'left' };

// The model has no separate date field: the day block is read back from "Friday 20 November, ...".
const WEEKDAY = /^(Mon|Tue|Wed|Thu|Fri|Sat|Sun)(?:day|sday|nesday|rsday|urday)? (\d{1,2}) /;
export function dayBlock(when: string | null): { wd: string; d: string } | null {
  const m = WEEKDAY.exec(when ?? '');
  return m ? { wd: m[1], d: m[2] } : null;
}
const PILL: Record<string, { bg: string; fg: string }> = { ok: { bg: '#e2f4ea', fg: '#17663f' }, other: { bg: '#fde8dc', fg: '#8a3510' } };

// Second line: the date block already shows weekday + day, so drop the date text and show place &middot; time.
const FULL_DATE = /^(?:Sunday|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday) \d{1,2} [A-Z][a-z]+(?:, |$)/;
const TIME_FIRST = /^(\d{1,2}(?::\d{2})?\s?(?:am|pm)|\d{2}:\d{2}), (.+)$/i;
export type SecondLine = { kind: 'split'; place: string; time: string } | { kind: 'text'; text: string | null };
export function secondLine(when: string | null): SecondLine {
  if (!when || !FULL_DATE.test(when)) return { kind: 'text', text: when };
  const rest = when.replace(FULL_DATE, '');
  const t = TIME_FIRST.exec(rest);
  if (t) return { kind: 'split', place: t[2], time: t[1] };
  return { kind: 'text', text: rest || null };
}

// S2.5a Delete (flag organiserDraftV2). Pasted from the owner mockup; fontWeight LAST (a `font: inherit` after it resets it).
const DEL: CSSProperties = { flex: 'none', minHeight: 44, padding: '0 14px', borderRadius: 12, border: '2px solid #b3261e', background: 'none', color: '#b3261e', fontFamily: 'inherit', fontSize: 15, cursor: 'pointer', fontWeight: 700 };
type Del = { onDelete: (row: R4EventRow) => void };
// S2.5c "Show all events": the 48px bordered button of Home's "See all drafts" (DraftsBox ALL).
const ALL: CSSProperties = { display: 'block', width: '100%', minHeight: 48, border: '1.5px solid #e8e2dc', borderRadius: 14, background: '#fff', color: '#1d0a03', textAlign: 'center', fontFamily: 'inherit', fontSize: 16, cursor: 'pointer', fontWeight: 600 };
const isDraft = (r: R4EventRow) => r.draft;

function Row({ row, i, del }: { row: R4EventRow; i: number; del?: Del }) {
  const b = dayBlock(row.when);
  const line = secondLine(row.when);
  const pc = row.pill.tone === 'ok' ? PILL.ok : PILL.other;
  const link = (
    <Link to={P3_PATHS.event(row.id)} data-testid="r4-event-row" data-id={row.id} style={del ? { ...ROW, flex: 1, minWidth: 0 } : { ...ROW, borderTop: i ? '1px solid #e4dbd2' : 0 }}>
      <span style={{ width: 44, flex: 'none', textAlign: 'center', lineHeight: 1.1 }}>
        {b ? (<><span style={{ display: 'block', fontSize: 11, color: '#5f5248', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '.04em' }}>{b.wd}</span><span style={{ display: 'block', fontSize: 20, fontWeight: 700 }}>{b.d}</span></>) : <span style={{ fontSize: 15, color: '#5f5248' }}>&mdash;</span>}
      </span>
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={del ? { display: 'block', fontSize: 16, fontWeight: 500, overflowWrap: 'anywhere' } : { display: 'block', fontSize: 16, fontWeight: 500 }}>{row.name}</span>
        {line.kind === 'split' ? <span data-testid="r4-event-line" style={{ display: 'block', fontSize: 13, color: '#5f5248' }}>{line.place} &middot; {line.time}</span> : line.text && <span data-testid="r4-event-line" style={{ display: 'block', fontSize: 13, color: '#5f5248' }}>{line.text}</span>}
        {row.extra && <span style={{ display: 'block', fontSize: 13, color: '#5f5248' }}>{row.extra}</span>}
      </span>
      <span data-testid="r4-event-pill" data-tone={row.pill.tone} style={{ display: 'inline-flex', alignItems: 'center', height: 24, padding: '0 10px', borderRadius: 999, fontSize: 13, fontWeight: 600, whiteSpace: 'nowrap', background: pc.bg, color: pc.fg }}>{row.pill.word}</span>
    </Link>
  );
  if (!del) return link;
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, borderTop: i ? '1px solid #e4dbd2' : 0 }}>
      {link}
      <button type="button" style={DEL} aria-label={`Delete draft ${row.name}`} onClick={() => del.onDelete(row)} data-testid="r4-delete-draft">Delete</button>
    </div>
  );
}

function Section({ title, rows, testId, bare, del }: { title: string; rows: R4EventRow[]; testId: string; bare?: boolean; del?: (row: R4EventRow) => Del | undefined }) {
  if (rows.length === 0) return null;
  return (
    <section data-testid={testId} aria-label={title}>
      {!bare && <h2 style={HEAD}>{title}</h2>}
      <div>{rows.map((r, i) => <Row key={r.id} row={r} i={i} del={del?.(r)} />)}</div>
    </section>
  );
}

export function R4EventsV2({ c, redirect, confirmation }: { c: EventChoice; redirect: { loading: boolean; to: string | null }; confirmation: string | null }) {
  const [showPast, setShowPast] = useState(false);
  // S2.5a: rows deleted this visit stay hidden while the list re-reads; the sheet's row; the success line.
  const [gone, setGone] = useState<ReadonlySet<string>>(() => new Set());
  const [asking, setAsking] = useState<R4EventRow | null>(null);
  const [deleted, setDeleted] = useState(false);
  // NEW (home prompt): the prompt opens the sheet once for the first listed event with no coming date.
  const [askWhen, setAskWhen] = useState(false);
  const shown = useMemo(() => (gone.size ? c.rows.filter((r) => !gone.has(r.id)) : c.rows), [c.rows, gone]);
  const askRow = shown.find((r) => r.next === null && r.lifecycle !== 'draft') ?? null;
  const m = useMemo(() => r4EventsOf(shown, c.today), [shown, c.today]);
  // S2.5c: ?show=drafts (Home's "See all drafts") lists only drafts; any other value, or switch OFF, = the full list.
  const [params, setParams] = useSearchParams();
  const onlyDrafts = flags.organiserDraftV2 && params.get('show') === 'drafts';
  const vis = useMemo(() => (onlyDrafts ? { week: m.week.filter(isDraft), later: m.later.filter(isDraft), past: m.past.filter(isDraft) } : m), [onlyDrafts, m]);
  const showAll = () => setParams((p) => { const n = new URLSearchParams(p); n.delete('show'); return n; });
  // The RPC's owner test is "owner of ANY page that runs the event"; home_v1 lists an event under a page exactly
  // when that page runs it, with the caller's role on THAT page (owner wins). So: owner of any
  // page that lists the row (the cached home_v1 this list was built from), else the selected page alone.
  const qc = useContext(QueryClientContext);
  const pageId = c.page?.id;
  const ownedIds = useMemo(() => {
    const home = qc?.getQueriesData<OrganiserHome>({ queryKey: ORGANISER_HOME_KEY }).map(([, d]) => d).find((d) => d?.organisers.some((o) => o.id === pageId));
    const pages = home?.organisers ?? (c.page ? [c.page] : []);
    return new Set(pages.filter((o) => o.role === 'owner').flatMap((o) => o.series.map((x) => x.id)));
    // c.rows: a fresh home read re-reads the cache
  }, [qc, pageId, c.page, c.rows]);
  const owns = (id: string) => ownedIds.has(id);
  const ask = (r: R4EventRow) => { setDeleted(false); setAsking(r); };
  const del = flags.organiserDraftV2 ? (r: R4EventRow): Del | undefined => (r.draft && owns(r.id) ? { onDelete: ask } : undefined) : undefined;
  // only about rows on screen (past rows show once Past nights is open; always when filtered)
  const ownerNote = flags.organiserDraftV2 && [...vis.week, ...vis.later, ...(showPast || onlyDrafts ? vis.past : [])].some((r) => r.draft && !owns(r.id));
  // another page chosen: no sheet, line or hidden row carries over
  useEffect(() => { setAsking(null); setDeleted(false); setGone((g) => (g.size ? new Set() : g)); }, [pageId]);
  if (redirect.to) return <Navigate to={redirect.to} replace />;
  if (redirect.loading || c.loading) return <div data-testid="r4-events-loading" aria-busy="true" style={{ ...CARD, minHeight: 220, background: '#f4eee8' }}><RemovedToast /></div>;

  const coming = m.week.length + m.later.length;
  const face = m.empty ? 'empty' : coming === 0 ? 'none-coming' : 'coming';
  const title = face === 'empty' ? 'Add your first night' : 'Add your next night';
  return (
    <div data-testid="r4-events" data-face={face} data-v2="1" style={{ display: 'flex', flexDirection: 'column', gap: 24, background: '#fff', color: '#1d0a03', padding: '8px 0' }}>
      <RemovedToast />
      <HomeNotices confirmation={confirmation} />
      {/* NEW COPY: one prompt button; its words are the approved page's. */}
      {askRow && (
        <section style={CARD} data-testid="home-when-prompt">
          <p style={NOTE}>{askRow.name} has no dates coming up.</p>
          <button type="button" style={{ ...BTN, marginTop: 12 }} onClick={() => setAskWhen(true)} data-testid="home-when-open">When is your next one?</button>
        </section>
      )}
      {askWhen && askRow && <WhenSheet scene={homeSceneOf()} onClose={() => setAskWhen(false)} />}
      <section style={CARD} data-testid="r4-events-card">
        {face === 'coming' ? (
          <>
            <h1 style={{ margin: 0, display: 'flex', alignItems: 'baseline', gap: 10 }}>
              <span style={{ fontSize: 72, fontWeight: 700, lineHeight: 1, fontVariantNumeric: 'tabular-nums', letterSpacing: '-0.03em' }} data-testid="r4-events-big">{coming}</span>
              <span style={{ fontSize: 18, fontWeight: 600, color: '#1d0a03' }}>nights coming up</span>
            </h1>
          </>
        ) : (
          <>
            <h1 style={{ fontSize: 28, fontWeight: 700, lineHeight: 1.15, margin: 0 }} data-testid="r4-events-title">{title}</h1>
            <p style={NOTE} data-testid={face === 'empty' ? 'r4-events-empty' : 'r4-events-none-coming'}>
              {face === 'empty' ? 'It takes about two minutes.' : 'Nothing coming up. Open a past night to run it again.'}
            </p>
          </>
        )}
        <Link to={P3_PATHS.createFor(c.page?.id)} style={BTN} data-testid="r4-events-add">Add a night</Link>
      </section>
      {flags.organiserDraftV2 && <div role="status" style={{ display: deleted ? 'block' : 'contents' }}>{deleted && <p style={{ fontSize: 14, color: '#17713a', margin: 0, fontWeight: 600 }} data-testid="r4-delete-done">Draft deleted.</p>}</div>}
      {onlyDrafts && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }} data-testid="r4-drafts-filter">
          <p style={{ ...NOTE, margin: 0 }} data-testid={vis.week.length + vis.later.length + vis.past.length ? 'r4-drafts-only' : 'r4-drafts-none'}>
            {vis.week.length + vis.later.length + vis.past.length ? 'Showing drafts only' : 'No drafts left.'}
          </p>
          <button type="button" style={ALL} onClick={showAll} data-testid="r4-drafts-show-all">Show all events</button>
        </div>
      )}
      <Section title="This week" rows={vis.week} testId="r4-events-week" del={del} />
      <Section title="Later" rows={vis.later} testId="r4-events-later" del={del} />
      {ownerNote && <p style={{ fontSize: 13, color: '#6b5f57', margin: 0 }} data-testid="r4-delete-owner-note">Only the owner can delete a draft.</p>}
      {onlyDrafts && <Section title="Past nights" rows={vis.past} testId="r4-events-past" del={del} />}
      {!onlyDrafts && m.past.length > 0 && (
        <section aria-label="Past nights">
          <h2 style={HEAD}>Past nights</h2>
          <button type="button" style={{ ...ROW, cursor: 'pointer' }} aria-expanded={showPast} onClick={() => setShowPast((v) => !v)} data-testid="r4-events-past-toggle">
            <span style={{ flex: 1, fontSize: 16, fontWeight: 500 }}>{m.past.length} past {m.past.length === 1 ? 'night' : 'nights'}</span>
            <span style={{ color: '#5f5248', display: 'flex' }}><R4Chevron dir={showPast ? 'down' : 'right'} /></span>
          </button>
          {showPast && <div style={{ marginTop: 12 }}><Section title="Past nights" rows={m.past} testId="r4-events-past" bare del={del} /></div>}
        </section>
      )}
      {asking && (
        <DeleteDraftSheet id={asking.id} name={asking.name === L.noName ? '' : asking.name} onClose={() => setAsking(null)}
          onDeleted={() => { setGone((g) => new Set(g).add(asking.id)); setAsking(null); setDeleted(true); }} />
      )}
    </div>
  );
}
