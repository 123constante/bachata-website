// The organiser front door's screens, from the approved prototype (prototype/organiser-doors/screens.tsx): markup, class names,
// sizes and words kept. A screen only draws what DoorPage hands it: where a tap leads and what a line says are DoorPage's and doorModel's.
import { useRef, type InputHTMLAttributes, type ReactNode } from 'react';
import { ObShell } from '@/modules/organiser/p3/onboarding/ObShell';
import { EmailCodeProof } from '@/modules/organiser/shared/components/EmailCodeProof';
import { VenueAddSheet, isHeldVenue } from '@/modules/organiser/shared/VenueAddSheet';
import { cityCountry, underCity, type VenueWhere } from '@/modules/organiser/shared/VenueEditSheet';
import { currencySign } from '@/modules/organiser/shared/currencies';
import { FLYER_ACCEPT } from '@/modules/organiser/shared/flyerModel';
import { DoorPanel } from '@/components/auth/DoorPanel';
import { flags } from '@/lib/featureFlags';
import type { SignupDoor } from '@/lib/signupDoor';
import { ConsentLine } from '@/components/auth/ConsentLine';
import { WHATSAPP_GET_LISTED_URL } from '@/lib/contactLinks';
import { ADD_EVENTS_PATH } from '@/lib/accountRouting';
import { DOOR_CODE_LOOK } from './accessWords';
import { PAY_CHIPS, WORDS, dateWords, percentOf, togglePay, venueLine, type Answers, type DoorStep, type DoorVenue, type Match, type NearVenue, type RefusalRow, type Slot, type Town } from './doorModel';

interface VenueRow { id: string; name: string; line: string; where?: VenueWhere }
/** The four drawn currencies; the venue's own comes first when it is another one. */
const CURRENCY_CHOICES = [['GBP', 'Pound'], ['EUR', 'Euro'], ['INR', 'Rupee'], ['USD', 'Dollar']] as const;
const signAnd = (code: string, words: string) => (currencySign(code) === words ? words : `${currencySign(code)} ${words}`);
/** An unlisted town has its own note (townUnlisted), not this line. */
const gone = (line: string) => line.startsWith(WORDS.noTown.split('{town}')[0]);
export interface P {
  dir: 'fwd' | 'back';
  a: Answers;
  set: (patch: Partial<Answers>) => void;
  /** Back one step: typed text is kept. */
  back: () => void;
  /** The screen's main button. */
  next: () => void;
  /** The lines this step shows now, each from the one refusal table. */
  rows: RefusalRow[];
  /** A read, an upload or the save is running: the buttons answer no tap. */
  busy: boolean;
  /** Today in London, YYYY-MM-DD: the first date the picker offers. */
  today: string;
  whatsapp: () => void;
  signIn: () => void;
  /** The page the name step found. `helps`: the person already helps run it, so the way in is offered. */
  match: { page: Match | null; notMe: () => void; helps: boolean; home: () => void; country?: string };
  code: { autoSend: boolean; sent: boolean; onAutoSent: () => void; onSend: (failed: boolean) => void; onProven: () => void };
  towns: Town[];
  pickTown: (t: Town) => void;
  /** Any country. */
  worldwide?: boolean;
  /** The town typed is not in the list. */
  townUnlisted?: boolean;
  /** The price's currency, from the venue's country; the organiser can change it. */
  currency?: { code: string; /** The venue country's own, offered as well. */ local?: string | null; open: boolean; toggle: () => void; pick: (code: string) => void };
  /** "Make my page live" was refused because the venue has no town: opens the venue to add it. */
  askTown?: () => void;
  /** A picture was chosen in the phone's own picker (photo and flyer steps). */
  pickPicture: (file: File | undefined) => void;
  venue: {
    q: string; setQ: (q: string) => void; list: VenueRow[]; noMatch: boolean; adding: boolean; setAdding: (on: boolean) => void;
    pick: (v: DoorVenue) => void; nearby: (lat: number, lng: number) => Promise<NearVenue[]>;
    /** The town picked, when it is not London. */
    where?: VenueWhere;
    /** The list has not come yet (or could not): nothing is said about what it holds. */
    waiting?: boolean;
    /** Handed to the add-venue sheet as it is. */
    sheet?: Pick<Parameters<typeof VenueAddSheet>[0], 'where' | 'initialPlace' | 'openDetails' | 'townRefused' | 'townSeed'>;
  };
  /** The save answered venue_nearby: the venues it named. */
  near: NearVenue[];
  useNear: (v: NearVenue) => void;
  addMine: () => void;
  changeName: () => void;
  live: { shareWord: string; share: () => void; seePage: () => void; home: () => void };
  later: { title: string; rows: readonly (readonly [title: string, sub: string, to: string])[]; open: (to: string) => void; home: () => void };
}


