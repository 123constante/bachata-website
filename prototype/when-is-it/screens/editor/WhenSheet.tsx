// MOCKUP ONLY. The "When is it?" sheet and the Reason sheet, drawn on the real V2Sheet shell.
// Wording is the approved page's (copy marked NEW COPY is not on the page: owner pick needed).
// Buttons switch states only. Nothing is sent: Save shows the saved line, failures come from the scene.
import { useState, type ReactNode } from 'react';
import { V2Sheet } from '@/modules/organiser/p3/v2/V2Sheet';
import '@/modules/organiser/p3/v2/v2.css';
import '@/modules/organiser/p3/v2/look.css';
import { TODAY, addDays, shortLabel } from '../../shared/dates';
import { nthWeekday, type Answer, type Scene } from './data';

const ORD = ['1st', '2nd', '3rd', '4th', 'Last'];
const WORDS = ['first', 'second', 'third', 'fourth', 'last'];
const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DAY_NAME = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];

function Chip({ on, onClick, children, label, disabled }: { on: boolean; onClick?: () => void; children: ReactNode; label?: string; disabled?: boolean }) {
  return (
    <button type="button" className="nb-chip" aria-pressed={on} aria-label={label} disabled={disabled} onClick={onClick}>
      {children}
    </button>
  );
}

// Dates of the sheet's month that a month rule gives: nths (0..4) on weekday wd.
function monthRuleDates(y: number, m: number, wd: number, nths: number[]): string[] {
  return nths.map((i) => {
    if (i < 4) return nthWeekday(y, m, wd, i + 1);
    const last = new Date(Date.UTC(y, m + 1, 0));
    const back = (last.getUTCDay() - wd + 7) % 7;
    return new Date(Date.UTC(y, m + 1, 0 - back)).toISOString().slice(0, 10);
  }).sort();
}

