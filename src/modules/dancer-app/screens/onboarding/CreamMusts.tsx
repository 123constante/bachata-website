import { useEffect, useRef, useState, type SyntheticEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { trackAuthStep } from '@/lib/trackAuthStep';
import { sendGoingIntentNow } from '@/modules/going/goingIntent';
import { useCountryMark } from '@/modules/setup-profile/countryMark';
import { clearMoreDraft, readMoreDraft, writeMoreDraft } from '@/modules/setup-profile/moreQuestionDraft';
import { COUNT_NAME, WORDS, loadOptions, payloadFor, type Typed } from '@/modules/setup-profile/moreQuestionData';
import { finishSaveError, saveProfileFinish, type MustKey } from '@/modules/setup-profile/profileFinishApi';
import { useMoreQuestions } from '@/modules/setup-profile/useMoreQuestions';
import type { MyDancerEdit } from '../../api/types';
import { myDancerEditKey } from '../../api/useMyDancerEdit';
import { toDancerError } from '../../api/errors';
import { CountryScreen, IdealScreen, PartnerScreen, WhatsAppScreen, YearScreen, type Ideal } from '../cream/Signup';
import { PARTNER_DETAILS_MAX, PARTNER_KINDS_V3, PARTNER_ROLES_V3, PARTNER_YEARS_V3, creamCard } from './modelV3';
import { CreamPage, SaveNote, hideFor } from './PosterSteps';
import { PosterLoading } from './PosterFrame';
import { usePhoneBack } from './usePhoneBack';

/*
 * The must-answer questions after the photo (country, year, partner, WhatsApp) in the cream look. The reads, the saves,
 * the kept answers and the words for a refusal are the setup-profile module's own; only the screens are new. What can
 * be skipped is still asked by BeforeLeaving, which comes next and reads the list again.
 */

const READ_CAP_MS = 6000;
const NOTHING: Typed = { picks: {}, texts: {}, partner: {}, showWhatsApp: false };
const restore = (userId: string | undefined, keys: readonly MustKey[]): Typed => {
  const t: Typed = { ...NOTHING, picks: {}, texts: {} };
  for (const k of keys) {
    const d = readMoreDraft(userId, k);
    if (d?.picks) t.picks[k] = d.picks;
    if (d?.text) t.texts[k] = d.text;
    if (k === 'partner' && d?.partner) t.partner = d.partner;
    if (k === 'whatsapp' && d?.showWhatsApp) t.showWhatsApp = true;
  }
  return t;
};

/** The drawing speaks in words, the server in stored values. */
const YEAR_WORDS = PARTNER_YEARS_V3.map((y) => ({ value: y.id as string, label: y.id === 'any' ? 'Any' : `${y.label} years` }));
const word = (list: readonly { label: string; value: string }[], value: string | undefined) => list.find((o) => o.value === value)?.label ?? '';
const stored = (list: readonly { label: string; value: string }[], label: string) => list.filter((o) => o.label === label).map((o) => o.value);

export type CreamMustsProps = {
  profile: MyDancerEdit;
  /** Questions already answered in this visit ("5 of 7"). */
  before: number;
  /** Where the person goes after: decides whether the skippable ones follow. */
  target: string | null;
  everyExtra: boolean;
  /** Every must is saved, or there was none. more: questions that can be skipped come next. */
  onDone: (more: boolean) => void;
  /** Back on the first one. */
  onLeave: () => void;
  /** The list did not load or was slow. */
  onFailed: () => void;
};

export const CreamMusts = ({ onDone, onFailed, target, everyExtra, profile, ...rest }: CreamMustsProps) => {
  const { user } = useAuth();
  const more = useMoreQuestions(user?.id, true, target, !everyExtra);
  // A saved photo whose file no longer loads: the badge shows the first letter, never a broken picture (P988).
  const [broken, setBroken] = useState<string | null>(null);
  // Read once: a list that changes under the questions never moves them.
  const [asked, setAsked] = useState<{ missing: readonly MustKey[]; extras: boolean } | null>(null);
  const ready = !more.loading && !more.failed;
  // Set while rendering, not in an effect: nothing is drawn in between.
  if (ready && !asked) setAsked({ missing: more.missing, extras: more.extras.length > 0 });
  useEffect(() => {
    if (more.failed) { onFailed(); return; }
    if (!more.loading) return;
    const t = setTimeout(onFailed, READ_CAP_MS);
    return () => clearTimeout(t);
  }, [more.failed, more.loading, onFailed]);
  const none = asked?.missing.length === 0;
  useEffect(() => { if (none) onDone(asked?.extras ?? false); }, [none, asked, onDone]);
  if (!asked || none) return <PosterLoading />;
  const spot = (e: SyntheticEvent) => {
    if (e.target instanceof HTMLImageElement && e.target.getAttribute('src') === profile.avatar_url) setBroken(profile.avatar_url);
  };
  const shown = broken && broken === profile.avatar_url ? { ...profile, avatar_url: null } : profile;
  return <div data-testid="onboarding-more" onErrorCapture={spot}><Questions {...rest} profile={shown} missing={asked.missing} extras={asked.extras} onDone={onDone} userId={user?.id} /></div>;
};

const Questions = ({ profile, before, missing, extras, userId, onDone, onLeave }: Pick<CreamMustsProps, 'profile' | 'before' | 'onDone' | 'onLeave'> & { missing: readonly MustKey[]; extras: boolean; userId: string | undefined }) => {
  const qc = useQueryClient();
  const [musts, setMusts] = useState(missing);
  const [idx, setIdx] = useState(0);
  // The ref is what a save reads, the state is what the screen shows.
  const [typed, setTyped] = useState<Typed>(() => restore(userId, missing));
  const latest = useRef(typed);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const busy = useRef(false);
  const sent = useRef<Partial<Record<MustKey, string>>>({});
  const [ideal, setIdeal] = useState(false);
  const [query, setQuery] = useState('');
  const key = musts[idx];
  const mark = useCountryMark(key === 'nationality');
  const countries = useQuery({ queryKey: ['more-question-options', 'nationality'], queryFn: () => loadOptions('nationality'), enabled: key === 'nationality', staleTime: Infinity, retry: false, networkMode: 'always' });

  const counted = useRef(new Set<string>());
  const count = (question: MustKey, outcome: 'shown' | 'ok') => {
    const id = `${question}:${outcome}`;
    if (counted.current.has(id)) return;
    counted.current.add(id);
    trackAuthStep({ step: COUNT_NAME[question], outcome });
  };
  useEffect(() => { count(key, 'shown'); window.scrollTo?.(0, 0); }, [key]);

  const picked = typed.picks[key] ?? [];
  const onIdeal = key === 'partner' && ideal && picked[0] === 'yes';
  const back = () => {
    if (busy.current) return;
    setError(null);
    if (onIdeal) setIdeal(false);
    else if (idx > 0) setIdx(idx - 1);
    else onLeave();
  };
  usePhoneBack(true, back);

  const change = (next: Partial<Typed>) => {
    // What is on its way to the server is what stays on screen.
    if (busy.current) return;
    latest.current = { ...latest.current, ...next };
    setTyped(latest.current);
    const { picks, texts, partner, showWhatsApp } = latest.current;
    writeMoreDraft(userId, key, { picks: picks[key], text: texts[key], ...(key === 'partner' ? { partner } : {}), ...(key === 'whatsapp' ? { showWhatsApp } : {}) });
  };
  const pick = (id: string) => change({ picks: { ...latest.current.picks, [key]: [id] } });

  const forward = (total: number) => {
    setError(null);
    if (idx + 1 < total) { setIdx(idx + 1); return; }
    // Past the last must: a remembered Going tap does not wait for the optional ones (D16).
    if (extras) void sendGoingIntentNow(userId);
    // Home reads the new answers on its next visit; the questions that can be skipped read their list again.
    void qc.invalidateQueries({ queryKey: myDancerEditKey(userId), refetchType: 'none' });
    qc.removeQueries({ queryKey: ['profile-finish-more'] });
    onDone(extras);
  };

  const next = async () => {
    if (busy.current) return;
    busy.current = true;
    setSaving(true);
    setError(null);
    let total = musts.length;
    try {
      const payload = payloadFor(key, latest.current);
      // The line was saved a moment ago and is empty now: take it off again.
      if (key === 'partner' && sent.current.partner?.includes('"partner_details":"') && !payload.partner_details) payload.partner_details = null;
      const print = JSON.stringify(payload);
      if (sent.current[key] !== print) {
        const answer = await saveProfileFinish(payload);
        // The server's list decides: an answer it still calls missing was not saved, and a must it adds is asked next.
        if (answer.more.some((k) => k === key)) { setError(finishSaveError(null)); return; }
        const added = answer.more.filter((k) => !musts.includes(k));
        if (added.length > 0) {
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

  // A lost connection reads as the drawn line; a refusal keeps its own words and "Continue".
  const plain = error !== null && error !== finishSaveError(null);
  const save = { busy: saving, error: error && !plain ? toDancerError(null).message : error, plain };
  const card = creamCard(profile);
  const progress = `${before + idx + 1} of ${before + musts.length}`;
  const base = { card, count: progress, onBack: back, onNext: () => void next(), error: Boolean(save.error && !plain) };
  const line = (why: string) => (saving ? 'Saving\u2026' : why);
  const reason = picked.length ? '' : key === 'nationality' ? 'Pick a country to continue.' : 'Pick one to continue.';
  const note = <SaveNote {...save} />;

  if (key === 'nationality') {
    const all = countries.data ?? [];
    const q = query.trim().toLowerCase();
    const reading = countries.isPending || countries.isFetching;
    return (
      <CreamPage key={key} hide={[hideFor(save), !all.length && 'nomatch']}
        tags={{ '.box': { 'aria-label': 'Search countries' }, '.rows': { role: 'group', 'aria-label': WORDS.nationality.title } }}
        note={<>
          {!all.length && reading ? <p className="hint" aria-busy="true">Loading the countries&hellip;</p> : null}
          {!all.length && !reading ? (
            <>
              <p className="err" role="alert">The countries did not load. Check your connection and try again.</p>
              <button type="button" className="btn line" data-testid="cream-countries-retry" onClick={() => void countries.refetch()}>Load the countries again</button>
            </>
          ) : null}
          {note}
        </>}
      >
        <CountryScreen step={{ ...base, why: line(reason) }} query={query} onQuery={setQuery} options={all.filter((o) => o.name.toLowerCase().includes(q))} picked={picked[0] ?? ''} pickedName={all.find((o) => o.id === picked[0])?.name ?? ''} onPick={pick} mark={mark} />
      </CreamPage>
    );
  }
  if (key === 'start_year') {
    return (
      <CreamPage key={key} radios=".rows" hide={[hideFor(save)]} note={note} tags={{ '.rows': { 'aria-label': 'When you started dancing' }, '.rows .chip:first-child': { 'data-testid': 'poster-year-none' }, '.rows .chip:not(:first-child)': { 'data-testid': 'poster-year' }, '.box': { 'aria-label': 'Longer ago', 'data-testid': 'poster-year-earlier' } }}>
        {/* The drawn list's empty line is not an answer. */}
        <YearScreen step={{ ...base, why: line(reason) }} picked={picked[0] ?? ''} now={new Date().getFullYear()} onPick={(y) => { if (y) pick(y); }} />
      </CreamPage>
    );
  }
  if (onIdeal) {
    const p = typed.partner;
    const value: Ideal = {
      kinds: (p.kinds ?? []).map((k) => word(PARTNER_KINDS_V3, k)).filter(Boolean), role: word(PARTNER_ROLES_V3, p.role?.[0]), years: word(YEAR_WORDS, p.years?.[0]), line: p.details?.[0] ?? '',
    };
    const set = (v: Ideal) => change({ partner: {
      kinds: v.kinds.flatMap((k) => stored(PARTNER_KINDS_V3, k)), role: stored(PARTNER_ROLES_V3, v.role), years: stored(YEAR_WORDS, v.years), details: v.line ? [v.line] : [],
    } });
    return (
      <CreamPage key="ideal" hide={[hideFor(save)]} note={<>{note}{saving ? <p className="hint" role="status">Saving&hellip;</p> : null}</>}
        tags={{ '.box': { 'aria-label': 'A line to possible partners', 'data-testid': 'partner-details', maxlength: String(PARTNER_DETAILS_MAX) } }}>
        <IdealScreen step={{ ...base, why: line('') }} value={value} onChange={set} onSkip={() => void next()} problem="" />
      </CreamPage>
    );
  }
  if (key === 'partner') {
    return (
      <CreamPage key={key} radios=".rows" hide={[hideFor(save)]} note={note} tags={{ '.rows': { 'aria-label': WORDS.partner.title }, '.rows .chip:first-child': { 'data-testid': 'poster-partner-yes' }, '.rows .chip:last-child': { 'data-testid': 'poster-partner-no' } }}>
        <PartnerScreen step={{ ...base, why: line(reason), onNext: () => (picked[0] === 'yes' ? setIdeal(true) : void next()) }} picked={picked[0] ?? ''} onPick={pick} />
      </CreamPage>
    );
  }
  const number = typed.texts.whatsapp ?? '';
  return (
    <CreamPage key={key} hide={[hideFor(save)]} note={note} onEnter={() => { if (number.trim()) void next(); }} tags={{ '.box': { 'aria-label': WORDS.whatsapp.title, type: 'tel', autocomplete: 'tel' } }}>
      <WhatsAppScreen step={{ ...base, why: line(number.trim() ? '' : WORDS.whatsapp.reason) }} value={number} onChange={(v) => change({ texts: { ...latest.current.texts, whatsapp: v } })} shown={typed.showWhatsApp} onShown={() => change({ showWhatsApp: !latest.current.showWhatsApp })} />
    </CreamPage>
  );
};
