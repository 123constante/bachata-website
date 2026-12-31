// One flyer, checked and saved. Shows what it is given: the data, the ticks and the saving live in CardPage.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { shortLabel } from '../p3/v2/whenModel';
import { flyerChanges, type MatchSeries } from './match';
import { everyWord, namesOn, usualWhen, type About, type Draft, type Stage } from './cardData';
import { dayWord, emailsFor, type CancelJob } from './cancelPlan';
import type { Plan, Scope } from './changePlan';
import DatesCard, { WhoAreThey } from './DatesCard';
import { nameKey, type GuestView } from './guestPlan';
import { MissingDate, OffUntil, OpenEvent, WordsOnly, type AddView, type OffView } from './NewSituations';
import type { DatePeople } from './soldRead';
import { Bar, BIG, BLOCK, Box, Btn, Opt, Pic, Pick, Problem, TextLink, Toast, TONE, Top } from './parts';
import type { Tone } from './inboxApi';

const COLUMN = { display: 'flex', flexDirection: 'column', gap: 8 } as const;
const TWO = { display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: 8 } as const;
const LABEL = { fontWeight: 700, fontSize: 14 } as const;
const LINK = { display: 'inline-flex', alignItems: 'center', minHeight: 44 } as const;
const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;
const FIRST_DATES = 9;

/** The event as it stands, read fresh for this card. */
export interface EventView {
  plan: Plan;
  /** null: nobody chose between one date and every week yet. */
  scope: Scope | null;
  canEvery: boolean;
  /** Coming dates with their own picture. */
  ownPictures: { id: string; date: string }[];
  publicHref: string;
  editorHref: string;
  /** The guests on the flyer, one row for each date. null: it names nobody for the date here. */
  guests: GuestView | null;
  /** Something on the flyer was not compared with the calendar. */
  notCompared: boolean;
}
/** A date the flyer says is cancelled or moved, as it stands. */
export interface CancelView {
  publicHref: string;
  editorHref: string;
  today: string;
  /** Why there is no button, once the event is known. */
  stop: string | null;
  /** changed: the date read now is not the one the calendar list gave. */
  people: { state: 'asking' | 'failed' | 'changed' } | ({ state: 'known' } & DatePeople);
}
export interface CardProps {
  stage: Stage;
  title: string;
  name: string;
  shared: string;
  sentWords: string | null;
  /** Links to the pictures, the first one is used. */
  pictures: string[];
  hasPicture: boolean;
  d: Draft;
  event: EventView | null;
  cancel: CancelView | null;
  /** The event of a flyer that says "off until", once it is known. */
  off: OffView | null;
  /** The date this flyer can add. null: it is an ordinary change. */
  add: AddView | null;
  /** The day it is, in London. */
  today: string;
  /** Who has a place, when the venue is ticked. */
  people: { state: 'none' | 'asking' | 'failed' } | { state: 'known'; holders: number; guestList: number };
  all: readonly MatchSeries[];
  picking: boolean;
  busy: boolean;
  saving: boolean;
  toast: string;
  problem: string;
  position: string;
  set: (next: Draft) => void;
  onBack: () => void;
  onBin: () => void;
  onPicking: (on: boolean) => void;
  onChoose: (series: MatchSeries) => void;
  /** Set when the flyer shows several events. */
  onOther?: () => void;
  onSave: (scope: Scope, onlyPicture: boolean) => void;
  onCancel: () => void;
  onPause: () => void;
  onAdd: () => void;
  /** The flyer is wrong: binned, and the calendar stays as it is. */
  onLeave: () => void;
  onRecount: () => void;
  onReadAgain: () => void;
  onRetryPeople: () => void;
  onLookAgain: () => void;
}
type Kit = CardProps & { zoom: () => void; tick: (key: string, on: boolean) => void };

const when = (s: MatchSeries) => {
  const next = s.dates.find((d) => !d.cancelled);
  return [s.venue_name, usualWhen(s) ?? (next ? shortLabel(next.date) : 'No coming date')].filter(Boolean).join(' \u00b7 ');
};
const whoProps = (kit: Kit, guests: GuestView) => ({ guests, people: kit.d.people ?? {}, busy: kit.busy, onLookAgain: kit.onLookAgain, setPeople: (people: NonNullable<Draft['people']>) => kit.set({ ...kit.d, people }) });
const READ_MATCHES = 'The time, venue and name we could read match the calendar. The picture is new.';

