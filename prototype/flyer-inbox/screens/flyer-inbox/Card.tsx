// One flyer, checked and saved. Ticks and answers live in the inbox state, so they survive going back.
import { Bar, BIG, BLOCK, Box, Btn, Opt, Pic, Pick, TextLink, Toast, TONE, Top, type ScreenProps } from './parts';
import {
  CHANGES, CROPS, EVENTS, flyerArt, HELD, NEW_EVENT, NOT_SURE, OWN_PICTURE_DATES, POSTER_DATES, TODAY, VENUES,
  type Draft, type Item,
} from './data';

type Props = ScreenProps & { item: Item; onZoom: () => void };
type Kit = Props & {
  d: Draft;
  text: (key: string, value: string) => void;
  tick: (key: string, value: boolean) => void;
  finish: (msg: string, stay?: boolean) => void;
};

const COLUMN = { display: 'flex', flexDirection: 'column', gap: 8 } as const;
const TWO = { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 } as const;
const LABEL = { fontWeight: 700, fontSize: 14 } as const;
const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

function Verdict({ kit, label, tone, known }: { kit: Kit; label: string; tone: Item['tone']; known?: boolean }) {
  const { item } = kit;
  const e = known && item.ev ? EVENTS[item.ev] : null;
  return (
    <>
      <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
        <button type="button" onClick={kit.onZoom} aria-label="See the flyer bigger" style={{ width: 112, flex: 'none', padding: 0, border: 0, background: 'none' }}>
          <Pic title={item.title} hue={item.hue} />
          <span className="p3-note">Tap to zoom</span>
        </button>
        <div className="p3-grow" style={{ ...COLUMN, gap: 4, alignItems: 'flex-start' }}>
          <span className={`p3-tag ${TONE[tone]}`}>{label}</span>
          {e ? (
            <>
              <button type="button" onClick={() => kit.leave('event')} style={{ ...BIG, padding: 0, border: 0, background: 'none', textAlign: 'left', textDecoration: 'underline', textUnderlineOffset: 3, minHeight: 44 }}>{e.name}</button>
              <p className="p3-note">{e.venue}<br />{e.when}</p>
              <TextLink onClick={() => kit.set({ ...kit.state, picking: true, toast: '' })}>Not this event?</TextLink>
            </>
          ) : (
            <>
              <p style={{ ...BIG, margin: 0 }}>{item.name || 'Shared picture'}</p>
              <p className="p3-note">{item.date}</p>
            </>
          )}
        </div>
      </div>
      {item.words && (
        <div className="p3-card">
          <p className="p3-note">Words sent with the flyer</p>
          <p style={{ margin: 0 }}>&ldquo;{item.words}&rdquo;</p>
        </div>
      )}
    </>
  );
}

function MailAsk({ kit, about }: { kit: Kit; about: string }) {
  const m = kit.d.t.mail;
  return (
    <div className="p3-card">
      <strong>{HELD} people have a place on {kit.item.date}.</strong>
      <p className="p3-note" style={{ marginBottom: 8 }}>Who gets an email about {about}?</p>
      <div style={TWO}>
        <Opt on={m === 'all'} onClick={() => kit.text('mail', 'all')}>Email the {HELD} people</Opt>
        <Opt on={m === 'none'} onClick={() => kit.text('mail', 'none')}>Email nobody</Opt>
      </div>
    </div>
  );
}
const mailed = (m?: string) => (m === 'all' ? ` ${HELD} people emailed.` : ' Nobody emailed.');

