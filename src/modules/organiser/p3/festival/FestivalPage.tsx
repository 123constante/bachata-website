// The festival page for an ADMIN: the real festival top, then days, ticket link, pictures and copy.
// This file only shows things. It moves into the app unchanged.
import { OneOffCancelSheet, type CancelResult } from '@/modules/organiser/p3/v2/CancelNight';
import { V2Sheet } from '@/modules/organiser/p3/v2/V2Sheet';
import { StateCard } from '@/modules/organiser/p3/screens/parts';
import { addDays, dayWord, type Day, type Sheet } from './festivalModel';
import './festival.css';

const n = (x: number, word: string) => `${x} ${x === 1 ? word : `${word}s`}`;
const live = (d: Day) => d.sessions.filter((s) => !s.removed).length;

function FestivalRow({ title, sub, onOpen }: { title: string; sub: string; onOpen?: () => void }) {
  return (
    <li className="p3-row p3-row-btn">
      <button type="button" className="p3-date-btn" onClick={onOpen} disabled={!onOpen}>
        <div className="p3-grow"><div className="p3-row-t">{title}</div><div className="p3-row-s fe-cut">{sub}</div></div>
        {onOpen && <span aria-hidden="true">&rsaquo;</span>}
      </button>
    </li>
  );
}

export function FestivalPage({ days, photos, link, draft, readOnly, sheet, onSheet, onDay, today, busy, canAdd, liveWhy, liveFailed, moveWhy, onOpenCopy, onPictures, onAddDay, onMove, onCopy, onLink, onLive, onBringBack, onCancel, canCancel, canBringBack, sold, soldChecking, onSeeBuyers }: {
  days: Day[]; photos: number; link: string; draft: boolean; readOnly: boolean;
  sheet: Sheet; onSheet: (s: Sheet) => void; onDay: (i: number) => void; onPictures: () => void;
  onAddDay: () => void; onMove: (to: string) => void; onCopy: (to: string) => void; onLink: (v: string) => void; onLive: () => void; onBringBack: () => void;
  onCancel: (reason: string) => Promise<CancelResult>;
  /** Live and not over yet. */ canCancel: boolean; canBringBack: boolean; sold: number; soldChecking: boolean; onSeeBuyers: () => void;
  today: string; busy: boolean; canAdd: boolean; onOpenCopy: () => void;
  /** Why it cannot go live yet (the button is off), and why the last try did not. */ liveWhy: string | null; liveFailed: string | null;
  /** Why the first day cannot move (the row is off and says so). */ moveWhy: string | null;
}) {
  const close = () => onSheet({ kind: 'closed' });
  const last = days[days.length - 1]?.date;
  const tooEarly = (to: string) => !!to && to < today;
  return (
    <div className="fe-stack">
      {readOnly && <StateCard title="Cancelled. You can look, but not change anything." testId="fe-readonly">{canBringBack ? <button type="button" className="as-go" style={{ marginTop: 12 }} onClick={() => onSheet({ kind: 'back' })}>Bring it back</button> : <span />}</StateCard>}
      {draft && !readOnly && (
        <div className="p3-card fe-stack">
          <p className="p3-row-t">Draft. Dancers cannot see it yet.</p>
          <button type="button" className="as-go" disabled={busy || !!liveWhy} onClick={onLive}>Put it live</button>
          {liveWhy && <p className="p3-note">{liveWhy}</p>}
          {liveFailed && <p className="p3-note p3-danger-t" role="alert">{liveFailed}</p>}
        </div>
      )}
      <h2 className="p3-h2">Programme</h2>
      <ul className="p3-card p3-tight p3-list">
        {days.map((d, i) => <FestivalRow key={d.date} title={`Day ${i + 1} \u00B7 ${dayWord(d.date)}`} sub={live(d) ? n(live(d), 'session') : 'Nothing yet'} onOpen={() => onDay(i)} />)}
      </ul>
      {!readOnly && (canAdd
        ? <button type="button" className="p3-btn p3-btn-line" onClick={() => onSheet({ kind: 'addDay' })}>Add a day</button>
        : <p className="p3-note">14 days is the most a festival can be.</p>)}
      <h2 className="p3-h2">Tickets and pictures</h2>
      <ul className="p3-card p3-tight p3-list">
        <FestivalRow title="Ticket link" sub={link || 'No ticket link yet'} onOpen={readOnly ? undefined : () => onSheet({ kind: 'link' })} />
        <FestivalRow title="Pictures" sub={photos ? n(photos, 'picture') : 'No pictures yet'} onOpen={onPictures} />
      </ul>
      {!readOnly && (
        <ul className="p3-card p3-tight p3-list">
          <FestivalRow title="Move the first day" sub={moveWhy ?? `Now ${dayWord(days[0].date)}`} onOpen={moveWhy ? undefined : () => onSheet({ kind: 'move', to: days[0].date })} />
          <FestivalRow title="Copy this festival" sub={'Make next year\u2019s from this one'} onOpen={() => onSheet({ kind: 'copy', to: '' })} />
        </ul>
      )}

      {canCancel && (
        <button type="button" className="p3-btn p3-btn-line p3-danger-t" data-testid="fe-cancel" disabled={busy || soldChecking} onClick={() => onSheet({ kind: 'cancel' })}>Cancel festival</button>
      )}

      {sheet.kind === 'cancel' && (
        <OneOffCancelSheet dateLong="" soldCount={sold} busy={busy} onKeep={close} onSeeBuyers={onSeeBuyers} onCancel={onCancel}
          night={{ title: 'Cancel the festival?', body: 'Dancers will see this festival is cancelled.', yes: 'Yes, cancel it', booked: false, soldNote: 'Ticket buyers are emailed. No refunds are made.' }} />
      )}
      <V2Sheet open={sheet.kind === 'back'} title="Bring it back" onClose={close}>
        {sheet.kind === 'back' && (
          <>
            <p className="as-ask">{draft ? 'It is no longer cancelled. It stays a draft, so dancers cannot see it yet.' : 'It is no longer cancelled. Dancers see it as on again.'}</p>
            {sheet.failed && <p className="p3-note p3-danger-t" role="alert">{sheet.failed}</p>}
            <button type="button" className="as-go" disabled={sheet.busy || busy} onClick={onBringBack}>{sheet.busy ? 'Saving\u2026' : sheet.failed ? 'Try again' : 'Bring it back'}</button>
          </>
        )}
      </V2Sheet>
      <V2Sheet open={sheet.kind === 'addDay'} title="Add a day" onClose={close}>
        <p className="as-ask">{last && `${dayWord(addDays(last, 1))} is added after the last day.`}</p>
        <button type="button" className="as-go" disabled={busy} onClick={onAddDay}>Add {last && dayWord(addDays(last, 1))}</button>
        {sheet.kind === 'addDay' && sheet.failed && <p className="p3-note p3-danger-t" role="alert">{sheet.failed}</p>}
      </V2Sheet>
      <V2Sheet open={sheet.kind === 'move'} title="Move the first day" onClose={close}>
        {sheet.kind === 'move' && (
          <div className="p3-theme fe-stack">
            <label className="p3-field" htmlFor="fe-move">New first day</label>
            <input id="fe-move" type="date" className="p3-in" min={today} disabled={busy} value={sheet.to} onChange={(e) => onSheet({ ...sheet, to: e.target.value })} />
            {tooEarly(sheet.to) && sheet.to !== days[0].date && <p className="p3-note">The first day cannot be in the past.</p>}
            {sheet.failed && <p className="p3-note p3-danger-t" role="alert">{sheet.failed}</p>}
            {sheet.to !== days[0].date && sheet.to && <p className="p3-row-s">All {n(days.length, 'day')} and their sessions move together. New days: {dayWord(sheet.to)} to {dayWord(addDays(sheet.to, days[days.length - 1].offset))}.</p>}
            <button type="button" className="as-go" disabled={!sheet.to || sheet.to === days[0].date || tooEarly(sheet.to) || sheet.busy || busy} onClick={() => onMove(sheet.to)}>{sheet.busy ? 'Saving\u2026' : 'Move it'}</button>
          </div>
        )}
      </V2Sheet>
      <V2Sheet open={sheet.kind === 'copy'} title="Copy this festival" onClose={close}>
        {sheet.kind === 'copy' && (sheet.done
          ? <div className="p3-theme fe-stack"><p className="as-ask">Copy made. It is a draft that starts {dayWord(sheet.to)}.</p><button type="button" className="as-go" onClick={onOpenCopy}>Open the copy</button></div>
          : (
            <div className="p3-theme fe-stack">
              <label className="p3-field" htmlFor="fe-copy">First day of the new festival</label>
              <input id="fe-copy" type="date" className="p3-in" min={today} disabled={sheet.busy || sheet.locked} value={sheet.to} onChange={(e) => onSheet({ ...sheet, to: e.target.value })} />
              <p className="p3-row-s">Copies the programme, pictures and ticket link. Headliners are not copied.</p>
              {tooEarly(sheet.to) && <p className="p3-note">The first day cannot be in the past.</p>}
              {sheet.failed && <p className="p3-note p3-danger-t" role="alert">{sheet.failed}</p>}
              <button type="button" className="as-go" disabled={!sheet.to || tooEarly(sheet.to) || sheet.busy} onClick={() => onCopy(sheet.to)}>{sheet.busy ? 'Copying\u2026' : sheet.failed ? 'Try again' : 'Make the copy'}</button>
            </div>
          ))}
      </V2Sheet>
      <V2Sheet open={sheet.kind === 'link'} title="Ticket link" onClose={close}>
        {sheet.kind === 'link' && <LinkBody link={link} failed={sheet.failed} busy={busy} onSave={onLink} />}
      </V2Sheet>
    </div>
  );
}

function LinkBody({ link, failed, busy, onSave }: { link: string; failed?: string; busy: boolean; onSave: (v: string) => void }) {
  return (
    <form className="p3-theme fe-stack" onSubmit={(e) => { e.preventDefault(); onSave(String(new FormData(e.currentTarget).get('link'))); }}>
      <label className="p3-field" htmlFor="fe-link">Where dancers buy tickets</label>
      <input id="fe-link" name="link" className="p3-in" type="url" defaultValue={link} placeholder="https://" />
      <p className="p3-row-s">Leave it empty to take the button off the page.</p>
      {failed && <p className="p3-note p3-danger-t" role="alert">{failed}</p>}
      <button type="submit" className="as-go" disabled={busy}>{busy ? 'Saving\u2026' : failed ? 'Try again' : 'Save'}</button>
    </form>
  );
}
