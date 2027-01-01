// Show-only sign-up screens. Real data is read elsewhere and passed in.
import type { ReactNode } from 'react';
import { Badge, Btn, Chip, Face, Frame, Who, type Card } from './parts';

export type Step = { card: Card; count?: string; onBack?: () => void; onNext: () => void; why: string; error?: boolean };
export type Option = { id: string; name: string };

const Question = ({ step, slot, full, title, sub, children }: { step: Step; slot: string; full?: boolean; title: string; sub: ReactNode; children: ReactNode }) => (
  <Frame onBack={step.onBack} count={step.count} error={step.error} foot={<><Btn off={!!step.why} onClick={step.onNext}>{step.error ? 'Try again' : 'Continue'}</Btn><p className="reason">{step.why}</p></>}>
    <Badge card={step.card} slot={slot} full={full} />
    <h1>{title}</h1>
    <p className="sub">{sub}</p>
    {children}
  </Frame>
);

const Box = ({ value, onChange, placeholder, tel, area }: { value: string; onChange: (v: string) => void; placeholder: string; tel?: boolean; area?: boolean }) =>
  area ? (
    <textarea rows={3} className="box" placeholder={placeholder} value={value} onChange={(e) => onChange(e.target.value)} />
  ) : (
    <input className="box" placeholder={placeholder} autoComplete="off" inputMode={tel ? 'tel' : undefined} value={value} onChange={(e) => onChange(e.target.value)} />
  );

export const NameScreen = ({ step, name, onName }: { step: Step; name: string; onName: (v: string) => void }) => (
  <Question step={step} slot="+ your first name" title="What do we call you?" sub="Your first name is enough.">
    <Box placeholder="First name" value={name} onChange={onName} />
    <p className="hint">The name people call you. At least 3 letters.</p>
  </Question>
);

export const CityScreen = ({ step, query, onQuery, matches, picked, onPick, onMessage }: { step: Step; query: string; onQuery: (v: string) => void; matches: string[]; picked: string; onPick: (v: string) => void; onMessage: () => void }) => (
  <Question step={step} slot={picked || '+ your city'} full={!!picked} title="Where do you dance?" sub="Search hundreds of cities, or tap one below.">
    <Box placeholder="Type your city" value={query} onChange={onQuery} />
    {matches.length ? (
      <>
        <p className="lbl">{query.trim() ? <>Cities matching &ldquo;{query.trim()}&rdquo;</> : 'Big cities. Search above for more.'}</p>
        <div className="rows">{matches.map((c) => <Chip key={c} on={picked === c} onClick={() => onPick(c)}>{c}</Chip>)}</div>
      </>
    ) : (
      <>
        <p className="hint">No match. Message us and we add your city. Or search for the nearest city for now. You can change it later.</p>
        <Btn cls="line" onClick={onMessage}>Message us on WhatsApp</Btn>
      </>
    )}
  </Question>
);

export const LeadScreen = ({ step, picked, onPick }: { step: Step; picked: string; onPick: (v: string) => void }) => (
  <Question step={step} slot={picked || '+ lead or follow'} full={!!picked} title="Lead, follow, or both?" sub="Helps partners find you.">
    <div className="chips">{['Leader', 'Follower', 'Both'].map((r) => <Chip key={r} on={picked === r} onClick={() => onPick(r)}>{r}</Chip>)}</div>
  </Question>
);

/** A long list with a search box: countries (with flags) and nothing else on the way in. */
const Picker = ({ options, picked, onPick, mark }: { options: readonly Option[]; picked: (id: string) => boolean; onPick: (id: string) => void; mark?: (o: Option) => ReactNode }) =>
  options.length ? (
    <div className="rows">{options.map((o) => <Chip key={o.id} on={picked(o.id)} onClick={() => onPick(o.id)}>{mark?.(o)}{o.name}</Chip>)}</div>
  ) : (
    <p className="hint">Nothing found.</p>
  );