function Verdict({ kit, label, tone, about }: { kit: Kit; label: string; tone: Tone; about?: About }) {
  const { event } = kit;
  const href = event?.publicHref ?? kit.cancel?.publicHref;
  return (
    <>
      <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
        {kit.hasPicture && (
          <button type="button" onClick={kit.zoom} aria-label="See the flyer bigger" style={{ width: 112, flex: 'none', padding: 0, border: 0, background: 'none' }}>
            <Pic src={kit.pictures[0]} title={kit.title} />
            <span className="p3-note">Tap to zoom</span>
          </button>
        )}
        <div className="p3-grow" style={{ ...COLUMN, gap: 4, alignItems: 'flex-start', minWidth: 0 }}>
          <span className={`p3-tag ${TONE[tone]}`} style={{ whiteSpace: 'normal', height: 'auto', minHeight: 24 }}>{label}</span>
          {about ? (
            <>
              {href
                ? <Link to={href} style={{ ...BIG, ...LINK, textDecoration: 'underline', textUnderlineOffset: 3 }}>{about.series.name}</Link>
                : <p style={{ ...BIG, margin: 0 }}>{about.series.name}</p>}
              <p className="p3-note">{about.date?.venue_name ?? about.series.venue_name}<br />{(event?.plan.monthly ? null : about.usual) ?? (about.date ? shortLabel(about.date.date) : kit.stage.s === 'dates' ? plural(about.nights.length, 'date') : 'No date picked')}</p>
              <TextLink disabled={kit.busy} onClick={() => kit.onPicking(true)}>Not this event?</TextLink>
            </>
          ) : (
            <>
              <p style={{ ...BIG, margin: 0 }}>{kit.name}</p>
              <p className="p3-note">{kit.shared}</p>
            </>
          )}
        </div>
      </div>
      {kit.sentWords && (
        <div className="p3-card">
          <p className="p3-note">Words sent with the flyer</p>
          <p style={{ margin: 0, overflowWrap: 'anywhere', whiteSpace: 'pre-line' }}>&ldquo;{kit.sentWords}&rdquo;</p>
        </div>
      )}
    </>
  );
}

function DatePick({ kit, about }: { kit: Kit; about: About }) {
  const [more, setMore] = useState(false);
  if (!about.pickDate) return null;
  const shown = more ? about.dates : about.dates.slice(0, FIRST_DATES);
  if (about.date && !shown.includes(about.date)) shown.push(about.date);
  return (
    <>
      {about.dateNote && <p className="p3-warn">{about.dateNote}</p>}
      {about.nights.filter((x) => x.date !== about.date?.date).map((x) => (
        <p key={x.date} className="p3-warn">The flyer names {x.names.map((p) => p.name).join(', ')} for {shortLabel(x.date)} only, so that guest is not saved here.</p>
      ))}
      {about.dates.length > 0 && (
        <>
          <h2 className="p3-h2">Which date is it for?</h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8 }}>
            {/* Ticks belong to the values that were on screen, so another date starts without any. */}
            {shown.map((x) => <Opt key={x.occurrence_id} on={about.date === x} onClick={() => kit.set({ ...kit.d, date: x.date, k: {} })}>{shortLabel(x.date)}</Opt>)}
          </div>
          {!more && about.dates.length > FIRST_DATES && <TextLink onClick={() => setMore(true)}>More dates</TextLink>}
        </>
      )}
    </>
  );
}

function OwnPictures({ kit, dates }: { kit: Kit; dates: EventView['ownPictures'] }) {
  if (!dates.length) return null;
  return (
    <div className="p3-card">
      <strong>{dates.length === 1 ? '1 date has its own picture' : `${dates.length} dates have their own picture`}</strong>
      <p className="p3-note">They keep it unless you tick them.</p>
      <div className="p3-checks">
        {dates.map((x) => (
          <label key={x.id} className="p3-check">
            <input type="checkbox" style={{ flex: 'none' }} checked={!!kit.d.k[x.id]} onChange={(ev) => kit.tick(x.id, ev.target.checked)} />
            <span className="p3-grow">Replace the picture on {shortLabel(x.date)}</span>
          </label>
        ))}
      </div>
    </div>
  );
}

