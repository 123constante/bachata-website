import { useEffect, useRef, useState } from 'react';
import { V2Sheet } from './V2Sheet';
import { V2 } from './copy';
import { NIGHT_ABOUT_MAX } from './editorModel';
import { flags } from '@/lib/featureFlags';
import { supabase } from '@/integrations/supabase/client';
import type { SheetMode } from './WhereSheet';
import { saveWord } from './copySession';
import './aboutMatch.css';

const W = V2.whereAbout;
/** Short form of the passed date words for the helper line only: "Friday 11 December" reads "Fri 11 Dec". */
const shortDate = (d: string) => d.replace(/([A-Za-z]{3})[A-Za-z]*/g, '$1');

/** What Done sends: undefined = nothing to save, null = clear the night's own text, string = save it. */
export function aboutToSave(text: string, current: string, usual: string | null | undefined): string | null | undefined {
  if (text === current) return undefined;
  if (text === (usual ?? '')) return null;
  return text;
}

/** What the AI help is told about the event. `name` is required; every string at most 200 characters. */
export type AboutFacts = { name: string; day?: string; start?: string; end?: string; venue?: string; music?: string[]; sessions?: string[] };

const TIDY_MAX = 600;
const DESCRIBE_FUNCTION = 'event-describe';

/** Words for the new look (flag organiserMatchEventPage). Kept here, not in copy.ts. */
const M = {
  title: 'Description',
  get publish() { return saveWord(); },
  close: 'Close',
  only: (d: string) => `This changes ${shortDate(d)} only.`,
  write: '✨ Write it for me',
  tidy: '🧹 Tidy my words',
  writing: 'Writing \u2026',
  tidying: 'Tidying \u2026',
  written: 'Written from what is on this event. Check it.',
  tidied: 'Spaced out. Check it.',
  putBack: 'Put my words back',
  tidyEmpty: 'To tidy, type or paste something first.',
  needName: 'Add a name first to get help writing.',
  tidyLong: `Tidy works on up to ${TIDY_MAX} characters.`,
  typedMeanwhile: 'You kept typing, so your words are unchanged.',
  links: (n: number) => (n === 1 ? '1 link. Dancers can tap it.' : `${n} links. Dancers can tap them.`),
  reasons: {
    unauthorised: 'Sign in again to use this.',
    not_organiser: 'Only organisers can use this.',
    daily_limit: 'That\u2019s all the AI help for today. It comes back at midnight.',
    other: 'That didn\u2019t work. Your words are unchanged. Try again.',
  },
};

const cut = (s: string | undefined) => (s ? s.slice(0, 200) : undefined);

/** Trim the facts to what the server accepts: strings at most 200 characters, nothing empty. */
function cleanFacts(f: AboutFacts): AboutFacts {
  const out: AboutFacts = { name: f.name.slice(0, 200) };
  for (const k of ['day', 'start', 'end', 'venue'] as const) { const v = cut(f[k]); if (v) out[k] = v; }
  for (const k of ['music', 'sessions'] as const) { const v = (f[k] ?? []).map((x) => x.slice(0, 200)).filter(Boolean).slice(0, 10); if (v.length) out[k] = v; }
  return out;
}

type Ask = { mode: 'write' | 'tidy'; text: string; facts: AboutFacts };
export type DescribeAnswer = { ok: boolean; text?: string; reason?: string };

/** Calls the edge function; a refusal comes back non-2xx, so its JSON is read from error.context. */
async function askDescribe(body: Ask): Promise<DescribeAnswer> {
  try {
    const { data, error } = await supabase.functions.invoke(DESCRIBE_FUNCTION, { body });
    if (!error) {
      const d = data as { ok?: boolean; text?: unknown; reason?: unknown } | null;
      if (d?.ok === true && typeof d.text === 'string') return { ok: true, text: d.text };
      return { ok: false, reason: typeof d?.reason === 'string' ? d.reason : 'ai_failed' };
    }
    const ctx = (error as { context?: unknown }).context;
    if (ctx && typeof (ctx as Response).json === 'function') {
      const j = (await (ctx as Response).json().catch(() => null)) as { reason?: unknown } | null;
      if (j && typeof j.reason === 'string') return { ok: false, reason: j.reason };
    }
    return { ok: false, reason: 'ai_failed' };
  } catch {
    return { ok: false, reason: 'ai_failed' };
  }
}

export const reasonWords = (reason: string): string =>
  reason === 'unauthorised' || reason === 'not_organiser' || reason === 'daily_limit' ? M.reasons[reason] : M.reasons.other;

const countLinks = (t: string): number => (t.match(/(?:https?:\/\/|www\.)[^\s]+/gi) ?? []).length;

/**
 * SH-ABOUT: the description text box. Controlled: `current` is the text shown now, `usual` the series text,
 * `onSave(value)` the caller's write (null = go back to the usual text). `facts` (optional) switches on the AI help
 * in the new look (flag organiserMatchEventPage).
 */