function ArtCard({ kit }: { kit: Kit }) {
  const { item, d } = kit;
  const e = EVENTS[item.ev!];
  const every = d.t.scope === 'every';
  const date = item.needDate ? d.t.date ?? '' : item.date;
  return (
    <>
      <Verdict kit={kit} label="New picture" tone="grn" known />
      {item.needDate ? (
        <>
          <h2 className="p3-h2">Which date is it for?</h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
            {e.next.map((x) => <Opt key={x} on={date === x} onClick={() => kit.text('date', x)}>{x}</Opt>)}
          </div>
        </>
      ) : <p style={{ margin: 0 }}>Everything on the flyer matches the calendar. Only the picture is new.</p>}
      <div style={TWO}>
        {[['Now', (item.hue + 150) % 360], ['Flyer', item.hue]].map(([cap, hue]) => (
          <div key={cap}>
            <p className="p3-note" style={{ ...LABEL, textTransform: 'uppercase' }}>{cap}</p>
            <Pic title={item.title} hue={Number(hue)} />
          </div>
        ))}
      </div>
      {every && (
        <div className="p3-card">
          <strong>2 dates have their own picture</strong>
          <p className="p3-note">They keep it unless you tick them.</p>
          <div className="p3-checks">
            {OWN_PICTURE_DATES.map((x) => (
              <label key={x} className="p3-check">
                <input type="checkbox" style={{ flex: 'none' }} checked={!!d.k[x]} onChange={(ev) => kit.tick(x, ev.target.checked)} />
                <span className="p3-grow">Replace the picture on {x}</span>
              </label>
            ))}
          </div>
        </div>
      )}
      {every ? (
        <Bar>
          <Btn onClick={() => kit.finish(`Saved: new picture on ${e.name}, every week.`)}>Save for every {e.day || 'date'}</Btn>
          <Btn line onClick={() => kit.text('scope', '')}>Back</Btn>
        </Bar>
      ) : (
        <Bar why={date ? undefined : e.day ? 'Pick the date first, or use it for every week.' : 'Pick the date first.'}>
          <Btn disabled={!date} onClick={() => kit.finish(`Saved: new picture on ${e.name}, ${date} only.`)}>Use for {date || 'one date'} only</Btn>
          {e.day && <Btn line onClick={() => kit.text('scope', 'every')}>Use for every {e.day}</Btn>}
        </Bar>
      )}
    </>
  );
}

function TickRow({ on, title, onClick, children }: { on: boolean; title: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick} className="p3-card" style={{ width: '100%', textAlign: 'left', ...(on ? { borderColor: 'var(--fg)' } : null) }}>
      <span style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, fontWeight: 700 }}>{title}<Box on={on} /></span>
      <span style={{ display: 'grid', gridTemplateColumns: '48px minmax(0, 1fr)', gap: '2px 8px', fontSize: 15, marginTop: 6 }}>{children}</span>
    </button>
  );
}

function ChangedCard({ kit }: { kit: Kit }) {
  const { item, d } = kit;
  const picked = CHANGES.filter((c) => d.k[c.id]);
  const n = picked.length + (d.k.pic ? 1 : 0);
  const mail = picked.some((c) => c.mail);
  const why = !n ? 'Tap what to use first.' : mail && !d.t.mail ? 'Say who gets an email first.' : undefined;
  const name = EVENTS[item.ev!].name;
  const vals = (now: string, flyer: string) => (
    <>
      <span className="p3-mut" style={{ fontSize: 13 }}>Now</span><span className="p3-mut">{now}</span>
      <span className="p3-mut" style={{ fontSize: 13 }}>Flyer</span><b>{flyer}</b>
    </>
  );
  return (
    <>
      <Verdict kit={kit} label="Something changed" tone="amb" known />
      <p style={{ margin: 0 }}><b>6 things on the flyer differ from the calendar, and the picture is new.</b> Tap the ones to use. Only {item.date} changes.</p>
      <TickRow on={!!d.k.pic} title="Picture" onClick={() => kit.tick('pic', !d.k.pic)}>{vals('The older flyer', 'This flyer')}</TickRow>
      {CHANGES.map((c) => (
        <TickRow key={c.id} on={!!d.k[c.id]} title={c.field} onClick={() => kit.tick(c.id, !d.k[c.id])}>
          {vals(c.now, c.flyer)}
          <img src={flyerArt(item.title, item.hue, c.crop)} alt={`The ${c.field.toLowerCase()} on the flyer`} style={{ gridColumn: '1 / -1', width: '100%', height: 34, objectFit: 'cover', borderRadius: 6, marginTop: 6 }} />
        </TickRow>
      ))}
      {mail && <MailAsk kit={kit} about="the new time or venue" />}
      <TextLink onClick={() => kit.leave('editor')}>Changing every week from now on? Open the event</TextLink>
      <Bar why={why}>
        <Btn disabled={!!why} onClick={() => kit.finish(`Saved: ${plural(n, 'change')} on ${name}, ${item.date} only.${mail ? mailed(d.t.mail) : ''}`)}>
          {n ? `Save ${plural(n, 'change')} to ${item.date}` : `Save to ${item.date}`}
        </Btn>
      </Bar>
    </>
  );
}

