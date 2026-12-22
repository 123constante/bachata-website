// Prototype only: the organiser front door. Real app parts: ObShell, EmailCodeProof, ConsentLine, VenueAddSheet,
// PublicClaimCard, NeedsYou. Everything else is made here from the p3 onboarding classes, on one shared frame (see INVENTORY.md).
import { useState, type ReactNode } from 'react';
import { ObShell } from '@/modules/organiser/p3/onboarding/ObShell';
import { EmailCodeProof } from '@/modules/organiser/shared/components/EmailCodeProof';
import { PublicClaimCard } from '@/modules/organiser/shared/components/PublicClaimCard';
import { VenueAddSheet } from '@/modules/organiser/shared/VenueAddSheet';
import { useVenueOptions } from '@/modules/organiser/shared/publicVenues';
import { ownershipFacts } from '@/modules/organiser/shared/ownership';
import { ConsentLine } from '@/components/auth/ConsentLine';
import { NeedsYou } from '@/modules/admin-organisers/NeedsYou';

export interface Answers { email: string; name: string; town: string; photo: boolean; event: string; date: string; starts: string; ends: string; venue: string; flyer: boolean; pay: string[]; link: string; price: string; who: string }
export interface P { go: (s: string, back?: boolean) => void; dir: 'fwd' | 'back'; bad: boolean; a: Answers; set: (p: Partial<Answers>) => void }

const plain = { box: 'cp-box', text: 'cp-text', label: 'cp-label', input: 'cp-input', main: 'cp-main', resend: 'cp-resend', bad: 'cp-bad' };

const Main = ({ to, onClick, children }: { to?: () => void; onClick?: () => void; children: ReactNode }) => <button type="button" className="p3-ob-btn" onClick={onClick ?? to}>{children}</button>;
const Line = ({ onClick, children }: { onClick?: () => void; children: ReactNode }) => <button type="button" className="p3-ob-btn p3-ob-btn-line" onClick={onClick}>{children}</button>;
const Lnk = ({ onClick, children }: { onClick?: () => void; children: ReactNode }) => <button type="button" className="p3-ob-lnk" style={{ alignSelf: 'center' }} onClick={onClick}>{children}</button>;
const T = ({ children }: { children: ReactNode }) => <h1 className="p3-ob-t" tabIndex={-1}>{children}</h1>;
const M = ({ children }: { children: ReactNode }) => <p className="p3-ob-m">{children}</p>;
const Err = ({ children }: { children: ReactNode }) => <p className="p3-ob-err" role="alert">{children}</p>;
const Field = ({ label, value, onChange, ...rest }: { label: string; value: string; onChange: (v: string) => void; type?: string; placeholder?: string; inputMode?: 'numeric' | 'url' }) => (
  <>
    <label className="d-lab">{label}</label>
    <input className="d-inp" aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} {...rest} />
  </>
);

// Every screen uses this one frame: back arrow top left, title, content, buttons pinned at the bottom.
function Frame({ p, id, n, back, foot, children }: { p: P; id: string; n?: number; back?: string; foot?: ReactNode; children: ReactNode }) {
  const onBack = () => { if (back) p.go(back, true); };
  return (
    <ObShell screen={`${id}${n ? '' : ' noprog'}${back ? '' : ' noback'}${foot ? '' : ' nofoot'}`} dir={p.dir} percent={Math.round(((n ?? 0) / 6) * 100)} backLabel="Back" onBack={onBack} onEscape={onBack} theme="light" foot={foot}>
      {children}
    </ObShell>
  );
}

