import { useRef, useState } from 'react';
import { Sheet } from '../p3/screens/Sheet';
import { TownPicks } from './TownPicks';
import { fetchOwnVenue, newRequestId, saveVenue, type SavedVenue } from './venueLookup';
import './venueAddMatch.css';

const NO_ANSWER = 'Couldn\u2019t save. Check your signal and try again. What you typed is kept.';
/** The venue is saved but no listed town is near its pin, so it is not public. Its town is asked for here and sent as an edit; "Skip for now" uses it as it is. */
export function TownNeeded({ venue, typed = '', country, onDone }: { venue: { id: string; name: string; city_name: string | null; version?: number }; typed?: string; country?: string; onDone: (v: { id: string; name: string; city_name: string | null }) => void }) {
  const [text, setText] = useState(typed);
  const [key, setKey] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const version = useRef(venue.version);
  const lock = useRef(false);
  const send = async () => {
    const town = key || text.trim();
    if (lock.current) return;
    if (!town) { setError('Type the town first.'); return; }
    lock.current = true; setBusy(true); setError(null);
    try {
      let saved: SavedVenue | undefined;
      // Another save (its photo) may have moved the version on: read it again, once.
      for (let i = 0; i < 2; i++) {
        version.current ??= (await fetchOwnVenue(venue.id, ''))?.version;
        if (version.current === undefined) { setError(NO_ANSWER); return; }
        const r = await saveVenue({ venueId: venue.id, version: version.current, facts: { city_name: town }, sources: { city_name: 'hand' }, requestId: newRequestId() });
        if (r.kind === 'stale') { version.current = undefined; continue; }
        // No answer: it may have been saved, so the next tap reads the version again.
        if (r.uncertain) version.current = undefined;
        if (r.venue) version.current = r.venue.version;
        if (r.kind === 'ok' && r.venue && !r.venue.town_needed) saved = r.venue;
        else setError(r.kind === 'ok' || r.kind === 'town' ? 'That town is not in our list near the pin. Pick one from the list.' : r.message ?? NO_ANSWER);
        break;
      }
      if (saved) onDone({ id: venue.id, name: venue.name, city_name: saved.city_name ?? (text.trim() || null) });
      else setError((e) => e ?? NO_ANSWER);
    } catch { setError(NO_ANSWER); } finally { lock.current = false; setBusy(false); }
  };
  return (
    <Sheet title="Add a venue" onClose={() => onDone(venue)}>
      <div className="vam vam-stack" data-testid="venue-town-needed">
        <strong role="status">Venue saved. It is not public yet.</strong>
        <div className="vam-f">
          <div className="vam-labrow"><label className="vam-lab" htmlFor="vt-town">Which town is it in?</label></div>
          <input id="vt-town" className="vam-in" value={text} maxLength={80} autoComplete="off" disabled={busy} onChange={(e) => { setText(e.target.value); setKey(''); setError(null); }} />
        </div>
        <TownPicks text={text} first={country} onPick={(t) => { setText(t.name); setKey(t.id); setError(null); }} />
        {error && <p className="vam-red" role="alert">{error}</p>}
        <button type="button" className="vam-main" disabled={busy} onClick={() => void send()}>{busy ? 'Saving\u2026' : 'Add the town'}</button>
        <button type="button" className="vam-ghost" disabled={busy} onClick={() => onDone(venue)}>Skip for now</button>
      </div>
    </Sheet>
  );
}
