// Prototype only: every organiser screen drawn in the Weekly screen's layout (owner 2026-12-23: recolour is not enough).
// Real parts: the night timeline, chips, tiles, facts and sticky bar CSS of the event page. Made-up data.
import { useState, type ReactNode } from 'react';
import { House, Calendar, Ticket, User } from 'lucide-react';
import { NightTimeline } from '@/modules/organiser/p3/new/SheetSession';
import type { SessForm } from '@/modules/organiser/p3/data/sessions';
import { VenueFind } from './VenueFind';
import '@/modules/organiser/p3/theme/p3.css';
import '@/modules/organiser/p3/v2/eventShell.css';
import '@/modules/organiser/p3/v2/nightBody.css';
import '@/modules/organiser/p3/v2/nightHub.css';
import './look.css';

const who = (name: string, role = 'teacher') => ({ profileId: name, name, role });
const s = (type: string, title: string, start: string, end: string, levels: string[], people: ReturnType<typeof who>[]): SessForm =>
  ({ type, title, start, end, levels, roomId: null, people });
const NIGHT = [
  s('class', 'Beginners class', '20:00', '21:00', ['beginner'], [who('Ana'), who('Marco')]),
  s('class', 'Improvers class', '21:00', '22:00', ['intermediate'], [who('Sofia')]),
  s('party', 'Social', '22:00', '02:00', [], [who('DJ Leo', 'dj')]),
];
const initials = (n: string) => n.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();

const Person = ({ name, tag }: { name: string; tag?: string }) => (
  <span className="nb-pill"><i className="lk-av">{initials(name)}</i>{name}{tag && <span className="nb-tag">{tag}</span>}</span>
);
const Times = ({ sessions = NIGHT }: { sessions?: SessForm[] }) => (
  <NightTimeline sessions={sessions} onOpen={() => undefined} person={(p) => <Person name={p.name} />} />
);
const Add = ({ children, onClick }: { children: ReactNode; onClick?: () => void }) => <button type="button" className="nb-add" onClick={onClick}>+ {children}</button>;
type Chip = string | { t: string; on?: boolean; go?: () => void };
const Chips = ({ list }: { list: Chip[] }) => (
  <div className="nb-chips">
    {list.map((c) => {
      const x = typeof c === 'string' ? { t: c } : c;
      return <button key={x.t} type="button" className={x.on ? 'nb-chip lk-on' : 'nb-chip'} onClick={x.go}>{x.t}</button>;
    })}
  </div>
);
const Tiles = ({ list }: { list: [string, string][] }) => (
  <div className="nh-tiles" data-cols={list.length}>
    {list.map(([n, l]) => <button key={l} type="button" className="nh-tile"><span className="nh-num">{n}</span><span className="nh-lab">{l}</span></button>)}
  </div>
);
const Head = ({ children }: { children: ReactNode }) => <h3 className="lk-head">{children}</h3>;
const Note = ({ children }: { children: ReactNode }) => <p className="nb-why">{children}</p>;
const Red = ({ children }: { children: ReactNode }) => <button type="button" className="nb-cancel">{children}</button>;
const Word = ({ children }: { children: ReactNode }) => <button type="button" className="lk-word">{children}</button>;
const Facts = ({ rows }: { rows: [string, ReactNode][] }) => (
  <div className="nb-facts">
    {rows.map(([l, v]) => (
      <button key={l} type="button" className="nb-fact">
        <span className="nb-fact-main"><span className="nb-fact-l">{l}</span><span className="nb-fact-v">{v}</span></span>
        <span className="nb-fact-go">{'\u203a'}</span>
      </button>
    ))}
  </div>
);
const Input = ({ label, value = '', placeholder, rows }: { label: string; value?: string; placeholder?: string; rows?: number }) => (
  <label className="lk-field"><span>{label}</span>
    {rows ? <textarea rows={rows} defaultValue={value} placeholder={placeholder} /> : <input defaultValue={value} placeholder={placeholder} />}
  </label>
);

type Tab = 'Home' | 'Events' | 'Tickets' | 'You';
const TABS = [['Home', House], ['Events', Calendar], ['Tickets', Ticket], ['You', User]] as const;

