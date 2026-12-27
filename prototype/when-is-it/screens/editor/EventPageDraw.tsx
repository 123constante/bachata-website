// MOCKUP ONLY. The organiser event page's dates part, drawn from made-up scene data (data.ts).
// STILL A STAND-IN: the real edit screen (EventShell / EveryBody / NightHub) is not imported yet, so the
// header, date arrows, hub tiles and whole-event rows are missing here. Owner-visible gap, listed in the report.
import { useState } from 'react';
import '@/modules/organiser/p3/v2/v2.css';
import '@/modules/organiser/p3/v2/look.css';
import { V2Toast, type V2ToastState } from '@/modules/organiser/p3/v2/V2Toast';
import { shortLabel, TODAY } from '../../shared/dates';
import { WhenSheet, ReasonSheet, type SheetSave } from './WhenSheet';
import type { Scene } from './data';

const DAY_NAME = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const WORDS = ['first', 'second', 'third', 'fourth', 'last'];
const dayLabel = (iso: string) => shortLabel(iso).slice(4);

export function EventPageDraw({ scene }: { scene: Scene }) {
  // A team member's Dates button never opens a sheet; every other scene opens the sheet its state names.
  const openFirst = scene.viewer === 'team' || scene.sheet === 'closed' ? 'closed' : scene.sheet === 'reason' || scene.sheet === 'reason-failed' ? 'reason' : 'when';
  const [sheet, setSheet] = useState<'closed' | 'when' | 'reason'>(openFirst);
  const [reasonDate, setReasonDate] = useState<string>(scene.reasonDate ?? scene.coming[1] ?? scene.coming[0] ?? TODAY);
  const [toast, setToast] = useState<V2ToastState | null>(null);
  const [cancelled, setCancelled] = useState<{ date: string; reason: string }[]>(scene.cancelled);
  const [saved, setSaved] = useState<SheetSave | null>(null);
  const headDate = scene.coming[0] ?? null;
  const lastDate = scene.last[scene.last.length - 1] ?? null;
  const happened = scene.sheet === 'closed' && scene.id === 'past-locked';
  const canOpen = scene.viewer !== 'team' && !scene.paused;
  const coming = saved ? (saved.ans === 'pick' ? [...saved.picked].sort() : scene.coming.filter((d) => !saved.off.includes(d))) : scene.coming;

  const ruleWords = (nths: number[]) => [...nths].sort((a, b) => a - b).map((i) => WORDS[i]).join(' and ');
  const answer = saved ? saved.ans : scene.answer;
  const wd = saved ? saved.wd : scene.wd ?? 6;
  const nths = saved ? saved.nths : scene.nths ?? [];
  const offNow = saved ? saved.off : scene.skipped;
  const summary = happened ? 'This night has happened.'
    : saved ? `${offNow.length ? `No night ${offNow.map(dayLabel).join(', ')}. ` : ''}${saved.next ? `Next night ${shortLabel(saved.next)}.` : 'No date yet.'}`
    : scene.coming.length === 0 ? `No date announced yet. Your last night was ${shortLabel(lastDate ?? TODAY)}.`
    : answer === 'pick' ? `Dates you picked. ${coming.length} to come, last one ${dayLabel(coming[coming.length - 1])}.`
    : answer === 'week' ? `Every ${DAY_NAME[wd]}.`
    : `The ${ruleWords(nths)} ${DAY_NAME[wd]} of every month.`;

  const shownDate = happened && lastDate ? lastDate : headDate ?? lastDate ?? TODAY;
  const shownCancel = cancelled.find((c) => c.date === shownDate);
  const isCancelled = !!shownCancel;
  const pill = scene.paused ? 'Paused' : isCancelled ? 'Cancelled' : 'Live';
  const canCancelShown = canOpen && !isCancelled && !happened && shownDate >= TODAY && !!headDate;

  const askReason = (d: string) => { setReasonDate(d); setSheet('reason'); };

  return (
    <div className="ev2 ev2-page v2-page ev2-look evs-page">
      <header className="evs-top">
        <span>Organiser</span>
        <span className="evs-badge">To do <b>1</b></span>
        <span className="evs-pill">Switch</span>
      </header>
      <a href="#" className="evs-back">‹ My events</a>
      <span className="evs-pill">{pill}</span>
      <h1 className="evs-h1">{happened ? shortLabel(shownDate) : headDate ? shortLabel(headDate) : 'No date yet'}</h1>
      <p className="evs-sub">Example Saturday Social</p>
      <div className="evs-row">
        <button type="button" className="evs-link">See it as dancers see it</button>
        <button type="button" className="evs-link">{headDate ? `Share ${shortLabel(headDate)}` : 'Share the event'}</button>
      </div>
      <p className="evs-line">{summary}</p>
      {shownCancel && <p className="evs-line">Cancelled: {shownCancel.reason}</p>}
      <div className="evs-dates" aria-label="Dates">
        <button type="button" className="evs-link" disabled={!canOpen} onClick={() => canOpen && setSheet('when')}>Dates</button>
        {coming.map((d) => {
          const off = cancelled.some((c) => c.date === d);
          const booked = scene.booked.includes(d);
          return (
            <div key={d} className="nb-row">
              <button
                type="button"
                className={off ? 'mk-skip' : ''}
                disabled={!canOpen || (happened && d < TODAY) || off}
                onClick={() => askReason(d)}
              >
                {shortLabel(d)}{off ? ' (cancelled)' : ''}{booked ? ' (booked)' : ''}
              </button>
              {off && (
                <button type="button" className="evs-link" onClick={() => { setCancelled(cancelled.filter((c) => c.date !== d)); setToast({ seq: Date.now(), text: `${shortLabel(d)} is back on.` }); }}>
                  Put {shortLabel(d)} back on
                </button>
              )}
            </div>
          );
        })}
        {happened && scene.last.map((d) => <p key={d} className="evs-line">{shortLabel(d)}: This night has happened.</p>)}
      </div>
      <button type="button" className="evs-fab" disabled={!canOpen} onClick={() => canOpen && setSheet('when')}>
        {scene.coming.length === 0 ? 'When is your next one?' : '+ Add a date'}
      </button>
      {canCancelShown && (
        <button type="button" className="evs-main" onClick={() => askReason(shownDate)}>Cancel {shortLabel(shownDate)}</button>
      )}
      {sheet === 'when' && (
        <WhenSheet
          scene={scene}
          onClose={() => setSheet('closed')}
          onAskReason={askReason}
          onSaved={(s) => {
            setSaved(s);
            setSheet('closed');
            setToast({ seq: Date.now(), text: s.next ? `Saved. Next night ${shortLabel(s.next)}.` : 'Saved.' });
          }}
        />
      )}
      {sheet === 'reason' && (
        <ReasonSheet
          date={reasonDate}
          booked={scene.booked.includes(reasonDate)}
          failed={scene.sheet === 'reason-failed'}
          onClose={() => setSheet('closed')}
          onCancel={(why) => {
            setCancelled([...cancelled.filter((c) => c.date !== reasonDate), { date: reasonDate, reason: why }]);
            setSheet('closed');
            setToast({ seq: Date.now(), text: `${shortLabel(reasonDate)} cancelled.` });
          }}
        />
      )}
      <V2Toast toast={toast} onDone={() => setToast(null)} />
    </div>
  );
}