export function AboutSheet({ current, usual, mode, dateWords, changed, onSave, onBack, onClose, facts }: {
  current: string; usual?: string | null; mode: SheetMode; dateWords: string; changed?: boolean;
  onSave: (value: string | null) => void | Promise<unknown>; onBack?: () => void | Promise<unknown>; onClose: () => void;
  facts?: AboutFacts;
}) {
  const [text, setText] = useState(current);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState<null | 'write' | 'tidy'>(null);
  const [note, setNote] = useState<null | { kind: 'ok'; line: string; before: string } | { kind: 'err'; line: string }>(null);
  const live = useRef(true);
  const typed = useRef(current);
  const running = useRef(false);
  useEffect(() => { live.current = true; return () => { live.current = false; }; }, []);
  const done = () => {
    if (text.length > NIGHT_ABOUT_MAX) { setProblem(W.tooLong(NIGHT_ABOUT_MAX)); return; }
    const v = aboutToSave(text, current, usual);
    if (v === undefined) { onClose(); return; }
    void onSave(v);
  };
  const edit = (v: string) => { typed.current = v; setText(v); setProblem(null); setNote(null); };

  if (!flags.organiserMatchEventPage) {
    return (
      <V2Sheet open title={V2.description} onClose={onClose}>
        <div className="grp">
          <label className="flab" htmlFor="ab-t">{mode === 'night' ? W.readOnly(dateWords) : W.read}</label>
          <textarea id="ab-t" className="fld" rows={5} placeholder={W.aboutPlaceholder} value={text} onChange={(e) => { setText(e.target.value); setProblem(null); }} />
          {problem && <p className="err" role="alert" data-testid="about-problem">{problem}</p>}
          <button type="button" className="btn pri" onClick={done}>{W.done}</button>
          {mode === 'night' && changed && onBack && (
            <button type="button" className="btn sec" data-testid="about-back" onClick={() => { void onBack(); onClose(); }}>{W.backToUsualAbout}</button>
          )}
        </div>
      </V2Sheet>
    );
  }

  const empty = text.trim() === '';
  const tooLongToTidy = text.length > TIDY_MAX;
  const tidyWhy = empty ? M.tidyEmpty : tooLongToTidy ? M.tidyLong : null;
  const noName = !!facts && facts.name.trim() === '';
  const canAsk = !!facts && !busy && !noName;
  const run = async (m: 'write' | 'tidy') => {
    if (!facts || noName || running.current || (m === 'tidy' && tidyWhy)) return;
    running.current = true;
    const sent = text;
    setBusy(m); setNote(null);
    const a = await askDescribe({ mode: m, text: m === 'write' ? sent.slice(0, 2000) : sent, facts: cleanFacts(facts) });
    running.current = false;
    if (!live.current) return;
    setBusy(null);
    if (!a.ok || typeof a.text !== 'string') { setNote({ kind: 'err', line: reasonWords(a.reason ?? '') }); return; }
    if (typed.current !== sent) { setNote({ kind: 'err', line: M.typedMeanwhile }); return; }
    typed.current = a.text; setText(a.text); setProblem(null);
    setNote({ kind: 'ok', line: m === 'write' ? M.written : M.tidied, before: sent });
  };
  const line = busy ? (busy === 'write' ? M.writing : M.tidying) : note?.kind === 'err' ? note.line : note?.kind === 'ok' ? note.line : noName ? M.needName : facts ? tidyWhy : null;
  const links = countLinks(text);
  return (
    <V2Sheet open title={M.title} onClose={onClose} className="am-sheet">
      <div className="am-wrap">
        <header className="am-head">
          <button type="button" className="am-x" aria-label={M.close} data-testid="about-x" onClick={onClose}>&times;</button>
          <b>{M.title}</b>
          <button type="button" className="am-pub" data-testid="about-publish" onClick={done}>{M.publish}</button>
        </header>
        {mode === 'night' && <p className="am-why">{M.only(dateWords)}</p>}
        {facts && (
          <div className="am-ai">
            <button type="button" disabled={!canAsk} data-testid="about-write" onClick={() => void run('write')}>{M.write}</button>
            <button type="button" disabled={!canAsk || !!tidyWhy} data-testid="about-tidy" onClick={() => void run('tidy')}>{M.tidy}</button>
          </div>
        )}
        <div className="am-msg" data-testid="about-msg" role="status">
          {line && <span className={note?.kind === 'err' && !busy ? 'am-bad' : undefined}>{line}</span>}
          {!busy && note?.kind === 'ok' && <button type="button" className="am-back" data-testid="about-putback" onClick={() => { typed.current = note.before; setText(note.before); setNote(null); }}>{M.putBack}</button>}
        </div>
        <label className="am-sr" htmlFor="ab-t">{mode === 'night' ? W.readOnly(dateWords) : W.read}</label>
        <textarea id="ab-t" className="am-box" placeholder={W.aboutPlaceholder} value={text} onChange={(e) => edit(e.target.value)} />
        {problem && <p className="am-bad am-pad" role="alert" data-testid="about-problem">{problem}</p>}
        {links > 0 && <div className="am-links" data-testid="about-links">&#10003; {M.links(links)}</div>}
        {mode === 'night' && changed && onBack && (
          <button type="button" className="am-usual" data-testid="about-back" onClick={() => { void onBack(); onClose(); }}>{W.backToUsualAbout}</button>
        )}
      </div>
    </V2Sheet>
  );
}
