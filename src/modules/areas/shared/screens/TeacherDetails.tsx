// Teacher details (/account/t/details) and DJ details: shows only what it is given.
// One job: fill in what people see. One orange button: Save. One form for the role
// details and the public page (D3); the fields and their order come in as `sections`.
import { useState, type ReactNode } from 'react';
import { Camera, Check, ChevronLeft, ChevronRight, Minus, Plus, X } from 'lucide-react';
import { Face, Go, Quiet, Ring, Skeleton, StateCard, Tag, BLOCKED } from '../look/parts';
import { ITEM_MAX, LIST_MAX, NEEDED_WORDS, WORDS, isFilled, type Draft, type Field, type Role as TeachRole, type Section } from '../look/words';
import { ALSO_CALLED, styleGroups } from '../teachingStyles';

export interface TeacherDetailsProps {
  role: TeachRole;
  state: 'ready' | 'loading' | 'error' | 'signedOut' | 'noProfile';
  /** "Teacher", or "Back" when the person came from another screen. */
  back: string;
  name: string;
  photo?: string;
  sections: Section[];
  draft: Draft;
  measure: { filled: number; total: number; line: string; next: string | null; pageLive: boolean | null };
  dirty: boolean;
  saving: boolean;
  /** Set when the last save failed: every field keeps what was typed. */
  saveError: string | null;
  errors: Record<string, string>;
  shake: boolean;
  /** Styles were ticked from the dancer profile and are not saved yet. */
  fromDancer: boolean;
  /** The number found on the account, offered once as the WhatsApp for students. */
  foundNumber: string | null;
  /** Lines for the private lessons row; null = said no; [] = not added yet. */
  lessons: string[] | null;
  uploading: boolean;
  onChange: (key: string, value: Draft[string]) => void;
  onSave: () => void;
  onBack: () => void;
  onPhoto: () => void;
  onLessons: () => void;
  onRetry: () => void;
  onSignIn: () => void;
  onFinishDancer: () => void;
  // ---- Added for the real app ----
  /** The live control for a detail (city list, photo uploader, account email) in place of the drawn box. */
  slots?: Record<string, ReactNode>;
  /** Text typed in a list box and not added yet: Save counts it as added. */
  pending?: Record<string, string>;
  onPending?: (key: string, text: string) => void;
  /** The found number is already on the public page. */
  foundPublic?: boolean;
  /** The photo is being moved or zoomed: nothing is uploading yet. */
  choosingPhoto?: boolean;
  /** The way on from a failed save (Sign in, Message us), under its message. */
  saveHelp?: ReactNode;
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
      <div className="th-addrow">
        <input className="th-input" value={typed} onChange={(e) => setTyped(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(typed); } }} aria-label={f.label} data-testid={`in-${f.key}`} />
        <button type="button" className="th-add" disabled={!typed.trim()} onClick={() => add(typed)}>Add</button>
      </div>
      {f.picks ? <div className="th-chips" style={{ marginTop: 10 }}>{f.picks.filter((x) => !value.includes(x)).map((x) => <button key={x} type="button" className="th-chip" onClick={() => add(x)}><Plus size={16} aria-hidden="true" />{x}</button>)}</div> : null}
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