export const CountryScreen = ({ step, query, onQuery, options, picked, pickedName, onPick, mark }: { step: Step; query: string; onQuery: (v: string) => void; options: readonly Option[]; picked: string; pickedName: string; onPick: (id: string) => void; mark: (o: Option) => ReactNode }) => (
  <Question step={step} slot={pickedName || '+ your roots'} full={!!pickedName} title="Where are your roots?" sub="Pick one country. Type to search.">
    <Box placeholder="Search countries" value={query} onChange={onQuery} />
    <Picker options={options} picked={(id) => id === picked} onPick={onPick} mark={mark} />
  </Question>
);

export const YearScreen = ({ step, picked, now, onPick }: { step: Step; picked: string; now: number; onPick: (v: string) => void }) => {
  const label = picked === 'none' ? 'Not dancing yet' : picked ? `Dancing since ${picked}` : '';
  const recent = Array.from({ length: 11 }, (_, n) => ({ id: String(now - n), name: n === 0 ? 'Less than a year' : n === 1 ? '1 year ago' : `${n} years ago` }));
  return (
    <Question step={step} slot={label || '+ how long'} full={!!label} title="How long have you danced?" sub="Required. We store the year you started.">
      <div className="rows">
        <Chip on={picked === 'none'} onClick={() => onPick('none')}>I don&rsquo;t dance yet</Chip>
        {recent.map((o) => <Chip key={o.id} on={picked === o.id} onClick={() => onPick(o.id)}>{o.name}</Chip>)}
      </div>
      <select className="box" style={{ margin: '10px 0 0' }} value={picked} onChange={(e) => onPick(e.target.value)}>
        <option value="">Longer ago? Pick a year</option>
        {Array.from({ length: now - 10 - 1950 }, (_, i) => String(now - 11 - i)).map((y) => <option key={y}>{y}</option>)}
      </select>
    </Question>
  );
};

export const PartnerScreen = ({ step, picked, onPick }: { step: Step; picked: string; onPick: (v: string) => void }) => {
  const label = picked === 'yes' ? 'Looking for a partner' : picked === 'no' ? 'Social dancing' : '';
  return (
    <Question step={step} slot={label || '+ a partner?'} full={!!label} title="Looking for a dance partner?" sub="Say yes and we show you to dancers who want a partner.">
      <div className="rows">
        <Chip on={picked === 'yes'} onClick={() => onPick('yes')}>Yes, I am</Chip>
        <Chip on={picked === 'no'} onClick={() => onPick('no')}>No, just social dancing</Chip>
      </div>
    </Question>
  );
};

export type Ideal = { kinds: string[]; role: string; years: string; line: string };
export const IdealScreen = ({ step, value, onChange, onSkip, problem }: { step: Step; value: Ideal; onChange: (v: Ideal) => void; onSkip: () => void; problem: string }) => {
  const group = (label: string, options: string[], on: (o: string) => boolean, tap: (o: string) => void) => (
    <><p className="lbl">{label}</p><div className="chips">{options.map((o) => <Chip key={o} on={on(o)} onClick={() => tap(o)}>{o}</Chip>)}</div></>
  );
  return (
    <Frame onBack={step.onBack} count={step.count} error={step.error} foot={<>{problem ? <p className="err">{problem}</p> : null}<div className="two"><Btn cls="line" onClick={onSkip}>Skip for now</Btn><Btn onClick={step.onNext}>{step.error ? 'Try again' : 'Continue'}</Btn></div></>}>
      <Badge card={step.card} slot="Looking for a partner" full />
      <h1>Your ideal partner</h1>
      <p className="sub">This shows on your page. Answer what you like.</p>
      {group('What for? Tick all that fit.', ['Social dancing', 'Classes', 'Performance', 'Competition'], (o) => value.kinds.includes(o), (o) => onChange({ ...value, kinds: value.kinds.includes(o) ? value.kinds.filter((k) => k !== o) : [...value.kinds, o] }))}
      {group('Their role', ['Leader', 'Follower', 'Either'], (o) => value.role === o, (o) => onChange({ ...value, role: value.role === o ? '' : o }))}
      {group('How long they have danced', ['0-2 years', '2-5 years', '5+ years', 'Any'], (o) => value.years === o, (o) => onChange({ ...value, years: value.years === o ? '' : o }))}
      <p className="lbl">A line to possible partners</p>
      <Box placeholder="For example, I practise on Tuesdays" value={value.line} onChange={(line) => onChange({ ...value, line })} />
    </Frame>
  );
};

