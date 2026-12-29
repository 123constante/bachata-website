import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { trackAuthStep } from '@/lib/trackAuthStep';
import { sendGoingIntentNow } from '@/modules/going/goingIntent';
import { ALSO_CALLED, styleGroups } from '@/modules/areas/shared/teachingStyles';
import { TeachList } from '@/modules/teacher-way-in/views/Journey';
import { useCountryMark } from './countryMark';
import { MoreQuestions } from './MoreQuestions';
import { COUNT_NAME, FIXED_OPTIONS, PARTNER_GROUPS, WORDS, isLoaded, loadOptions, payloadFor, type Typed } from './moreQuestionData';
import { PHONE_TAKEN, finishSaveError, saveProfileFinish, type ExtraKey, type MoreKey, type MustKey } from './profileFinishApi';
import { clearMoreDraft, readMoreDraft, writeMoreDraft } from './moreQuestionDraft';
import { rememberSkipped } from './skippedQuestions';

type Props = {
  /** The unanswered must-answer questions, read once when the flow opens. No "Skip". */
  missing: readonly MustKey[];
  /** The questions that can be skipped, asked after them. */
  extras?: readonly ExtraKey[];
  /** Questions already answered in this visit, so the count carries on ("5 of 7"). */
  before: number;
  /** Every must is saved and every other question is answered or skipped. */
  onDone: () => void;
  /** Back on the first question. `finished`: nothing they must answer is left. Nothing is blocked by leaving. */
  onLeave: (finished: boolean) => void;
};

const MANY: readonly MoreKey[] = ['languages', 'styles', 'songs', 'achievements'];
const toggleIn = (list: readonly string[], id: string) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
const EMPTY: Typed = { picks: {}, texts: {}, partner: {}, showWhatsApp: false };

/** What was typed before a reload or a failed save, for the questions asked now. */
const restore = (userId: string | undefined, keys: readonly MoreKey[]): Typed => {
  const t: Typed = { ...EMPTY, picks: {}, texts: {} };
  for (const k of keys) {
    const d = readMoreDraft(userId, k);
    if (d?.picks) t.picks[k] = d.picks;
    if (d?.text) t.texts[k] = d.text;
    if (k === 'partner' && d?.partner) t.partner = d.partner;
    if (k === 'whatsapp' && d?.showWhatsApp) t.showWhatsApp = true;
  }
  return t;
};

