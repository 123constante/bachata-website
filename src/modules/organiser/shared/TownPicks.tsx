import { useState } from 'react';
import { TOWN_LIMITED_LINE, isTownLimited, useSettled, useTowns, type Town } from './towns';

/** Listed towns for the words in a town box. A tap picks one; typing on is always allowed. `first`: this country's towns come first. */
export function TownPicks({ text, seed = '', first, onPick }: { text: string; /** Searched while the box is empty. */ seed?: string; first?: string; onPick: (t: Town) => void }) {
  const q = useSettled(text.trim() || seed.trim());
  const towns = useTowns(q, true);
  // The town just tapped is in the box: nothing left to offer.
  const [picked, setPicked] = useState('');
  if (q.length < 2 || (picked && picked === text.trim())) return null;
  if (towns.isError) {
    return (
      <div className="vam-failed" role="status" data-testid="town-picks-error">
        <span>{isTownLimited(towns.error) ? TOWN_LIMITED_LINE : 'Could not check towns. What you typed is kept.'}</span>
        <button type="button" className="vam-link" onClick={() => void towns.refetch()}>Try again</button>
      </div>
    );
  }
  if (!towns.data) return null;
  if (!towns.data.length) return <p className="vam-why" role="status" data-testid="town-picks-none">We don&rsquo;t have that town in our list yet. Check the spelling, or pick the nearest big city.</p>;
  const rows = first ? [...towns.data.filter((t) => t.code === first), ...towns.data.filter((t) => t.code !== first)] : towns.data;
  return (
    <div className="vam-rows" role="group" aria-label="Towns" data-testid="town-picks">
      {rows.slice(0, 5).map((t) => (
        <button key={t.id} type="button" className="vam-row-d" onClick={() => { setPicked(t.name); onPick(t); }}>
          <span className="vam-row-v"><b>{t.name}</b><small>{[t.city, t.country].filter(Boolean).join(', ')}</small></span>
        </button>
      ))}
    </div>
  );
}
