// New festival, admin only: one short form that makes a draft. This file only shows things.
import { addDays } from '../../shared/dates';
import type { NewState } from './data';
import './festival.css';

const count = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000) + 1;

export function FestivalNew({ form, organisers, today, onChange, onCreate }: {
  form: NewState; organisers: string[]; today: string; onChange: (f: NewState) => void; onCreate: () => void;
}) {
  const set = (patch: Partial<NewState>) => onChange({ ...form, ...patch, failed: undefined });
  const days = form.first && form.last ? count(form.first, form.last) : 0;
  const why = !form.name.trim() ? 'Give it a name.' : !form.who ? 'Choose the organiser.'
    : !form.first || !form.last ? 'Choose the first and last day.' : form.first < today ? 'The first day cannot be in the past.'
      : days < 1 ? 'The last day is before the first day.' : days > 14 ? 'A festival can be 14 days at most.' : null;
  const text = (id: keyof NewState, label: string, hint = '') => (
    <div className="p3-stack-s">
      <label className="p3-field" htmlFor={`fn-${id}`}>{label}</label>
      <input id={`fn-${id}`} className="p3-in" value={String(form[id] ?? '')} placeholder={hint} disabled={form.busy} onChange={(e) => set({ [id]: e.target.value })} />
    </div>
  );
  return (
    <div className="p3-screen fe-stack">
      <h2 className="p3-name">New festival</h2>
      {text('name', 'Name')}
      <div className="p3-stack-s">
        <label className="p3-field" htmlFor="fn-who">Organiser</label>
        <select id="fn-who" className="p3-in" value={form.who} disabled={form.busy} onChange={(e) => set({ who: e.target.value })}>
          <option value="">Choose&hellip;</option>
          {organisers.map((o) => <option key={o}>{o}</option>)}
        </select>
      </div>
      <div className="fe-two">
        {(['first', 'last'] as const).map((k) => (
          <div className="p3-stack-s" key={k}>
            <label className="p3-field" htmlFor={`fn-${k}`}>{k === 'first' ? 'First day' : 'Last day'}</label>
            <input id={`fn-${k}`} type="date" className="p3-in" min={k === 'first' ? today : form.first || today} max={k === 'last' && form.first ? addDays(form.first, 13) : undefined}
              value={form[k]} disabled={form.busy} onChange={(e) => set({ [k]: e.target.value })} />
          </div>
        ))}
      </div>
      {days > 0 && days <= 14 && <p className="p3-note">{days} {days === 1 ? 'day' : 'days'}</p>}
      {text('place', 'Place (optional)', 'Venue name')}
      {text('link', 'Ticket link (optional)', 'https://')}
      <div className="p3-stack-s">
        <span className="p3-field">Flyer (optional)</span>
        <button type="button" className="p3-btn p3-btn-line" disabled={form.busy} onClick={() => set({ flyer: !form.flyer })}>{form.flyer ? 'Flyer added. Change it' : 'Add a flyer'}</button>
      </div>
      {form.failed && <p className="p3-note p3-danger-t" role="alert">{form.failed}</p>}
      <button type="button" className="as-go" disabled={!!why || form.busy} onClick={onCreate}>{form.busy ? 'Creating…' : form.failed ? 'Try again' : 'Create draft'}</button>
      {why && <p className="p3-note">{why}</p>}
      <p className="p3-note">Dancers see nothing until you put it live.</p>
    </div>
  );
}