export function TeacherDetails(p: TeacherDetailsProps) {
  const w = WORDS[p.role];
  const head = (
    <div className="th-col th-top">
      <button type="button" className="th-top-back" onClick={p.onBack} disabled={p.uploading} data-testid="back" aria-label={p.back === 'Back' ? 'Back' : `Back to ${p.back}`}><ChevronLeft size={24} aria-hidden="true" /></button>
      <div style={{ minWidth: 0, flex: 1 }}>
        <h1>{w.detailsTitle}</h1>
        {p.state === 'ready' ? <p className="th-row-sub" data-testid="measure">{p.measure.line}{p.measure.pageLive === null ? null : <> &middot; {p.measure.pageLive ? 'page live' : 'page hidden'}</>}</p> : null}
      </div>
      {p.state === 'ready' ? <Ring filled={p.measure.filled} total={p.measure.total} size={40} /> : null}
    </div>
  );
  const wrap = (body: JSX.Element) => <div data-testid="teacher-details">{head}<div className="th-col th-body" style={{ paddingTop: 8, paddingBottom: 0, gap: 16 }}>{body}</div></div>;

  if (p.state === 'signedOut') return wrap(<><StateCard {...BLOCKED.signedOut} onAction={p.onSignIn} testid="blocked" /><div /></>);
  if (p.state === 'noProfile') return wrap(<><StateCard {...BLOCKED.noProfile} onAction={p.onFinishDancer} testid="blocked" /><div /></>);
  if (p.state === 'loading') return wrap(<><Skeleton rows={4} label={`Loading your ${p.role === 'dj' ? 'DJ' : 'Teacher'} details`} /><div /></>);
  if (p.state === 'error') return wrap(<><StateCard title="Your details did not load" line="Check your connection, then try again." action="Try again" onAction={p.onRetry} testid="error" /><div /></>);

  const d = p.draft;
  const set = (k: string) => (v: Draft[string]) => p.onChange(k, v);
  const shownName = p.role === 'dj' && text(d.dj_name).trim() ? text(d.dj_name).trim() : p.name;

  const typedIn = (k: string) => ({ held: p.pending ? p.pending[k] ?? '' : undefined, onTyped: (t: string) => p.onPending?.(k, t) });

  const control = (f: Field) => {
    if (p.slots?.[f.key]) return p.slots[f.key];
    const bad = !!p.errors[f.key];
    switch (f.kind) {
      case 'photo':
        return (
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            {isFilled(d.photo) ? <Face photo={p.photo} name={p.name} /> : <span className="th-face" style={{ background: 'var(--soft)', color: 'var(--mut)', border: '1.5px dashed var(--edge, #cfcbc6)' }}><Camera size={22} aria-hidden="true" /></span>}
            <button type="button" className="th-add" style={{ height: 48 }} onClick={p.onPhoto} disabled={p.uploading} data-testid="photo">{p.uploading ? 'Uploading\u2026' : isFilled(d.photo) ? 'Change photo' : 'Add a photo'}</button>
          </div>
        );
      case 'styles':
        return <StyleTicks value={list(d[f.key])} onChange={set(f.key)} fromDancer={p.fromDancer} label={f.label} {...typedIn(f.key)} />;
      case 'list':
        return <ListField f={f} value={list(d[f.key])} onChange={set(f.key)} {...typedIn(f.key)} />;
      case 'years': {
        const n = Number(text(d[f.key]) || 0);
        const step = (by: number) => set(f.key)(String(Math.max(0, Math.min(80, (Number.isFinite(n) ? n : 0) + by))));
        return (
          <div className="th-stepper">
            <button type="button" className="th-step" aria-label="One year fewer" onClick={() => step(-1)}><Minus size={20} aria-hidden="true" /></button>
            <input className="th-input" inputMode="numeric" value={text(d[f.key])} onChange={(e) => set(f.key)(e.target.value)} aria-label={f.label} aria-invalid={bad} data-testid={`in-${f.key}`} />
            <button type="button" className="th-step" aria-label="One year more" onClick={() => step(1)}><Plus size={20} aria-hidden="true" /></button>
          </div>
        );
      }
      case 'yesno':
        return (
          <div className="th-chips">
            {([['Yes', true], ['No', false]] as const).map(([label, v]) => <button key={label} type="button" className="th-chip" aria-pressed={d[f.key] === v} onClick={() => set(f.key)(d[f.key] === v ? null : v)}>{label}</button>)}
          </div>
        );
      case 'longtext':
        return (
          <>
            <textarea className="th-input" value={text(d[f.key])} onChange={(e) => set(f.key)(e.target.value)} aria-label={f.label} aria-invalid={bad} data-testid={`in-${f.key}`} />
            {f.max ? <p className="th-help" style={{ textAlign: 'right' }}>{[...text(d[f.key])].length} of {f.max}</p> : null}
          </>
        );
      case 'whatsapp': {
        const choice = text(d.whatsapp_choice) || 'ask';
        if (p.foundNumber && choice === 'ask') {
          return (
            <div data-testid="wa-ask">
              <p style={{ fontSize: 15 }}>{p.foundPublic ? 'This number is on your public page now.' : <>We found this number on your account. Is it your WhatsApp for {w.people}?</>}</p>
              <p style={{ fontSize: 18, fontWeight: 700, margin: '6px 0 10px' }}>{p.foundNumber}</p>
              <div className="th-chips">
                {p.foundPublic ? null : <button type="button" className="th-chip" onClick={() => { p.onChange('whatsapp', p.foundNumber); p.onChange('whatsapp_choice', 'use'); }}>Yes, use it</button>}
                <button type="button" className="th-chip" onClick={() => { p.onChange('whatsapp', ''); p.onChange('whatsapp_choice', 'hide'); }}>Hide it</button>
                <button type="button" className="th-chip" onClick={() => { p.onChange('whatsapp', ''); p.onChange('whatsapp_choice', 'other'); }}>Use a different one</button>
              </div>
            </div>
          );
        }
        if (choice === 'hide') return <div className="th-inline-err"><span>{p.foundPublic === false ? 'Your number stays hidden.' : 'Your number will be hidden when you save.'}</span><Quiet onClick={() => p.onChange('whatsapp_choice', 'ask')}>Change</Quiet></div>;
        return (
          <>
            <input className="th-input" inputMode="tel" placeholder={'07\u2026'} value={text(d.whatsapp)} onChange={(e) => { set('whatsapp')(e.target.value); if (choice === 'use') p.onChange('whatsapp_choice', 'other'); }} aria-label="WhatsApp" aria-invalid={bad} data-testid="in-whatsapp" />
            {choice === 'use' ? <p className="th-help">This number will show on your page when you save.</p> : null}
            {choice !== 'use' && text(d.whatsapp).trim() ? (
              <div style={{ marginTop: 10 }} role="group" aria-label="Show this number on your page?" data-testid="wa-public">
                <p style={{ fontSize: 15, marginBottom: 8 }}>Show this number on your page?</p>
                <div className="th-chips">
                  {([['Yes', true], ['No', false]] as const).map(([label, v]) => <button key={label} type="button" className="th-chip" aria-pressed={(d.whatsapp_public === true) === v} onClick={() => p.onChange('whatsapp_public', v)}>{label}</button>)}
                </div>
              </div>
            ) : null}
            {p.foundNumber && choice !== 'ask' ? <div className="th-inline-err"><span>{p.foundPublic && !text(d.whatsapp).trim() ? 'Your old number will be hidden when you save.' : ''}</span><Quiet onClick={() => { p.onChange('whatsapp', ''); p.onChange('whatsapp_choice', 'ask'); }}>Keep the old number</Quiet></div> : null}
          </>
        );
      }
      case 'lessons':
        return (
          <button type="button" className="th-linkrow" onClick={p.onLessons} data-testid="lessons">
            <span style={{ flex: 1, minWidth: 0 }}>
              <span style={{ display: 'block', fontSize: 16, fontWeight: 700 }}>{p.lessons === null ? 'Private lessons' : p.lessons.length ? 'Change your private lessons' : 'Add private lessons'}</span>
              <span style={{ display: 'block', fontSize: 14, color: 'var(--mut)' }}>{p.lessons === null ? 'You said you do not give private lessons.' : p.lessons.length ? p.lessons.join(' \u00b7 ') : 'Not added yet. Students can ask you from your page.'}</span>
            </span>
            <ChevronRight size={20} aria-hidden="true" />
          </button>
        );
      default:
        return (
          <>
            <input className="th-input" placeholder={f.placeholder} value={text(d[f.key])} onChange={(e) => set(f.key)(e.target.value)} aria-label={f.label} aria-invalid={bad} data-testid={`in-${f.key}`} />
            {f.picks ? <div className="th-chips" style={{ marginTop: 10 }}>{f.picks.map((x) => <button key={x} type="button" className="th-chip" aria-pressed={text(d[f.key]) === x} onClick={() => set(f.key)(text(d[f.key]) === x ? '' : x)}>{x}</button>)}</div> : null}
            {f.key === 'dj_name' && shownName ? <p className="th-help" data-testid="dancers-see">Dancers see <b>{shownName}</b>. On every line-up where you DJ. Leave it empty to use your own name.</p> : null}
          </>
        );
    }
  };

  return wrap(
    <>
      {p.sections.map((s, i) => {
        const counted = s.fields.filter((f) => !f.uncounted);
        const done = counted.length > 0 && counted.every((f) => isFilled(d[f.key]));
        const need = s.fields.find((f) => f.needed)?.needed;
        const single = s.fields.length === 1 && s.fields[0].label === s.title;
        return (
          <section key={s.title} className="th-card" data-testid={`section-${i + 1}`}>
            <div className="th-sec-head">
              <h2>{s.title}</h2>
              {need ? <Tag tone={done ? 'ok' : 'warn'}>{done ? 'Added' : 'Needed'}</Tag> : null}
            </div>
            {s.fields.map((f) => (
              <div key={f.key} className="th-field">
                {single ? null : <span className="th-field-label">{f.label}{f.needed ? null : <em> (optional)</em>}</span>}
                {control(f)}
                {f.needed || f.help ? <p className="th-help">{[f.needed ? NEEDED_WORDS[f.needed] : '', f.help ?? ''].filter(Boolean).join(' ')}</p> : null}
                {p.errors[f.key] ? <p className="th-err" role="alert" id={`err-${f.key}`} data-testid={`err-${f.key}`}>{p.errors[f.key]}</p> : null}
              </div>
            ))}
          </section>
        );
      })}

      {/* The one button, always in reach */}
      <div className="th-savebar" data-testid="savebar">
        <div className="th-savebar-in">
          {p.saveError ? <p className="th-alert" role="alert" style={{ marginBottom: 10 }} data-testid="save-error">{p.saveError}{p.saveHelp ? <><br />{p.saveHelp}</> : null}</p> : null}
          <Go onClick={p.onSave} disabled={!p.dirty || p.saving || p.uploading} shake={p.shake} testid="save">{p.saving ? 'Saving\u2026' : w.save}</Go>
          {!p.dirty && !p.saving ? <p className="th-save-reason" data-testid="save-reason">Nothing changed yet</p> : null}
          {p.uploading ? <p className="th-save-reason">{p.choosingPhoto ? 'Finish choosing your photo first.' : 'Wait for your photo to finish uploading.'}</p> : null}
        </div>
      </div>
    </>,
  );
}
