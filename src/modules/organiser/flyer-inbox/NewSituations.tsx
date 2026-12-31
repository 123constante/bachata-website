// The flyers that are not one picture for one date. Today: a message with no picture that says a date is cancelled.
import { shortLabel } from '../p3/v2/whenModel';
import { timeWord } from '../p3/model/time';
import type { About } from './cardData';
import { TextLink } from './parts';

export function WordsOnly({ words, about, today, busy, onOther }: { words: string | null; about: About; today: string; busy: boolean; onOther: () => void }) {
  const { date, series } = about;
  const place = [date?.venue_name ?? series.venue_name, date?.start ? timeWord(date.start) : null].filter(Boolean).join(', ');
  return (
    <>
      <h1 className="p3-name">{date?.date === today ? 'Cancelled tonight?' : 'Cancelled?'}</h1>
      <p className="p3-note">A message with no picture.</p>
      {words && <div className="p3-card"><p style={{ margin: 0, overflowWrap: 'anywhere', whiteSpace: 'pre-line' }}>&ldquo;{words}&rdquo;</p></div>}
      <div className="p3-card" style={{ overflowWrap: 'anywhere' }}>
        <strong>{series.name}{date ? `, ${shortLabel(date.date)}` : ''}</strong>
        {place && <p className="p3-note">{place}</p>}
      </div>
      <TextLink disabled={busy} onClick={onOther}>Not this event?</TextLink>
    </>
  );
}