function ArtCard({ kit, about, event }: { kit: Kit; about: About; event: EventView }) {
  const every = kit.d.scope === 'every' && event.canEvery;
  const date = about.date ? shortLabel(about.date.date) : '';
  const words = event.plan.rows.some((r) => r.id === 'words');
  const { facts } = about;
  // With no date picked nothing compared the time: say it matches only when it does on every date.
  const timeMatches = !!about.date || about.dates.every((x) => !flyerChanges(facts, about.series, x).includes('time'));
  const allMatches = facts.title && facts.venue && facts.start && !words && !event.notCompared && !about.dateNote && !about.pickDate;
  const day = everyWord(about, event.plan.monthly);
  return (
    <>
      <Verdict kit={kit} label="New picture" tone="grn" about={about} />
      <DatePick kit={kit} about={about} />
      {timeMatches && <p style={{ margin: 0 }}>{allMatches ? 'Everything on the flyer matches the calendar. Only the picture is new.' : READ_MATCHES}</p>}
      {words && <TextLink onClick={() => kit.set({ ...kit.d, all: true, scope: undefined, k: {} })}>The flyer has other words too. See them</TextLink>}
      <div style={TWO}>
        {([['Now', event.plan.cover ?? undefined], ['Flyer', kit.pictures[0]]] as const).map(([cap, src]) => (
          <div key={cap} style={{ minWidth: 0 }}>
            <p className="p3-note" style={{ ...LABEL, textTransform: 'uppercase' }}>{cap}</p>
            <Pic src={src} title={cap === 'Now' ? about.series.name : kit.title} none={cap === 'Now' ? 'No picture' : 'Loading the picture'} />
          </div>
        ))}
      </div>
      {every && <OwnPictures kit={kit} dates={event.ownPictures} />}
      <Problem msg={kit.problem} />
      {every ? (
        <Bar>
          <Btn disabled={kit.busy} onClick={() => kit.onSave('every', true)}>{kit.saving ? 'Saving' : `Save for every ${day}`}</Btn>
          <Btn line disabled={kit.busy} onClick={() => kit.set({ ...kit.d, scope: undefined, k: {} })}>Back</Btn>
        </Bar>
      ) : (
        <Bar why={date ? undefined : event.canEvery ? `Pick the date first, or use it for every ${day === 'date' ? 'date' : 'week'}.` : 'Pick the date first.'}>
          <Btn disabled={!date || kit.busy} onClick={() => kit.onSave('one', true)}>{kit.saving ? 'Saving' : `Use for ${date || 'one date'} only`}</Btn>
          {event.canEvery && <Btn line disabled={kit.busy} onClick={() => kit.set({ ...kit.d, scope: 'every', k: {} })}>Use for every {day}</Btn>}
        </Bar>
      )}
    </>
  );
}

function TickRow({ on, title, onClick, children, why, note, elsewhere, href }: { on: boolean; title: string; onClick: () => void; children: ReactNode; why?: string; note?: string; elsewhere?: string; href: string }) {
  const values = <span style={{ display: 'grid', gridTemplateColumns: '48px minmax(0, 1fr)', gap: '2px 8px', fontSize: 15, marginTop: 6, overflowWrap: 'anywhere', whiteSpace: 'pre-line' }}>{children}</span>;
  if (why) {
    return (
      <div className="p3-card" data-testid="row-blocked">
        <b>{title}</b>{values}
        <p className="p3-note" style={{ marginTop: 6 }}>{why}</p>
        <Link className="p3-link" style={LINK} to={href}>Open the event</Link>
      </div>
    );
  }
  const row = (
    <button type="button" aria-pressed={on} onClick={onClick} className="p3-card" style={{ width: '100%', textAlign: 'left', ...(on ? { borderColor: 'var(--fg)' } : null) }}>
      <span style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, fontWeight: 700 }}>{title}<Box on={on} /></span>
      {values}
      {note && <span className="p3-note" style={{ display: 'block', marginTop: 6 }}>{note}</span>}
    </button>
  );
  return elsewhere ? (
    <div>
      {row}
      <p className="p3-note" style={{ marginTop: 6 }}>The flyer&rsquo;s end time is not set here. {elsewhere}</p>
      <Link className="p3-link" style={LINK} to={href}>Open the event</Link>
    </div>
  ) : row;
}

