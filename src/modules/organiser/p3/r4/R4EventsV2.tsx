import { useMemo, useState, type CSSProperties } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { HomeNotices, RemovedToast } from './r4Notices';
import { P3_PATHS } from '../shell/paths';
import type { EventChoice } from './EventChoice';
import { R4Chevron } from './R4Shell';
import { r4EventsOf, type R4EventRow } from './r4EventsModel';

/** Organiser Events tab, new look (flag organiserLookEvents). All styles inline, light only (.claude/rules/dashboard-look.md). */
const CARD: CSSProperties = { background: '#fff', border: '1px solid #e4dbd2', borderRadius: 20, padding: 20, color: '#1d0a03' };
const BTN: CSSProperties = { display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', minHeight: 52, marginTop: 20, border: 0, borderRadius: 14, background: '#f0703a', color: '#1d0a03', fontSize: 17, fontWeight: 700, fontFamily: 'inherit', textDecoration: 'none', boxSizing: 'border-box' };
const KICKER: CSSProperties = { color: '#a8461a', fontSize: 15, fontWeight: 600, margin: '0 0 8px' };
const NOTE: CSSProperties = { fontSize: 15, color: '#6b5a50', margin: '8px 0 0' };
const ROW: CSSProperties = { display: 'flex', alignItems: 'center', gap: 12, minHeight: 56, padding: '8px 20px', color: 'inherit', textDecoration: 'none', boxSizing: 'border-box', width: '100%', background: 'none', border: 0, fontFamily: 'inherit', textAlign: 'left' };

// The model has no separate date field: the day block is read back from "Friday 20 November, ...".
function dayBlock(when: string | null): { wd: string; d: string } | null {
  const m = /^([A-Za-z]{3})[a-z]* (\d{1,2}) /.exec(when ?? '');
  return m ? { wd: m[1], d: m[2] } : null;
}

function Row({ row, i }: { row: R4EventRow; i: number }) {
  const b = dayBlock(row.when);
  return (
    <Link to={P3_PATHS.event(row.id)} data-testid="r4-event-row" data-id={row.id} style={{ ...ROW, borderTop: i ? '1px solid #e4dbd2' : 0 }}>
      <span style={{ width: 44, flex: 'none', textAlign: 'center', lineHeight: 1.1 }}>
        {b ? (<><span style={{ display: 'block', fontSize: 13, color: '#a8461a', fontWeight: 600 }}>{b.wd}</span><span style={{ display: 'block', fontSize: 22, fontWeight: 700 }}>{b.d}</span></>) : <span style={{ fontSize: 15, color: '#6b5a50' }}>&mdash;</span>}
      </span>
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: 'block', fontSize: 16, fontWeight: 600 }}>{row.name}</span>
        {row.when && <span style={{ display: 'block', fontSize: 14, color: '#6b5a50' }}>{row.when}</span>}
        {row.extra && <span style={{ display: 'block', fontSize: 14, color: '#6b5a50' }}>{row.extra}</span>}
      </span>
      <span style={{ fontSize: 14, color: '#a8461a', fontWeight: 600 }}>{row.pill.word}</span>
      <span style={{ color: '#6b5a50', display: 'flex' }}><R4Chevron /></span>
    </Link>
  );
}

function Section({ title, rows, testId }: { title: string; rows: R4EventRow[]; testId: string }) {
  if (rows.length === 0) return null;
  return (
    <section data-testid={testId} aria-label={title}>
      <h2 style={KICKER}>{title}</h2>
      <div style={{ ...CARD, padding: 0, overflow: 'hidden' }}>{rows.map((r, i) => <Row key={r.id} row={r} i={i} />)}</div>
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
    <div data-testid="r4-events" data-face={face} data-v2="1" style={{ display: 'flex', flexDirection: 'column', gap: 28, background: '#fff', color: '#1d0a03', padding: '8px 0' }}>
      <RemovedToast />
      <HomeNotices confirmation={confirmation} />
      <section style={CARD} data-testid="r4-events-card">
        {face === 'coming' ? (
          <>
            <h1 style={KICKER}>Events</h1>
            <p style={{ margin: 0, display: 'flex', alignItems: 'baseline', gap: 12 }}>
              <span style={{ fontSize: 72, fontWeight: 700, lineHeight: 1 }} data-testid="r4-events-big">{coming}</span>
              <span style={{ fontSize: 17, color: '#6b5a50' }}>nights coming up</span>
            </p>
          </>
        ) : (
          <>
            <h1 style={{ fontSize: 26, fontWeight: 700, margin: 0 }} data-testid="r4-events-title">{title}</h1>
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
        <div>
          <div style={{ ...CARD, padding: 0, overflow: 'hidden' }}>
            <button type="button" style={{ ...ROW, cursor: 'pointer', padding: '8px 20px' }} aria-expanded={showPast} onClick={() => setShowPast((v) => !v)} data-testid="r4-events-past-toggle">
              <span style={{ flex: 1, fontSize: 16, fontWeight: 600 }}>Past nights</span>
              <span style={{ fontSize: 15, color: '#6b5a50' }}>{m.past.length}</span>
              <span style={{ color: '#6b5a50', display: 'flex' }}><R4Chevron dir={showPast ? 'down' : 'right'} /></span>
            </button>
          </div>
          {showPast && <div style={{ marginTop: 28 }}><Section title="Past" rows={m.past} testId="r4-events-past" /></div>}
        </div>
      )}
    </div>
  );
}