export const Main = ({ onClick, busy, children }: { onClick: () => void; busy?: boolean; children: ReactNode }) => <button type="button" className="p3-ob-btn" aria-disabled={busy || undefined} onClick={busy ? undefined : onClick}>{children}</button>;
export const Line = ({ onClick, busy, children }: { onClick: () => void; busy?: boolean; children: ReactNode }) => <button type="button" className="p3-ob-btn p3-ob-btn-line" aria-disabled={busy || undefined} onClick={busy ? undefined : onClick}>{children}</button>;
const Lnk = ({ onClick, children }: { onClick: () => void; children: ReactNode }) => <button type="button" className="p3-ob-lnk" style={{ alignSelf: 'center' }} onClick={onClick}>{children}</button>;
export const T = ({ children }: { children: ReactNode }) => <h1 className="p3-ob-t" tabIndex={-1}>{children}</h1>;
export const M = ({ children }: { children: ReactNode }) => <p className="p3-ob-m">{children}</p>;
/** A red line. Where its words say "message us on WhatsApp", those words are the link (no line points at a button that is not on the screen). */
export const Err = ({ children }: { children: string }) => {
  const [before, link, after] = children.split(/(message us on WhatsApp)/i);
  return <p className="p3-ob-err" role="alert">{before}{link && <a href={WHATSAPP_GET_LISTED_URL} target="_blank" rel="noopener noreferrer">{link}</a>}{after}</p>;
};
export const Field = ({ label, value, onChange, onEnter, ...rest }: { label: string; value: string; onChange: (v: string) => void; onEnter?: () => void } & Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'>) => (
  <>
    <label className="d-lab">{label}</label>
    <input className="d-inp" aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} onKeyDown={onEnter && ((e) => { if (e.key === 'Enter') onEnter(); })} {...rest} />
  </>
);
/** A closed Date or time box that reads as drawn ("Tue 12 Jan", "19:30"): the phone's own picker lies over it, see-through. */
const When = ({ label, type, value, words, onChange, min }: { label: string; type: 'date' | 'time'; value: string; words: string; onChange: (v: string) => void; min?: string }) => (
  <>
    <label className="d-lab">{label}</label>
    <div className="d-when">
      <input className="d-inp" value={words} readOnly tabIndex={-1} aria-hidden="true" />
      <input type={type} aria-label={label} value={value} min={min} onChange={(e) => onChange(e.target.value)} onClick={(e) => { try { e.currentTarget.showPicker?.(); } catch { /* the tap itself opened it */ } }} />
    </div>
  </>
);
/** The picture box of the photo and flyer steps, with the phone's own picker behind the "Choose" button. */
function Picture({ p, url, box, empty }: { p: P; url: string; box: 'd-circle' | 'd-flyer'; empty: string }) {
  return <div className={`${box}${url ? ' full' : ''}`} data-testid="door-picture">{p.busy ? <>Uploading&hellip;</> : url ? <img src={url} alt="" loading="eager" decoding="async" /> : empty}</div>;
}
function PictureFoot({ p, has, choose, change }: { p: P; has: boolean; choose: string; change: string }) {
  const file = useRef<HTMLInputElement>(null);
  return (
    <>
      <input ref={file} type="file" accept={FLYER_ACCEPT} className="p3-ob-sr" tabIndex={-1} aria-hidden="true" data-testid="door-file" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; p.pickPicture(f); }} />
      <Line busy={p.busy} onClick={() => file.current?.click()}>{has ? change : choose}</Line>
      <Main busy={p.busy} onClick={p.next}>Next</Main>
    </>
  );
}