export const WhatsAppScreen = ({ step, value, onChange, shown, onShown }: { step: Step; value: string; onChange: (v: string) => void; shown: boolean; onShown: () => void }) => (
  <Question step={step} slot="+ your WhatsApp" title="What is your WhatsApp?" sub="So students and partners can reach you.">
    <Box placeholder="+44 7700 900123" tel value={value} onChange={onChange} />
    <div className="chips"><Chip on={shown} onClick={onShown}>Show my WhatsApp on my page: {shown ? 'On' : 'Off'}</Chip></div>
  </Question>
);

export type PhotoState = 'none' | 'busy' | 'ok' | 'failed' | 'move';
export const PhotoScreen = ({ step, state, tries, had, onUpload, onAsIs, onKeepOld, onMove, onMoved }: { step: Step; state: PhotoState; tries: number; had: boolean; onUpload: () => void; onAsIs: () => void; onKeepOld: () => void; onMove: () => void; onMoved: () => void }) => {
  if (state === 'move') {
    return (
      <Frame onBack={step.onBack} count={step.count} foot={<Btn onClick={onMoved}>Use this photo</Btn>}>
        <h1 style={{ marginTop: 46 }}>Move the photo</h1>
        <p className="sub">Drag to position, pinch or use the slider to zoom. Keep your head and shoulders inside the outline.</p>
        <div className="frame">{step.card.photo ? <img src={step.card.photo} alt="" style={{ width: '100%', height: '100%', objectFit: 'contain' }} /> : null}</div>
        <input type="range" min="0" max="100" defaultValue="0" aria-label="Zoom" />
      </Frame>
    );
  }
  const title = state === 'failed' ? 'That did not work' : state === 'ok' ? 'Your photo' : 'Show us your face';
  const sub = state === 'failed' ? 'We could not remove the background. Try again, or choose another photo.' : state === 'ok' ? 'This is how people will see you.' : 'A photo is required. Partners and organisers need to know who you are.';
  const foot =
    state === 'busy' ? null : state === 'ok' ? (
      <>
        <Btn onClick={step.onNext}>{step.error ? 'Try again' : 'Use this photo'}</Btn>
        <div className="links"><Btn cls="line" onClick={onMove}>Move the photo</Btn><Btn cls="line" onClick={onUpload}>Choose another photo</Btn></div>
      </>
    ) : state === 'failed' ? (
      <>
        <Btn onClick={onUpload}>Try again</Btn>
        <div className="links"><Btn cls="line" onClick={onUpload}>Choose another photo</Btn></div>
        {tries > 1 ? <button type="button" className="link" onClick={onAsIs}>Use my photo as it is</button> : null}
        {had ? <><p className="reason">Your old photo is still up.</p><button type="button" className="link" onClick={onKeepOld}>Keep my old photo</button></> : null}
      </>
    ) : (
      <><Btn onClick={onUpload}>Upload photo</Btn><p className="reason">Add a photo to continue.</p></>
    );
  return (
    <Frame onBack={step.onBack} count={step.count} error={step.error} foot={foot}>
      <div className="strap" /><div className="clip" />
      <div className="badge pbadge"><Face card={state === 'ok' ? step.card : { ...step.card, photo: undefined }} empty={state !== 'ok'} /><Who card={step.card} /></div>
      {state === 'busy' ? <p className="wait">Removing the background&hellip;</p> : <><h1>{title}</h1><p className="sub">{sub}</p></>}
    </Frame>
  );
};