function Venue({ p }: { p: P }) {
  const [q, setQ] = useState('');
  const [adding, setAdding] = useState(false);
  const [need, setNeed] = useState(false);
  const venues = useVenueOptions();
  const list = (venues.data ?? []).filter((v) => `${v.name} ${v.neighbourhood ?? ''}`.toLowerCase().includes(q.trim().toLowerCase()));
  const pick = (name: string) => { p.set({ venue: name }); setAdding(false); setNeed(false); };
  return (
    <Frame p={p} id="venue" n={4} back="event" foot={<Main onClick={() => (p.a.venue ? p.go('flyer') : setNeed(true))}>Next</Main>}>
      <T>Venue</T>
      <Field label="Find it by name or area" value={q} onChange={setQ} placeholder="Name or area" />
      {p.a.venue && !list.some((v) => v.name === p.a.venue) && <button type="button" className="d-pick" aria-pressed="true"><b>{p.a.venue}</b></button>}
      {list.map((v) => (
        <button key={v.id} type="button" className="d-pick" aria-pressed={p.a.venue === v.name} onClick={() => pick(v.name)}><b>{v.name}</b><small>{v.neighbourhood}, {v.city_name}</small></button>
      ))}
      {!!q && !list.length && <Err>No venue called {q}.</Err>}
      <button type="button" className="d-add" onClick={() => setAdding(true)}>+ Add a venue</button>
      {(need || p.bad) && !p.a.venue && <Err>Choose a venue to carry on.</Err>}
      {adding && <div className="p3-theme" data-theme="light"><VenueAddSheet look="match" initialQuery={q} onClose={() => setAdding(false)} onPickListed={(v) => pick(v.name)} onPickNew={(v) => pick(v.name)} onPickNearby={(v) => pick(v.name)} /></div>}
    </Frame>
  );
}

function Pay({ p }: { p: P }) {
  const { a, set } = p;
  const has = (k: string) => a.pay.includes(k);
  const toggle = (k: string) => set({ pay: has(k) ? a.pay.filter((x) => x !== k) : k === 'Free' ? ['Free'] : [...a.pay.filter((x) => x !== 'Free'), k] });
  return (
    <Frame p={p} id="pay" n={6} back="flyer" foot={<Main to={() => p.go('live')}>Make my page live</Main>}>
      <T>How do dancers pay?</T>
      <M>Pick every way that works. You can sell tickets here later.</M>
      <div className="d-chips">{['Pay at the door', 'Ticket link', 'Bank transfer', 'Cash', 'Free'].map((k) => <button key={k} type="button" aria-pressed={has(k)} onClick={() => toggle(k)}>{k}</button>)}</div>
      {has('Ticket link') && <Field label="Ticket link" value={a.link} onChange={(link) => set({ link })} placeholder="https://" inputMode="url" />}
      {!has('Free') && <Field label="Price" value={a.price} onChange={(price) => set({ price })} />}
      {p.bad && (
        <>
          <Err>Pick at least one.</Err>
          <Err>A ticket link must start with https://</Err>
          <Err>Another organiser page already has that name. Try another.</Err>
          <Lnk onClick={() => p.go('name', true)}>Change the name</Lnk>
          <Err>Something went wrong. Nothing was saved. Your answers are kept, tap again.</Err>
        </>
      )}
    </Frame>
  );
}