/** People with a place are always emailed, so this only says so. */
function People({ kit, where }: { kit: Kit; where: string }) {
  const p = kit.people;
  if (p.state === 'none') return null;
  if (p.state === 'asking') return <p className="p3-note" role="status">Checking who has a place&hellip;</p>;
  if (p.state !== 'known') return <div><Problem msg="We could not check who has a place, so the venue cannot be saved yet." /><TextLink onClick={kit.onRetryPeople}>Check again</TextLink></div>;
  if (!p.holders && !p.guestList) return null;
  return (
    <div className="p3-card" data-testid="people">
      {p.holders > 0 && <><strong>{p.holders === 1 ? '1 person has' : `${p.holders} people have`} a place on {where}.</strong><p className="p3-note">They get an email about the new venue.</p></>}
      {p.guestList > 0 && <p className="p3-note">{plural(p.guestList, 'name')} on the guest list: not emailed, so tell them yourself.</p>}
    </div>
  );
}

function ChangedCard({ kit, about, event }: { kit: Kit; about: About; event: EventView }) {
  const { d } = kit;
  const { scope, plan } = event;
  const date = about.date ? shortLabel(about.date.date) : '';
  const day = everyWord(about, event.plan.monthly);
  const every = `every ${day}`;
  const target = scope === 'every' ? every : date;
  const ready = scope === 'every' || (scope === 'one' && !!date);
  // Guests are for one date, never for every week.
  const guest = scope === 'every' ? undefined : event.guests?.rows.find((r) => !r.plan.same);
  const n = plan.rows.filter((r) => !r.why && d.k[r.id]).length + (kit.hasPicture && d.k.pic ? 1 : 0) + (guest?.on ? 1 : 0);
  const choose = (next: Scope) => kit.set({ ...d, scope: next, k: {} });
  const why = !ready ? (scope === null ? `Say if it is one date or every ${day === 'date' ? 'date' : 'week'}.` : 'Pick the date first.')
    : !n ? 'Tap what to use first.'
    : kit.people.state === 'asking' ? 'Checking who has a place.'
    : kit.people.state === 'failed' ? 'Check who has a place first.' : guest?.on ? event.guests?.why : undefined;
  const things = plan.rows.length + (guest ? 1 : 0);
  const unsure = event.notCompared || !!about.dateNote;
  const partly = unsure || (scope !== 'every' && !about.date);
  const vals = (now: string, flyer: string) => (
    <>
      <span className="p3-mut" style={{ fontSize: 13 }}>Now</span><span className="p3-mut">{now}</span>
      <span className="p3-mut" style={{ fontSize: 13 }}>Flyer</span><b>{flyer}</b>
    </>
  );
  return (
    <>
      <Verdict kit={kit} label={things ? 'Something changed' : partly ? 'Not everything compared' : 'Nothing differs'} tone={things ? 'amb' : partly ? '' : 'grn'} about={about} />
      {scope !== 'every' && <DatePick kit={kit} about={about} />}
      {event.canEvery && (
        <div style={TWO}>
          <Opt on={scope === 'one'} onClick={() => choose('one')}>{date ? `Only ${date}` : 'One date'}</Opt>
          <Opt on={scope === 'every'} onClick={() => choose('every')}>Every {day}</Opt>
        </div>
      )}
      {ready && (
        <>
          <p style={{ margin: 0 }}>
            <b>{things ? `${plural(things, 'thing')} on the flyer ${things === 1 ? 'differs' : 'differ'} from the calendar${kit.hasPicture ? ', and the picture is new' : ''}.` : kit.hasPicture ? (unsure ? READ_MATCHES : 'Only the picture is new.') : 'There is nothing to save from this flyer.'}</b>
            {(things > 0 || kit.hasPicture) && <> Tap the ones to use. {scope === 'every' ? <>Changes {every}. A date with its own changes keeps them.</> : <>Only {date} changes.</>}</>}
          </p>
          {kit.hasPicture && <Pic src={kit.pictures[0]} title={kit.title} none="Loading the picture" />}
          {kit.hasPicture && <TickRow href={event.editorHref} on={!!d.k.pic} title="Picture" onClick={() => kit.tick('pic', !d.k.pic)}>{vals(plan.cover ? 'The older flyer' : 'No picture', 'This flyer')}</TickRow>}
          {scope === 'every' && d.k.pic && <OwnPictures kit={kit} dates={event.ownPictures} />}
          {plan.rows.map((c) => (
            <TickRow key={c.id} href={event.editorHref} why={c.why} note={c.note} elsewhere={c.elsewhere} on={!!d.k[c.id]} title={c.title} onClick={() => kit.tick(c.id, !d.k[c.id])}>{vals(c.now, c.flyer)}</TickRow>
          ))}
          {guest && (
            <TickRow
              href={event.editorHref} on={guest.on} title="People and guest" onClick={() => kit.tick(guest.tick, !guest.on)}
              why={guest.plan.state === 'still' ? `${guest.plan.note.replace(/\.$/, '')}.` : undefined}
              note={[guest.plan.replaced.length ? `Takes ${guest.plan.replaced.map((p) => p.name).join(', ')} off this date.` : '', guest.plan.note && `${guest.plan.note}.`].filter(Boolean).join(' ') || undefined}
            >
              {vals(guest.plan.now.join(', ') || 'Nobody yet', namesOn(about).map((x, i) => (guest.plan.already.includes(x.name) ? x.name : `${i ? 'guest' : 'Guest'} ${x.name}`)).join(', '))}
            </TickRow>
          )}
          {guest && event.guests && <WhoAreThey {...whoProps(kit, event.guests)} />}
          {scope === 'every' && (about.people.length > 0 || about.nights.length > 0) && <p className="p3-note">The guest on the flyer is saved for one date only: pick one date above for that.</p>}
          <People kit={kit} where={scope === 'every' ? 'the coming dates' : date} />
        </>
      )}
      <Problem msg={kit.problem} />
      <Bar why={why}>
        <Btn disabled={!!why || kit.busy} onClick={() => scope && kit.onSave(scope, false)}>
          {kit.saving ? 'Saving' : `Save ${n ? `${plural(n, 'change')} ` : ''}to ${target || 'one date'}`}
        </Btn>
      </Bar>
    </>
  );
}