/** The questions after the first four, one per screen. Each Continue saves its own answer, so a reload asks only what is left. */
export function MoreQuestionsFlow({ missing, extras = [], before, onDone, onLeave }: Props) {
  const { user } = useAuth();
  const userId = user?.id;
  const [musts, setMusts] = useState<readonly MustKey[]>(() => [...missing]);
  const [start] = useState(() => ({ extras: [...extras], before }));
  const [idx, setIdx] = useState(0);
  // The ref is what a save reads: Continue adds a half-typed song and saves in the same tap.
  const [typed, setTyped] = useState<Typed>(() => restore(userId, [...missing, ...extras]));
  const latest = useRef<Typed>(typed);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const busy = useRef(false);
  const sent = useRef<Partial<Record<MoreKey, string>>>({});
  const steps: readonly MoreKey[] = [...musts, ...start.extras];
  const key = steps[idx];
  const must = idx < musts.length;
  const options = useQuery({
    queryKey: ['more-question-options', key], queryFn: () => loadOptions(key), enabled: isLoaded(key), staleTime: Infinity, retry: false, networkMode: 'always',
  });

  const countryMark = useCountryMark(key === 'nationality');

  // Counted once per screen per visit, going Back included.
  const counted = useRef(new Set<string>());
  const count = (question: MoreKey, outcome: 'shown' | 'ok' | 'skipped') => {
    const id = `${question}:${outcome}`;
    if (counted.current.has(id)) return;
    counted.current.add(id);
    trackAuthStep({ step: COUNT_NAME[question], outcome });
  };
  useEffect(() => { count(key, 'shown'); }, [key]);

  // Browser Back = the arrow, one history entry per question (the same as PosterQuestions).
  // `smq` counts every entry these questions added, a reload's included, so the caller can take them all away again.
  const [base] = useState(() => ((window.history.state as { smq?: number } | null)?.smq ?? -1) + 1);
  const live = useRef({ idx, onLeave, musts });
  useEffect(() => { live.current = { idx, onLeave, musts }; });
  useEffect(() => {
    window.history.pushState({ smq: base }, '');
    const onPop = () => {
      if (busy.current) { window.history.pushState({ smq: base + live.current.idx }, ''); return; }
      setError(null);
      if (live.current.idx > 0) setIdx(live.current.idx - 1);
      else live.current.onLeave(live.current.musts.every((k) => sent.current[k] !== undefined));
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [base]);

  const change = (next: Partial<Typed>) => {
    latest.current = { ...latest.current, ...next };
    setTyped(latest.current);
    const { picks, texts, partner, showWhatsApp } = latest.current;
    writeMoreDraft(userId, key, { picks: picks[key], text: texts[key], ...(key === 'partner' ? { partner } : {}), ...(key === 'whatsapp' ? { showWhatsApp } : {}) });
  };
  const pick = (id: string) => {
    const { picks } = latest.current;
    change({ picks: { ...picks, [key]: MANY.includes(key) ? toggleIn(picks[key] ?? [], id) : [id] } });
  };
  const pickPartner = (group: string, id: string) => {
    const { partner } = latest.current;
    change({ partner: { ...partner, [group]: group === 'kinds' ? toggleIn(partner.kinds ?? [], id) : [id] } });
  };

  const forward = (total: number) => {
    setError(null);
    if (idx + 1 >= total) { onDone(); return; }
    // Past the last must: a remembered Going tap does not wait for the optional ones (D16).
    if (start.extras.length > 0 && idx + 1 === total - start.extras.length) void sendGoingIntentNow(userId);
    window.history.pushState({ smq: base + idx + 1 }, '');
    setIdx(idx + 1);
  };

  const next = async () => {
    if (busy.current) return;
    busy.current = true;
    setSaving(true);
    setError(null);
    let total = steps.length;
    try {
      const payload = payloadFor(key, latest.current);
      const print = JSON.stringify(payload);
      if (sent.current[key] !== print) {
        const answer = await saveProfileFinish(payload);
        if (answer.notSaved.includes(key)) { setError(PHONE_TAKEN); return; }
        // The server's list decides: an answer it still calls missing was not saved, and a must it adds is asked next.
        if (answer.more.some((k) => k === key)) { setError(finishSaveError(null)); return; }
        const added = answer.more.filter((k) => !musts.includes(k));
        if (must && added.length > 0) {
          setMusts([...musts, ...added]);
          total += added.length;
        }
        sent.current[key] = print;
      }
      count(key, 'ok');
      clearMoreDraft(userId, key);
    } catch (e) {
      // WhatsApp stopped applying to this account since the read: nothing to answer, so never a dead end.
      if (key !== 'whatsapp' || !(e instanceof Error) || !e.message.includes('whatsapp_not_allowed')) {
        setError(finishSaveError(e));
        return;
      }
    } finally {
      busy.current = false;
      setSaving(false);
    }
    forward(total);
  };

  /** Writes nothing and changes nothing stored. */
  const skip = () => {
    if (busy.current) return;
    count(key, 'skipped');
    rememberSkipped(userId, key);
    forward(steps.length);
  };

  /** "Skip the rest": every optional question from this one on is remembered as skipped, and the questions end. */
  const skipRest = () => {
    if (busy.current) return;
    count(key, 'skipped');
    rememberSkipped(userId, ...steps.slice(idx));
    onDone();
  };

  const words = WORDS[key];
  const picked = typed.picks[key] ?? [];
  const loaded = isLoaded(key);
  const count_ = must ? `${start.before + idx + 1} of ${start.before + musts.length}` : `Extra ${idx - musts.length + 1} of ${start.extras.length}`;
  // Styles: the teacher journey's grouped list. "Class skills" are things a teacher teaches, not dances.
  if (key === 'styles') {
    return (
      <TeachList
        key={key} n={count_} title={words.title} line={`${words.lead} You can skip this.`} options={[]}
        groups={styleGroups(picked).filter((g) => g.name !== 'Class skills')} also={ALSO_CALLED}
        picked={picked} busy={saving} extra={error ? <p className="poster-signup-err" role="alert">{error}</p> : null}
        onToggle={pick} onBack={() => window.history.back()} onNext={() => (picked.length > 0 ? void next() : skip())}
        onSkip={skip} onSkipRest={skipRest}
      />
    );
  }
  return (
    <MoreQuestions
      key={key}
      step={key}
      {...words}
      lead={must ? words.lead : `${words.lead} You can skip this.`}
      count={count_}
      mark={key === 'nationality' ? countryMark : undefined}
      options={loaded ? options.data : FIXED_OPTIONS[key]}
      loading={loaded && (options.isPending || options.isFetching)}
      onReload={loaded && options.isError ? () => void options.refetch() : undefined}
      picked={picked}
      onPick={pick}
      groups={key === 'partner' && picked[0] === 'yes' ? PARTNER_GROUPS : undefined}
      groupPicked={typed.partner}
      onGroupPick={pickPartner}
      text={typed.texts[key]}
      onText={(v) => change({ texts: { ...latest.current.texts, [key]: v } })}
      toggle={key === 'whatsapp' ? { label: 'Show my WhatsApp on my page', on: typed.showWhatsApp, onToggle: () => change({ showWhatsApp: !latest.current.showWhatsApp }) } : undefined}
      onBack={() => window.history.back()}
      onSkip={must ? undefined : skip}
      onSkipRest={must ? undefined : skipRest}
      onContinue={() => void next()}
      saving={saving}
      error={error}
    />
  );
}