function Shell({ back, title, small, arrows, pill, tab, secondary, main, children }: {
  back?: string; title: string; small?: string; arrows?: boolean; pill?: string; tab?: Tab; secondary?: string; main?: string; children: ReactNode;
}) {
  return (
    <div className="p3-theme p3-frame lk" data-tab={tab ? '' : undefined} data-bar={main ? '' : undefined}>
      <div className="ev2 ev2-look ev2-page evs-page">
        <div className="evs-top">
          {back ? <a className="evs-back" href="#back" onClick={(e) => e.preventDefault()}>{'\u2039'} {back}</a> : <span />}
          {pill && <span className="evs-pill lk-live">{pill}</span>}
        </div>
        <div className="evs-date">
          {arrows && <button type="button" className="evs-arrow" disabled>{'\u2039'}</button>}
          <div className="evs-mid"><h1 className="evs-l1">{title}</h1>{small && <div className="evs-l2">{small}</div>}</div>
          {arrows && <button type="button" className="evs-arrow">{'\u203a'}</button>}
        </div>
        <div className="nb-root">{children}</div>
        {main && (
          <div className="evs-foot">
            <div className={secondary ? 'evs-btns' : 'evs-btns lk-one'}>
              {secondary && <button type="button" className="evs-btn evs-see">{secondary}</button>}
              <button type="button" className="evs-btn evs-share">{main}</button>
            </div>
          </div>
        )}
      </div>
      {tab && (
        <nav className="lk-tabs">
          {TABS.map(([t, Icon]) => <span key={t} className={t === tab ? 'on' : ''}><Icon size={20} />{t}</span>)}
        </nav>
      )}
    </div>
  );
}

/** The venue chip opens the "Find it by" search, the same everywhere. */
function Venue({ children, mode = 'every', extra }: { children: (open: () => void) => ReactNode; mode?: 'every' | 'night'; extra?: ReactNode }) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  return (
    <>
      {children(() => setOpen(true))}
      {open && <VenueFind current="v1" currentName="The Vaults Bar, Soho" mode={mode} dateWords="Fri 11 Dec" changed={false} extra={extra}
        onSave={async () => ({ ok: true })} onBack={close} onClose={close} {...({} as object)} />}
    </>
  );
}

const DATES = ['Fri 11 Dec', 'Fri 18 Dec', 'Fri 25 Dec', 'Fri 1 Jan', 'Fri 8 Jan', 'Fri 15 Jan'];

/** The one event screen. Weekly, one date, edit night and settings are all this. */
const EventScreen = ({ mode }: { mode: 'every' | 'date' | 'edit' | 'settings' }) => (
  <Venue mode={mode === 'settings' || mode === 'every' ? 'every' : 'night'}>{(venue) => (
    <Shell back={mode === 'date' ? 'Event' : 'Events'} pill="Live" title={mode === 'settings' ? 'Every Friday' : 'Fri 11 Dec'} small="Bachata Fridays" arrows={mode !== 'settings'}
      secondary="See it as dancers see it" main={mode === 'settings' ? 'Share this event' : 'Share Fri 11 Dec'}>
      <Times />
      <Add>Add a class or party</Add>
      <Chips list={[{ t: 'Venue', go: venue }, 'Tickets', 'Flyer', 'Video', 'Description']} />
      <Tiles list={[['105', 'Sold'], ['4', 'Guests'], ['Off', 'Raffle']]} />
      <Facts rows={[['Name', 'Bachata Fridays'], ['Venue', 'The Vaults Bar'], ['Music', 'Bachata'], ['Repeats', 'Every Friday, keeps going'], ['Organisers', 'Bachata Fridays']]} />
      <Chips list={[...(mode === 'every' ? ['Add a date'] : []), 'All dates', 'History', 'Organisers']} />
      <Red>{mode === 'settings' ? 'Hide or end this event' : 'Cancel Fri 11 Dec'}</Red>
    </Shell>
  )}</Venue>
);

const SCREENS: Record<string, () => JSX.Element> = {};

export const LOOK_KEYS = Object.keys(SCREENS);
export default function Look({ go }: { go: string }) {
  const Cur = SCREENS[go];
  return <Cur />;
}