function EventCard({ kit, about }: { kit: Kit; about: About }) {
  const { event } = kit;
  if (!event) return <Verdict kit={kit} label="Checking the calendar" tone="" about={about} />;
  if (!about.dates.length && !event.canEvery) {
    return (
      <>
        <Verdict kit={kit} label="No coming date" tone="amb" about={about} />
        <p className="p3-warn">{about.series.name} has no coming date on the calendar, so there is nothing to change from here.</p>
        <Link className="p3-link" style={LINK} to={event.editorHref}>Open the event</Link>
      </>
    );
  }
  const onlyArt = kit.hasPicture && !kit.d.all && !event.plan.rows.some((r) => r.id !== 'words') && !event.guests?.rows.some((r) => !r.plan.same);
  return onlyArt ? <ArtCard kit={kit} about={about} event={event} /> : <ChangedCard kit={kit} about={about} event={event} />;
}

const peopleWord = (n: number) => `${n} ${n === 1 ? 'person' : 'people'}`;

function CancelMoveCard({ kit, about, job }: { kit: Kit; about: About; job: CancelJob }) {
  const { cancel } = kit;
  const { moved, to } = job;
  const wordsOnly = !kit.hasPicture && !moved;
  const top = wordsOnly && cancel
    ? <WordsOnly words={kit.sentWords} about={about} today={cancel.today} busy={kit.busy} onOther={() => kit.onPicking(true)} />
    : <Verdict kit={kit} label={moved ? 'Flyer says moved' : 'Flyer says cancelled'} tone="red" about={about} />;
  if (!cancel) return top;
  const date = about.date ? dayWord(about.date.date, cancel.today) : '';
  const stop = job.stop ?? cancel.stop;
  const open = <OpenEvent href={cancel.editorHref} />;
  const leaveIt = <Btn line disabled={kit.busy} onClick={kit.onLeave}>{moved ? 'Do not move it' : 'It is not cancelled'}</Btn>;
  if (stop) {
    return (
      <>
        {top}
        {job.pick && <DatePick kit={kit} about={about} />}
        <p className="p3-warn">{stop}</p>
        {job.many.length > 0 && (
          <ul className="p3-card p3-list">
            {job.many.map((x) => <li key={x.date} className="p3-row"><span className="p3-grow"><span className="p3-row-t" style={BLOCK}>{dayWord(x.date, cancel.today)}</span><span className="p3-row-s" style={BLOCK}>{x.note}</span></span></li>)}
          </ul>
        )}
        <Problem msg={kit.problem} />
        <Bar>{open}</Bar>
      </>
    );
  }
  const p = cancel.people;
  const emails = p.state === 'known' ? emailsFor(job, p) : 0;
  return (
    <>
      {top}
      {job.pick && <DatePick kit={kit} about={about} />}
      {date && moved && to && (
        <div className="p3-card">
          <p className="p3-note">The flyer says this date has moved</p>
          <p style={{ ...BIG, margin: 0, display: 'flex', flexWrap: 'wrap', gap: 10 }}><s className="p3-mut">{date}</s><span aria-hidden="true">&rarr;</span><span>{dayWord(to, cancel.today)}</span></p>
          <p className="p3-note" style={{ marginTop: 6 }}>Moving keeps the same event page and the people on it.</p>
        </div>
      )}
      {date && job.also.length > 0 && <p className="p3-warn">The flyer also names {job.also.map((x) => dayWord(x, cancel.today)).join(', ')}. Only {date} is moved here.</p>}
      {date && !moved && !wordsOnly && (
        <>
          <p className="p3-error" style={{ fontWeight: 600 }}>{job.pick ? 'The flyer says it is cancelled, but not which date.' : `The flyer says ${date} is cancelled.`}</p>
          {about.dates.length > 1 && <p className="p3-note">Other dates of {about.series.name} stay as they are.</p>}
        </>
      )}
      {date && p.state === 'asking' && <p className="p3-note" role="status">Checking who has a place&hellip;</p>}
      {date && (p.state === 'failed' || p.state === 'changed') && (
        <div>
          <Problem msg={p.state === 'changed' ? 'This date just changed on the calendar.' : `We could not check who has a place, so it cannot be ${moved ? 'moved' : 'cancelled'} yet.`} />
          <TextLink disabled={kit.busy} onClick={kit.onRecount}>Retry</TextLink>
        </div>
      )}
      {date && p.state === 'known' && p.sold > 0 && (
        <p className="p3-warn"><b>{p.sold === 1 ? '1 ticket is' : `${p.sold} tickets are`} sold for {date}.</b> It cannot be {moved ? 'moved' : 'cancelled'} from here. Open the event to sort out the tickets first.</p>
      )}
      {date && p.state === 'known' && !p.sold && emails > 0 && (
        <div className="p3-card" data-testid="emails"><strong>{emails === 1 ? '1 person has' : `${emails} people have`} a place on {date}.</strong> We email them.</div>
      )}
      <Problem msg={kit.problem} />
      <Bar why={date ? undefined : 'Pick the date first.'}>
        {date && p.state === 'known' && (p.sold > 0 ? open : (
          <Btn red disabled={kit.busy} onClick={kit.onCancel}>
            {kit.saving ? 'Saving' : `${moved && to ? `Move it to ${dayWord(to, cancel.today)}` : `Cancel ${date}`}${emails ? ` and email ${peopleWord(emails)}` : ''}`}
          </Btn>
        ))}
        {leaveIt}
      </Bar>
    </>
  );
}