/** The price box with its currency in front; a tap on it offers the others. */
function Price({ value, onChange, currency }: { value: string; onChange: (v: string) => void; currency: NonNullable<P['currency']> }) {
  const { code } = currency;
  const more = [...new Set([code, currency.local ?? code])].filter((c) => !CURRENCY_CHOICES.some(([x]) => x === c)).map((c) => [c, c] as const);
  return (
    <>
      <label className="d-lab">Price</label>
      <div style={{ display: 'flex', gap: 8 }}>
        <button type="button" className="d-inp" style={{ width: 'auto', flex: 'none', fontWeight: 700 }} aria-label={`Currency ${code}, change`} aria-expanded={currency.open} onClick={currency.toggle}>{signAnd(code, code)} &#9662;</button>
        <input className="d-inp" style={{ flex: 1, minWidth: 0 }} aria-label="Price" value={value} inputMode="decimal" onChange={(e) => onChange(e.target.value)} />
      </div>
      {currency.open && <div className="d-chips" role="group" aria-label="Currency">{[...more, ...CURRENCY_CHOICES].map(([c, word]) => <button key={c} type="button" aria-pressed={c === code} onClick={() => currency.pick(c)}>{signAnd(c, word)}</button>)}</div>}
    </>
  );
}

// Every screen uses this one frame: back arrow top left, title, content, buttons pinned at the bottom.
export function Frame({ p, id, back, foot, children }: { p: Pick<P, 'dir' | 'back'> & { venue?: { adding: boolean } }; id: string; back?: boolean; foot?: ReactNode; children: ReactNode }) {
  const n = percentOf(id as DoorStep);
  const onBack = () => { if (back) p.back(); };
  // Esc closes the add-venue sheet first (the sheet answers it itself), else it is Back.
  return (
    <ObShell screen={`${id}${n ? '' : ' noprog'}${back ? '' : ' noback'}${foot ? '' : ' nofoot'}`} dir={p.dir} percent={n} backLabel="Back" onBack={onBack} onEscape={() => { if (!p.venue?.adding) onBack(); }} theme="light" foot={foot}>
      {children}
    </ObShell>
  );
}

/** The code step, shared by the door (04, 05) and the sent link (36, 37). `err`: a line under the box, as drawn in 37. */
export function CodeStep({ p, id, email, code, returnTo, createUser = true, door, err }: { p: Parameters<typeof Frame>[0]['p']; id: string; email: string; code: P['code']; returnTo: string; createUser?: boolean; door: SignupDoor; err?: string }) {
  const terms = <ConsentLine lead="Entering the code confirms you agree to our" />;
  return (
    <Frame p={p} id={id} back>
      {!flags.signinDoors && <T>Check your email</T>}
      {/* A tap on Confirm leaves the cursor in the code box: after a wrong code the box still has its focus ring, as drawn, and the keyboard stays up. */}
      <div className="d-code" onMouseDown={(e) => { if ((e.target as HTMLElement).closest('button')) e.preventDefault(); }}>
        <EmailCodeProof email={email.trim()} createUser={createUser} door={door} autoSend={code.autoSend} alreadySent={code.sent} onAutoSent={code.onAutoSent} onSendFailed={code.onSend} look={DOOR_CODE_LOOK} cream={flags.signinDoors ? (createUser ? { title: 'What\u2019s your email?', onOtherEmail: p.back } : {}) : undefined} returnTo={returnTo} onProven={code.onProven} />
      </div>
      {err && <Err>{err}</Err>}
      {/* On the white page the site's pale grey is hard to read: the terms colour of SignInPanel. */}
      {flags.signinDoors ? <div className="[&>p]:text-[#6b675f]">{terms}</div> : terms}
    </Frame>
  );
}

