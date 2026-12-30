// The flyers that are not one picture for one date.
import type { ReactNode } from 'react';
import { Bar, Btn, Pic, Pick, TextLink, Toast, Top, type ScreenProps } from './parts';
import {
  ADD_DATE_ITEM, HELD, MORE_ORGANISERS, ORGANISER_PAGES, ORGANISERS, SAME_NAME_GUESTS, SEVERAL, SPLIT_ITEMS, stateFor,
  type Draft, type NwKind,
} from './data';

const HEAD: Record<NwKind, [string, string]> = {
  two: ['2 pictures, one flyer', 'Shared together, so read as front and back.'],
  several: ['3 events on one poster', 'Do them one at a time.'],
  words: ['Cancelled tonight?', 'A message with no picture.'],
  off: ['Off until February', 'Friday Fusion, The Sample Hall'],
  adddate: ['A date you do not have', 'Harbour Party, Placeholder Social Club'],
  who: ['New event', 'Winter Workshop, Sat 16 Jan'],
  monthly: ['A monthly event', 'Also used for courses and festivals.'],
};

const Fact = ({ title, children }: { title: string; children: ReactNode }) => (
  <div className="p3-card"><strong>{title}</strong><p className="p3-note">{children}</p></div>
);

export default function NewSituation({ state, set, leave }: ScreenProps) {
  const kind = state.nw!;
  const d: Draft = state.drafts[kind] ?? { t: {}, k: {} };
  const text = (key: string, value: string) => set({ ...state, drafts: { ...state.drafts, [kind]: { ...d, t: { ...d.t, [key]: value } } } });
  const open = (id: string) => { set({ ...stateFor(id), done: state.done, drafts: state.drafts }); window.scrollTo(0, 0); };
  const inbox = () => set({ ...stateFor('inbox'), done: state.done, drafts: state.drafts });
  const finish = (msg: string, title: string, hue: number) => {
    set({ ...stateFor('inbox'), toast: msg, done: [{ title, hue, msg }, ...state.done] });
    window.scrollTo(0, 0);
  };
  const split = () => {
    const next = stateFor('inbox');
    set({ ...next, items: [...next.items, ...SPLIT_ITEMS], done: state.done, drafts: state.drafts, toast: 'Split into 2 flyers. Each one has its own card.' });
    window.scrollTo(0, 0);
  };
  // The same picker as any card.
  const rematch = () => {
    const next = stateFor('inbox');
    set({ ...next, screen: 'card', id: ADD_DATE_ITEM.id, picking: true, items: [ADD_DATE_ITEM, ...next.items], done: state.done, drafts: state.drafts });
    window.scrollTo(0, 0);
  };
  const q = (d.t.search ?? '').toLowerCase();
  const organisers = d.t.all ? [...ORGANISERS, ...MORE_ORGANISERS].filter((o) => o.name.toLowerCase().includes(q)) : ORGANISERS;
  const [title, sub] = HEAD[kind];
  return (
    <div className="p3-stack">
      <Top onBack={inbox} onBin={() => finish('Binned. Nothing on the calendar changed.', title, 220)} />
      <Toast msg={state.toast} />
      <h1 className="p3-name">{title}</h1>
      <p className="p3-note">{sub}</p>

      {kind === 'two' && (
        <>
          <div style={{ display: 'flex', gap: 8 }}><Pic title="WINTER BALL" hue={260} width={84} /><Pic title="TIMETABLE" hue={260} width={84} /></div>
          <Fact title="Sunday Social, Sun 10 Jan">New picture and new times</Fact>
          <Bar>
            <Btn onClick={() => open('changed')}>Check the changes</Btn>
            <Btn line onClick={split}>These are 2 separate flyers</Btn>
          </Bar>
        </>
      )}

      {kind === 'several' && (
        <>
          <Pic title="JANUARY" hue={20} width={84} />
          <ul className="p3-card p3-list">
            {SEVERAL.map((r) => <Pick key={r.id} title={r.title} sub={r.sub} tag={r.tag} onClick={() => open(r.id)} />)}
          </ul>
        </>
      )}

      {kind === 'words' && (
        <>
          <div className="p3-card"><p style={{ margin: 0 }}>&ldquo;Sorry all, no Tuesday Practice tonight, the heating is broken&rdquo;</p></div>
          <Fact title="Tuesday Practice, Tue 12 Jan">Example Dance Studio, 7:30pm</Fact>
          <p className="p3-warn">{HELD} people have a place. Do you want them emailed?</p>
          <Bar>
            <Btn red onClick={() => finish(`Cancelled: Tuesday Practice, Tue 12 Jan. ${HELD} people emailed.`, 'TUESDAY PRACTICE', 340)}>Cancel Tue 12 Jan and email {HELD}</Btn>
            <Btn line onClick={() => finish('Cancelled: Tuesday Practice, Tue 12 Jan. Nobody emailed.', 'TUESDAY PRACTICE', 340)}>Cancel Tue 12 Jan, no email</Btn>
            <Btn line onClick={() => finish('Left as it is. The message is binned.', 'TUESDAY PRACTICE', 340)}>It is not cancelled</Btn>
          </Bar>
        </>
      )}

      {kind === 'off' && (
        <>
          <Pic title="BACK IN FEB" hue={200} width={84} />
          <Fact title="These nights would be off">Fri 8, 15, 22 and 29 Jan. Back on Fri 5 Feb.</Fact>
          <Bar>
            <Btn red onClick={() => finish('Paused: Friday Fusion, back on Fri 5 Feb.', 'BACK IN FEB', 200)}>Pause until Fri 5 Feb</Btn>
            <Btn line onClick={() => finish('Left as it is. The flyer is binned.', 'BACK IN FEB', 200)}>It is not off</Btn>
          </Bar>
        </>
      )}

      {kind === 'adddate' && (
        <>
          <Pic title="HARBOUR PARTY" hue={190} width={84} />
          <Fact title="Sat 20 Feb is not on the calendar">The calendar only has Sat 23 Jan.</Fact>
          <p className="p3-warn">A newer flyer for this event arrived after this one.</p>
          <Bar>
            <Btn onClick={() => finish('Added: Harbour Party, Sat 20 Feb, with this picture.', 'HARBOUR PARTY', 190)}>Add Sat 20 Feb with this picture</Btn>
            <Btn line onClick={rematch}>Not this event?</Btn>
          </Bar>
        </>
      )}

      {kind === 'who' && (
        <>
          <h2 className="p3-h2">Who is the organiser?</h2>
          <p className="p3-note">The flyer does not say for sure. Pick one.</p>
          {d.t.all && <input className="p3-in" type="search" style={{ width: '100%', minHeight: 48 }} aria-label="Search all organisers" placeholder="Search all organisers" value={d.t.search ?? ''} onChange={(e) => text('search', e.target.value)} />}
          <ul className="p3-card p3-list">
            {organisers.map((o) => <Pick key={o.name} title={o.name} sub={o.city} on={d.t.organiser === o.name} onClick={() => text('organiser', o.name)} />)}
            {!organisers.length && <li className="p3-row p3-row-s">No organiser matches. Try fewer letters.</li>}
            {!d.t.all && <Pick title="Search all organisers" sub={`${ORGANISER_PAGES} pages`} onClick={() => text('all', '1')} />}
          </ul>
          <h2 className="p3-h2">Guest</h2>
          <p className="p3-note">Alex Example: two people have this name. Pick one, or add a new person by name.</p>
          <ul className="p3-card p3-list">
            {SAME_NAME_GUESTS.map((g) => <Pick key={g.id} title={g.name} sub={g.sub} on={d.t.guest === g.id} onClick={() => text('guest', g.id)} />)}
            <Pick title="Add a new person" sub="By name" on={d.t.guest === 'add'} onClick={() => text('guest', 'add')} />
          </ul>
          {d.t.guest === 'add' && (
            <label className="p3-field">Their name
              <input className="p3-in" style={{ width: '100%', minHeight: 48 }} value={d.t.person ?? ''} onChange={(e) => text('person', e.target.value)} />
            </label>
          )}
          <Bar>
            <Btn disabled={!d.t.organiser} onClick={() => finish(`Live: Winter Workshop, Sat 16 Jan, by ${d.t.organiser}.`, 'WINTER WORKSHOP', 285)}>
              {d.t.organiser ? 'Go live' : 'Pick the organiser to go live'}
            </Btn>
          </Bar>
        </>
      )}

      {kind === 'monthly' && (
        <>
          <Pic title="FIRST SATURDAY" hue={320} width={84} />
          <Fact title="First Saturday of the month">The Sample Hall, 8pm to 1am</Fact>
          <p className="p3-note">This opens the create screens you already use, with the flyer filled in.</p>
          <Bar><Btn onClick={() => leave('create')}>Open and check it</Btn></Bar>
          <TextLink onClick={inbox}>Back to the inbox</TextLink>
        </>
      )}
    </div>
  );
}
