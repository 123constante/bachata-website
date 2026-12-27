import { useEffect, useRef, useState } from 'react';
import { DESCRIPTION_MAX, type CreateDraft } from './model';
import type { SheetId } from './NewNightPage';
import { DateSheet, NameSheet, type SheetProps } from './sheetsNameDate';
import { FlyerSheet, TicketsSheet, VideoSheet } from './sheetsD';
import { SheetSession, sessionName } from './SheetSession';
import { SheetPlace } from './SheetPlace';
import { SheetGaps, gaps, gapsTitle } from './SheetGaps';
import './sheetsB.css';

const LINK = /(https?:\/\/|www\.|instagram\.com\/)\S+/gi;

/** Description: full screen. The two AI buttons are shown disabled (no AI call exists) while the event is unnamed, hidden once it is named. */
function WordsSheet({ draft, commit, close }: SheetProps) {
  const [v, setV] = useState(draft.description);
  const named = draft.name.trim() !== '';
  const found = (v.match(LINK) ?? []).length;
  const done = () => { if (v !== draft.description) commit((d) => ({ ...d, description: v })); close(); };
  // The mockup's x is data-x="done": closing the full Description sheet SAVES, so Escape does too (the host leaves Escape to this sheet).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') done(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  });
  return (
    <div className="nns-sheet nns-full">
      <header className="nns-fhead">
        <button type="button" className="nns-x" aria-label="Close" onClick={done} data-testid="nns-close">&times;</button>
        <b>Description</b>
        <button type="button" className="nns-done" onClick={done} data-testid="nns-done">Done</button>
      </header>
      {!named && (
        <>
          <div className="nns-ai">
            <button type="button" disabled data-testid="nns-aiwrite">&#10024; Write it for me</button>
            <button type="button" disabled data-testid="nns-aitidy">&#129529; Tidy my words</button>
          </div>
          <div className="nns-msg" aria-live="polite">Name your event first, then it can write for you.</div>
        </>
      )}
      <textarea className="nns-words" aria-label="Description" placeholder="Type or paste your post here" maxLength={DESCRIPTION_MAX} value={v} onChange={(e) => setV(e.target.value)} data-testid="nns-words" />
      {found > 0 && <div className="nns-links">&#10003; {found === 1 ? '1 link. Dancers can tap it.' : `${found} links. Dancers can tap them.`}</div>}
    </div>
  );
}

const FULL: SheetId[] = ['words'];
/** The dialog's accessible name is its visible title. */
const TITLE: Partial<Record<SheetId, string>> = { name: 'Name', date: 'When', words: 'Description', session: 'Add a class or party', place: 'Find it by', price: 'Tickets', flyer: 'Flyer and photos', video: 'Video' };

/** The sheet host. Parts C, D and E each add their own sheet below: one entry per id, one line each. */
export function NewNightSheets({ sheet, draft, commit, close, today, hasCover = false, saved = false, openSheet, editIndex = null, saveNow }: { saveNow?: () => Promise<boolean>; sheet: SheetId | null; draft: CreateDraft; commit: SheetProps['commit']; close: () => void; today: string; hasCover?: boolean; saved?: boolean; openSheet?: (id: SheetId) => void; editIndex?: number | null }) {
  // True while the Video sheet uploads: background tap and Escape then do nothing.
  const [uploading, setUploading] = useState(false);
  // The Video sheet hands its own Close here, so background tap and Escape also add typed text.
  const videoClose = useRef<(() => void) | null>(null);
  const shut = () => { if (sheet === 'video' && videoClose.current) videoClose.current(); else close(); };
  const shutRef = useRef(shut);
  shutRef.current = shut;
  useEffect(() => {
    if (!sheet || FULL.includes(sheet)) return undefined;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !uploading) shutRef.current(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [sheet, close, uploading]);
  if (!sheet) return null;
  const p: SheetProps = { draft, commit, close, today };
  const body = (() => {
    switch (sheet) {
      // part B: Name
      case 'name': return <NameSheet {...p} />;
      // part B: When
      case 'date': return <DateSheet {...p} saveNow={saveNow} />;
      // part B: Description
      case 'words': return <WordsSheet {...p} />;
      // parts C, D, E add their sheets here
      // part D: Tickets, Flyer, Video
      case 'price': return <TicketsSheet {...p} />;
      case 'flyer': return <FlyerSheet {...p} />;
      case 'video': return <VideoSheet {...p} onBusy={setUploading} closeRef={videoClose} />;
      case 'session': return <SheetSession {...p} index={editIndex} />;
      case 'place': return <SheetPlace {...p} />;
      // part E1: the Go live checklist
      case 'gaps': return openSheet ? <SheetGaps {...p} hasCover={hasCover} saved={saved} openSheet={openSheet} /> : null;
      default: return null;
    }
  })();
  if (!body) return null;
  return (
    <div className="nns-root" data-testid={`nns-sheet-${sheet}`} role="dialog" aria-modal="true" aria-label={sheet === 'gaps' ? gapsTitle(gaps(draft, hasCover).length) : sheet === 'session' && editIndex !== null && draft.sessions[editIndex] ? sessionName(draft.sessions[editIndex]) : TITLE[sheet] ?? sheet}>
      <div className="nns-scrim" onClick={() => { if (!uploading) shut(); }} data-testid="nns-scrim" />
      {FULL.includes(sheet) ? body : <div className="nns-sheet">{body}</div>}
    </div>
  );
}
