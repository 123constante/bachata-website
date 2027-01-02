import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { useLocation } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { useMyDancerSummary } from '@/hooks/useMyDancerSummary';
import { APP_WELCOME_PATH, RETURN_TO_PARAM, onboardingEnd, onboardingEndLabel } from '@/lib/accountRouting';
import { posterInFlowMarkKey } from '@/lib/auth-otp-routing';
import { trackAuthStep } from '@/lib/trackAuthStep';
import { sendGoingIntentNow } from '@/modules/going/goingIntent';
import { ALSO_CALLED, styleGroups } from '@/modules/areas/shared/teachingStyles';
import { PartnerIdeal } from '@/modules/teacher-way-in/views/PartnerIdeal';
import { Poster } from '@/modules/teacher-way-in/questionsParts';
import { PosterPartner, PosterYears } from '@/modules/dancer-app/screens/onboarding/PosterSteps';
import { posterReturnTo, type PartnerDraftV3 } from '@/modules/dancer-app/screens/onboarding/modelV3';
import { myDancerEditKey } from '@/modules/dancer-app/api/useMyDancerEdit';
import type { MyDancerEdit } from '@/modules/dancer-app/api/types';
import { CreamPage } from '@/modules/dancer-app/screens/cream/CreamPage';
import { Badge, Btn, Frame } from '@/modules/dancer-app/screens/cream/parts';
import { CountryScreen, ExtraScreen, type Extra, type Option } from '@/modules/dancer-app/screens/cream/Signup';
// The poster colours: a cold load of /finish-profile has no dancer-area shell to bring them, and headings came out white.
import '@/modules/dancer-app/theme/gigPoster.css';
import '@/modules/teacher-way-in/teachWayIn.css';
import { useCountryMark } from './countryMark';
import { MoreQuestions } from './MoreQuestions';
import { COUNT_NAME, FIXED_OPTIONS, WORDS, isLoaded, keptPicks, loadOptions, payloadFor, type Typed } from './moreQuestionData';
import { PHONE_TAKEN, finishSaveError, saveProfileFinish, type ExtraKey, type MoreKey, type MustKey } from './profileFinishApi';
import { clearMoreDraft, readMoreDraft, writeMoreDraft } from './moreQuestionDraft';
import { ASK_PARAM, COUNTRY, COUNTRY_COUNT, asksWhatIsMissing, eventWayOut, readYoureInTap, writeYoureInTap, type YoureInTap } from './questionOrder';
import { readSetupMarker } from './setupMarker';
import { readSkipped, rememberSkipped } from './skippedQuestions';
import { YoureInView, cameGoing, keepGoingTap, useMyCard } from './YoureIn';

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
  /** A teacher: Instagram is asked under WhatsApp. */
  teacher?: boolean;
  /** Teacher only: compulsory questions asked after these, and optional ones already asked. */
  after?: number;
  extraBefore?: number;
};

const MANY: readonly MoreKey[] = ['languages', 'styles', 'songs', 'achievements'];
const toggleIn = (list: readonly string[], id: string) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
const EMPTY: Typed = { picks: {}, texts: {}, partner: {} };

/** What was typed before a reload or a failed save, for the questions asked now. */
const restore = (userId: string | undefined, keys: readonly MoreKey[]): Typed => {
  const t: Typed = { ...EMPTY, picks: {}, texts: {} };
  for (const k of keys) {
    const d = readMoreDraft(userId, k);
    if (d?.picks) t.picks[k] = keptPicks(k, d.picks);
    if (d?.text) t.texts[k] = d.text;
    if (k === 'partner' && d?.partner) t.partner = d.partner;
  }
  return t;
};

