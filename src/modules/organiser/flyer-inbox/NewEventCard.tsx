// An event the calendar does not have yet, put live from its flyer: the card, then the organiser and guest screen. Shows what it is given: the values and the saving live in CardPage.
import { useState, type ReactNode } from 'react';
import { WEEKDAY_NAMES } from '../shared/dateWords';
import { weekdayOfKey } from '@/lib/londonDate';
import { DESCRIPTION_MAX, NAME_MAX } from '../p3/new/model';
import { VenueSheet } from '../p3/new/sheets';
import type { WhoPage } from '../p3/new/WhoIsItFor';
import { shortLabel } from '../p3/v2/whenModel';
import { venueAddEnabled } from '../shared/venueAdd';
import { WhoAreThey } from './DatesCard';
import type { PeopleDraft } from './guestPlan';
import type { Fresh, FreshFrom, NewView } from './newEventPlan';
import { Bar, BLOCK, Btn, Opt, Pick, Problem, TextLink } from './parts';

const TWO = { display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: 8 } as const;
const LABEL = { fontWeight: 700, fontSize: 14 } as const;
/** A long list is cut here; the search finds the rest. */
const SHOWN = 30;

/** The new event as it stands on this phone. */
export interface NewEvent {
  view: NewView;
  from: FreshFrom;
  fresh: Fresh;
  /** Every organiser page, or why there is none to show. */
  pages: readonly WhoPage[] | 'loading' | 'failed';
  set: (more: Partial<Fresh>) => void;
  onLive: () => void;
  onRetryPages: () => void;
}
interface Props extends NewEvent {
  /** The picture, and what we could tell. */
  top: ReactNode;
  people: PeopleDraft;
  setPeople: (next: PeopleDraft) => void;
  onLookAgain: () => void;
  busy: boolean;
  saving: boolean;
  problem: string;
  onOther: () => void;
  /** Opens the organiser and guest screen. Nothing is saved by it. */
  onWho: () => void;
}

const sub = (p: WhoPage) => [p.town, p.live ? null : 'Not live yet'].filter(Boolean).join(' \u00b7 ') || undefined;

function Organiser({ view, fresh, pages, set, onRetryPages, busy }: NewEvent & { busy: boolean }) {
  const q = (fresh.search ?? '').trim().toLowerCase();
  const found = typeof pages === 'string' ? [] : pages.filter((p) => p.name.toLowerCase().includes(q));
  const rows = fresh.all ? found.slice(0, SHOWN) : view.organisers;
  return (
    <>
      <h2 className="p3-h2">Who is the organiser?</h2>
      {pages === 'loading' && <p className="p3-note" role="status">Loading the organisers&hellip;</p>}
      {pages === 'failed' && <div><Problem msg="We could not load the organisers, so this cannot go live yet. What you typed is kept." /><TextLink onClick={onRetryPages}>Try again</TextLink></div>}
      {typeof pages !== 'string' && (
        <>
          <p className="p3-note">{view.organiser ? `Picked: ${view.organiser.name}.` : 'The flyer does not say for sure. Pick one.'}</p>
          {fresh.all && <input className="p3-in" type="search" style={{ ...BLOCK, minHeight: 48 }} aria-label="Search all organisers" placeholder="Search all organisers" value={fresh.search ?? ''} onChange={(e) => set({ search: e.target.value })} />}
          <ul className="p3-card p3-list">
            {rows.map((p) => <Pick key={p.id} title={p.name} sub={sub(p)} disabled={busy || !p.live} on={view.organiser?.id === p.id} onClick={() => set({ organiser: p.id })} />)}
            {fresh.all && !rows.length && <li className="p3-row p3-row-s">No organiser matches. Try fewer letters.</li>}
            {fresh.all && found.length > rows.length && <li className="p3-row p3-row-s">{found.length - rows.length} more. Type a name to find them.</li>}
            {!fresh.all && <Pick title="Search all organisers" sub={`${pages.length} ${pages.length === 1 ? 'page' : 'pages'}`} onClick={() => set({ all: true })} />}
          </ul>
        </>
      )}
    </>
  );
}

/** The organiser and guest, asked before it goes live. */
export function WhoScreen(props: Omit<Props, 'top' | 'onOther' | 'onWho'>) {
  const { view: v, people, setPeople, onLookAgain, busy, saving, problem, onLive } = props;
  return (
    <>
      <h1 className="p3-name">New event</h1>
      <p className="p3-note" style={{ overflowWrap: 'anywhere' }}>{v.name.trim()}, {shortLabel(v.date)}</p>
      <Organiser {...props} />
      <WhoAreThey guests={v.guests} people={people} busy={busy} setPeople={setPeople} onLookAgain={onLookAgain} />
      <Bar why={v.why} problem={problem}>
        <Btn disabled={!!v.why || !v.organiser || busy} onClick={onLive}>{saving ? 'Saving' : v.organiser ? 'Go live' : 'Pick the organiser to go live'}</Btn>
      </Bar>
    </>
  );
}