function CancelMoveCard({ kit }: { kit: Kit }) {
  const { item, d } = kit;
  const moved = item.kind === 'moved';
  const e = EVENTS[item.ev!];
  const leaveIt = <Btn line onClick={() => kit.finish('Left as it is. The flyer is binned.')}>{moved ? 'Do not move it' : 'It is not cancelled'}</Btn>;
  const why = d.t.mail ? undefined : 'Say who gets an email first.';
  return (
    <>
      <Verdict kit={kit} label={moved ? 'Flyer says moved' : 'Flyer says cancelled'} tone="red" known />
      {moved ? (
        <div className="p3-card">
          <p className="p3-note">The flyer says this date has moved</p>
          <p style={{ ...BIG, margin: 0, display: 'flex', flexWrap: 'wrap', gap: 10 }}><s className="p3-mut">{item.date}</s><span aria-hidden="true">&rarr;</span><span>{item.to}</span></p>
          <p className="p3-note" style={{ marginTop: 6 }}>Moving keeps the same event page and the people on it.</p>
        </div>
      ) : (
        <>
          <p className="p3-error" style={{ fontWeight: 600 }}>The flyer says {item.date} is cancelled.</p>
          <p className="p3-note">Other dates of {e.name} stay as they are.</p>
        </>
      )}
      {item.sold ? (
        <>
          <p className="p3-warn"><b>{item.sold} tickets are sold for {item.date}.</b> It cannot be {moved ? 'moved' : 'cancelled'} from here. Open the event to sort out the tickets first.</p>
          <Bar><Btn onClick={() => kit.leave('event')}>Open the event</Btn>{leaveIt}</Bar>
        </>
      ) : (
        <>
          <MailAsk kit={kit} about={moved ? 'the new date' : 'the cancelled date'} />
          <Bar why={why}>
            <Btn red disabled={!!why} onClick={() => kit.finish(`${moved ? `Moved: ${e.name} from ${item.date} to ${item.to}.` : `Cancelled: ${e.name}, ${item.date}.`}${mailed(d.t.mail)}`)}>
              {moved ? `Move it to ${item.to}` : `Cancel ${item.date}`}
            </Btn>
            {leaveIt}
          </Bar>
        </>
      )}
    </>
  );
}

