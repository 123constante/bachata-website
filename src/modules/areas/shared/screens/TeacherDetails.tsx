// Edit details (/account/t/details and /account/dj/details): the list, one row per screen, and the control of each row.
// Shows only what it is given.
import { useState } from 'react';
import { Check, Plus, X } from 'lucide-react';
import { BLOCKED, Ring, Skeleton, StateCard, Tag } from '../look/parts';
import { ITEM_MAX, LIST_MAX, NEEDED_WORDS, isFilled, type Draft, type Field, type Role as TeachRole } from '../look/words';
import { ALSO_CALLED, styleGroups } from '../teachingStyles';
import { Bar, Chips, Menu, type MenuRow } from './RowEditor';

type DetailsState = 'ready' | 'loading' | 'error' | 'signedOut' | 'noProfile';
export interface WaitProps { role: TeachRole; state: Exclude<DetailsState, 'ready'>; onRetry: () => void; onSignIn: () => void; onFinishDancer: () => void }

/** Loading, a failed read, signed out, no dancer profile: the same four for the list and for every row screen. */
export function DetailsWait(p: WaitProps) {
  if (p.state === 'signedOut') return <StateCard {...BLOCKED.signedOut} onAction={p.onSignIn} testid="blocked" />;
  if (p.state === 'noProfile') return <StateCard {...BLOCKED.noProfile} onAction={p.onFinishDancer} testid="blocked" />;
  if (p.state === 'loading') return <Skeleton rows={4} label={`Loading your ${p.role === 'dj' ? 'DJ' : 'Teacher'} details`} />;
  return <StateCard title="Your details did not load" line="Check your connection, then try again." action="Try again" onAction={p.onRetry} testid="error" />;
}

export interface TeacherDetailsProps {
  /** null = not known: no Live or Hidden word is said. */
  pageLive: boolean | null;
  /** What a hidden page needs, said above the photo and city. */
  hiddenLine: string;
  saved: boolean;
  /** Their letters stand in the ring. null = not known. */
  name: string | null;
  measure: { filled: number; total: number; line: string };
  groups: readonly (readonly MenuRow[])[];
  email: string | null;
  onBack: () => void;
  wait: WaitProps | null;
}

const initials = (name: string | null) => {
  const words = (name ?? '').trim().split(/\s+/).filter(Boolean);
  return [words[0], words.length > 1 ? words[words.length - 1] : undefined].map((w) => (w ? [...w][0].toUpperCase() : '')).join('');
};

export function TeacherDetails(p: TeacherDetailsProps) {
  const tag = p.wait || p.pageLive === null ? null : p.pageLive ? <Tag tone="ok">Live</Tag> : <Tag tone="warn">Hidden</Tag>;
  return (
    <div className="te-page" data-testid="teacher-details">
      <Bar title="Edit details" onBack={p.onBack} right={tag} />
      {p.wait ? <DetailsWait {...p.wait} /> : (
        <>
          {p.saved ? <p role="status" className="te-center"><Tag tone="ok">Saved</Tag></p> : null}
          <div className="te-meter"><Ring filled={p.measure.filled} total={p.measure.total} size={44}><span className="te-initials" aria-hidden="true" data-testid="initials">{initials(p.name)}</span></Ring><p className="te-line" data-testid="measure">{p.measure.line}</p></div>
          {p.pageLive === false ? <p className="te-lab" data-testid="hidden-line">{p.hiddenLine}</p> : null}
          {p.groups.map((rows) => <Menu key={rows[0].key} rows={rows} />)}
          {p.email ? <p className="te-line">Email: <span data-testid="account-email">{p.email}</span><br />The email you sign in with. It is never shown on your page.</p> : null}
        </>
      )}
    </div>
  );
}

/** The text in a list box: the page holds it when it asks to, so a save can clear it. */
function useTyped(held: string | undefined, tell?: (t: string) => void): [string, (t: string) => void] {
  const [own, setOwn] = useState('');
  return [held ?? own, (t) => { setOwn(t); tell?.(t); }];
}

const list = (v: Draft[string] | undefined): string[] => (Array.isArray(v) ? v : []);
const text = (v: Draft[string] | undefined): string => (typeof v === 'string' ? v : '');

