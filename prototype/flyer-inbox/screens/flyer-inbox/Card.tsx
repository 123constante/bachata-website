// One flyer, checked and saved. The draft (ticks, typed words, answers) is held by the Inbox.
import type { ReactNode } from 'react';
import { ASKS_EMAIL, CHANGES, DATE_ROWS, NEW_FIELDS, NIGHTS, OWN_PICTURE_DATES, PLACES_HELD, VENUES, type Item } from './data';

export type Draft = { picks: Record<string, boolean>; texts: Record<string, string>; done?: 'saved' | 'binned' };
type Props = { item: Item; draft: Draft; setDraft: (d: Draft) => void; onBack: () => void; onDone: () => void; onNext?: () => void };
type Kit = { draft: Draft; text: (id: string, v: string) => void; tick: (id: string, v: boolean) => void; save: () => void };

function Tick({ kit, id, children, fallback = false }: { kit: Kit; id: string; children: ReactNode; fallback?: boolean }) {
  return (
    <label className="p3-check">
      <input type="checkbox" style={{ flex: 'none' }} checked={kit.draft.picks[id] ?? fallback} onChange={(e) => kit.tick(id, e.target.checked)} />
      <span className="p3-grow">{children}</span>
    </label>
  );
}

/** One answer out of several. Nothing is picked until the person picks. */
function Choose({ kit, name, legend, options }: { kit: Kit; name: string; legend: string; options: { id: string; title: string; sub?: string }[] }) {
  return (
    <fieldset className="p3-ask p3-stack-s">
      <legend>{legend}</legend>
      {options.map((o) => {
        const on = kit.draft.texts[name] === o.id;
        return (
          <button key={o.id} type="button" className="p3-choice" aria-pressed={on} onClick={() => kit.text(name, o.id)} style={on ? { borderWidth: 2, borderColor: 'var(--gold)' } : undefined}>
            <span className="p3-row-t">{on ? <>&#10003; </> : null}{o.title}</span>
            {o.sub && <span className="p3-row-s">{o.sub}</span>}
          </button>
        );
      })}
    </fieldset>
  );
}

/** The one save button. When it cannot work it is disabled and says why. */
function Save({ kit, label, why }: { kit: Kit; label: string; why?: string }) {
  return (
    <div className="p3-stack-s">
      <button type="button" className="p3-btn" disabled={!!why} onClick={kit.save}>{label}</button>
      {why && <p className="p3-note">{why}</p>}
    </div>
  );
}

const Night = ({ name, when }: { name: string; when: string }) => (
  <div className="p3-card">
    <strong>{name}</strong>
    {when}
  </div>
);

const EMAIL_OPTIONS = [
  { id: 'holders', title: `Email the ${PLACES_HELD} people with a place` },
  { id: 'nobody', title: 'Email nobody' },
];

function ArtSave({ kit, night }: { kit: Kit; night: string }) {
  const scope = kit.draft.texts.scope;
  return (
    <>
      <Choose kit={kit} name="scope" legend="Where should this picture go?" options={[
        { id: 'every', title: 'Every week', sub: night },
        { id: 'one', title: 'Only this date', sub: 'Fri 8 Jan' },
      ]} />
      {scope === 'every' && (
        <div className="p3-card">
          <strong>Dates with their own picture</strong>
          They keep it unless you tick them.
          <div className="p3-checks">
            {OWN_PICTURE_DATES.map((d) => <Tick key={d} kit={kit} id={`own-${d}`}>Replace the picture on {d}</Tick>)}
          </div>
        </div>
      )}
      <Save kit={kit} label="Save picture" why={scope ? undefined : 'Pick Every week or Only this date first.'} />
    </>
  );
}

function Unsure({ kit }: { kit: Kit }) {
  const q = kit.draft.texts.search ?? '';
  const found = NIGHTS.filter((n) => n.name.toLowerCase().includes(q.toLowerCase()));
  return (
    <>
      <p className="p3-warn">We are not sure which night this is for.</p>
      <label className="p3-field">Search your nights
        <input className="p3-in" type="search" value={q} onChange={(e) => kit.text('search', e.target.value)} />
      </label>
      {found.length ? (
        <Choose kit={kit} name="night" legend="Which night?" options={found.map((n) => ({ id: n.id, title: n.name, sub: n.when }))} />
      ) : <p className="p3-note">No night matches. Try fewer letters.</p>}
      <Save kit={kit} label="Save picture to this date" why={found.some((n) => n.id === kit.draft.texts.night) ? undefined : 'Pick a night first.'} />
    </>
  );
}

function Changed({ kit, item }: { kit: Kit; item: Item }) {
  const ticked = CHANGES.filter((c) => kit.draft.picks[c.id]);
  const asks = ticked.some((c) => ASKS_EMAIL.includes(c.id));
  return (
    <>
      <Night name="Sunday Social" when="Only Sun 10 Jan changes. Other dates stay as they are." />
      <div className="p3-card p3-flush">
        <table className="p3-table" style={{ tableLayout: 'fixed', overflowWrap: 'anywhere' }}>
          <thead>
            <tr><th style={{ padding: '8px 8px' }}>Now</th><th style={{ padding: '8px 8px' }}>Flyer</th><th style={{ width: 52, padding: '8px 4px' }}>Use</th></tr>
          </thead>
          {CHANGES.map((c) => (
            <tbody key={c.id}>
              <tr>
                <th colSpan={3} style={{ padding: '8px 8px 0', borderTop: '1px solid var(--line)', color: 'var(--fg)' }}>
                  <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                    {c.field}
                    <img src={item.flyer} alt={`The ${c.field.toLowerCase()} on the flyer`} style={{ width: 120, height: 24, flex: 'none', objectFit: 'cover', objectPosition: `50% ${c.y}%`, borderRadius: 6 }} />
                  </span>
                </th>
              </tr>
              <tr>
                <td style={{ border: 0, padding: 8, color: 'var(--mut)' }}>{c.now}</td>
                <td style={{ border: 0, padding: 8 }}>{c.flyer}</td>
                <td style={{ border: 0, padding: 0 }}>
                  <label style={{ display: 'flex', width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
                    <input type="checkbox" aria-label={`Use the flyer ${c.field.toLowerCase()}`} style={{ width: 22, height: 22, accentColor: 'var(--gold)' }} checked={!!kit.draft.picks[c.id]} onChange={(e) => kit.tick(c.id, e.target.checked)} />
                  </label>
                </td>
              </tr>
            </tbody>
          ))}
        </table>
      </div>
      <Tick kit={kit} id="art">Also use the flyer as this date&rsquo;s picture</Tick>
      {asks && <Choose kit={kit} name="email" legend="Who gets emailed about the new time or venue?" options={EMAIL_OPTIONS} />}
      <Save kit={kit} label="Save this date" why={!ticked.length && !kit.draft.picks.art ? 'Tick what you want to use first.' : asks && !kit.draft.texts.email ? 'Say who gets emailed first.' : undefined} />
    </>
  );
}

function CancelOrMove({ kit, moved }: { kit: Kit; moved: boolean }) {
  const yes = moved ? 'Move this date' : 'Cancel this date';
  const picked = kit.draft.texts.act;
  return (
    <>
      <p className="p3-warn">{moved ? 'The flyer says this date has moved to Sat 30 Jan.' : 'The flyer says this date is cancelled.'}</p>
      <Night name={moved ? 'Harbour Party' : 'Tuesday Practice'} when={moved ? 'Sat 23 Jan' : 'Tue 12 Jan'} />
      <Choose kit={kit} name="act" legend="What should happen?" options={[{ id: 'yes', title: yes }, { id: 'no', title: 'Leave the date as it is', sub: 'Only the picture changes' }]} />
      {picked === 'yes' && <Choose kit={kit} name="email" legend="Who gets emailed?" options={EMAIL_OPTIONS} />}
      <Save kit={kit} label={picked === 'yes' ? yes : 'Save picture'} why={!picked ? 'Pick what should happen first.' : picked === 'yes' && !kit.draft.texts.email ? 'Say who gets emailed first.' : undefined} />
    </>
  );
}

function Dates({ kit }: { kit: Kit }) {
  const count = DATE_ROWS.filter((r) => kit.draft.picks[r.id] ?? !r.gone).length;
  return (
    <>
      <p className="p3-note">The flyer shows several dates. Untick any you do not want.</p>
      <div className="p3-card p3-checks">
        {DATE_ROWS.map((r) => (
          <Tick key={r.id} kit={kit} id={r.id} fallback={!r.gone}>
            <span className="p3-row-t" style={{ display: 'block' }}>{r.label}</span>
            <span className="p3-row-s">{r.guest}</span>
            {r.gone && <span className={`p3-tag ${r.gone === 'Cancelled' ? 'p3-tag-cancel' : 'p3-tag-finished'}`} style={{ marginLeft: 8 }}>{r.gone}</span>}
          </Tick>
        ))}
      </div>
      <Save kit={kit} label={count === 1 ? 'Save 1 date' : `Save ${count} dates`} why={count ? undefined : 'Tick at least one date.'} />
    </>
  );
}

function VenuePick({ kit, unknown }: { kit: Kit; unknown?: boolean }) {
  const adding = kit.draft.texts.venue === 'add';
  return (
    <div className="p3-stack-s">
      {unknown && <p className="p3-warn">We do not know the venue on this flyer.</p>}
      <Choose kit={kit} name="venue" legend="Venue" options={[...VENUES.map((v) => ({ id: v.name, title: v.name, sub: v.city })), { id: 'add', title: 'Add a new venue' }]} />
      {adding && (
        <>
          <label className="p3-field">Venue name
            <input className="p3-in" value={kit.draft.texts.venueName ?? ''} onChange={(e) => kit.text('venueName', e.target.value)} />
          </label>
          <label className="p3-field">Postcode
            <input className="p3-in" value={kit.draft.texts.postcode ?? ''} onChange={(e) => kit.text('postcode', e.target.value)} />
          </label>
          <p className="p3-note">The city comes from the venue.</p>
        </>
      )}
    </div>
  );
}

/** A new event, or a picture nobody could read: the same fields, filled in or empty. */
function NewEvent({ kit, item }: { kit: Kit; item: Item }) {
  const manual = item.kind === 'manual';
  const { texts } = kit.draft;
  const fields = NEW_FIELDS.map((f) => ({
    ...f,
    value: texts[f.id] ?? (manual ? '' : f.id === 'name' ? item.name : f.id === 'date' ? item.when : f.value),
  }));
  const venueDone = item.unknownVenue || manual ? !!texts.venue && (texts.venue !== 'add' || (!!texts.venueName?.trim() && !!texts.postcode?.trim())) : true;
  const missing = fields.filter((f) => ['name', 'date', 'time'].includes(f.id) && !f.value.trim()).map((f) => f.label.toLowerCase());
  return (
    <>
      {manual && item.state !== 'failed' && <p className="p3-warn">The flyer reader is switched off. Fill this in by hand.</p>}
      {item.datePassed && <p className="p3-warn">The date on this flyer has passed, so it cannot go live. Change the date, or bin it.</p>}
      <div className="p3-card p3-stack-s">
        {fields.map((f) => (
          <label key={f.id} className="p3-field">
            {f.label}
            {f.check && !manual && texts[f.id] === undefined && <span className="p3-tag p3-tag-warn" style={{ marginLeft: 8 }}>Check this</span>}
            {f.long
              ? <textarea className="p3-in" value={f.value} onChange={(e) => kit.text(f.id, e.target.value)} />
              : <input className="p3-in" value={f.value} onChange={(e) => kit.text(f.id, e.target.value)} />}
          </label>
        ))}
        {!item.unknownVenue && !manual && <p className="p3-row-s">Venue: The Sample Hall, London</p>}
      </div>
      {(item.unknownVenue || manual) && <VenuePick kit={kit} unknown={item.unknownVenue} />}
      {/* Made-up rule for the drawing: typing a new date lifts the "passed" block. */}
      {!(item.datePassed && texts.date === undefined) && (
        <Save kit={kit} label="Go live" why={missing.length ? `Fill in the ${missing.join(', ')} first.` : venueDone ? undefined : 'Pick or add a venue first.'} />
      )}
    </>
  );
}

export default function Card({ item, draft, setDraft, onBack, onDone, onNext }: Props) {
  const finish = (done: 'saved' | 'binned') => { setDraft({ ...draft, done }); onDone(); window.scrollTo(0, 0); };
  const kit: Kit = {
    draft,
    text: (id, v) => setDraft({ ...draft, texts: { ...draft.texts, [id]: v } }),
    tick: (id, v) => setDraft({ ...draft, picks: { ...draft.picks, [id]: v } }),
    save: () => finish('saved'),
  };
  const over = draft.done ?? (item.kind === 'saved' ? 'already' : undefined);
  return (
    <div className="p3-stack">
      <button type="button" className="p3-link" style={{ alignSelf: 'flex-start' }} onClick={onBack}>&lsaquo; Flyer inbox</button>
      {over ? (
        <>
          <div className="p3-card p3-state" role="status">
            <strong>{over === 'saved' ? 'Done' : over === 'binned' ? 'Binned' : 'Already saved'}</strong>
            {over === 'already' && <p>This flyer was saved before. Nothing changes if you leave it.</p>}
            {over !== 'binned' && <button type="button" className="p3-link" onClick={() => kit.text('editor', 'asked')}>Fix it in the editor</button>}
            {draft.texts.editor && <p>This is a drawing: the real one opens the editor here.</p>}
          </div>
          {onNext
            ? <button type="button" className="p3-btn" onClick={onNext}>Next card</button>
            : <button type="button" className="p3-btn" onClick={onBack}>Back to the inbox</button>}
        </>
      ) : (
        <>
          <img src={item.flyer} alt={`Flyer for ${item.name}`} style={{ width: 'min(200px, 100%)', alignSelf: 'center', borderRadius: 12 }} />
          {item.state === 'failed' && <p className="p3-warn">We could not read this flyer. Fill it in by hand.</p>}
          {item.kind === 'art' && <><Night name="Friday Fusion at The Sample Hall" when="Fridays, 8pm. This flyer is new art for Fri 8 Jan." /><ArtSave kit={kit} night="Friday Fusion" /></>}
          {item.kind === 'unsure' && <Unsure kit={kit} />}
          {item.kind === 'changed' && <Changed kit={kit} item={item} />}
          {(item.kind === 'cancelled' || item.kind === 'moved') && <CancelOrMove kit={kit} moved={item.kind === 'moved'} />}
          {item.kind === 'same' && <><Night name="Midweek Moves" when="Wed 13 Jan. Everything on the flyer matches, so only the picture changes." /><Save kit={kit} label="Save picture" /></>}
          {item.kind === 'dates' && <Dates kit={kit} />}
          {(item.kind === 'new' || item.kind === 'manual') && <NewEvent kit={kit} item={item} />}
          <button type="button" className="p3-link p3-danger-t" style={{ alignSelf: 'center' }} onClick={() => finish('binned')}>Bin this flyer</button>
        </>
      )}
    </div>
  );
}
