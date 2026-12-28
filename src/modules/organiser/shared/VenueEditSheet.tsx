import { Suspense, useEffect, useLayoutEffect, useRef, useState, type InputHTMLAttributes, type ReactNode } from 'react';
import { lazyWithRetry } from '@/lib/lazyWithRetry';
import { useKeyboardInset } from '../ui/useKeyboardInset';
import { Sheet } from '../p3/screens/Sheet';
import { cleanWebsite } from './venueAdd';
import './venueAddMatch.css';

const VenueMiniMap = lazyWithRetry(() => import('./VenueMiniMap'));

type FactKey = 'photo' | 'name' | 'street' | 'postcode' | 'city' | 'station' | 'stationType' | 'walk' | 'parking' | 'wheelchair' | 'website' | 'phone';
/** `check`: found on the map, not confirmed. */
type FactSet = Record<FactKey, { value: string; check?: boolean }>;
/** One small box per row; website and phone share one, and so do the three station facts (as the live card's website box does). */
type Box = 'photo' | 'name' | 'street' | 'postcode' | 'city' | 'station' | 'parking' | 'wheelchair' | 'web';

const STATION_TYPES = ['Underground', 'Rail', 'DLR', 'Overground', 'Tram', 'Bus'];
const WHEELCHAIR = ['Step-free', 'Some steps', 'Stairs only'];
const BOX_TITLE: Record<Box, string> = { photo: 'Photo', name: 'Name', street: 'Number and street', postcode: 'Postcode', city: 'City', station: 'Nearest station', parking: 'Parking', wheelchair: 'Wheelchair access', web: 'Website and phone' };
const CARD_TITLE = { isit: 'Is this it?', typed: 'Type it in', fix: 'Fix venue details' };
const boxOf = (k: FactKey): Box => (k === 'website' || k === 'phone' ? 'web' : k === 'stationType' || k === 'walk' ? 'station' : k);
const fieldId = (k: FactKey) => `vf-fact-${k}`;

/** Keeps the sheet around the returned ref above the phone keyboard (same measure as FieldSheet); the two CSS files read the values. */
export function useAboveKeyboard() {
  const ref = useRef<HTMLDivElement>(null);
  const { inset, height } = useKeyboardInset();
  useLayoutEffect(() => {
    const sheet = ref.current?.closest<HTMLElement>('.p3-scrim, .ev2-sheet');
    sheet?.style.setProperty('--kb-inset', `${inset}px`);
    sheet?.style.setProperty('--kb-height', height ? `${height}px` : '100vh');
  });
  return ref;
}

export interface VenueFactsCardProps {
  /** isit: found by search. typed: typed by hand. fix: a saved venue, opened by the person who created it. */
  mode: 'isit' | 'typed' | 'fix';
  facts: FactSet;
  /** Codes near the pin: offered in the postcode box, never filled in without a tap. */
  postcodes?: string[];
  /** Another organiser uses this venue: name, address and pin are locked. */
  shared?: boolean;
  checkFailed?: boolean; saveFailed?: boolean; saving?: boolean; changed?: boolean;
  /** Open on this fact's small box. */
  open?: FactKey;
  onSave: () => void; onClose: () => void; onReload?: () => void; onRetry?: () => void; onRestart?: () => void;
}