/** A list you add to one at a time: typed text plus quick picks. */
function ListField({ f, value, onChange, held, onTyped }: { f: Field; value: string[]; onChange: (v: string[]) => void; held?: string; onTyped?: (t: string) => void }) {
  const [typed, setTyped] = useTyped(held, onTyped);
  const [why, setWhy] = useState('');
  const add = (raw: string) => {
    const t = raw.trim();
    if (!t) return;
    if (value.length >= LIST_MAX) return setWhy(`You have added the most this list holds (${LIST_MAX}). Remove one to add another.`);
    if (value.some((x) => x.toLowerCase() === t.toLowerCase())) return setWhy(`${t} is already in the list.`);
    if ([...t].length > ITEM_MAX) return setWhy(`Each item can be up to ${ITEM_MAX} characters.`);
    setWhy('');
    setTyped('');
    onChange([...value, t]);
  };
  return (
    <div>
      {value.length ? (
        <div className="th-chips" style={{ marginBottom: 10 }}>
          {value.map((x) => <span key={x} className="th-item">{x}<button type="button" aria-label={`Remove ${x}`} onClick={() => onChange(value.filter((y) => y !== x))}><X size={16} aria-hidden="true" /></button></span>)}
        </div>
      ) : null}
      {f.picks ? <div className="th-chips" style={{ marginBottom: 16 }}>{f.picks.filter((x) => !value.includes(x)).map((x) => <button key={x} type="button" className="th-chip" onClick={() => add(x)}><Plus size={16} aria-hidden="true" />{x}</button>)}</div> : null}
      <label className="te-label" htmlFor={`f-${f.key}`}>{f.label}</label>
      <div className="th-addrow">
        <input id={`f-${f.key}`} className="th-input" placeholder="Add your own" value={typed} onChange={(e) => setTyped(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(typed); } }} data-testid={`in-${f.key}`} />
        <button type="button" className="th-add" disabled={!typed.trim()} onClick={() => add(typed)}>Add</button>
      </div>
      {why ? <p className="th-err" role="alert">{why}</p> : null}
    </div>
  );
}

/** The style ticks: fixed groups, plus your own under Other dances. */
function StyleTicks({ value, onChange, fromDancer, label, held, onTyped }: { value: string[]; onChange: (v: string[]) => void; fromDancer: boolean; label: string; held?: string; onTyped?: (t: string) => void }) {
  const [typed, setTyped] = useTyped(held, onTyped);
  const [why, setWhy] = useState('');
  const full = value.length >= LIST_MAX;
  const toggle = (s: string) => { setWhy(''); onChange(value.includes(s) ? value.filter((x) => x !== s) : [...value, s]); };
  const addOwn = () => {
    const t = typed.trim();
    if (!t) return;
    if (full) return setWhy(`You have ticked the most this list holds (${LIST_MAX}).`);
    if (value.some((x) => x.toLowerCase() === t.toLowerCase())) return setWhy(`${t} is already ticked.`);
    if ([...t].length > ITEM_MAX) return setWhy(`Each item can be up to ${ITEM_MAX} characters.`);
    setTyped('');
    setWhy('');
    onChange([...value, t]);
  };
  return (
    <div data-testid="styles" role="group" aria-label={label}>
      {fromDancer ? <p className="th-fromprofile">Ticked from your dancer profile. Untick any you do not teach, then save.</p> : null}
      <p className="th-help" style={{ marginTop: 0 }} data-testid="styles-count">{value.length === 0 ? 'Tick everything you teach.' : `${value.length} ticked. Tap one again to untick it.`}</p>
      {styleGroups(value).map((g) => (
        <div key={g.name} className="th-group">
          <p className="th-group-name">{g.name}</p>
          <div className="th-chips">
            {g.options.map((s) => {
              const on = value.includes(s);
              return <button key={s} type="button" className="th-chip" aria-pressed={on} disabled={!on && full} onClick={() => toggle(s)}>{on ? <Check size={16} aria-hidden="true" /> : null}{ALSO_CALLED[s] ? `${s} (${ALSO_CALLED[s]})` : s}</button>;
            })}
          </div>
        </div>
      ))}
      {full ? <p className="th-help">You have ticked the most this list holds ({LIST_MAX}).</p> : null}
      <div className="th-group">
        <p className="th-group-name">Add your own style</p>
        <div className="th-addrow">
          <input className="th-input" placeholder="Type a style name" value={typed} onChange={(e) => setTyped(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addOwn(); } }} aria-label="Add your own style" data-testid="own-style" />
          <button type="button" className="th-add" disabled={!typed.trim()} onClick={addOwn}>Add</button>
        </div>
        <p className="th-help">Not on the list? It is added under Other dances.</p>
        {why ? <p className="th-err" role="alert">{why}</p> : null}
      </div>
    </div>
  );
}

