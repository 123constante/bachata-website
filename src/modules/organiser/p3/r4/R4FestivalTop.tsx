import { useState, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { dancerMessageUsUrl } from '@/lib/contactLinks';
import { weekdayOfKey } from '@/lib/londonDate';
import { useEventPageQuery } from '@/modules/event-page/useEventPageQuery';
import type { EventWorkspace } from '../../events/eventModel';
import { MONTH_NAMES, WEEKDAY_NAMES } from '../../shared/dateWords';
import { publicPageOf } from '../data/eventPage';
import { P3_BASE, P3_PATHS } from '../shell/paths';
import { ShareBox, everyLinkOf, pillOf } from '../v2/EventShell';
import { V2Sheet } from '../v2/V2Sheet';
import { EVENT_PARAM } from './eventChoiceModel';
import { festivalDays, festivalRangeWords } from './festivalDays';
import '../v2/eventShell.css';

const MUTED = '#6b5f57';
const PILL: CSSProperties = { flex: 1, minWidth: 0, minHeight: 40, display: 'flex', alignItems: 'center', justifyContent: 'center', border: '1px solid #e8e2dc', borderRadius: 99, background: '#fff', color: '#1d0a03', fontSize: 13, fontWeight: 600, fontFamily: 'inherit', textDecoration: 'none', boxSizing: 'border-box' };

const FESTIVAL_ASK = 'Festival days are set by the Bachata Calendar team. Ask them to move a day.';

export interface R4FestivalTopProps {
  ws: EventWorkspace;
  /** First festival day: the one date row's occurrence_date. */
  firstDay: string;
  ticketing: boolean;
  headliners: boolean;
  /** Link the Share sheet shows (may carry ?ref=). */
  sheetLink: string | null;
  cancelledNight: boolean;
  /** The admin's festival page: it lists the days itself (from the workspace), so no day strip and no "ask the team" note. */
  admin?: boolean;
}

/** Festival event page top (flags organiserMatchEventPage + organiserLookNight, format festival): frozen "fest" picture. */
export function R4FestivalTop({ ws, firstDay, ticketing, headliners, sheetLink, cancelledNight, admin = false }: R4FestivalTopProps) {
  const id = ws.series.id;
  const name = ws.series.name ?? '';
  const pub = publicPageOf(ws);
  // The workspace read carries no end. Use the public read; without a public page (or while loading / on error) show the first day only.
  const read = useEventPageQuery(pub.href && !admin ? id : null);
  const endsAt = pub.href && !read.isError ? read.data?.occurrenceEffective?.endsAt ?? null : null;
  const days = festivalDays(firstDay, endsAt);
  const [daysOpen, setDaysOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const pill = pillOf(ws.series.lifecycle_status, cancelledNight);
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const link = everyLinkOf(sheetLink, pub.href, origin);
  const ask = dancerMessageUsUrl(`Hi! Please help with the days of my festival: ${name}`);
  return (
    <>
      <div className="evs-top">
        <Link to={P3_PATHS.events} className="evs-back" data-testid="evs-back">&lsaquo; My events</Link>
        {pill && <span className="evs-pill" data-testid="evs-pill" style={{ color: pill.color, background: pill.bg, whiteSpace: pill.nowrap ? 'nowrap' : undefined }}>{pill.word}</span>}
      </div>
      <div style={{ textAlign: 'center', margin: '2px 0 14px' }}>
        <h1 className="evs-l1" data-testid="evs-l1">Festival</h1>
        <div className="evs-l2" data-testid="evs-l2">{name}</div>
      </div>
      {!admin && <div style={{ display: 'flex', gap: 8, overflowX: 'auto' }} data-testid="fest-days">
        {days.map((k, i) => {
          const [, m, d] = k.split('-').map(Number);
          const tag = days.length > 1 ? (i === 0 ? 'First day' : i === days.length - 1 ? 'Last day' : '') : '';
          return (
            <button key={k} type="button" data-testid="fest-day" onClick={() => setDaysOpen(true)}
              style={{ flex: '0 0 104px', minHeight: 120, padding: '10px 0', border: '2px solid #e8e2dc', borderRadius: 16, background: '#fff', color: MUTED, fontSize: 15, fontWeight: 600, fontFamily: 'inherit', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', boxSizing: 'border-box', cursor: 'pointer' }}>
              <span>{WEEKDAY_NAMES[weekdayOfKey(k)].slice(0, 3)}</span>
              <span style={{ fontSize: 34, fontWeight: 900, color: '#1d0a03', lineHeight: 1.1 }}>{d}</span>
              <span>{MONTH_NAMES[m - 1].slice(0, 3)}</span>
              <span style={{ fontSize: 12, minHeight: 16 }}>{tag}</span>
            </button>
          );
        })}
      </div>}
      {!admin && <p style={{ fontSize: 13, color: MUTED, margin: '10px 0 18px' }} data-testid="fest-note">Festival sessions are set with the Bachata Calendar team. Ask us to change the programme.</p>}
      <div style={{ display: 'flex', gap: 6 }} data-testid="fest-pills">
        {ticketing && <Link to={`${P3_BASE}/tickets?${EVENT_PARAM}=${encodeURIComponent(id)}`} style={PILL} data-testid="fest-tickets">Tickets</Link>}
        <Link to={P3_PATHS.eventDetails(id)} style={PILL} data-testid="fest-description">Description</Link>
        {headliners && <Link to={`${P3_PATHS.event(id)}/headliners`} style={PILL} data-testid="fest-headliners">Headliners</Link>}
      </div>
      <V2Sheet open={daysOpen} title="Festival days" closeWord="Close" onClose={() => setDaysOpen(false)}>
        <p className="txt" style={{ fontWeight: 700 }} data-testid="fest-range">{festivalRangeWords(days)}</p>
        <p className="txt">{FESTIVAL_ASK}</p>
        <a className="btn pri" data-testid="fest-ask" href={ask} target="_blank" rel="noopener noreferrer">Ask the team</a>
      </V2Sheet>
      <div className="evs-foot" data-testid="evs-foot">
        <div className="evs-btns">
          {pub.href
            ? <a className="evs-btn evs-see" data-testid="evs-see" href={pub.href} target="_blank" rel="noopener noreferrer">See it as dancers see it</a>
            : <button type="button" className="evs-btn evs-see" data-testid="evs-see" disabled>See it as dancers see it</button>}
          <button type="button" className="evs-btn evs-share" data-testid="evs-share" disabled={!pub.href || !link} onClick={() => setShareOpen(true)}>Share the festival</button>
        </div>
        {!pub.href && <p className="evs-why" data-testid="evs-why">{pub.why}</p>}
      </div>
      <ShareBox open={shareOpen && !!link} link={link} seeHref={pub.href} onClose={() => setShareOpen(false)} />
    </>
  );
}