function GuestCard({ kit, about }: { kit: Kit; about: About }) {
  const { event } = kit;
  const top = <Verdict kit={kit} label={event ? `Guests for ${plural(about.nights.length, 'date')}` : 'Checking the calendar'} tone="" about={about} />;
  if (!event?.guests) return top;
  const dated = new Set(about.nights.flatMap((x) => x.names).map((x) => nameKey(x.name)));
  return (
    <DatesCard
      {...whoProps(kit, event.guests)} top={top} tick={kit.tick} saving={kit.saving} problem={kit.problem} onSave={() => kit.onSave('one', false)}
      also={about.people.filter((p) => !dated.has(nameKey(p.name))).map((p) => p.name)}
    />
  );
}

const ASK = {
  unsure: 'This could be more than one of your events, so nothing is picked.',
  none: 'We found no event like this on the calendar. If it is there, pick it.',
  gone: 'The event picked for this flyer is no longer on the calendar. Pick another one.',
  unread: 'We could not read this flyer. Nothing is lost: tell us which event it is for.',
};
const row = (kit: Kit, s: MatchSeries) => <Pick key={s.series_id} title={s.name} sub={when(s)} disabled={kit.busy} onClick={() => kit.onChoose(s)} />;

function AskCard({ kit, why, near }: { kit: Kit; why: keyof typeof ASK; near: MatchSeries[] }) {
  return (
    <>
      <Verdict kit={kit} label={why === 'unread' ? 'Could not read it' : 'Not sure which event'} tone="amb" />
      <p className="p3-warn">{ASK[why]}</p>
      <h2 className="p3-h2">Which event is this flyer for?</h2>
      <ul className="p3-card p3-list">
        {near.map((s) => row(kit, s))}
        <Pick title={near.length ? 'Another event' : 'Search your events'} sub="Search by event or venue" onClick={() => kit.onPicking(true)} />
      </ul>
      {why === 'unread' && <TextLink disabled={kit.busy} onClick={kit.onReadAgain}>Try reading it again</TextLink>}
    </>
  );
}