export function Screen({ id, p }: { id: string; p: P }) {
  const { a, set, go, bad } = p;
  const [noPhoto, setNoPhoto] = useState(false);
  switch (id) {
    case 'door':
      return (
        <Frame p={p} id={id} foot={<><Main to={() => go('email')}>Add your events</Main><Line onClick={() => go('wa')}>Message us on WhatsApp</Line><Lnk onClick={() => go('email')}>Already have a page? Sign in</Lnk></>}>
          <T>Put your dance events on Bachata Calendar</T>
          <M>Free to list. About 5 minutes. Have your logo or photo and your event flyer ready.</M>
        </Frame>
      );
    case 'wa':
      return <Frame p={p} id={id} back="door"><T>WhatsApp opens</T><M>You chat with us. We can set it all up and send you one link.</M></Frame>;
    case 'email':
    case 'sent':
      return (
        <Frame p={p} id={id} back={id === 'email' ? 'door' : undefined} foot={<Main to={() => go(id === 'email' ? 'code' : 'sentcode')}>Email me a code</Main>}>
          <T>{id === 'email' ? <>What&rsquo;s your email?</> : 'Your page is ready'}</T>
          <M>{id === 'email' ? 'We send you a code. No password.' : 'We set up Latin Nights for you.'}</M>
          <Field label="Your email" type="email" value={a.email} onChange={(email) => set({ email })} placeholder="you@example.com" />
        </Frame>
      );
    case 'code':
    case 'sentcode':
      return (
        <Frame p={p} id={id} back={id === 'code' ? 'email' : 'sent'}>
          <T>Check your email</T>
          <EmailCodeProof email={a.email || 'you@example.com'} createUser autoSend look={plain} onProven={() => go(id === 'code' ? 'name' : 'getpaid')} />
          {bad && id === 'sentcode' && <Err>Someone already looks after this page. Message us on WhatsApp.</Err>}
          <ConsentLine lead="Entering the code confirms you agree to our" />
        </Frame>
      );
    case 'name':
      return (
        <Frame p={p} id="name" n={1} back="code" foot={<Main to={() => go('photo')}>Next</Main>}>
          <T>Name your page</T>
          <M>The name dancers see on the calendar.</M>
          <Field label="Name" value={a.name} onChange={(name) => set({ name })} />
          {bad && <Err>Another organiser page already has that name. Try another.</Err>}
          <Field label="Town or city" value={a.town} onChange={(town) => set({ town })} />
          {!bad && ['Birmingham', 'Birkenhead'].filter((t) => t.toLowerCase().startsWith(a.town.toLowerCase())).map((t) => <button key={t} type="button" className="d-pick" aria-pressed={a.town === t} onClick={() => set({ town: t })}><b>{t}</b></button>)}
          {bad && <Err>No town called &ldquo;{a.town}&rdquo;. Message us on WhatsApp.</Err>}
        </Frame>
      );
    case 'match':
    case 'managed':
      return (
        <Frame p={p} id={id} back="name" foot={<><Main to={() => go(id === 'match' ? 'who' : 'waiting')}>{id === 'match' ? 'Yes, this is me' : 'Ask to join'}</Main><Line onClick={() => go('name', true)}>No, mine is different</Line></>}>
          <T>Is this you?</T>
          <M>{id === 'match' ? 'We already have a page with this name.' : 'Someone already manages this page. Ask to join and they can add you.'}</M>
          <div className="d-card"><b>Latin Nights</b><span className="d-mut">Birmingham</span></div>
          {bad && id === 'managed' && <Err>You already asked. We will email you when there is an answer.</Err>}
        </Frame>
      );
    case 'mine':
      return <Frame p={p} id={id} foot={<Main to={() => go('later')}>Go to my page</Main>}><div className="d-tick">&#10003;</div><T>This page is yours</T><M>Your email matches the one on Latin Nights, so there is nothing to check.</M></Frame>;
    case 'pubpage':
    case 'pubsigned': {
      const signedIn = id === 'pubsigned';
      const facts = ownershipFacts({ flagOn: true, signedIn, ownership: { is_managed: false, i_own_it: false, my_role: null, seat_kind: null }, hint: signedIn ? 'email_differs' : null });
      return (
        <Frame p={p} id={id}>
          <T>Latin Nights</T>
          <M>Birmingham &middot; public page, as a visitor sees it</M>
          <PublicClaimCard facts={facts} hint={signedIn ? 'email_differs' : null} organiser={{ id: 'o1', name: 'Latin Nights' }} user={signedIn ? { id: 'u1', email: 'you@example.com' } : null} mailboxProven returnTo="/organisers/latin-nights" onChanged={() => {}} />
        </Frame>
      );
    }
    case 'who':
      return (
        <Frame p={p} id={id} back="match" foot={<Main to={() => go('waiting')}>Send</Main>}>
          <T>Who are you?</T>
          <M>This page lists a different email, so we check first.</M>
          <Field label="A few words" value={a.who} onChange={(who) => set({ who })} placeholder="I run the Tuesday classes" />
          {bad && <Err>Add a few words about who you are (at least 3 characters).</Err>}
          <M>If your email is already on the page, you skip this and go straight in.</M>
        </Frame>
      );
    case 'waiting':
      return <Frame p={p} id={id} foot={<Line>Message us on WhatsApp</Line>}><div className="d-tick">&hellip;</div><T>We are checking</T><M>We will email you when it is yes or no. Nothing else to do.</M></Frame>;
    case 'photo':
      return (
        <Frame p={p} id="photo" n={2} back="name" foot={<><Line onClick={() => { set({ photo: true }); setNoPhoto(false); }}>{a.photo ? 'Change picture' : 'Choose a picture'}</Line><Main to={() => (a.photo ? go('event') : setNoPhoto(true))}>Next</Main></>}>
          <T>Your logo or photo</T>
          <M>Square works best.</M>
          <div className={`d-circle${a.photo ? ' full' : ''}`}>{a.photo ? 'LN' : '+ Add'}</div>
          {noPhoto && !a.photo && <Err>Add a logo to continue.</Err>}
          {bad && <><Err>That picture is too big. Choose one under 10 MB.</Err><Err>The photo did not upload. Check your connection and try again. Your other changes are kept.</Err></>}
        </Frame>
      );
    case 'event':
      return (
        <Frame p={p} id="event" n={3} back="photo" foot={<Main to={() => go('venue')}>Next</Main>}>
          <T>Your first event</T>
          <M>You can add more later.</M>
          <Field label="Event name" value={a.event} onChange={(event) => set({ event })} />
          {bad && <Err>Add a name.</Err>}
          <Field label="Date" value={a.date} onChange={(date) => set({ date })} />
          {bad && <Err>Pick a date that is today or later.</Err>}
          <div className="d-row">
            <div><Field label="Starts" value={a.starts} onChange={(starts) => set({ starts })} /></div>
            <div><Field label="Ends" value={a.ends} onChange={(ends) => set({ ends })} /></div>
          </div>
          {bad && <Err>Add a start and end time.</Err>}
        </Frame>
      );
    case 'venue':
      return <Venue p={p} />;
    case 'flyer':
      return (
        <Frame p={p} id="flyer" n={5} back="venue" foot={<><Line onClick={() => set({ flyer: true })}>{a.flyer ? 'Change flyer' : 'Choose a flyer'}</Line><Main to={() => go('pay')}>Next</Main></>}>
          <T>Flyer</T>
          <M>An event needs a flyer to go live.</M>
          <div className={`d-flyer${a.flyer ? ' full' : ''}`}>{a.flyer ? 'Your flyer' : '+ Add your flyer'}</div>
          {bad && <Err>The photo did not upload. Check your connection and try again. Your text is kept.</Err>}
        </Frame>
      );
    case 'pay':
      return <Pay p={p} />;
    case 'live':
      return <Frame p={p} id={id} foot={<><Main>Share</Main><Line>See my page</Line><Line onClick={() => go('later')}>Go to my home</Line></>}><div className="d-tick">&#10003;</div><T>You&rsquo;re live</T><M>{a.name} and {a.event} are on the calendar.</M></Frame>;
    case 'later':
      return (
        <Frame p={p} id={id}>
          <T>Latin Nights</T>
          <M>Your page is live. These can wait.</M>
          {[['Add a few words and Instagram', 'So dancers know who you are'], ['Add a helper', 'Someone who can edit with you'], ['Make your dancer profile', 'Your own face on the calendar'], ['Sell tickets here', 'Set up payments']].map(([t, s]) => <button key={t} type="button" className="d-pick"><b>{t}</b><small>{s}</small></button>)}
        </Frame>
      );
    case 'getpaid':
      return (
        <Frame p={p} id={id} foot={<><Main>Connect Stripe</Main><Line onClick={() => go('later')}>Not now</Line></>}>
          <T>Get paid for your tickets</T>
          <M>What Stripe will ask you:</M>
          <div className="d-card">Your name and date of birth<br />Your bank details, so it can pay you<br />A few words on what you sell</div>
          <M>Stripe asks. We never see it.</M>
        </Frame>
      );
    case 'deadlink':
      return <Frame p={p} id={id} foot={<Main>Message us on WhatsApp</Main>}><T>{bad ? <>This link isn&rsquo;t right</> : 'This link has been used or has run out'}</T><M>{bad ? 'Check you copied all of it.' : 'Ask us for a new one.'}</M></Frame>;
    case 'owner':
      return <Frame p={p} id={id}><T>Needs your yes or no</T><NeedsYou onAdd={() => {}} /></Frame>;
    default:
      return null;
  }
}
