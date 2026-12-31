// Which event is this flyer for? The question on the card, and the search over every event.
import type { ReactNode } from 'react';
import { shortLabel } from '../p3/v2/whenModel';
import { usualWhen } from './cardData';
import type { MatchSeries } from './match';
import { BLOCK, Pick, TextLink, Top } from './parts';

const ASK = {
  unsure: 'This could be more than one of your events, so nothing is picked.',
  none: 'We found no event like this on the calendar. If it is there, pick it.',
  gone: 'The event picked for this flyer is no longer on the calendar. Pick another one.',
  unread: 'We could not read this flyer. Nothing is lost: tell us which event it is for.',
};
export type AskWhy = keyof typeof ASK;

interface Asked {
  busy: boolean;
  onChoose: (series: MatchSeries) => void;
  /** Not set for a flyer that says cancelled, moved or paused: that is never a new event. */
  onNew?: () => void;
}
const when = (s: MatchSeries) => {
  const next = s.dates.find((d) => !d.cancelled);
  return [s.venue_name, usualWhen(s) ?? (next ? shortLabel(next.date) : 'No coming date')].filter(Boolean).join(' \u00b7 ');
};
const EventRow = ({ s, busy, onChoose }: Asked & { s: MatchSeries }) => <Pick title={s.name} sub={when(s)} disabled={busy} onClick={() => onChoose(s)} />;
const NewRow = ({ busy, onNew }: Asked) => (onNew ? <Pick title="It is a new event" sub="Not on the calendar yet" disabled={busy} onClick={onNew} /> : null);

/** `top`: the picture, and what we could tell. */
export default function AskCard({ top, why, near, onSearch, onReadAgain, ...asked }: Asked & { top: ReactNode; why: AskWhy; near: readonly MatchSeries[]; onSearch: () => void; onReadAgain: () => void }) {
  return (
    <>
      {top}
      <p className="p3-warn">{ASK[why]}</p>
      <h2 className="p3-h2">Which event is this flyer for?</h2>
      <ul className="p3-card p3-list">
        {near.map((s) => <EventRow key={s.series_id} s={s} {...asked} />)}
        <Pick title={near.length ? 'Another event' : 'Search your events'} sub="Search by event or venue" onClick={onSearch} />
        <NewRow {...asked} />
      </ul>
      {why === 'unread' && <TextLink disabled={asked.busy} onClick={onReadAgain}>Try reading it again</TextLink>}
    </>
  );
}

export function Picker({ all, pic, search, onSearch, onBack, ...asked }: Asked & { all: readonly MatchSeries[]; pic: ReactNode; search: string; onSearch: (q: string) => void; onBack: () => void }) {
  const q = search.trim().toLowerCase();
  const found = all.filter((s) => `${s.name} ${s.venue_name ?? ''}`.toLowerCase().includes(q));
  return (
    <>
      <Top back="Back to the flyer" onBack={onBack} />
      <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
        {pic}
        <h1 className="p3-name" style={{ minWidth: 0 }}>Which event is this flyer for?</h1>
      </div>
      <input className="p3-in" style={{ ...BLOCK, minHeight: 48 }} type="search" placeholder="Search by event or venue" aria-label="Search by event or venue" value={search} onChange={(e) => onSearch(e.target.value)} />
      {!found.length && <p className="p3-note" role="status">No event or venue has those words. Try fewer letters.</p>}
      {(found.length > 0 || asked.onNew) && (
        <ul className="p3-card p3-list">
          {found.map((s) => <EventRow key={s.series_id} s={s} {...asked} />)}
          <NewRow {...asked} />
        </ul>
      )}
    </>
  );
}