export interface DetailControlProps {
  f: Field;
  title: string;
  value: Draft[string] | undefined;
  onChange: (v: Draft[string]) => void;
  /** Styles were ticked from the dancer profile and are not saved yet. */
  fromDancer: boolean;
  /** Text typed in a list box and not added yet: Save counts it as added. */
  typed: string;
  onTyped: (t: string) => void;
  error?: string;
  help?: string;
  /** DJ name only: the name people see now. */
  seenAs?: string;
  /** Several details on one screen: each says its own name. */
  named?: boolean;
}

/** The control of one detail, its help and its own error. */
export function DetailControl({ f, title, value, onChange, fromDancer, typed, onTyped, error, help, seenAs, named }: DetailControlProps) {
  const bad = !!error;
  const label = named ? f.label : title;
  const helpLine = help ? <p className="te-line">{help}</p> : null;
  const control = () => {
    switch (f.kind) {
      case 'styles':
        return <StyleTicks value={list(value)} onChange={onChange} fromDancer={fromDancer} label={title} held={typed} onTyped={onTyped} />;
      case 'list':
        return <ListField f={f} value={list(value)} onChange={onChange} held={typed} onTyped={onTyped} />;
      case 'years': {
        const n = Number(text(value) || 0);
        const step = (by: number) => onChange(String(Math.max(0, Math.min(80, (Number.isFinite(n) ? n : 0) + by))));
        return (
          <div className="te-one">
            <input className="th-input te-when" inputMode="numeric" placeholder="0" value={text(value)} onChange={(e) => onChange(e.target.value)} aria-label={title} aria-invalid={bad} data-testid={`in-${f.key}`} />
            <p className="te-line">years</p>
            <div className="th-chips" style={{ justifyContent: 'center' }}>
              <button type="button" className="th-chip" disabled={text(value) === '' || n <= 0} onClick={() => step(-1)}>One year fewer</button>
              <button type="button" className="th-chip" disabled={n >= 80} onClick={() => step(1)}>One year more</button>
            </div>
          </div>
        );
      }
      case 'lessons':
      case 'yesno':
        return <Chips label={label} options={['Yes', 'No']} picked={value === true ? ['Yes'] : value === false ? ['No'] : []} onPick={(v) => onChange((v === 'Yes') === value ? null : v === 'Yes')} />;
      case 'longtext':
        return <textarea id={`f-${f.key}`} className="th-input" value={text(value)} onChange={(e) => onChange(e.target.value)} aria-invalid={bad} data-testid={`in-${f.key}`} />;
      default:
        return f.picks
          ? <Chips label={label} options={f.picks} picked={[text(value)]} onPick={(v) => onChange(text(value) === v ? '' : v)} />
          : <input id={`f-${f.key}`} className="th-input" inputMode={f.kind === 'whatsapp' ? 'tel' : undefined} placeholder={f.kind === 'whatsapp' ? '07\u2026' : f.placeholder} value={text(value)} onChange={(e) => onChange(e.target.value)} aria-invalid={bad} data-testid={`in-${f.key}`} />;
    }
  };
  const boxed = f.kind === 'longtext' || f.kind === 'whatsapp' || (f.kind === 'text' && !f.picks);
  return (
    <div className="th-field" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      {boxed ? <label className="te-label" style={{ marginBottom: 0 }} htmlFor={`f-${f.key}`}>{label}</label> : named ? <p className="te-label" style={{ marginBottom: 0 }}>{label}</p> : null}
      {f.needed === 'live' && !isFilled(value) ? <p className="te-line" data-testid={`needed-${f.key}`}>{NEEDED_WORDS.live}</p> : null}
      {f.kind === 'yesno' ? helpLine : null}
      {control()}
      {f.kind === 'longtext' && f.max ? <p className="te-line">{help ? `${help} ` : ''}{[...text(value)].length} of {f.max}.</p> : f.kind === 'yesno' ? null : helpLine}
      {seenAs ? <p className="te-line" data-testid="dancers-see">Dancers see <b>{seenAs}</b>. On every line-up where you DJ. Leave it empty to use your own name.</p> : null}
      {error ? <p className="te-err" role="alert" id={`err-${f.key}`} data-testid={`err-${f.key}`}>{error}</p> : null}
    </div>
  );
}
