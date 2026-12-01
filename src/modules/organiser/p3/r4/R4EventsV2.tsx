import { useMemo, useState, type CSSProperties } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { HomeNotices, RemovedToast } from './r4Notices';
import { P3_PATHS } from '../shell/paths';
import type { EventChoice } from './EventChoice';
import { R4Chevron } from './R4Shell';
import { r4EventsOf, type R4EventRow } from './r4EventsModel';

/** Organiser Events tab, new look (flag organiserLookEvents). All styles inline, light only (.claude/rules/dashboard-look.md). */
const CARD: CSSProperties = { background: '#fff', border: '1px solid #e4dbd2', borderRadius: 20, padding: '22px 20px 20px', color: '#1d0a03' };
const BTN: CSSProperties = { display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', minHeight: 52, marginTop: 20, border: 0, borderRadius: 15, background: '#f0703a', color: '#1d0a03', fontSize: 17, fontWeight: 600, fontFamily: 'inherit', textDecoration: 'none', boxSizing: 'border-box' };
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

function Row({ row, i }: { row: R4EventRow; i: number }) {
  const b = dayBlock(row.when);
  const line = secondLine(row.when);
  const pc = row.pill.tone === 'ok' ? PILL.ok : PILL.other;
  return (
    <Link to={P3_PATHS.event(row.id)} data-testid="r4-event-row" data-id={row.id} style={{ ...ROW, borderTop: i ? '1px solid #e4dbd2' : 0 }}>
      <span style={{ width: 44, flex: 'none', textAlign: 'center', lineHeight: 1.1 }}>
        {b ? (<><span style={{ display: 'block', fontSize: 11, color: '#5f5248', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '.04em' }}>{b.wd}</span><span style={{ display: 'block', fontSize: 20, fontWeight: 700 }}>{b.d}</span></>) : <span style={{ fontSize: 15, color: '#5f5248' }}>&mdash;</span>}
      </span>
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: 'block', fontSize: 16, fontWeight: 500 }}>{row.name}</span>
        {line.kind === 'split' ? <span data-testid="r4-event-line" style={{ display: 'block', fontSize: 13, color: '#5f5248' }}>{line.place} &middot; {line.time}</span> : line.text && <span data-testid="r4-event-line" style={{ display: 'block', fontSize: 13, color: '#5f5248' }}>{line.text}</span>}
        {row.extra && <span style={{ display: 'block', fontSize: 13, color: '#5f5248' }}>{row.extra}</span>}
      </span>
      <span data-testid="r4-event-pill" data-tone={row.pill.tone} style={{ display: 'inline-flex', alignItems: 'center', height: 24, padding: '0 10px', borderRadius: 999, fontSize: 13, fontWeight: 600, whiteSpace: 'nowrap', background: pc.bg, color: pc.fg }}>{row.pill.word}</span>
    </Link>
  );
}

function Section({ title, rows, testId, bare }: { title: string; rows: R4EventRow[]; testId: string; bare?: boolean }) {
  if (rows.length === 0) return null;
  return (
    <section data-testid={testId} aria-label={title}>
      {!bare && <h2 style={HEAD}>{title}</h2>}
      <div>{rows.map((r, i) => <Row key={r.id} row={r} i={i} />)}</div>
    </section>
  );
}

export function R4EventsV2({ c, redirect, confirmation }: { c: EventChoice; redirect: { loading: boolean; to: string | null }; confirmation: string | null }) {
  const [showPast, setShowPast] = useState(false);
  const m = useMemo(() => r4EventsOf(c.rows, c.today), [c.rows, c.today]);
  if (redirect.to) return <Navigate to={redirect.to} replace />;
  if (redirect.loading || c.loading) return <div data-testid="r4-events-loading" aria-busy="true" style={{ ...CARD, minHeight: 220, background: '#f4eee8' }}><RemovedToast /></div>;

  const coming = m.week.length + m.later.length;
  const face = m.empty ? 'empty' : coming === 0 ? 'none-coming' : 'coming';
  const title = face === 'empty' ? 'Add your first night' : 'Add your next night';
  return (
    <div data-testid="r4-events" data-face={face} data-v2="1" style={{ display: 'flex', flexDirection: 'column', gap: 24, background: '#fff', color: '#1d0a03', padding: '8px 0' }}>
      <RemovedToast />
      <HomeNotices confirmation={confirmation} />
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
      <Section title="This week" rows={m.week} testId="r4-events-week" />
      <Section title="Later" rows={m.later} testId="r4-events-later" />
      {m.past.length > 0 && (
        <section aria-label="Past nights">
          <h2 style={HEAD}>Past nights</h2>
          <button type="button" style={{ ...ROW, cursor: 'pointer' }} aria-expanded={showPast} onClick={() => setShowPast((v) => !v)} data-testid="r4-events-past-toggle">
            <span style={{ flex: 1, fontSize: 16, fontWeight: 500 }}>{m.past.length} past {m.past.length === 1 ? 'night' : 'nights'}</span>
            <span style={{ color: '#5f5248', display: 'flex' }}><R4Chevron dir={showPast ? 'down' : 'right'} /></span>
          </button>
          {showPast && <div style={{ marginTop: 12 }}><Section title="Past nights" rows={m.past} testId="r4-events-past" bare /></div>}
        </section>
      )}
    </div>
  );
}
