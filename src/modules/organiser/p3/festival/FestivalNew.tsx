// New festival, admin only: one short form that makes a draft. This file only shows things.
import type { ReactNode } from 'react';
import { linkProblem } from '../../shared/linkRules';
import { addDays, type NewState, type PlaceRow } from './festivalModel';
import '../v2/adminBar.css'; // the big button
import './festival.css';

const count = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000) + 1;

export function FestivalNew({ form, organisers, organisersNote, places, today, locked = false, flyerBusy = false, onChange, onFlyer, onCreate, onStartOver }: {
  form: NewState; organisers: { id: string; label: string }[]; organisersNote?: ReactNode; places: PlaceRow[]; today: string;
  onChange: (f: NewState) => void; onFlyer: () => void; onCreate: () => void;
  /** The last try may be saved: only that same try can go again, or a new festival. */ locked?: boolean; flyerBusy?: boolean; onStartOver?: () => void;
}) {
  const set = (patch: Partial<NewState>) => onChange({ ...form, ...patch, failed: undefined });
  const fixed = form.busy || locked;
  const days = form.first && form.last ? count(form.first, form.last) : 0;
  const why = !form.name.trim() ? 'Give it a name.' : !form.who ? 'Choose the organiser.'
    : !form.first || !form.last ? 'Choose the first and last day.' : form.first < today ? 'The first day cannot be in the past.'
      : days < 1 ? 'The last day is before the first day.' : days > 14 ? 'A festival can be 14 days at most.'
        : form.place.trim() && !form.placeId ? 'Pick the place from the list, or clear it.' : linkProblem('ticket', form.link) ?? (flyerBusy ? 'Adding the flyer\u2026' : null);
  const text = (id: keyof NewState, label: string, hint = '') => (
    <div className="p3-stack-s">
      <label className="p3-field" htmlFor={`fn-${id}`}>{label}</label>
      <input id={`fn-${id}`} className="p3-in" value={String(form[id] ?? '')} placeholder={hint} disabled={fixed} onChange={(e) => set({ [id]: e.target.value, ...(id === 'place' ? { placeId: undefined } : {}) })} />
    </div>
  );
  return (
    <div className="p3-screen fe-stack">
      <h2 className="p3-name">New festival</h2>
      {text('name', 'Name')}
      <div className="p3-stack-s">
        <label className="p3-field" htmlFor="fn-who">Organiser</label>
        <select id="fn-who" className="p3-in" value={form.who} disabled={fixed} onChange={(e) => set({ who: e.target.value })}>
          <option value="">Choose&hellip;</option>
          {organisers.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
        </select>
        {organisersNote}
      </div>
      <div className="fe-two">
        {(['first', 'last'] as const).map((k) => (
          <div className="p3-stack-s" key={k}>
            <label className="p3-field" htmlFor={`fn-${k}`}>{k === 'first' ? 'First day' : 'Last day'}</label>
            <input id={`fn-${k}`} type="date" className="p3-in" min={k === 'first' ? today : form.first || today} max={k === 'last' && form.first ? addDays(form.first, 13) : undefined}
              value={form[k]} disabled={fixed} onChange={(e) => set({ [k]: e.target.value })} />
          </div>
        ))}
      </div>
      {days > 0 && days <= 14 && <p className="p3-note">{days} {days === 1 ? 'day' : 'days'}</p>}
      {text('place', 'Place (optional)', 'Venue name')}
      {places.length > 0 && !fixed && (
        <ul className="p3-card p3-tight p3-list">
          {places.map((p) => (
            <li key={p.id} className="p3-row p3-row-btn">
              <button type="button" className="p3-date-btn" onClick={() => set({ place: p.name, placeId: p.id })}>
                <div className="p3-grow"><div className="p3-row-t">{p.name}</div>{p.where && <div className="p3-row-s">{p.where}</div>}</div>
              </button>
            </li>
          ))}
        </ul>
      )}
      {text('link', 'Ticket link (optional)', 'https://')}
      <div className="p3-stack-s">
        <span className="p3-field">Flyer (optional)</span>
        <button type="button" className="p3-btn p3-btn-line" disabled={fixed} onClick={onFlyer}>{form.flyer ? 'Flyer added. Change it' : 'Add a flyer'}</button>
      </div>
      {form.failed && <p className="p3-note p3-danger-t" role="alert">{form.failed}</p>}
      <button type="button" className="as-go" disabled={!!why || form.busy} onClick={onCreate}>{form.busy ? 'Creating\u2026' : form.failed || locked ? 'Try again' : 'Create draft'}</button>
      {locked && !form.busy && (
        <>
          <p className="p3-note">The last try may be saved already, so it cannot change here. Try again finishes that same festival.</p>
          <button type="button" className="p3-btn p3-btn-line" onClick={onStartOver}>Start over</button>
        </>
      )}
      {why && <p className="p3-note">{why}</p>}
      <p className="p3-note">Dancers see nothing until you put it live.</p>
    </div>
  );
}