function DatesCard({ kit }: { kit: Kit }) {
  const live = POSTER_DATES.filter((r) => !r.gone && r.now !== r.fl);
  // Empty dates start ticked; a guest that would be replaced is left for the person to tick.
  const on = (date: string, now?: string) => kit.d.k[date] ?? !now;
  const n = live.filter((r) => on(r.d, r.now)).length;
  const row = (r: (typeof live)[number]) => (
    <button key={r.d} type="button" className="p3-check" aria-pressed={on(r.d, r.now)} onClick={() => kit.tick(r.d, !on(r.d, r.now))} style={{ width: '100%', textAlign: 'left', background: 'none', borderWidth: '1px 0 0', padding: '8px 0' }}>
      <Box on={on(r.d, r.now)} />
      <span className="p3-grow">
        <b style={BLOCK}>{r.d}</b>
        <span className="p3-row-s">{r.now ? <>Now {r.now} &rarr; flyer </> : <>No guest yet &rarr; </>}<b>{r.fl}</b></span>
      </span>
    </button>
  );
  const still = (date: string, note: string) => (
    <div key={date} className="p3-check"><span className="p3-grow"><b style={BLOCK}>{date}</b><span className="p3-row-s">{note}</span></span></div>
  );
  const group = (title: string, body: React.ReactNode) => (
    <>
      <h2 className="p3-h2">{title}</h2>
      <div className="p3-card p3-checks">{body}</div>
    </>
  );
  return (
    <>
      <Verdict kit={kit} label="Guests for 10 dates" tone="" known />
      <p style={{ margin: 0 }}>The poster names a guest for each date. This saves <b>the guest only</b>, date by date.</p>
      {group('Guest to add (ticked for you)', live.filter((r) => !r.now).map(row))}
      {group('Guest would be replaced (you tick)', live.filter((r) => r.now).map(row))}
      {group('Nothing to do', [
        ...POSTER_DATES.filter((r) => !r.gone && r.now === r.fl).map((r) => still(r.d, `${r.fl}: already right`)),
        ...POSTER_DATES.filter((r) => r.gone).map((r) => still(r.d, `${r.gone}: left alone`)),
      ])}
      <Bar why={n ? undefined : 'Tick at least one date.'}>
        <Btn disabled={!n} onClick={() => kit.finish(`Saved: guest on ${plural(n, 'date')} of ${EVENTS[kit.item.ev!].name}.`)}>Save the guest on {plural(n, 'date')}</Btn>
      </Bar>
    </>
  );
}

