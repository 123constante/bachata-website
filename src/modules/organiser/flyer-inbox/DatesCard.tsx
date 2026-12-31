// The guests on a flyer: who each name is, and the card for a flyer with a guest for many dates.
import type { ReactNode } from 'react';
import { shortLabel } from '../p3/v2/whenModel';
import type { GuestRow, GuestView, PeopleDraft, Who } from './guestPlan';
import { Bar, BLOCK, Box, Btn, Opt, Pick, Problem, TextLink } from './parts';

interface PeopleProps { guests: GuestView; people: PeopleDraft; busy: boolean; setPeople: (next: PeopleDraft) => void; onLookAgain: () => void }

const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;
const NUMBER = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'];

function OnePerson({ who, people, busy, setPeople }: { who: Who; people: PeopleDraft; busy: boolean; setPeople: PeopleProps['setPeople'] }) {
  const { key, name, options, person, skipped } = who;
  const put = (pick: NonNullable<PeopleDraft['pick']>[string]) => setPeople({ ...people, pick: { ...people.pick, [key]: pick } });
  const leave = (skip: boolean) => setPeople({ ...people, skip: { ...people.skip, [key]: skip } });
  if (skipped) return <div><p className="p3-note">{name} is left out.</p><TextLink disabled={busy} onClick={() => leave(false)}>Put {name} back</TextLink></div>;
  const n = options.length;
  const adding = !!person && !person.id;
  const askWho = who.chosen || !person;
  return (
    <div data-testid="who" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      {askWho && (
        <>
          <p className="p3-note" style={{ overflowWrap: 'anywhere' }}>
            {name}: {n === 0 ? 'we did not find this name. Add a new person by name: we check once more before making one.'
              : `${n === 1 ? 'one person has' : `${(NUMBER[n] ?? String(n)).toLowerCase()} people have`} this name. Pick one, or add a new person by name.`}
          </p>
          <ul className="p3-card p3-list">
            {options.map((o) => <Pick key={o.id} title={o.name} sub={o.sub} disabled={busy || !o.roles.length} on={person?.id === o.id} onClick={() => put({ id: o.id, name: o.name, roles: o.roles })} />)}
            <Pick title="Add a new person" sub="By name" disabled={busy} on={adding} onClick={() => { if (!adding) put({ name: people.same?.[key]?.name ?? name, roles: [] }); }} />
          </ul>
        </>
      )}
      {adding && (
        <label className="p3-field">Their name
          <input className="p3-in" style={{ width: '100%', minHeight: 48 }} maxLength={80} value={person.name} onChange={(e) => put({ name: e.target.value, roles: [] })} />
        </label>
      )}
      {who.asksRole && (
        <>
          <p className="p3-note">What does {name} do on the date?</p>
          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: 8 }}>
            {([['djing', 'DJ'], ['teaching', 'Teacher']] as const).map(([role, word]) => (
              <Opt key={role} on={who.role === role} onClick={() => setPeople({ ...people, role: { ...people.role, [key]: role } })}>{word}</Opt>
            ))}
          </div>
        </>
      )}
      <TextLink disabled={busy} onClick={() => leave(true)}>Leave {name} out</TextLink>
    </div>
  );
}

/** The names that need an answer. Nobody is made until the card is saved. */
export function WhoAreThey({ guests, people, busy, setPeople, onLookAgain }: PeopleProps) {
  if (!guests.rows.some((r) => r.on) && !guests.who.length) return null;
  if (guests.lookup === 'asking') return <p className="p3-note" role="status">Looking up the names&hellip;</p>;
  if (guests.lookup === 'failed') return <div><Problem msg="We could not look up the names on the flyer, so the guest cannot be saved yet." /><TextLink onClick={onLookAgain}>Look again</TextLink></div>;
  if (!guests.who.length) return null;
  return (
    <>
      <h2 className="p3-h2">{guests.who.length === 1 ? 'Guest' : 'Guests'}</h2>
      {guests.who.map((who) => <OnePerson key={who.key} who={who} people={people} busy={busy} setPeople={setPeople} />)}
    </>
  );
}

const names = (all: readonly { name: string }[]) => all.map((x) => x.name).join(', ');

/** A guest for each date. This card saves the guests and nothing else. `top` is the picture and the event. */
export default function DatesCard({ top, tick, saving, problem, onSave, also, ...p }: PeopleProps & {
  top: ReactNode; tick: (id: string, on: boolean) => void; saving: boolean; problem: string; onSave: () => void;
  /** Named for the whole event, so for no date here. */
  also: string[];
}) {
  const { rows } = p.guests;
  const n = rows.filter((r) => r.on).length;
  const row = (r: GuestRow) => {
    const { plan } = r;
    return (
      <button key={r.id} type="button" className="p3-check" aria-pressed={r.on} onClick={() => tick(r.tick, !r.on)} style={{ width: '100%', textAlign: 'left', background: 'none', borderWidth: '1px 0 0', padding: '8px 0' }}>
        <Box on={r.on} />
        <span className="p3-grow" style={{ minWidth: 0, overflowWrap: 'anywhere' }}>
          <b style={BLOCK}>{shortLabel(r.date)}</b>
          <span className="p3-row-s">
            {plan.replaced.length ? <>Now {names(plan.replaced)} &rarr; flyer </> : plan.hasOwn ? <>The guest there now stays &rarr; add </> : <>No guest yet &rarr; </>}
            <b>{names(plan.fresh)}</b>
          </span>
          {plan.note && <span className="p3-row-s" style={BLOCK}>{plan.note}</span>}
        </span>
      </button>
    );
  };
  const still = (r: GuestRow) => (
    <div key={r.id} className="p3-check"><span className="p3-grow" style={{ minWidth: 0, overflowWrap: 'anywhere' }}><b style={BLOCK}>{shortLabel(r.date)}</b><span className="p3-row-s">{r.plan.note}</span></span></div>
  );
  const group = (title: string, state: GuestRow['plan']['state'], body: (r: GuestRow) => ReactNode) => {
    // Already right comes before the dates left alone, as drawn.
    const some = rows.filter((r) => r.plan.state === state).sort((a, b) => Number(b.plan.same) - Number(a.plan.same));
    return some.length > 0 && <><h2 className="p3-h2">{title}</h2><div className="p3-card p3-checks">{some.map(body)}</div></>;
  };
  const why = p.guests.why ?? (n ? undefined : rows.every((r) => r.plan.state === 'still') ? 'There is nothing to save from this flyer.' : 'Tick at least one date.');
  return (
    <>
      {top}
      <p style={{ margin: 0 }}>The poster names a guest for each date. This saves <b>the guest only</b>, date by date.</p>
      {also.length > 0 && <p className="p3-note">Also on the poster, with no date, so not saved here: {also.join(', ')}.</p>}
      <WhoAreThey {...p} />
      {group(rows.some((r) => r.plan.state === 'add' && r.plan.hasOwn) ? 'Guest to add' : 'Guest to add (ticked for you)', 'add', row)}
      {group('Guest would be replaced (you tick)', 'replace', row)}
      {group('Nothing to do', 'still', still)}
      <Problem msg={problem} />
      <Bar why={why}>
        <Btn disabled={!!why || p.busy} onClick={onSave}>{saving ? 'Saving' : `Save the guest on ${plural(n, 'date')}`}</Btn>
      </Bar>
    </>
  );
}
