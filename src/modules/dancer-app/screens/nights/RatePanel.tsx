import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { SeriesLevel } from '@/hooks/useSeriesLevelRating';
import { useFinishHref } from '../../shell/profileSheet';
import { MAX_WEEKS } from './RateList';

type EventRow = { id: string; name: string };
type RowState = { saving: boolean; msg: 'saved' | 'held' | 'own' | 'fail' | null };

/** This panel's words. The stored values are the live ones (`strong` is "Advanced" here only). */
const ANSWERS: ReadonlyArray<{ value: SeriesLevel; label: string }> = [
  { value: 'mostly_beginners', label: 'Mostly beginners' },
  { value: 'mixed', label: 'Mixed' },
  { value: 'strong', label: 'Advanced' },
];

type Props = {
  rows: EventRow[];
  mine: Record<string, SeriesLevel>;
  rowState: Record<string, RowState>;
  tap: (id: string, level: SeriesLevel) => Promise<void>;
  weeks: number;
  showMore: () => Promise<void>;
  more: 'idle' | 'loading' | 'failed';
};

/** One unrated event at a time. The current event is tracked by id, so a re-sort never moves it. */
export const RatePanel = ({ rows, mine, rowState, tap, weeks, showMore, more }: Props) => {
  const finishHref = useFinishHref();
  const [skipped, setSkipped] = useState<ReadonlySet<string>>(new Set());
  const [curId, setCurId] = useState<string | null>(null);
  const [tapped, setTapped] = useState<{ id: string; level: SeriesLevel } | null>(null);
  const [answered, setAnswered] = useState<ReadonlySet<string>>(new Set());

  const open = rows.filter((r) => !mine[r.id] || skipped.has(r.id)); // unrated or skipped: the "N"
  const queue = open.filter((r) => !skipped.has(r.id) && !mine[r.id]);
  const current = queue.find((r) => r.id === curId) ?? queue[0] ?? null;
  const currentId = current?.id ?? null;

  if (currentId !== curId) setCurId(currentId);
  const rated = [...answered].some((id) => mine[id]);

  const st = current ? rowState[current.id] : undefined;
  const saving = st?.saving === true;
  const answer = (level: SeriesLevel) => {
    if (!current || saving) return;
    setAnswered((a) => new Set(a).add(current.id));
    setTapped({ id: current.id, level });
    void tap(current.id, level);
  };
  const heldNote = Object.values(rowState).some((s) => s.msg === 'held');
  const canMore = weeks < MAX_WEEKS;
  const moreButton = canMore && (
    <button type="button" className="rp-more" data-testid="rate-more" disabled={more === 'loading'} onClick={() => void showMore()}>
      {more === 'loading' ? <>Loading&hellip;</> : 'Show earlier events'}
    </button>
  );
  const heldMsg = heldNote && (
    <p className="rp-msg rl-msg" data-testid="rate-held">
      Finish your profile to rate. Your answer is saved and will be sent when you finish.{' '}
      <Link to={finishHref} className="rp-link rl-link">Finish my profile</Link>
    </p>
  );

  if (!current) {
    // Nothing left: the thanks line only once the person has rated something.
    if (rated)
      return (
        <>
          <div className="rp" data-testid="rate-panel">
            <p className="rp-q" data-testid="rate-panel-done">All rated. Thanks.</p>
            {heldMsg}
          </div>
          {moreButton}
        </>
      );
    return <>{heldMsg}{moreButton}</>;
  }

  const pos = open.findIndex((r) => r.id === current.id) + 1;
  return (
    <>
      <div className="rp" data-testid="rate-panel" data-series={current.id}>
        <p className="rp-q" data-testid="rate-panel-q">
          What was the dancer level at <span className="rp-ev">{current.name}</span>?
        </p>
        <p className="rp-help">Helps other dancers pick events.</p>
        <div className="rp-answers">
          {ANSWERS.map(({ value, label }) => (
            <button
              key={value}
              type="button"
              data-level={value}
              data-testid={`rate-panel-${value}`}
              className={saving && tapped?.id === current.id && tapped.level === value ? 'rp-on' : undefined}
              disabled={saving}
              onClick={() => answer(value)}
            >
              {label}
            </button>
          ))}
        </div>
        {st?.msg === 'own' && <p className="rp-msg rl-msg rl-bad" role="alert">You can&rsquo;t rate your own event.</p>}
        {st?.msg === 'fail' && <p className="rp-msg rl-msg rl-bad" role="alert">Couldn&rsquo;t save your answer. Please try again.</p>}
        <div className="rp-bottom">
          <button type="button" className="rp-skip" data-testid="rate-panel-skip" onClick={() => setSkipped((s) => new Set(s).add(current.id))}>Skip</button>
          <span className="rp-count" data-testid="rate-panel-count">{pos} of {open.length}</span>
        </div>
        {heldMsg}
      </div>
    </>
  );
};

export default RatePanel;