function NewCard({ kit }: { kit: Kit }) {
  const { item, d: { t } } = kit;
  const blank = !!item.blank;
  const v = (key: keyof typeof NEW_EVENT) => t[key] ?? (blank ? '' : NEW_EVENT[key]);
  const name = t.name ?? item.name ?? '';
  const date = v('date');
  const weekday = date ? new Date(`${date}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'long', timeZone: 'UTC' }) : 'week';
  const past = !!date && date < TODAY;
  const venue = v('venue');
  const choosing = !venue || !!t.venuePick;
  const venueCity = VENUES.find((x) => x.name === venue)?.city;
  const check = (key: 'start' | 'price') => !blank && t[key] === undefined && (
    <>
      <span className="p3-tag p3-tag-warn" style={{ marginLeft: 8 }}>Check this</span>
      <img src={flyerArt(item.title, item.hue, CROPS[key])} alt="Where this was read on the flyer" style={{ ...BLOCK, height: 34, objectFit: 'cover', borderRadius: 6, margin: '6px 0' }} />
    </>
  );
  const missing = [!name.trim() && 'name', !date && 'date', !v('start') && 'time', choosing && 'venue', !t.freq && 'one date or every week'].filter(Boolean);
  const why = past ? 'Pick a coming date first.' : missing.length ? `Still needed: ${missing.join(', ')}.` : undefined;
  const input = (key: string, type: string, value: string, label?: string) => (
    <input className="p3-in" style={{ ...BLOCK, minWidth: 0, minHeight: 48 }} type={type} aria-label={label} value={value} onChange={(e) => kit.text(key, e.target.value)} />
  );
  return (
    <>
      <Verdict kit={kit} label="New event" tone="" />
      {blank
        ? <p className="p3-warn">We could not read this flyer, so the boxes are empty. Fill them in from the picture.</p>
        : <p style={{ margin: 0 }}>We found no event like this on the calendar. Check the words against the flyer, then put it live.</p>}
      <TextLink onClick={() => kit.set({ ...kit.state, picking: true, toast: '' })}>Not new? Pick the event it belongs to</TextLink>
      <label className="p3-field">Name{input('name', 'text', name)}</label>
      <label className="p3-field">Date{input('date', 'date', date)}</label>
      {past && <p className="p3-error">That date has passed. Pick a coming date to put it live.</p>}
      <div>
        <span style={LABEL}>How often?</span>
        <div style={{ ...TWO, marginTop: 4 }}>
          <Opt on={t.freq === 'one'} onClick={() => kit.text('freq', 'one')}>One date only</Opt>
          <Opt on={t.freq === 'every'} onClick={() => kit.text('freq', 'every')}>Every {weekday}</Opt>
        </div>
      </div>
      <div>
        <span style={LABEL}>Time</span>{check('start')}
        <div style={TWO}>{input('start', 'time', v('start'), 'Starts')}{input('end', 'time', v('end'), 'Ends')}</div>
        <p className="p3-note">Starts, then ends</p>
      </div>
      <div>
        <span style={LABEL}>Venue</span>
        {!choosing ? (
          <div className="p3-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <span><b>{venue}</b><br /><span className="p3-note">{venueCity}</span></span>
            <TextLink onClick={() => kit.text('venuePick', '1')}>Change</TextLink>
          </div>
        ) : (
          <ul className="p3-card p3-list">
            {VENUES.map((x) => (
              <Pick key={x.name} title={x.name} sub={x.city} onClick={() => kit.set({ ...kit.state, drafts: { ...kit.state.drafts, [item.id]: { ...kit.d, t: { ...t, venue: x.name, venuePick: '' } } } })} />
            ))}
            <Pick title="Add a new venue" sub="Name and postcode. The city comes from the venue." onClick={() => kit.leave('venue')} />
          </ul>
        )}
      </div>
      <div>
        <label htmlFor="new-price" style={LABEL}>Price</label>{check('price')}
        <input id="new-price" className="p3-in" style={{ ...BLOCK, minHeight: 48 }} value={v('price')} onChange={(e) => kit.text('price', e.target.value)} />
      </div>
      <label className="p3-field">Description
        <textarea className="p3-in" style={{ ...BLOCK, minHeight: 84 }} value={v('words')} onChange={(e) => kit.text('words', e.target.value)} />
      </label>
      <Bar why={why}>
        <Btn disabled={!!why} onClick={() => kit.finish(`Live: ${name} is on the calendar${t.freq === 'every' ? ', every week.' : '.'}`)}>Go live</Btn>
      </Bar>
    </>
  );
}

/** The flyer is for an event the person names: it is then checked like any other. */
function choose(kit: Kit, evId: string) {
  const { item, state } = kit;
  const unread = item.kind === 'unread' || !!item.blank;
  // A date the chosen event does not have is asked for again.
  const needDate = unread || item.needDate || (evId !== 'new' && !EVENTS[evId].next.includes(item.date));
  // As drawn, the flyer is then only a new picture: say so when it had said more than that.
  const dropped = ['cancel', 'moved', 'changed', 'dates'].includes(item.kind) ? ' Only its picture is offered here. Nothing else on it is applied.' : '';
  const next: Item = evId === 'new'
    ? { ...item, kind: 'new', ev: undefined, blank: unread, name: unread ? '' : item.ev ? EVENTS[item.ev].name : item.name }
    : { ...item, kind: 'art', ev: evId, blank: false, needDate, date: needDate ? '' : item.date };
  const drafts = { ...state.drafts };
  delete drafts[item.id];
  kit.set({
    ...state, picking: false, drafts,
    toast: evId === 'new' ? '' : `Checked again against ${EVENTS[evId].name}.${dropped}`,
    items: state.items.map((x) => (x.id === item.id ? next : x)),
  });
  window.scrollTo(0, 0);
}

const eventRow = (kit: Kit, key: string) => (
  <Pick key={key} title={EVENTS[key].name} sub={`${EVENTS[key].venue} \u00b7 ${EVENTS[key].when}`} onClick={() => choose(kit, key)} />
);

function AskCard({ kit }: { kit: Kit }) {
  const unread = kit.item.kind === 'unread';
  return (
    <>
      <Verdict kit={kit} label={unread ? 'Could not read it' : 'Not sure which event'} tone="amb" />
      <p className="p3-warn">{unread ? 'We could not read this flyer. Nothing is lost: tell us which event it is for.' : 'This could be more than one of your events, so nothing is picked.'}</p>
      <h2 className="p3-h2">Which event is this flyer for?</h2>
      <ul className="p3-card p3-list">
        {!unread && NOT_SURE.map((k) => eventRow(kit, k))}
        <Pick title={unread ? 'Search your events' : 'Another event'} sub="Search by event or venue" onClick={() => kit.set({ ...kit.state, picking: true, toast: '' })} />
        <Pick title="It is a new event" sub="Not on the calendar yet" onClick={() => choose(kit, 'new')} />
      </ul>
      {unread && <TextLink onClick={() => kit.set({ ...kit.state, toast: 'Reading it again.' })}>Try reading it again</TextLink>}
    </>
  );
}

function Picker({ kit }: { kit: Kit }) {
  const q = kit.d.t.search ?? '';
  const found = Object.keys(EVENTS).filter((k) => `${EVENTS[k].name} ${EVENTS[k].venue}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <>
      <Top back="Back to the flyer" onBack={() => kit.set({ ...kit.state, picking: false })} />
      <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
        <button type="button" onClick={kit.onZoom} aria-label="See the flyer bigger" style={{ width: 72, flex: 'none', padding: 0, border: 0, background: 'none' }}><Pic title={kit.item.title} hue={kit.item.hue} /></button>
        <h1 className="p3-name">Which event is this flyer for?</h1>
      </div>
      <input className="p3-in" style={{ ...BLOCK, minHeight: 48 }} type="search" placeholder="Search by event or venue" aria-label="Search by event or venue" value={q} onChange={(e) => kit.text('search', e.target.value)} />
      <ul className="p3-card p3-list">
        {found.map((k) => eventRow(kit, k))}
        <Pick title="It is a new event" sub="Not on the calendar yet" onClick={() => choose(kit, 'new')} />
      </ul>
    </>
  );
}