function Picker({ kit }: { kit: Kit }) {
  const q = kit.d.search ?? '';
  const found = kit.all.filter((s) => `${s.name} ${s.venue_name ?? ''}`.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <>
      <Top back="Back to the flyer" onBack={() => kit.onPicking(false)} />
      <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
        {kit.hasPicture && <button type="button" onClick={kit.zoom} aria-label="See the flyer bigger" style={{ width: 72, flex: 'none', padding: 0, border: 0, background: 'none' }}><Pic src={kit.pictures[0]} title={kit.title} /></button>}
        <h1 className="p3-name" style={{ minWidth: 0 }}>Which event is this flyer for?</h1>
      </div>
      <input className="p3-in" style={{ ...BLOCK, minHeight: 48 }} type="search" placeholder="Search by event or venue" aria-label="Search by event or venue" value={q} onChange={(e) => kit.set({ ...kit.d, search: e.target.value })} />
      {found.length
        ? <ul className="p3-card p3-list">{found.map((s) => row(kit, s))}</ul>
        : <p className="p3-note" role="status">No event or venue has those words. Try fewer letters.</p>}
    </>
  );
}

/** The whole flyer, as big as the screen allows. */
function Zoom({ kit, onClose }: { kit: Kit; onClose: () => void }) {
  const close = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    close.current?.focus();
    const on = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, [onClose]);
  return (
    <div role="dialog" aria-modal="true" aria-label="The whole flyer" style={{ position: 'fixed', inset: 0, zIndex: 100, overflow: 'auto', background: 'var(--bg)', padding: '8px 8px calc(16px + env(safe-area-inset-bottom, 0px))' }}>
      <button ref={close} type="button" className="p3-btn p3-btn-line" style={{ position: 'sticky', top: 0, minHeight: 48, marginBottom: 8 }} onClick={onClose}>Close</button>
      <div style={COLUMN}>{kit.pictures.map((src) => <Pic key={src} src={src} title={kit.title} />)}</div>
      {kit.pictures.length > 1 && <p className="p3-note">Only the first picture is used.</p>}
    </div>
  );
}