/** What the cream screen says on top of WORDS: the gap on the badge, and a line where the drawing has its own. */
const SLOT: Record<ExtraKey, string> = {
  languages: 'languages', styles: 'styles', bio: 'bio', instagram: 'instagram', surname: 'surname', phone: 'phone', display: 'page name',
  songs: 'songs', achievements: 'achievements', facebook: 'facebook', website: 'website',
};
const KIND = { list: 'search', chips: 'chips', long: 'area', lines: 'adds', text: 'text' } as const;
const extraOf = (key: ExtraKey): Extra => {
  const w = WORDS[key];
  const sub = key === 'surname' ? 'You can hide it later in Edit my profile.' : w.lead;
  return { k: key, title: w.title, sub, ph: w.input?.placeholder ?? w.search, kind: w.input?.type === 'tel' ? 'tel' : KIND[w.kind], slot: SLOT[key] };
};
/** Every dance, one list. "Class skills" are things a teacher teaches, not dances. */
const styleOptions = (picked: readonly string[]): Option[] =>
  styleGroups(picked).filter((g) => g.name !== 'Class skills').flatMap((g) => g.options).map((n) => ({ id: n, name: ALSO_CALLED[n] ? `${n} (${ALSO_CALLED[n]})` : n }));

/** Is this the end of a sign-up (the page shows "You're in" when the questions are over), not a top-up asked for later? */
const joining = (pathname: string, search: string, user: { id: string; created_at?: string } | null | undefined): boolean => {
  if (!user) return false;
  if (pathname !== APP_WELCOME_PATH) return readSetupMarker(user.id) !== null;
  if (asksWhatIsMissing(new URLSearchParams(search).get(ASK_PARAM), user.created_at)) return false;
  try {
    return localStorage.getItem(posterInFlowMarkKey(user.id)) === '1';
  } catch {
    return false;
  }
};
/** Where "Not now" goes. /finish-profile goes back to the exact page, and to the calendar when there is none. */
const leaveLabel = (pathname: string, end: string): string => {
  const event = eventWayOut(end);
  if (event) return event;
  const label = onboardingEndLabel(end);
  return pathname !== APP_WELCOME_PATH && label === 'Go to Home' ? 'Carry on' : label;
};
/** The drawn boxes carry no name for a screen reader and no autofill: the live ones have both, so they are put on here. */
const nameBox = (el: HTMLElement | null, name: string, autoComplete = 'off') => {
  const box = el?.querySelector('.box');
  box?.setAttribute('aria-label', name);
  box?.setAttribute('autocomplete', autoComplete);
  box?.setAttribute('autocapitalize', box.tagName === 'TEXTAREA' ? 'sentences' : 'none');
};

/** "You're in" stands between the musts and the questions that can be skipped. */
const IN = 'youre_in';

