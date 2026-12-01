import { useState, useSyncExternalStore } from 'react';
import { useVenueOptions, type VenueOption } from '../../shared/publicVenues';
import { AddVenueButton, venueAddTopEnabled } from '../../shared/AddVenueButton';
import { VenueAddSheet } from '../../shared/VenueAddSheet';
import { subscribeVenueSave, venueAddEnabled, venueSaveInFlight } from '../../shared/venueAdd';
import { V2Sheet } from './V2Sheet';
import { V2 } from './copy';

const W = V2.whereAbout;

/** Where a Where / Description save applies: one night, every night of the series, or the one-off event. */
export type SheetMode = 'night' | 'usual' | 'oneOff';

/** The toast after a Where / Description save, per mode. `dateWords` is the night's full date ("Thursday 26 November"). */
export function savedLabel(mode: SheetMode, dateWords: string): string {
  if (mode === 'night') return V2.session.savedNight(dateWords);
  if (mode === 'usual') return V2.session.savedEvery(dateWords.split(' ')[0]);
  return V2.session.savedOneOff;
}

/** A venue picked outside the cached public list (just added, or a nearby match): its city travels with it. */
export type PickedCity = { city_name: string | null };

/**
 * The list venueOverridePatch reads the city from. The cached row wins when the venue is in it (a nearby pick has no
 * city on prod: organiser_create_venue_v1 nearby rows carry none). Else the pick's own city when it has one (a new
 * venue). Else the cached list: the city resolves to null (inherit / unchanged), never a guess.
 */
export function venueListFor(id: string, picked: PickedCity | undefined, cached: VenueOption[] | undefined): VenueOption[] | undefined {
  if (cached?.some((v) => v.id === id)) return cached;
  if (picked?.city_name != null) return [{ id, name: '', neighbourhood: null, city_name: picked.city_name, address: null, postcode: null }];
  return cached;
}

/** A caller's save result: `{ ok: false }` means the write failed and the Where sheet shows the error line. */
const failedSave = (r: unknown): { error: string | null } | null =>
  r && typeof r === 'object' && (r as { ok?: unknown }).ok === false ? { error: (r as { error?: string | null }).error ?? null } : null;

/**
 * SH-WHERE: pick a venue from the real list. Controlled: `current` is the venue shown now, `onSave(venueId)` is the
 * caller's write (night override or series default). Flag off (venueAdd + venueAddTop): no add path, a disabled
 * "coming soon" row. Flag on: the shared add button under the search opens VenueAddSheet; a new or nearby venue is
 * saved with `onSave(id, { city_name })` because it is not in the cached list the callers read the city from.
 */
export function WhereSheet({ current, mode, dateWords, changed, onSave, onBack, onClose }: {
  current: string | null; mode: SheetMode; dateWords: string; changed?: boolean;
  onSave: (venueId: string, picked?: PickedCity) => void | Promise<unknown>; onBack?: () => void | Promise<unknown>; onClose: () => void;
}) {
  const venues = useVenueOptions();
  const [q, setQ] = useState('');
  const needle = q.trim().toLowerCase();
  const rows = (venues.data ?? []).filter((v) => !needle || `${v.name} ${v.neighbourhood ?? v.city_name ?? ''}`.toLowerCase().includes(needle));
  const pick = (id: string) => { if (id === current) { onClose(); return; } void onSave(id); };
  const top = venueAddEnabled() && venueAddTopEnabled();
  const saving = useSyncExternalStore(subscribeVenueSave, venueSaveInFlight, venueSaveInFlight);
  const [adding, setAdding] = useState(false);
  // A failed save after a new / nearby pick: back to this sheet with one error line (null = the fallback words).
  const [saveError, setSaveError] = useState<{ error: string | null } | null>(null);
  const pickPicked = async (v: { id: string; city_name: string | null }) => {
    if (v.id === current) { onClose(); return; }
    setSaveError(null);
    const failed = failedSave(await onSave(v.id, { city_name: v.city_name }));
    if (failed) { setAdding(false); setSaveError(failed); }
  };
  if (top && adding) {
    return (
      <VenueAddSheet initialQuery={q.trim()} onClose={() => setAdding(false)}
        onPickListed={(v) => pick(v.id)} onPickNew={(v) => { void pickPicked(v); }} onPickNearby={(v) => { void pickPicked(v); }} />
    );
  }
  return (
    <V2Sheet open title={V2.where} onClose={onClose}>
      <div className="grp" data-mode={mode} data-date={dateWords}>
        <label className="flab" htmlFor="wh-q">{W.searchVenue}</label>
        <input id="wh-q" type="search" className="fld" placeholder={W.typeName} autoComplete="off" value={q} onChange={(e) => setQ(e.target.value)} />
        {top && saveError && <p className="err" role="alert" data-testid="where-save-error">{saveError.error || <>Couldn&rsquo;t save the venue. Try again.</>}</p>}
        {venues.isPending && <p className="hint">{W.loading}</p>}
        {top && !venues.isPending && <AddVenueButton term={q} hasMatches={rows.length > 0} saving={saving} onClick={() => setAdding(true)} testId="where-add" />}
        {venues.data && (
          <div className="card" data-testid="where-rows">
            {rows.map((v) => (
              <button key={v.id} type="button" className="row" data-testid="where-row" onClick={() => pick(v.id)}>
                <span>
                  <b>{v.name}</b>
                  <span className="hint" style={{ display: 'block', margin: 0 }}>{v.neighbourhood ?? v.city_name ?? ''}</span>
                </span>
                <span className="v">{v.id === current ? `${W.now} ` : ''}&rsaquo;</span>
              </button>
            ))}
            {rows.length === 0 && (top && needle
              ? <p className="hint" style={{ padding: '12px 16px' }} data-testid="where-none">No venue called <b>{q.trim()}</b>.</p>
              : <p className="hint" style={{ padding: '12px 16px' }}>{W.noMatch}</p>)}
            {!top && (
              <button type="button" className="row" data-testid="where-add-soon" disabled aria-disabled="true">
                <span className="hint">{W.addVenueSoon}</span>
              </button>
            )}
          </div>
        )}
        {mode === 'night' && changed && onBack && (
          <button type="button" className="btn sec" data-testid="where-back" onClick={() => { void onBack(); onClose(); }}>{W.backToUsualVenue}</button>
        )}
      </div>
    </V2Sheet>
  );
}