export default function NewEventCard(props: Props) {
  const { top, view: v, from, fresh, set, busy, saving, problem, onOther, onLive, onWho } = props;
  const [finding, setFinding] = useState(false);
  const weekday = v.date ? WEEKDAY_NAMES[weekdayOfKey(v.date)] : 'week';
  const known = v.guests.lookup === 'ok' ? v.who.filter((w) => !w.need) : [];
  // An organiser or a guest answer is still missing: Go live asks on the next screen first.
  const ask = !v.organiser || !!v.guests.why;
  const input = (key: 'name' | 'date' | 'start' | 'end', type: string, label?: string) => (
    <input className="p3-in" style={{ ...BLOCK, minWidth: 0, minHeight: 48 }} type={type} aria-label={label} maxLength={key === 'name' ? NAME_MAX : undefined} value={v[key]} onChange={(e) => set({ [key]: e.target.value })} />
  );
  return (
    <>
      {top}
      {from.blank
        ? <p className="p3-warn">We could not read this flyer, so the boxes are empty. Fill them in from the picture.</p>
        : <p style={{ margin: 0 }}>We found no event like this on the calendar. Check the words against the flyer, then put it live.</p>}
      <TextLink disabled={busy} onClick={onOther}>Not new? Pick the event it belongs to</TextLink>
      <label className="p3-field">Name{input('name', 'text')}</label>
      <label className="p3-field">Date{input('date', 'date')}</label>
      {v.past && <p className="p3-error">That date has passed. Pick a coming date to put it live.</p>}
      <div>
        <span style={LABEL}>How often?</span>
        <div style={{ ...TWO, marginTop: 4 }}>
          <Opt on={fresh.freq === 'one'} onClick={() => set({ freq: 'one' })}>One date only</Opt>
          <Opt on={fresh.freq === 'every'} onClick={() => set({ freq: 'every' })}>Every {weekday}</Opt>
        </div>
      </div>
      <div>
        <span style={LABEL}>Time</span>
        <div style={TWO}>{input('start', 'time', 'Starts')}{input('end', 'time', 'Ends')}</div>
        <p className="p3-note">Starts, then ends</p>
        {from.sessions.length > 1 && <p className="p3-note">The flyer names {from.sessions.length} sessions. They are saved as one, start to end. You can split them on the event page after.</p>}
      </div>
      <div>
        <span style={LABEL}>Venue</span>
        {v.venue && !v.choosing ? (
          <div className="p3-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <span style={{ minWidth: 0, overflowWrap: 'anywhere' }}><b>{v.venue.name}</b><br /><span className="p3-note">{v.venue.cityName ?? 'No city'}</span></span>
            <TextLink onClick={() => set({ venuePick: true })}>Change</TextLink>
          </div>
        ) : (
          <>
            {from.facts.venue && <p className="p3-note" style={{ overflowWrap: 'anywhere' }}>The flyer says {from.facts.venue}.</p>}
            <ul className="p3-card p3-list">
              {v.venue && !v.venues.some((x) => x.id === v.venue?.id) && <Pick title={v.venue.name} sub={v.venue.cityName ?? undefined} on onClick={() => set({ venuePick: false })} />}
              {v.venues.map((x) => <Pick key={x.id} title={x.name} sub={x.cityName ?? undefined} on={x.id === v.venue?.id} onClick={() => set({ venue: x, venuePick: false })} />)}
              <Pick title="Search all venues" sub="By name or postcode" onClick={() => setFinding(true)} />
              {venueAddEnabled() && <Pick title="Add a new venue" sub="Name and postcode. The city comes from the venue." onClick={() => setFinding(true)} />}
            </ul>
          </>
        )}
        {v.venue && !v.choosing && !v.venue.cityName && <p className="p3-error">This venue has no city on the site, so the event cannot go live there. Pick another venue.</p>}
      </div>
      <label className="p3-field">Description
        <textarea className="p3-in" style={{ ...BLOCK, minHeight: 84 }} maxLength={DESCRIPTION_MAX} value={v.words} onChange={(e) => set({ words: e.target.value })} />
      </label>
      {known.length > 0 && <p className="p3-note" style={{ overflowWrap: 'anywhere' }}>Also saved from the flyer: {known.map((w) => `${w.name} (${w.role === 'djing' ? 'DJ' : 'teacher'})`).join(', ')}.</p>}
      <Bar why={v.cardWhy} problem={problem}>
        {!v.cardWhy && !ask && (
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <span style={{ flex: '1 1 0', minWidth: 0, overflowWrap: 'anywhere' }}>Organiser: {v.organiser?.name}.</span>
            <TextLink disabled={busy} onClick={onWho}>Change</TextLink>
          </div>
        )}
        <Btn disabled={!!v.cardWhy || busy} onClick={ask ? onWho : onLive}>{saving ? 'Saving' : 'Go live'}</Btn>
      </Bar>
      {/* Skip for now answers null: here that is the same as closing. */}
      {finding && <VenueSheet current={v.venue} onClose={() => setFinding(false)} onPick={(venue) => { setFinding(false); if (venue) set({ venue, venuePick: false }); }} />}
    </>
  );
}