/** The questions after the first four, one per screen. Each Continue saves its own answer, so a reload asks only what is left. */
export function MoreQuestionsFlow({ missing, extras = [], before, onDone, onLeave, teacher = false, after = 0, extraBefore = 0 }: Props) {
  const { user } = useAuth();
  const userId = user?.id;
  const { pathname, search } = useLocation();
  const qc = useQueryClient();
  const [musts, setMusts] = useState<readonly MustKey[]>(() => [...missing]);
  const [start] = useState(() => ({ extras: [...extras], before }));
  const [idx, setIdx] = useState(0);
  const [joins] = useState(() => extras.length > 0 && joining(pathname, search, user));
  // A reload after "Add more" goes on with the question, not with "You're in" again.
  const [gate, setGate] = useState(() => joins && (missing.length > 0 || readYoureInTap(userId) === null));
  // A sign-up is asked the country last, once; it can be skipped. Only added while a must is still on screen, so no question moves.
  const nation = useMyDancerSummary().data;
  const [country, setCountry] = useState(false);
  const blank = Boolean(nation && !nation.nationalityCode);
  if (!country && joins && blank && idx < musts.length && !readSkipped(userId).includes(COUNTRY)) setCountry(true);
  // The ref is what a save reads: Continue adds a half-typed song and saves in the same tap.
  const [typed, setTyped] = useState<Typed>(() => restore(userId, [...missing, ...extras]));
  const latest = useRef<Typed>(typed);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const busy = useRef(false);
  const sent = useRef<Partial<Record<MoreKey, string>>>({});
  const steps: readonly (MoreKey | typeof IN)[] = [...musts, ...(country ? [COUNTRY] as const : []), ...(gate ? [IN] as const : []), ...start.extras];
  const at = steps[idx];
  const atIn = at === IN;
  const key: MoreKey = atIn ? start.extras[0] : at;
  const must = idx < musts.length;
  const firstExtra = musts.length + (country ? 1 : 0) + (gate ? 1 : 0);
  const { card, onPhotoError } = useMyCard();
  // Kept with its question: on another one the search starts empty.
  const [searched, setSearch] = useState({ of: key, text: '' });
  const query = searched.of === key ? searched.text : '';
  const setQuery = (text: string) => setSearch({ of: key, text });
  const options = useQuery({
    queryKey: ['more-question-options', key], queryFn: () => loadOptions(key), enabled: isLoaded(key), staleTime: Infinity, retry: false, networkMode: 'always',
  });

  const countryMark = useCountryMark(key === 'nationality');
  // Partner "yes" opens the ideal partner screen before the answer is saved.
  const [ideal, setIdeal] = useState(false);

  // Counted once per screen per visit, going Back included.
  const counted = useRef(new Set<string>());
  const count = (question: MoreKey, outcome: 'shown' | 'ok' | 'skipped') => {
    const id = `${question}:${outcome}`;
    if (counted.current.has(id)) return;
    counted.current.add(id);
    trackAuthStep({ step: COUNT_NAME[question], outcome });
  };
  useEffect(() => {
    window.scrollTo(0, 0);
    // Shown again (phone Back): what was pressed before no longer counts.
    if (atIn) writeYoureInTap(userId, null);
    else count(key, 'shown');
  }, [key, atIn, userId]);

  // Browser Back = the arrow, one history entry per question (the same as PosterQuestions).
  // `smq` counts every entry these questions added, a reload's included, so the caller can take them all away again.
  const [base] = useState(() => ((window.history.state as { smq?: number } | null)?.smq ?? -1) + 1);
  const live = useRef({ idx, onLeave, musts, detail: false, atIn, backToIn: false });
  useEffect(() => { live.current = { idx, onLeave, musts, atIn, backToIn: joins && !gate && idx === 0, detail: key === 'partner' && ideal && typed.picks.partner?.[0] === 'yes' }; });
  useEffect(() => {
    window.history.pushState({ smq: base }, '');
    const onPop = () => {
      if (busy.current) { window.history.pushState({ smq: base + live.current.idx }, ''); return; }
      setError(null);
      // "Your ideal partner" is the second half of the partner question: back to the yes or no, not past it.
      if (live.current.detail) { setIdeal(false); window.history.pushState({ smq: base + live.current.idx }, ''); return; }
      // After a reload "You're in" is not one of the steps: the first question's Back puts it there.
      if (live.current.backToIn) { setGate(true); window.history.pushState({ smq: base }, ''); return; }
      if (live.current.idx > 0) { setIdx(live.current.idx - 1); return; }
      // Back on "You're in" with nothing before it: the same way out as "Not now", with nothing marked as skipped.
      if (live.current.atIn) writeYoureInTap(userId, 'seen');
      live.current.onLeave(live.current.musts.every((k) => sent.current[k] !== undefined));
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [base, userId]);

  const change = (next: Partial<Typed>) => {
    latest.current = { ...latest.current, ...next };
    setTyped(latest.current);
    const { picks, texts, partner } = latest.current;
    writeMoreDraft(userId, key, { picks: picks[key], text: texts[key], ...(key === 'partner' ? { partner } : {}) });
  };
  const pick = (id: string) => {
    const { picks } = latest.current;
    change({ picks: { ...picks, [key]: MANY.includes(key) ? toggleIn(picks[key] ?? [], id) : [id] } });
  };

  const forward = (total: number) => {
    setError(null);
    if (idx + 1 >= total) { onDone(); return; }
    // Past the last must: a remembered Going tap does not wait for the optional ones (D16).
    if (start.extras.length > 0 && idx + 1 === total - start.extras.length - (gate ? 1 : 0) - (country ? 1 : 0)) { keepGoingTap(userId); void sendGoingIntentNow(userId); }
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
      // The line was saved a moment ago and is empty now: take it off again.
      if (key === 'partner' && sent.current.partner?.includes('"partner_details":"') && !payload.partner_details) payload.partner_details = null;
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

  const words = WORDS[key];
  const picked = typed.picks[key] ?? [];
  const loaded = isLoaded(key);
  const count_ = key === COUNTRY ? COUNTRY_COUNT : must ? `${start.before + idx + 1} of ${start.before + musts.length + after}` : `Extra ${extraBefore + idx - firstExtra + 1} of ${extraBefore + start.extras.length}`;
  const goBack = () => window.history.back();
  if (atIn) {
    const leave = (tap: YoureInTap) => {
      // "Not now": these questions are not asked at the next sign-in. Edit my profile has them all.
      rememberSkipped(userId, ...start.extras);
      writeYoureInTap(userId, tap);
      onDone();
    };
    // A teacher or an organiser may go on to their own set-up, so their way out names no place.
    const has = qc.getQueryData<MyDancerEdit>(myDancerEditKey(userId))?.buyer_roles?.some((r) => r !== 'dancer');
    const end = onboardingEnd(posterReturnTo(new URLSearchParams(search).get(RETURN_TO_PARAM)));
    return (
      <YoureInView
        going={leaveLabel(pathname, end) === 'Back to the event' && cameGoing(userId)}
        leaveLabel={has ? 'Carry on' : leaveLabel(pathname, end)}
        onAdd={() => { writeYoureInTap(userId, 'seen'); forward(steps.length); }}
        onLeave={() => leave('seen')}
        onOrganiser={has ? undefined : () => leave('organiser')}
      />
    );
  }
  if (key === 'start_year') {
    const id = picked[0];
    return (
      <div key={key} className="teach-way"><Poster n={count_} onBack={goBack}>
        <PosterYears year={id && /^\d{4}$/.test(id) ? Number(id) : null} onPick={(y) => pick(String(y))} plain busy={saving} error={error} onContinue={() => void next()} />
      </Poster></div>
    );
  }
  if (key === 'partner') {
    const p = typed.partner;
    const draft: PartnerDraftV3 = { answer: (picked[0] as 'yes' | 'no' | undefined) ?? null, kinds: [...(p.kinds ?? [])], role: p.role?.[0] ?? null, years: (p.years?.[0] ?? null) as PartnerDraftV3['years'], details: p.details?.[0] ?? '' };
    if (ideal && draft.answer === 'yes') {
      return (
        <div className="teach-way">
          <PartnerIdeal n={count_} draft={draft} busy={saving} error={error} onBack={() => setIdeal(false)}
            onChange={(d) => change({ partner: { kinds: d.kinds, role: d.role ? [d.role] : [], years: d.years ? [d.years] : [], details: d.details ? [d.details] : [] } })}
            onNext={() => void next()} onSkip={() => void next()} />
        </div>
      );
    }
    return (
      <div key={key} className="teach-way"><Poster n={count_} onBack={goBack}>
        <PosterPartner answer={draft.answer} onAnswer={pick} plain busy={saving} error={error} onContinue={() => (draft.answer === 'yes' ? setIdeal(true) : void next())} />
      </Poster></div>
    );
  }
  if (key === COUNTRY) {
    const all = options.data ?? [];
    const wanted = query.trim().toLowerCase();
    const lost = !all.length && !options.isFetching;
    return (
      <CreamPage key={key} locked={saving} testId="country-question">
        <div ref={(el) => nameBox(el, words.search!)} style={{ display: 'contents' }} onErrorCapture={onPhotoError}>
          {all.length ? (
            <CountryScreen
              step={{ card, count: count_, onBack: goBack, onNext: () => void next(), why: saving ? 'Saving\u2026' : picked.length ? '' : words.reason, error: error !== null }}
              query={query} onQuery={setQuery} options={all.filter((o) => o.name.toLowerCase().includes(wanted))} picked={picked[0] ?? ''} pickedName={all.find((o) => o.id === picked[0])?.name ?? ''} onPick={pick} mark={countryMark} onSkip={skip}
            />
          ) : (
            <Frame onBack={goBack} count={count_} foot={<div className="two"><Btn cls="line" onClick={skip}>Skip for now</Btn>{lost ? <Btn onClick={() => void options.refetch()}>Try again</Btn> : null}</div>}>
              <h1 style={{ marginTop: 46 }}>{words.title}</h1>
              {lost ? <p className="sub" role="alert">The countries did not load. Check your connection and try again.</p> : <p className="wait" role="status">Loading&hellip;</p>}
            </Frame>
          )}
        </div>
      </CreamPage>
    );
  }
  if (!must) {
    const extra = extraOf(key as ExtraKey);
    const adds = extra.kind === 'adds';
    const text = typed.texts[key] ?? '';
    const setText = (v: string) => change({ texts: { ...latest.current.texts, [key]: v } });
    const addLine = () => {
      const line = (latest.current.texts[key] ?? '').trim();
      if (line && !(latest.current.picks[key] ?? []).includes(line)) pick(line);
      setText('');
    };
    const go = () => { if (busy.current) return; if (adds) addLine(); void next(); };
    const onEnter = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' || e.nativeEvent.isComposing || !(e.target instanceof HTMLInputElement) || busy.current) return;
      if (adds) addLine();
      else if (extra.kind !== 'search' && text.trim()) go();
    };
    const all = key === 'styles' ? styleOptions(picked) : options.data ?? [];
    const wanted = query.trim().toLowerCase();
    const unsaved = error === finishSaveError(null);
    const noList = loaded && !options.data;
    return (
      <CreamPage key={key} locked={saving} testId="extra-question">
        <div ref={(el) => nameBox(el, extra.kind === 'search' ? words.search! : extra.title, words.input?.autoComplete)} data-step={key} style={{ display: 'contents' }} onKeyDown={onEnter} onErrorCapture={onPhotoError}>
          {noList ? (
            <Frame onBack={goBack} count={count_} foot={options.isFetching ? <Btn cls="line" onClick={skip}>Skip</Btn> : <div className="two"><Btn cls="line" onClick={skip}>Skip</Btn><Btn onClick={() => void options.refetch()}>Try again</Btn></div>}>
              <Badge card={card} slot={`+ ${extra.slot}`} />
              <h1>{extra.title}</h1>
              {options.isFetching ? <p className="wait" role="status">Loading&hellip;</p> : <p className="sub" role="alert">We couldn&rsquo;t load the list. Check your connection and try again.</p>}
            </Frame>
          ) : (
            <ExtraScreen
              extra={extra} card={card} count={count_} text={text} onText={setText}
              options={wanted ? all.filter((o) => o.name.toLowerCase().includes(wanted)) : all} picked={[...picked]} onPick={pick} query={query} onQuery={setQuery}
              added={[...picked]} onAdd={addLine} onRemove={pick} problem={error && !unsaved ? error : ''} error={unsaved}
              onBack={goBack} onSkip={skip} onNext={go}
            />
          )}
          {error && !unsaved && <p className="cream-say" role="alert">{error}</p>}
          {saving && <p className="reason cream-rest" role="status">Saving&hellip;</p>}
        </div>
      </CreamPage>
    );
  }
  return (
    <MoreQuestions
      key={key}
      step={key}
      {...words}
      lead={teacher && key === 'whatsapp' ? 'Students see this number on your page.' : words.lead}
      count={count_}
      options={loaded ? options.data : FIXED_OPTIONS[key]}
      loading={loaded && (options.isPending || options.isFetching)}
      onReload={loaded && options.isError ? () => void options.refetch() : undefined}
      picked={picked}
      onPick={pick}
      text={typed.texts[key]}
      onText={(v) => change({ texts: { ...latest.current.texts, [key]: v } })}
      below={teacher && key === 'whatsapp' ? (
        <>
          <p style={{ margin: '14px 0 8px', fontSize: 15, lineHeight: '21px', fontWeight: 700, color: '#151311' }}>Instagram (optional)</p>
          <input className="f" type="text" autoCapitalize="none" autoComplete="off" aria-label="Instagram name (optional)" placeholder="@yourname" value={typed.texts.instagram ?? ''} onChange={(e) => change({ texts: { ...latest.current.texts, instagram: e.target.value } })} />
          <p style={{ margin: '8px 0 0', fontSize: 13, lineHeight: '18px', color: '#6b645b' }}>Students see it on your page.</p>
        </>
      ) : undefined}
      onBack={goBack}
      onContinue={() => void next()}
      saving={saving}
      error={error}
    />
  );
}