export default function Card(props: Props) {
  const { item, state, set } = props;
  const d = state.drafts[item.id] ?? { t: {}, k: {} };
  const draft = (next: Draft) => set({ ...state, drafts: { ...state.drafts, [item.id]: next } });
  const kit: Kit = {
    ...props,
    d,
    text: (key, value) => draft({ ...d, t: { ...d.t, [key]: value } }),
    tick: (key, value) => draft({ ...d, k: { ...d.k, [key]: value } }),
    // Saved or binned: on to the next card, or back to the list when none is left.
    finish: (msg, stay) => {
      const items = state.items.filter((x) => x.id !== item.id);
      const next = stay ? undefined : items.find((x) => x.kind !== 'reading');
      set({ ...state, items, toast: msg, picking: false, done: [{ title: item.title, hue: item.hue, msg }, ...state.done], screen: next ? 'card' : 'inbox', id: next?.id ?? null });
      window.scrollTo(0, 0);
    },
  };
  const todo = state.items.filter((x) => x.kind !== 'reading');
  return (
    <div className="p3-stack">
      {state.picking ? <Picker kit={kit} /> : (
        <>
          <Top
            onBack={() => set({ ...state, screen: 'inbox', id: null })}
            middle={`${todo.findIndex((x) => x.id === item.id) + 1} of ${todo.length}`}
            onBin={() => kit.finish('Binned. Nothing on the calendar changed.')}
          />
          <Toast msg={state.toast} />
          {item.kind === 'art' && <ArtCard kit={kit} />}
          {item.kind === 'changed' && <ChangedCard kit={kit} />}
          {(item.kind === 'cancel' || item.kind === 'moved') && <CancelMoveCard kit={kit} />}
          {item.kind === 'dates' && <DatesCard kit={kit} />}
          {item.kind === 'new' && <NewCard kit={kit} />}
          {(item.kind === 'unsure' || item.kind === 'unread') && <AskCard kit={kit} />}
        </>
      )}
    </div>
  );
}
