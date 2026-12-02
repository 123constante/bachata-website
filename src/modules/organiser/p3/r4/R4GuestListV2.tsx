import type { CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { P3_PATHS } from '../shell/paths';
import type { DoorRow } from '../door/data';
import { GUEST_CHIPS, GUEST_COPY, chipCounts, filterGuests, guestRowOf, type GuestChip } from './r4GuestListModel';

/** Guest list, new look (flag organiserLookNight). Same data and words as R4GuestList; all styles inline, light only. */
const CARD: CSSProperties = { background: '#fff', border: '1px solid #e4dbd2', borderRadius: 20, padding: '22px 20px 20px', color: '#1d0a03' };
const BTN: CSSProperties = { display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', minHeight: 52, marginTop: 20, border: 0, borderRadius: 15, background: '#f0703a', color: '#1d0a03', fontSize: 17, fontWeight: 600, fontFamily: 'inherit', textDecoration: 'none', boxSizing: 'border-box', cursor: 'pointer' };
const NOTE: CSSProperties = { fontSize: 16, color: '#5f5248', margin: '8px 0 0' };
const LINK: CSSProperties = { minHeight: 44, minWidth: 44, padding: 0, border: 0, background: 'none', color: '#a8461a', textDecoration: 'underline', fontSize: 16, fontFamily: 'inherit', cursor: 'pointer' };
const PILL_IN: CSSProperties = { padding: '2px 10px', borderRadius: 99, background: '#e2f4ea', color: '#17663f', fontSize: 14, whiteSpace: 'nowrap' };
const PILL_OUT: CSSProperties = { ...PILL_IN, background: '#fde8dc', color: '#8a3510' };
const chipStyle = (on: boolean): CSSProperties => ({ minHeight: 44, padding: '0 16px', borderRadius: 99, border: on ? '1px solid #1d0a03' : '1px solid #e4dbd2', background: on ? '#fde8dc' : '#fff', color: '#1d0a03', fontSize: 16, fontFamily: 'inherit', cursor: 'pointer' });

export type GuestFaceV2 = 'loading' | 'error' | 'no_night' | 'empty' | 'rows';

interface Props {
  seriesId: string;
  face: GuestFaceV2;
  onRetry: () => void;
  rows?: DoorRow[];
  truncated?: string | null;
  chip?: GuestChip;
  onChip?: (c: GuestChip) => void;
  /** Inside the night page: no big number and no scanner button (the page already has both). */
  embedded?: boolean;
  /** Server totals (door list in_count / total_count); both must be present to be used. */
  inCount?: number | null;
  totalCount?: number | null;
}

export function R4GuestListV2({ seriesId, face, onRetry, rows = [], truncated = null, chip = 'all', onChip = () => undefined, embedded = false, inCount = null, totalCount = null }: Props) {
  const frame = { style: { display: 'flex', flexDirection: 'column', gap: 16, background: '#fff', color: '#1d0a03' } as CSSProperties, 'data-v2': '1' };
  if (face === 'loading') return <p {...frame} data-testid="r4-guests-loading" style={NOTE}>{GUEST_COPY.loading}</p>;
  const counts = chipCounts(rows);
  const doneIn = inCount != null && totalCount != null ? inCount : counts.in;
  const doneAll = inCount != null && totalCount != null ? totalCount : counts.all;
  const shown = filterGuests(rows, chip);
  return (
    <section aria-label={GUEST_COPY.title} data-testid="r4-guests" {...frame}>
      <div style={CARD}>
        <h2 style={{ color: '#1d0a03', fontSize: 28, fontWeight: 700, lineHeight: 1.15, margin: 0 }}>{GUEST_COPY.title}</h2>
        {face === 'error' && (
          <p style={NOTE} role="alert" data-testid="r4-guests-error">{GUEST_COPY.error} <button type="button" style={LINK} onClick={onRetry}>{GUEST_COPY.retry}</button></p>
        )}
        {face === 'no_night' && <p style={NOTE} data-testid="r4-guests-no-night">{GUEST_COPY.noNight}</p>}
        {face === 'empty' && <p style={NOTE} data-testid="r4-guests-empty">{GUEST_COPY.empty}</p>}
        {face === 'empty' && <p style={NOTE} data-testid="r4-guests-empty-share">Share the night to sell tickets.</p>}
        {face === 'rows' && embedded && <p style={NOTE} data-testid="r4-guests-line">{doneIn} of {doneAll} checked in</p>}
        {face === 'rows' && !embedded && (
          <p style={{ margin: '16px 0 0', display: 'flex', alignItems: 'baseline', gap: 12 }}>
            <span style={{ fontSize: 72, fontWeight: 700, lineHeight: 1 }} data-testid="r4-guests-big">{doneIn} of {doneAll}</span>
            <span style={{ fontSize: 17, color: '#5f5248' }}>checked in</span>
          </p>
        )}
        {!embedded && face !== 'error' && face !== 'no_night' && <Link to={P3_PATHS.eventDoor(seriesId)} style={BTN} data-testid="r4-guests-scanner">Open door scanner</Link>}
      </div>
      {face === 'rows' && (
        <>
          <div role="group" aria-label="Show" style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {GUEST_CHIPS.map((c) => (
              <button key={c.key} type="button" style={chipStyle(chip === c.key)} aria-pressed={chip === c.key} onClick={() => onChip(c.key)} data-testid={`r4-guests-chip-${c.key}`}>{c.label} {counts[c.key]}</button>
            ))}
          </div>
          {shown.length === 0 ? <p style={NOTE} data-testid="r4-guests-chip-empty">{GUEST_COPY.emptyChip(chip)}</p> : (
            <ul style={{ ...CARD, padding: 0, margin: 0, listStyle: 'none', overflow: 'hidden' }} data-testid="r4-guests-list">
              {shown.map((r, i) => {
                const g = guestRowOf(r);
                return (
                  <li key={r.ticketId} data-testid="r4-guests-row" style={{ display: 'flex', alignItems: 'center', gap: 12, minHeight: 56, padding: '6px 20px', borderTop: i ? '1px solid #e4dbd2' : 0, boxSizing: 'border-box' }}>
                    <span style={{ flex: 1, minWidth: 0, fontSize: 17 }}>
                      <span style={{ display: 'block' }}>{g.name}</span>
                      <span style={{ display: 'block', fontSize: 14, color: '#5f5248' }}>{g.tickets}{g.type ? `, ${g.type}` : ''}</span>
                    </span>
                    <span style={g.isIn ? PILL_IN : PILL_OUT}>{g.status}</span>
                  </li>
                );
              })}
            </ul>
          )}
          {truncated && <p style={NOTE} data-testid="r4-guests-truncated">{truncated}</p>}
        </>
      )}
    </section>
  );
}