/** The live "Is this it?" card with every fact as a row. No inputs on the card: a row opens a small box above the keyboard. */
export function VenueFactsCard({ mode, facts, postcodes = [], shared = false, checkFailed = false, saveFailed = false, saving = false, changed = false, open, onSave, onClose, onReload, onRetry, onRestart }: VenueFactsCardProps) {
  // Typed text lives here, so closing a box, a failed save or a reload warning never loses it.
  const [now, setNow] = useState(facts);
  const [at, setAt] = useState<FactKey | null>(open ?? null);
  const [pin, setPin] = useState({ lat: 51.5, lng: -0.1 });
  const root = useAboveKeyboard();
  // After the sheet's own focus step (a parent effect runs after its child's).
  useEffect(() => { if (at) document.getElementById(fieldId(at))?.focus(); }, [at]);
  const v = (k: FactKey) => now[k].value.trim();
  const set = (k: FactKey, value: string) => setNow((s) => ({ ...s, [k]: { value } }));
  const back = () => setAt(null);
  const box = at && boxOf(at);

  // `alone`: the only field in its box, so the box title is its label.
  const fld = (k: FactKey, label: string, more?: InputHTMLAttributes<HTMLInputElement>, alone = false) => (
    <div className="vam-f">
      {!alone && <div className="vam-labrow"><label className="vam-lab" htmlFor={fieldId(k)}>{label}</label>{now[k].check && v(k) && <span className="vam-chk">Check</span>}</div>}
      <input id={fieldId(k)} aria-label={alone ? label : undefined} className="vam-in" value={now[k].value} maxLength={120} autoComplete="off" enterKeyHint="done" onChange={(e) => set(k, e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') back(); }} {...more} />
    </div>
  );
  const webBad = cleanWebsite(v('website')) === null;
  const boxes: Record<Box, () => ReactNode> = {
    name: () => <>{fld('name', 'Name', {}, true)}{!v('name') && <p className="vam-red" role="alert">Add the venue name to save.</p>}</>,
    street: () => fld('street', 'Number and street', {}, true),
    city: () => fld('city', 'City', {}, true),
    parking: () => fld('parking', 'Parking', { placeholder: 'Street parking after 6.30pm' }, true),
    postcode: () => (
      <>
        {fld('postcode', 'Postcode', { maxLength: 10, autoCapitalize: 'characters' }, true)}
        {postcodes.length > 0 && (
          <div className="vam-posts" role="group" aria-label="Postcodes near the pin">
            <p className="vam-why">Postcodes near the pin. Tap one only if you&rsquo;re sure it&rsquo;s right.</p>
            <div className="vam-chips">{postcodes.map((c) => <button key={c} type="button" className="vam-chip" onClick={() => set('postcode', c)}>{c}</button>)}</div>
          </div>
        )}
      </>
    ),
    station: () => (
      <>
        {fld('station', 'Station name')}
        <div className="vam-2">
          <div className="vam-f">
            <div className="vam-labrow"><label className="vam-lab" htmlFor={fieldId('stationType')}>Type</label></div>
            <select id={fieldId('stationType')} className="vam-in" value={now.stationType.value} onChange={(e) => set('stationType', e.target.value)}>
              <option value="">Choose</option>
              {STATION_TYPES.map((o) => <option key={o}>{o}</option>)}
            </select>
          </div>
          {fld('walk', 'Minutes to walk', { inputMode: 'numeric', maxLength: 2 })}
        </div>
      </>
    ),
    web: () => (
      <>
        <p className="vam-why">Dancers see these. Use the venue&rsquo;s own public number.</p>
        {fld('website', 'Website', { inputMode: 'url', autoCapitalize: 'none', maxLength: 300, placeholder: 'Optional' })}
        {webBad && <p className="vam-red" role="alert">That website doesn&rsquo;t look right</p>}
        {fld('phone', 'Phone', { type: 'tel', inputMode: 'tel', maxLength: 40, placeholder: 'Optional' })}
      </>
    ),
    wheelchair: () => (
      <div className="vam-sq">
        {WHEELCHAIR.map((o) => <button key={o} type="button" className={`vam-sqb${v('wheelchair') === o ? ' on' : ''}`} aria-pressed={v('wheelchair') === o} onClick={() => set('wheelchair', v('wheelchair') === o ? '' : o)}>{o}</button>)}
      </div>
    ),
    photo: () => (
      <>
        {v('photo') && <img className="vam-pic" src={v('photo')} alt="The venue" loading="lazy" />}
        <button type="button" className="vam-ghost" onClick={() => { if (v('photo')) set('photo', ''); }}>{v('photo') ? 'Remove' : 'Add a photo'}</button>
      </>
    ),
  };
  if (box) {
    return (
      <Sheet title={BOX_TITLE[box]} onClose={back}>
        <span className="vam-fresh" aria-hidden="true" />
        <div ref={root} className="vam vam-stack vam-box" data-testid="venue-fact-box">
          {boxes[box]()}
          <button type="button" className="vam-main" onClick={back}>Done</button>
        </div>
      </Sheet>
    );
  }

  const blank = mode !== 'isit' ? 'Not added' : checkFailed ? 'Not checked' : 'Not found';
  const row = (label: string, k: FactKey, value: ReactNode, { lock = false, part = false, check = !!now[k].check } = {}) => (
    <button key={k} type="button" className="vam-row-d" disabled={lock || saving} onClick={() => setAt(k)} data-testid={`venue-fact-row-${k}`}>
      <span className="vam-row-l">{label}</span>
      <span className={`vam-row-v${value ? '' : ' vam-blank'}${!value && !checkFailed && mode === 'isit' ? ' vam-missing' : ''}`}>{value || blank}</span>
      {!lock && (!value || part ? <span className="vam-add">Add</span> : check && <span className="vam-chk">Check</span>)}
      {!lock && <span className="vam-chev" aria-hidden="true">&rsaquo;</span>}
    </button>
  );
  const walk = v('walk') && `${v('walk')} min walk`;
  const more = [v('stationType'), walk].filter(Boolean).join(', ');
  const station = v('station') && <>{v('station')}{more && <small>{more}</small>}</>;
  const lacking = [v('street'), v('city'), v('postcode'), station, v('parking'), v('wheelchair'), v('website'), v('phone'), v('photo')].filter((x) => !x).length;
  const them = lacking === 1 ? 'it' : 'them';
  const line = mode === 'fix' ? (shared ? 'Another organiser uses this venue too, so its name, address and pin are locked.' : null)
    : checkFailed ? null : lacking ? `${lacking} not found. Add ${them} now if you know ${them}.` : 'Check these details are right, then save.';
  const save = mode === 'fix' ? 'Save' : saveFailed ? 'Try again' : mode === 'typed' ? 'Save venue' : 'Yes, save venue';
  return (
    <Sheet title={CARD_TITLE[mode]} onClose={onClose}>
      <span className="vam-fresh" aria-hidden="true" />
      <div ref={root} className="vam vam-stack" data-testid="venue-facts-card">
        {mode === 'typed' ? <p className="vam-why">For venues the search cannot find, also outside London or abroad.</p> : (
          <>
            <div className="vam-it">
              <b>{v('name')}</b>
              {line && <p className="vam-why">{line}</p>}
            </div>
            {/* Above the rows: below them (as today) it would sit under the first screen, now the card is longer. */}
            {checkFailed && <div className="vam-failed" role="status"><span>Could not check</span><button type="button" className="vam-link" onClick={onRetry}>Try again</button></div>}
            <div className="vam-mapbox vam-mapbox-it">
              <Suspense fallback={<div className="vam-map" aria-hidden="true" />}>
                <VenueMiniMap lat={pin.lat} lng={pin.lng} busy={saving || shared} onMove={(lat, lng) => setPin({ lat, lng })} />
              </Suspense>
            </div>
          </>
        )}
        <div className="vam-rows">
          {mode === 'typed' && row('Name', 'name', v('name'))}
          {row('Street', 'street', v('street'), { lock: shared })}
          {row('City', 'city', v('city'), { lock: shared })}
          {row('Postcode', 'postcode', v('postcode'), { lock: shared })}
          <p className="vam-cap">Getting there</p>
          {row('Station', 'station', station, { part: !v('stationType') || !walk, check: !!(now.station.check || now.walk.check) })}
          {row('Parking', 'parking', v('parking'))}
          {row('Step-free', 'wheelchair', v('wheelchair') === WHEELCHAIR[0] ? 'Yes' : v('wheelchair'))}
          <p className="vam-cap">Contact for dancers</p>
          {row('Website', 'website', v('website').replace(/^https?:\/\//i, '').replace(/\/$/, ''))}
          {row('Phone', 'phone', v('phone'))}
          <p className="vam-cap">Photo for dancers</p>
          {row('Photo', 'photo', v('photo') && <img className="vam-pic" src={v('photo')} alt="The venue" loading="lazy" />)}
        </div>
        {mode === 'isit' && Object.values(now).some((f) => f.check) && <p className="vam-legend"><span className="vam-chk">Check</span> Found on OpenStreetMap, not confirmed by the venue. &copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap contributors</a></p>}
        {!v('name') && <p className="vam-red" data-testid="venue-add-reason">Add the venue name to save.</p>}
        {saveFailed && <p className="vam-red" role="alert">Couldn&rsquo;t save the venue. What you typed is kept. Try again.</p>}
        {changed && <p className="vam-red" role="alert">Changed since you opened. Reload; what you typed is kept.</p>}
        {changed && <button type="button" className="vam-ghost" onClick={onReload}>Reload</button>}
        <button type="button" className="vam-main" disabled={saving || changed || !v('name')} onClick={onSave}>{saving ? 'Saving\u2026' : save}</button>
        {!(mode === 'fix' && shared) && (
          <div className="vam-links">
            {mode !== 'typed' && <button type="button" className="vam-link" disabled={saving} onClick={() => setAt('name')}>Change the name</button>}
            {mode !== 'fix' && <button type="button" className="vam-link vam-quiet" disabled={saving} onClick={onRestart}>{mode === 'isit' ? 'No, start again' : 'Start again'}</button>}
          </div>
        )}
      </div>
    </Sheet>
  );
}

/** "Fix venue details": only the person who created the venue is offered the button that opens this. */
export const VenueEditSheet = (props: Omit<VenueFactsCardProps, 'mode'>) => <VenueFactsCard mode="fix" {...props} />;