export default function Card(props: CardProps) {
  const [zoomed, setZoomed] = useState(false);
  const { stage, d, set } = props;
  // A tick from before a row was blocked is dropped, so it cannot come back later. Not while a problem is shown: `set` clears that.
  const blocked = props.event?.plan.rows.flatMap((r): string[] => (r.why && d.k[r.id] ? [r.id] : [])) ?? [];
  const drop = blocked.length > 0 && !props.busy && !props.problem;
  useEffect(() => {
    if (drop) set({ ...d, k: Object.fromEntries(Object.entries(d.k).filter(([key]) => !blocked.includes(key))) });
  });
  const kit: Kit = { ...props, zoom: () => setZoomed(true), tick: (key, on) => set({ ...d, k: { ...d.k, [key]: on } }) };
  const [close] = useState(() => () => setZoomed(false));
  const inBar = stage.s === 'cancel' ? !!props.cancel : stage.s === 'off' ? !!props.off : (stage.s === 'event' || stage.s === 'dates') && !!(props.add ?? props.event);
  const situation = {
    today: props.today, busy: props.busy, saving: props.saving, problem: props.problem, words: props.sentWords, onOther: () => props.onPicking(true),
    pic: props.hasPicture && (
      <button type="button" onClick={kit.zoom} aria-label="See the flyer bigger" style={{ width: 84, padding: 0, border: 0, background: 'none', alignSelf: 'flex-start' }}><Pic src={props.pictures[0]} title={props.title} /></button>
    ),
  }; // these cards say a problem right above their buttons
  return (
    <div className="p3-stack">
      {zoomed && props.pictures.length > 0 && <Zoom kit={kit} onClose={close} />}
      {props.picking ? <Picker kit={kit} /> : (
        <>
          <Top onBack={props.onBack} middle={props.position} onBin={props.onBin} busy={props.busy} />
          <Toast msg={props.toast} />
          {!inBar && <Problem msg={props.problem} />}
          {/* Nothing can be changed while it saves: what is on screen is what is saved. */}
          <fieldset disabled={props.saving} style={{ display: 'contents' }}>
          {props.onOther && <TextLink disabled={props.busy} onClick={props.onOther}>Choose another event from this flyer</TextLink>}
          {stage.s === 'event' && (props.add ? <MissingDate {...situation} about={stage.about} add={props.add} onAdd={props.onAdd} /> : <EventCard kit={kit} about={stage.about} />)}
          {stage.s === 'off' && <OffUntil {...situation} about={stage.about} off={stage.off} view={props.off} onPause={props.onPause} onLeave={props.onLeave} />}
          {stage.s === 'cancel' && <CancelMoveCard kit={kit} about={stage.about} job={stage.job} />}
          {stage.s === 'dates' && <GuestCard kit={kit} about={stage.about} />}
          {stage.s === 'ask' && <AskCard kit={kit} why={stage.why} near={stage.near} />}
          {stage.s === 'several' && (
            <>
              <Verdict kit={kit} label={`${stage.names.length} events on one flyer`} tone="amb" />
              <p className="p3-warn">Pick the one to save. Saving closes this flyer, so do the others from their event pages.</p>
              <h2 className="p3-h2">Which one is it about?</h2>
              <ul className="p3-card p3-list">{stage.names.map((n, i) => <Pick key={`${i}-${n}`} title={n} onClick={() => set({ ...d, ev: i, k: {} })} />)}</ul>
            </>
          )}
          {stage.s === 'unread' && (
            <>
              <Verdict kit={kit} label="Could not read it" tone="amb" />
              <p className="p3-warn">We could not read this flyer, so nothing can be saved from it yet. Try reading it again.</p>
              <Btn line disabled={props.busy} onClick={props.onReadAgain}>Try reading it again</Btn>
            </>
          )}
          {stage.s === 'later' && (
            <>
              <Verdict kit={kit} label="Do this one on the event page" tone="" />
              <p className="p3-warn">Flyers that say paused but not until when, that show several events with one cancelled or moved, or that list several dates with no guests, cannot be saved from here yet.</p>
            </>
          )}
          </fieldset>
        </>
      )}
    </div>
  );
}