export function WhenSheet({ scene, onClose }: { scene: Scene; onClose: () => void }) {
  const fresh = scene.sheet === 'fresh';
  const readonly = scene.sheet === 'readonly' || scene.viewer === 'team' || !!scene.paused;
  const [ans, setAns] = useState<Answer | null>(scene.answer);
  const [wd, setWd] = useState(scene.wd ?? 6);
  const [nths, setNths] = useState<number[]>(scene.nths ?? []);
  const [off, setOff] = useState<string[]>(scene.skipped);
  const [picked, setPicked] = useState<string[]>(scene.answer === 'pick' ? scene.coming : []);
  const [first, setFirst] = useState(scene.coming[0] ?? TODAY);
  const [status, setStatus] = useState<'idle' | 'failed' | 'offline' | 'conflict' | 'saved'>(
    scene.sheet === 'failed' ? 'failed' : scene.sheet === 'offline' ? 'offline' : scene.sheet === 'conflict' ? 'conflict' : 'idle',
  );
  const [ym, setYm] = useState<[number, number]>(scene.showMonth ?? [2027, 0]);
  const [showSuggest, setShowSuggest] = useState(scene.sheet === 'suggest');
  const [mode, setMode] = useState<'when' | 'switch'>(scene.switchTo ? 'switch' : 'when');
  const title = fresh ? 'When is your next one?' : 'When is it?';

  const weekDates = Array.from({ length: 8 }, (_, i) => addDays(first, i * 7));
  const [y, m] = ym;
  const monthDates = ans === 'month' ? monthRuleDates(y, m, wd, nths) : [];
  const pickMonthDays = Array.from({ length: new Date(Date.UTC(y, m + 1, 0)).getUTCDate() }, (_, i) => new Date(Date.UTC(y, m, i + 1)).toISOString().slice(0, 10));
  const offList = off.map(shortLabel);
  const saveWhy = ans === null ? '' : ans === 'month' && nths.length === 0 ? 'Pick at least one week of the month.' : '';
  const saveOff = !!saveWhy || readonly;

  const toggleOff = (d: string) => setOff((o) => (o.includes(d) ? o.filter((x) => x !== d) : [...o, d]));
  const togglePick = (d: string) => setPicked((p) => (p.includes(d) ? p.filter((x) => x !== d) : [...p, d]));

  const save = () => {
    if (saveOff) return;
    if (scene.sheet === 'offline') { setStatus('offline'); return; }
    if (scene.sheet === 'failed' && status === 'failed') return;
    setStatus('saved');
  };

  return (
    <V2Sheet open title={title} onClose={onClose} closeWord="Close">
      {scene.sheet === 'signed-out' && (
        <p className="vf-why">Sign in to save. Your choices stay here while you sign in.</p>
      )}
      {showSuggest && (
        <div>
          <p className="vf-why">Looks like every {DAY_NAME[wd]}.</p>
          <button type="button" className="vf-link" onClick={() => { setAns('week'); setShowSuggest(false); }}>
            Yes, carry on every week
          </button>
        </div>
      )}
      {mode === 'switch' && scene.dropping && (
        <div>
          <p className="vf-why">Dates that come off before Save:</p>
          <ul>{scene.dropping.map((d) => <li key={d}>{shortLabel(d)}{scene.booked?.includes(d) ? ' (booked: needs a reason)' : ''}</li>)}</ul>
        </div>
      )}
      <div className="nb-root">
        <div className="nb-chips">
          {([['week', 'Every week'], ['month', 'Every month'], ['pick', 'I pick the dates']] as const).map(([k, t]) => (
            <Chip key={k} on={ans === k} disabled={readonly} onClick={() => { setAns(k); setShowSuggest(false); }}>{t}</Chip>
          ))}
        </div>
        {fresh && <p className="vf-why">Your last night was {shortLabel(scene.last[scene.last.length - 1] ?? TODAY)}.</p>}
        {ans === 'week' && (
          <>
            <p className="evs-label">Which day?</p>
            <div className="nb-chips">
              {WEEK_ORDER.map((i) => <Chip key={i} on={wd === i} disabled={readonly} onClick={() => setWd(i)}>{WD[i]}</Chip>)}
            </div>
            <p className="evs-label">Next night</p>
            <div className="nb-chips">
              <Chip on={false} label="A week earlier" onClick={() => setFirst(addDays(first, -7))}>‹</Chip>
              <span>{shortLabel(first)}</span>
              <Chip on={false} label="A week later" onClick={() => setFirst(addDays(first, 7))}>›</Chip>
            </div>
            <p className="evs-label">Carries on every {DAY_NAME[wd]}.</p>
            <p className="vf-why">
              {off.length ? `No night ${offList.join(', ')}. Tap a crossed-out date to bring it back.` : 'Not on one of these? Tap the date to skip it.'}
            </p>
            <div className="nb-chips">
              {weekDates.map((d) => (
                <Chip key={d} on={off.includes(d)} label={`${off.includes(d) ? 'Bring back' : 'Skip'} ${shortLabel(d)}`} disabled={readonly || d < TODAY} onClick={() => toggleOff(d)}>
                  <span className={off.includes(d) ? 'mk-skip' : ''}>{shortLabel(d)}</span>
                </Chip>
              ))}
            </div>
          </>
        )}
        {ans === 'month' && (
          <>
            <p className="evs-label">Which week of the month? Pick one or more.</p>
            <div className="nb-chips">
              {ORD.map((t, i) => (
                <Chip key={t} on={nths.includes(i)} disabled={readonly} onClick={() => setNths(nths.includes(i) ? nths.filter((x) => x !== i) : [...nths, i])}>{t}</Chip>
              ))}
            </div>
            {nths.length > 0 && <p className="evs-label">The {WORDS[nths[0]]} {DAY_NAME[wd]} of every month.</p>}
            {nths.length === 0 && <p className="vf-why">Pick at least one week of the month.</p>}
            <div className="nb-chips">
              <Chip on={false} label="Month before" onClick={() => setYm(m === 0 ? [y - 1, 11] : [y, m - 1])}>‹</Chip>
              <span>{new Date(Date.UTC(y, m, 1)).toLocaleString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' })}</span>
              <Chip on={false} label="Month after" onClick={() => setYm(m === 11 ? [y + 1, 0] : [y, m + 1])}>›</Chip>
            </div>
            <div className="nb-chips">
              {monthDates.map((d) => (
                <Chip key={d} on={!off.includes(d)} label={`${shortLabel(d)}`} disabled={readonly} onClick={() => toggleOff(d)}>
                  <span className={off.includes(d) ? 'mk-skip' : ''}>{shortLabel(d)}</span>
                </Chip>
              ))}
            </div>
          </>
        )}
        {ans === 'pick' && (
          <>
            <div className="nb-chips">
              <Chip on={false} label="Month before" onClick={() => setYm(m === 0 ? [y - 1, 11] : [y, m - 1])}>‹</Chip>
              <span>{new Date(Date.UTC(y, m, 1)).toLocaleString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' })}</span>
              <Chip on={false} label="Month after" onClick={() => setYm(m === 11 ? [y + 1, 0] : [y, m + 1])}>›</Chip>
            </div>
            <div className="nb-chips">
              {pickMonthDays.map((d) => {
                const past = d < TODAY;
                const cancelled = off.includes(d);
                return (
                  <Chip key={d} on={picked.includes(d) && !cancelled} label={`${shortLabel(d)}${cancelled ? ', cancelled' : ''}`} disabled={readonly || past || cancelled} onClick={() => togglePick(d)}>
                    <span className={cancelled ? 'mk-skip' : ''}>{Number(d.slice(8))}</span>
                  </Chip>
                );
              })}
            </div>
            <p className="evs-label">
              {picked.length === 0 ? 'Tap the dates of your nights.' : `${picked.length === 1 ? '1 date: ' : `${picked.length} dates: `}${picked.map(shortLabel).join(', ')}`}
            </p>
            {picked.length > 0 && <p className="vf-why">Add more any time.</p>}
          </>
        )}
        {scene.sheet === 'limit' && <p className="vf-why">You can have 30 dates to come at most.</p>}
        {status === 'failed' && (
          <p className="vf-why">Not saved. What you chose is still here. <button type="button" className="vf-link" onClick={() => setStatus('idle')}>Try again</button></p>
        )}
        {status === 'conflict' && (
          <p className="vf-why">These dates changed while you were choosing. Your choices are still here. <button type="button" className="vf-link" onClick={() => setStatus('idle')}>Try again</button></p>
        )}
        {status === 'offline' && <p className="vf-why">No signal. Not saved. Your choices are still here.</p>}
        {status === 'saved' && <p className="vf-why">Saved.</p>}
        {readonly && <p className="vf-why">Your event is paused. Dates can be changed once it is live again.</p>}
      </div>
      <div className="mk-save">
        {saveWhy && <p className="vf-why">{saveWhy}</p>}
        <button type="button" className="evs-main" disabled={saveOff} onClick={save}>Save dates</button>
      </div>
    </V2Sheet>
  );
}

export function ReasonSheet({ date, booked, onClose, onCancel }: { date: string; booked: boolean; onClose: () => void; onCancel?: () => void }) {
  const [why, setWhy] = useState('');
  return (
    <V2Sheet open title="Cancel this night?" onClose={onClose} closeWord="Close">
      <p className="vf-why">A saved date is never removed. The page will show it as cancelled, with your reason.</p>
      {booked && <p className="vf-why">Booked: dancers will see this night is off.</p>}
      <p className="evs-label">Why is it off?</p>
      <input className="mk-input" maxLength={120} aria-label="Why is it off?" placeholder="For example: venue closed" value={why} onChange={(e) => setWhy(e.target.value)} />
      <div className="mk-save">
        <button type="button" className="evs-main" disabled={!why.trim()} onClick={onCancel}>Cancel {shortLabel(date)}</button>
        <button type="button" className="vf-link" onClick={onClose}>Keep it</button>
      </div>
    </V2Sheet>
  );
}
