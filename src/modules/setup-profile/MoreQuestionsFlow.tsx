import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { MoreQuestions, type MoreQuestion } from './MoreQuestions';
import { loadOptions, yearPayload } from './moreQuestionData';
import { finishSaveError, saveProfileFinish, type MoreKey } from './profileFinishApi';

const VIEW: Record<MoreKey, MoreQuestion> = { nationality: 'nationality', languages: 'languages', start_year: 'year' };

type Props = {
  /** The unanswered questions, read once when the flow opens. */
  missing: readonly MoreKey[];
  /** Questions already answered in this visit, so the count carries on ("5 of 7"). */
  before: number;
  /** Every question is saved. */
  onDone: () => void;
  /** Not now, or Back on the first question. Nothing is blocked by leaving. */
  onLeave: () => void;
};

const payloadFor = (key: MoreKey, picked: readonly string[]): Record<string, unknown> =>
  key === 'nationality' ? { nationality: picked[0] } : key === 'languages' ? { languages: picked } : yearPayload(picked[0]);

/** Nationality, languages and start year, one per screen. Each Continue saves its own answer, so a reload asks only what is left. */
export function MoreQuestionsFlow({ missing, before, onDone, onLeave }: Props) {
  const [start] = useState(() => ({ steps: [...missing], before }));
  const [idx, setIdx] = useState(0);
  const [picks, setPicks] = useState<Record<MoreKey, string[]>>({ nationality: [], languages: [], start_year: [] });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const busy = useRef(false);
  const sent = useRef<Partial<Record<MoreKey, string>>>({});
  const key = start.steps[idx];
  const options = useQuery({
    queryKey: ['more-question-options', key], queryFn: () => loadOptions(key), staleTime: Infinity, retry: false, networkMode: 'always',
  });

  // Browser Back = the arrow, one history entry per question (the same as PosterQuestions).
  // `smq` counts every entry these questions added, a reload's included, so the caller can take them all away again.
  const [base] = useState(() => ((window.history.state as { smq?: number } | null)?.smq ?? -1) + 1);
  const live = useRef({ idx, onLeave });
  useEffect(() => { live.current = { idx, onLeave }; });
  useEffect(() => {
    window.history.pushState({ smq: base }, '');
    const onPop = () => {
      if (busy.current) { window.history.pushState({ smq: base + live.current.idx }, ''); return; }
      setError(null);
      if (live.current.idx > 0) setIdx(live.current.idx - 1);
      else live.current.onLeave();
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [base]);

  const pick = (id: string) => setPicks((p) => ({
    ...p,
    [key]: key !== 'languages' ? [id] : p.languages.includes(id) ? p.languages.filter((x) => x !== id) : [...p.languages, id],
  }));

  const next = async () => {
    if (busy.current || picks[key].length === 0) return;
    const payload = payloadFor(key, picks[key]);
    const print = JSON.stringify(payload);
    busy.current = true;
    setSaving(true);
    setError(null);
    try {
      if (sent.current[key] !== print) {
        await saveProfileFinish(payload);
        sent.current[key] = print;
      }
    } catch (e) {
      setError(finishSaveError(e));
      return;
    } finally {
      busy.current = false;
      setSaving(false);
    }
    if (idx + 1 >= start.steps.length) { onDone(); return; }
    window.history.pushState({ smq: base + idx + 1 }, '');
    setIdx(idx + 1);
  };

  return (
    <MoreQuestions
      key={key}
      question={VIEW[key]}
      count={`${start.before + idx + 1} of ${start.before + start.steps.length}`}
      options={options.data ?? []}
      loading={options.isPending || options.isFetching}
      onReload={options.isError ? () => void options.refetch() : undefined}
      picked={picks[key]}
      onPick={pick}
      onBack={() => window.history.back()}
      onSkip={onLeave}
      onContinue={() => void next()}
      saving={saving}
      error={error}
    />
  );
}