const CONFETTI = ['#e23a24', '#151311', '#f2a900', '#2a7de1'];
export const YoureInScreen = ({ card, fromEvent, onMore, onLeave, onOrganiser }: { card: Card; fromEvent: boolean; onMore: () => void; onLeave: () => void; onOrganiser: () => void }) => (
  <>
    <div className="in">
      <div className="confetti" aria-hidden="true">
        {Array.from({ length: 60 }, (_, n) => <i key={n} style={{ left: `${(n * 37) % 100}%`, background: CONFETTI[n % 4], animationDuration: `${1.6 + (n % 7) * 0.22}s`, animationDelay: `${(n % 11) * 0.09}s` }} />)}
      </div>
      <div className="strap" /><div className="clip" />
      <div className="badge"><Face card={card} /><Who card={card} /><span className="tag">Your dancer profile</span></div>
      <h1>You&rsquo;re in! &#127881;</h1>
      <p className="sub">Welcome to the Bachata Community.</p>
    </div>
    <div className="foot">
      <Btn onClick={onMore}>Add more</Btn>
      <p className="reason">Add more is optional. Skip any time.</p>
      <button type="button" className="link quiet" onClick={onLeave}>Not now, {fromEvent ? 'back to the event' : 'go to Home'}</button>
      <button type="button" className="link" onClick={onOrganiser}>Do you teach, DJ or run events?</button>
    </div>
  </>
);

export type Extra = { k: string; title: string; sub: string; ph?: string; kind: 'text' | 'area' | 'tel' | 'chips' | 'search' | 'adds'; slot: string };
export const ExtraScreen = ({ extra, card, count, text, onText, options, picked, onPick, query, onQuery, added, onAdd, onRemove, problem, error, onBack, onSkip, onNext }: {
  extra: Extra; card: Card; count: string; text: string; onText: (v: string) => void; options: readonly Option[]; picked: string[]; onPick: (id: string) => void;
  query: string; onQuery: (v: string) => void; added: string[]; onAdd: () => void; onRemove: (v: string) => void; problem: string; error?: boolean;
  onBack: () => void; onSkip: () => void; onNext: () => void;
}) => {
  const listed = extra.kind === 'chips' || extra.kind === 'search';
  const full = listed ? picked.map((id) => options.find((o) => o.id === id)?.name ?? id).join(' \u00b7 ') : extra.kind === 'adds' ? added.join(' \u00b7 ') : text;
  const has = listed ? picked.length > 0 : extra.kind === 'adds' ? added.length > 0 || !!text.trim() : !!text.trim();
  return (
    <Frame onBack={onBack} count={count} error={error} foot={<>{problem ? <p className="err">{problem}</p> : null}<div className="two"><Btn cls="line" onClick={onSkip}>Skip</Btn><Btn off={!has} onClick={onNext}>{error ? 'Try again' : 'Next'}</Btn></div></>}>
      <Badge card={card} slot={full || `+ ${extra.slot}`} full={!!full} />
      <h1>{extra.title}</h1>
      <p className="sub">{extra.sub} You can skip this.</p>
      {extra.kind === 'search' ? <><Box placeholder="Search languages" value={query} onChange={onQuery} /><Picker options={options} picked={(id) => picked.includes(id)} onPick={onPick} /></> : null}
      {extra.kind === 'chips' ? <div className="chips">{options.map((o) => <Chip key={o.id} on={picked.includes(o.id)} onClick={() => onPick(o.id)}>{o.name}</Chip>)}</div> : null}
      {extra.kind === 'adds' ? (
        <>
          <Box placeholder={extra.ph ?? ''} value={text} onChange={onText} />
          <Btn cls="line" onClick={onAdd}>+ Add</Btn>
          <div className="chips" style={{ marginTop: 10 }}>{added.map((a) => <button type="button" key={a} className="chip on" onClick={() => onRemove(a)}>{a} &#10005;</button>)}</div>
        </>
      ) : null}
      {extra.kind === 'text' || extra.kind === 'area' || extra.kind === 'tel' ? <Box placeholder={extra.ph ?? ''} area={extra.kind === 'area'} tel={extra.kind === 'tel'} value={text} onChange={onText} /> : null}
    </Frame>
  );
};

/** The one-message screens: welcome back, photo asks, out of tries, load failure. */
export const Message = ({ title, sub, card, main, onMain, quiet, onQuiet }: { title: string; sub: string; card?: Card; main: string; onMain: () => void; quiet?: string; onQuiet?: () => void }) => (
  <>
    {card ? <Badge card={card} /> : null}
    <h1 style={card ? undefined : { marginTop: 58 }}>{title}</h1>
    <p className="sub">{sub}</p>
    <div className="foot">
      <Btn onClick={onMain}>{main}</Btn>
      {quiet ? <button type="button" className="link quiet" onClick={onQuiet}>{quiet}</button> : null}
    </div>
  </>
);