/** `wait`: the shell alone, nothing to tap (the door does not know yet who is here). */
export function Screen({ id, p }: { id: DoorStep | 'wait'; p: P }) {
  const { a, set, rows } = p;
  const lines = (slot?: Slot) => rows.filter((r) => r.slot === slot && r.line !== WORDS.nearby && !(p.worldwide && gone(r.line))).map((r) => <Err key={r.line}>{r.line}</Err>);
  const has = (k: (typeof a.pay)[number]) => a.pay.includes(k);
  switch (id) {
    case 'wait':
      return <Frame p={p} id="door"><span className="p3-ob-sr" role="status">Loading</span></Frame>;
    case 'door':
      return (
        <Frame p={p} id={id} foot={<><Main onClick={p.next}>Add your events</Main><Line onClick={p.whatsapp}>Message us on WhatsApp</Line><Lnk onClick={p.signIn}>Already have a page? Sign in</Lnk></>}>
          <T>Put your dance events on Bachata Calendar</T>
          <M>Free to list. About 5 minutes. Have your logo or photo and your event flyer ready.</M>
        </Frame>
      );
    case 'wa':
      return <Frame p={p} id={id} back><T>WhatsApp opens</T><M>You chat with us. We can set it all up and send you one link.</M></Frame>;
    case 'email':
      if (flags.signinDoors) {
        return (
          <Frame p={p} id={id} back>
            <DoorPanel step="email" title="What&rsquo;s your email?" hint="We send you a code. No password." button="Email me a code" email={a.email} onEmail={(email) => set({ email })} onSend={p.next} busy={false} error={rows.find((r) => r.line)?.line ?? null} />
          </Frame>
        );
      }
      return (
        <Frame p={p} id={id} back foot={<Main onClick={p.next}>Email me a code</Main>}>
          <T>What&rsquo;s your email?</T>
          <M>We send you a code. No password.</M>
          <Field label="Your email" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" value={a.email} onChange={(email) => set({ email })} onEnter={p.next} placeholder="you@example.com" />
          {lines()}
        </Frame>
      );
    case 'code':
      return <CodeStep p={p} id={id} email={a.email} code={p.code} returnTo={ADD_EVENTS_PATH} door="organiser_setup" />;
    case 'name':
      return (
        <Frame p={p} id={id} back foot={<Main busy={p.busy} onClick={p.next}>Next</Main>}>
          <T>Name your page</T>
          <M>The name dancers see on the calendar.</M>
          <Field label="Name" value={a.name} maxLength={80} onChange={(name) => set({ name })} />
          {lines('name')}
          <Field label="Town or city" value={a.townText} autoComplete="off" onChange={(townText) => set({ townText, town: a.town && a.town.name === townText ? a.town : null })} />
          {p.towns.map((t) => (
            <button key={t.id} type="button" className="d-pick" aria-pressed={a.town?.id === t.id} onClick={() => p.pickTown(t)}>
              <b>{t.city ? underCity({ city: t.city, district: t.name }) : cityCountry({ city: t.name, country: t.country })}</b>{t.city && <small>{cityCountry({ city: t.city, country: t.country })}</small>}
            </button>
          ))}
          {p.townUnlisted && <p className="d-note">We don&rsquo;t have that town in our list yet. Check the spelling, or pick the nearest big city.</p>}
          {lines('town')}
        </Frame>
      );
    case 'match':
    case 'managed':
      return (
        <Frame p={p} id={id} back foot={<><Main busy={p.busy} onClick={p.next}>{id === 'match' ? 'Yes, this is me' : 'Ask to join'}</Main><Line busy={p.busy} onClick={p.match.notMe}>No, mine is different</Line></>}>
          <T>Is this you?</T>
          <M>{id === 'match' ? 'We already have a page with this name.' : 'Someone already manages this page. Ask to join and they can add you.'}</M>
          <div className="d-card"><b>{p.match.page?.name}</b><span className="d-mut">{[p.match.page?.city, p.match.country].filter(Boolean).join(', ')}</span></div>
          {lines()}
          {p.match.helps && <Lnk onClick={p.match.home}>Go to my page</Lnk>}
        </Frame>
      );
    case 'who':
      return (
        <Frame p={p} id={id} back foot={<Main busy={p.busy} onClick={p.next}>Send</Main>}>
          <T>Who are you?</T>
          <M>This page lists a different email, so we check first.</M>
          <Field label="A few words" value={a.who} maxLength={500} onChange={(who) => set({ who })} onEnter={p.next} placeholder="I run the Tuesday classes" />
          {lines()}
          {p.match.helps && <Lnk onClick={p.match.home}>Go to my page</Lnk>}
          <M>If your email is already on the page, you skip this and go straight in.</M>
        </Frame>
      );
    case 'waiting':
      return <Frame p={p} id={id} foot={<Line onClick={p.whatsapp}>Message us on WhatsApp</Line>}><div className="d-tick">&hellip;</div><T>We are checking</T><M>We will email you when it is yes or no. Nothing else to do.</M></Frame>;
    case 'mine':
      return <Frame p={p} id={id} foot={<Main busy={p.busy} onClick={p.next}>Go to my page</Main>}><div className="d-tick">&#10003;</div><T>This page is yours</T><M>Your email matches the one on {p.match.page?.name}, so there is nothing to check.</M>{lines()}</Frame>;
    case 'photo':
      return (
        <Frame p={p} id={id} back foot={<PictureFoot p={p} has={!!a.photoUrl} choose="Choose a picture" change="Change picture" />}>
          <T>Your logo or photo</T>
          <M>Square works best.</M>
          <Picture p={p} url={a.photoUrl} box="d-circle" empty="+ Add" />
          {lines()}
        </Frame>
      );
    case 'event':
      return (
        <Frame p={p} id={id} back foot={<Main onClick={p.next}>Next</Main>}>
          <T>Your first event</T>
          <M>You can add more later.</M>
          <Field label="Event name" value={a.event} maxLength={120} onChange={(event) => set({ event })} />
          {lines('eventName')}
          <When label="Date" type="date" value={a.date} words={dateWords(a.date)} min={p.today} onChange={(date) => set({ date })} />
          {lines('date')}
          <div className="d-row">
            <div><When label="Starts" type="time" value={a.starts} words={a.starts} onChange={(starts) => set({ starts })} /></div>
            <div><When label="Ends" type="time" value={a.ends} words={a.ends} onChange={(ends) => set({ ends })} /></div>
          </div>
          {lines('times')}
        </Frame>
      );
    case 'venue': {
      const v = p.venue;
      const pick = (venue: DoorVenue) => v.pick(venue);
      /** From the sheet: the search that found nothing is over, so its "No venue called" line goes too. */
      const pickFromSheet = (venue: DoorVenue) => { v.pick(venue); v.setQ(''); v.setAdding(false); };
      return (
        <Frame p={p} id={id} back foot={<Main onClick={p.next}>Next</Main>}>
          <T>Venue</T>
          <Field label="Find it by name or area" value={v.q} onChange={v.setQ} placeholder="Name or area" />
          {a.venue && !v.list.some((x) => x.id === a.venue?.id) && (
            <button type="button" className="d-pick" aria-pressed="true">
              <b>{a.venue.name}</b>
              {v.where?.abroad && v.where.city && <><small>{cityCountry(v.where)}</small><small>Event times are {v.where.city} time</small></>}
            </button>
          )}
          {v.list.map((x) => (
            <button key={x.id} type="button" className="d-pick" aria-pressed={a.venue?.id === x.id} onClick={() => pick({ id: x.id, name: x.name })}>
              <b>{x.name}</b><small>{[x.line, x.where?.abroad && x.where.country].filter(Boolean).join(', ')}</small>
              {x.where && underCity(x.where) && <small>{underCity(x.where)}</small>}
              {x.where?.abroad && x.where.city && a.venue?.id === x.id && <small>Event times are {x.where.city} time</small>}
            </button>
          ))}
          {v.noMatch && <Err>{`No venue called ${v.q.trim()}.`}</Err>}
          {v.where?.abroad && v.where.city && !v.noMatch && !v.waiting && !a.venue && v.list.length === 0 && <p className="d-note">No venues in {cityCountry(v.where)} yet. Add yours below.</p>}
          <button type="button" className="d-add" onClick={() => v.setAdding(true)}>+ Add a venue</button>
          {lines()}
          {v.adding && (
            <div className="p3-theme" data-theme="light">
              <VenueAddSheet
                look="match" hold={{ nearby: v.nearby }} initialQuery={v.q} {...v.sheet} onClose={() => v.setAdding(false)}
                onPickListed={(x) => pickFromSheet({ id: x.id, name: x.name })} onPickNearby={(x) => pickFromSheet({ id: x.id, name: x.name })}
                onPickNew={(x) => { if (isHeldVenue(x)) pickFromSheet({ id: null, name: x.name, lat: x.lat, lng: x.lng, address: x.address, postcode: x.postcode, city_name: x.city_name ?? '', ...(x.town_key ? { town_key: x.town_key } : {}), ...(x.country ? { country: x.country } : {}), ...(x.confirm_new ? { confirm_new: true } : {}) }); }}
              />
            </div>
          )}
        </Frame>
      );
    }
    case 'flyer':
      return (
        <Frame p={p} id={id} back foot={<PictureFoot p={p} has={!!a.flyerUrl} choose="Choose a flyer" change="Change flyer" />}>
          <T>Flyer</T>
          <M>An event needs a flyer to go live.</M>
          <Picture p={p} url={a.flyerUrl} box="d-flyer" empty="+ Add your flyer" />
          {lines()}
        </Frame>
      );
    case 'pay':
      return (
        <Frame p={p} id={id} back foot={<Main busy={p.busy} onClick={p.next}>Make my page live</Main>}>
          <T>How do dancers pay?</T>
          <M>Pick every way that works. You can sell tickets here later.</M>
          <div className="d-chips">{PAY_CHIPS.map(([words, k]) => <button key={k} type="button" aria-pressed={has(k)} onClick={() => set({ pay: togglePay(a.pay, k) })}>{words}</button>)}</div>
          {has('ticket_link') && <Field label="Ticket link" value={a.link} onChange={(link) => set({ link })} placeholder="https://" inputMode="url" autoCapitalize="none" />}
          {!has('free') && !p.currency && <Field label="Price" value={a.price} onChange={(price) => set({ price })} inputMode="decimal" />}
          {!has('free') && p.currency && <Price value={a.price} onChange={(price) => set({ price })} currency={p.currency} />}
          {lines()}
          {p.askTown && <><Err>Which town is it in? Your event cannot go public without it.</Err><Lnk onClick={p.askTown}>Add the town</Lnk></>}
          {rows.some((r) => r.line === WORDS.nameTaken) && <Lnk onClick={p.changeName}>Change the name</Lnk>}
          {p.near.length > 0 && (
            <>
              <p className="d-note">{WORDS.nearby}</p>
              {p.near.map((x) => <button key={x.id} type="button" className="d-pick" onClick={() => p.useNear(x)}><b>{x.name}</b><small>{venueLine(x, x.address)}</small></button>)}
              <Line busy={p.busy} onClick={p.addMine}>No, add mine</Line>
            </>
          )}
        </Frame>
      );
    case 'live':
      return (
        <Frame p={p} id={id} foot={<><Main onClick={p.live.share}>{p.live.shareWord}</Main><Line onClick={p.live.seePage}>See my page</Line><Line onClick={p.live.home}>Go to my home</Line></>}>
          <div className="d-tick">&#10003;</div>
          <T>You&rsquo;re live</T>
          <M>{a.name} and {a.event} are on the calendar.</M>
        </Frame>
      );
    case 'later':
      return (
        <Frame p={p} id={id}>
          <T>{p.later.title}</T>
          <M>Your page is live. These can wait.</M>
          {p.later.rows.map(([t, s, to]) => <button key={t} type="button" className="d-pick" onClick={() => p.later.open(to)}><b>{t}</b><small>{s}</small></button>)}
          <Line onClick={p.later.home}>Skip to my home</Line>
        </Frame>
      );
    default:
      return null;
  }
}
