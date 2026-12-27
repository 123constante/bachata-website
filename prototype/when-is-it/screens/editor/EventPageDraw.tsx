// MOCKUP ONLY. The organiser event page's dates part, drawn from made-up scene data (data.ts).
// The real edit screen (EventShell / EveryBody) is NOT imported yet: its EventWorkspace shape was not verified.
// Classes ev2-page / v2-page / ev2-look / evs-page are the ones the real organiser screens use.
import { useState } from 'react';
import '@/modules/organiser/p3/v2/v2.css';
import '@/modules/organiser/p3/v2/look.css';
import { V2Toast, type V2ToastState } from '@/modules/organiser/p3/v2/V2Toast';
import { shortLabel, TODAY } from '../../shared/dates';
import { WhenSheet, ReasonSheet } from './WhenSheet';
import type { Scene } from './data';

const DAY_NAME = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function EventPageDraw({ scene }: { scene: Scene }) {
  // A team member's Dates button never opens a sheet; every other scene opens the sheet its state names.
  const openFirst = scene.viewer === 'team' || scene.sheet === 'closed' ? 'closed' : scene.sheet === 'reason' ? 'reason' : 'when';
  const [sheet, setSheet] = useState<'closed' | 'when' | 'reason'>(openFirst);
  const [toast, setToast] = useState<V2ToastState | null>(null);
  const [cancelled, setCancelled] = useState<string[]>(scene.cancelled.map((c) => c.date));
  const headDate = scene.coming[0] ?? null;
  const lastDate = scene.last[scene.last.length - 1] ?? null;
  const pastOnly = !headDate && !!lastDate;
  const happened = scene.sheet === 'closed' && scene.id === 'past-locked';
  const canOpen = scene.viewer !== 'team' && !scene.paused;
  const isWeek = scene.answer === 'week';

  const summary = happened ? 'This night has happened.'
    : scene.coming.length === 0 ? `No date announced yet. Your last night was ${shortLabel(lastDate ?? TODAY)}.`
    : scene.answer === 'pick' ? `Dates you picked. ${scene.coming.length} to come, last one ${shortLabel(scene.coming[scene.coming.length - 1])}.`
    : scene.answer === 'week' ? `Every ${DAY_NAME[scene.wd ?? 6]}.`
    : `The ${['first', 'second', 'third', 'fourth', 'last'][scene.nths?.[0] ?? 2]} ${DAY_NAME[scene.wd ?? 6]} of every month.`;

  const shownDate = happened && lastDate ? lastDate : headDate ?? lastDate ?? TODAY;
  const isCancelled = cancelled.includes(shownDate) || (scene.cancelled[0] && scene.cancelled[0].date === shownDate);
  const cancelReason = scene.cancelled.find((c) => c.date === shownDate)?.reason;
  const pill = scene.paused ? 'Paused' : isCancelled ? 'Cancelled' : 'Live';
  const reasonFor = scene.reasonDate ?? (scene.coming[1] ?? shownDate);

  return (
    <div className="ev2 ev2-page v2-page ev2-look evs-page">
      <header className="evs-top">
        <span>Organiser</span>
        <span className="evs-badge">To do <b>1</b></span>
        <span className="evs-pill">Switch</span>
      </header>
      <a href="#" className="evs-back">‹ My events</a>
      <span className="evs-pill">{pill}</span>
      <h1 className="evs-h1">{pastOnly || happened ? shortLabel(shownDate) : headDate ? shortLabel(headDate) : 'No date yet'}</h1>
      <p className="evs-sub">Example Saturday Social</p>
      <div className="evs-row">
        <button type="button" className="evs-link">See it as dancers see it</button>
        <button type="button" className="evs-link">{headDate ? `Share ${shortLabel(headDate)}` : 'Share the event'}</button>
      </div>
      <p className="evs-line">{summary}</p>
      {isCancelled && cancelReason && <p className="evs-line">Cancelled: {cancelReason}</p>}
      <div className="evs-dates" aria-label="Dates">
        <button type="button" className="evs-link" disabled={!canOpen} onClick={() => canOpen && setSheet('when')}>Dates</button>
        {scene.coming.map((d) => {
          const off = cancelled.includes(d);
          const booked = scene.booked.includes(d);
          return (
            <div key={d} className="nb-row">
              <button
                type="button"
                className={off ? 'mk-skip' : ''}
                disabled={!canOpen || (happened && d < TODAY)}
                onClick={() => (booked || !isWeek) ? setSheet('reason') : setCancelled([...cancelled, d])}
              >
                {shortLabel(d)}{off ? ' (cancelled)' : ''}{booked ? ' (booked)' : ''}
              </button>
              {off && (
                <button type="button" className="evs-link" onClick={() => { setCancelled(cancelled.filter((x) => x !== d)); setToast({ seq: Date.now(), text: `${shortLabel(d)} is back on.` }); }}>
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
      {sheet === 'when' && <WhenSheet scene={scene} onClose={() => setSheet('closed')} />}
      {sheet === 'reason' && (
        <ReasonSheet
          date={reasonFor}
          booked={scene.booked.includes(reasonFor)}
          onClose={() => setSheet('closed')}
          onCancel={() => { setCancelled([...cancelled, reasonFor]); setSheet('closed'); setToast({ seq: Date.now(), text: `${shortLabel(reasonFor)} cancelled.` }); }}
        />
      )}
      <V2Toast toast={toast} onDone={() => setToast(null)} />
    </div>
  );
}
