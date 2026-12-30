import { useState } from 'react';
import { VenueFind } from '@/modules/organiser/p3/v2/VenueFind';
import { LEVEL_KEYS, LEVEL_LABEL, SESSION_TYPES, TYPE_LABEL, levelsApplyTo } from '@/modules/organiser/shared/programmeModel';
import { useVenueOptions } from '@/modules/organiser/shared/publicVenues';
import { useVenueCountry } from '@/modules/organiser/shared/towns';
import { currencyOfCountry } from '@/modules/organiser/shared/currencies';
import { MAX_PASSES, newPriceRow, nextCurrency, type PriceRow } from '@/modules/organiser/events/seriesExtras';
import { PAYMENT_LABEL, PAYMENT_METHODS } from '@/modules/organiser/events/paymentModel';
import { emptyForm, type SessForm } from '@/modules/organiser/p3/data/sessions';
import { repeatProblem, repeatSentence, type RepeatDraft } from '@/modules/organiser/p3/model/repeat';
import { addRoleFor } from '@/modules/organiser/dates/dateModel';
import { PeopleGroup } from '@/modules/organiser/p3/v2/PeopleGroup';
import { Editor as RepeatEditor } from '@/modules/organiser/p3/screens/RepeatSheet';
import { Sheet } from '@/modules/organiser/p3/screens/Sheet';
import { PriceCard } from '@/modules/organiser/p3/screens/PriceCard';
import { P3Link, RetryButton, StateCard } from '@/modules/organiser/p3/screens/parts';
import { P3_PATHS } from '@/modules/organiser/p3/shell/paths';
import {
  COPY, DESCRIPTION_MAX, PEOPLE_PER_SESSION_MAX, firstDateFits, monthDayWarning, rowProblems, togglePay, venueOf,
  type CreateDraft, type CreateVenue,
} from '@/modules/organiser/p3/new/model';

/** Where is it? The same "Find it by" search as the event page; a new event may still skip it. */
export function VenueSheet({ current, onPick, onClose }: { current?: CreateVenue | null; onPick: (v: CreateVenue | null) => void; onClose: () => void }) {
  const venues = useVenueOptions();
  return (
    <VenueFind mode="usual" dateWords="" current={current?.id ?? null} currentName={current?.name} onClose={onClose}
      onSave={(id, picked) => {
        const v = venues.data?.find((x) => x.id === id);
        onPick(v ? venueOf(v) : { id, name: picked?.name ?? '', place: picked?.city_name ?? null, cityName: picked?.city_name ?? null });
      }}
      extra={(
        <>
          <button type="button" className="vf-ghost" onClick={() => onPick(null)} data-testid="p3-new-venue-skip">Skip for now</button>
          <p className="vf-why">Skip for now keeps the draft without a venue. Going live needs one.</p>
        </>
      )} />
  );
}

/** How does it repeat? The P3 Repeat sheet's own editor; the dates are checked on the event page once it exists. */
export function RepeatSheetNew({ d, today, onChange, onClose }: { d: CreateDraft; today: string; onChange: (r: RepeatDraft) => void; onClose: () => void }) {
  const r = d.repeat;
  const problem = repeatProblem(r, today, d.firstDate || null) ?? (d.firstDate && !firstDateFits(r, d.firstDate) ? COPY.notFit : null);
  const warn = monthDayWarning(r);
  return (
    <Sheet title="How does it repeat?" onClose={onClose}>
      <RepeatEditor d={r} set={(p) => onChange({ ...r, ...p })} today={today} off={false} />
      {warn && <p className="p3-warn" data-testid="p3-new-repeat-warn">{warn}</p>}
      {problem ? <p className="p3-error" data-testid="p3-new-repeat-problem">{problem}</p> : <p className="p3-note" data-testid="p3-new-repeat-line">{repeatSentence(r, today)}</p>}
      <p className="p3-note">{COPY.capNote}</p>
      <button type="button" className="p3-btn" onClick={onClose} data-testid="p3-new-repeat-done">Done</button>
    </Sheet>
  );
}

/** Sessions: what happens, each with its own start and end (times live on sessions, never the event). */
export function SessionsSheet({ d, today, onChange, onClose, teachers = false }: { d: CreateDraft; today: string; onChange: (s: SessForm[]) => void; onClose: () => void; teachers?: boolean }) {
  const set = (i: number, patch: Partial<SessForm>) => onChange(d.sessions.map((s, j) => (j === i ? { ...s, ...patch } : s)));
  const toggle = (xs: string[], x: string) => (xs.includes(x) ? xs.filter((y) => y !== x) : [...xs, x]);
  const problem = rowProblems(d, today).sessions;
  return (
    <Sheet title="Sessions" onClose={onClose}>
      <p className="p3-note">{COPY.sessionsNote}</p>
      {!d.sessions.length && <StateCard title="No sessions yet" testId="p3-new-sess-empty"><p>{COPY.noSessions}</p></StateCard>}
      {d.sessions.map((s, i) => (
        <div key={i} className="p3-card p3-stack-s" data-testid="p3-new-sess">
          <strong>Session {i + 1}</strong>
          <div className="p3-chips" role="group" aria-label={`Session ${i + 1}: what is it?`}>
            {SESSION_TYPES.map((t) => (
              <button key={t} type="button" aria-pressed={s.type === t}
                onClick={() => set(i, { type: t, title: s.title.trim() === (TYPE_LABEL[s.type ?? ''] ?? '') ? TYPE_LABEL[t] : s.title, levels: levelsApplyTo(t) ? s.levels : [] })}
                data-testid={`p3-new-sess-type-${t}`}>{TYPE_LABEL[t]}</button>
            ))}
          </div>
          <label className="p3-field" htmlFor={`p3-new-st-${i}`}>Name</label>
          <input id={`p3-new-st-${i}`} className="p3-in" value={s.title} maxLength={120} onChange={(e) => set(i, { title: e.target.value })} data-testid="p3-new-sess-title" />
          <div className="p3-new-time">
            <div className="p3-stack-s">
              <label className="p3-field" htmlFor={`p3-new-ss-${i}`}>Starts</label>
              <input id={`p3-new-ss-${i}`} className="p3-in" type="time" value={s.start} onChange={(e) => set(i, { start: e.target.value })} data-testid="p3-new-sess-start" />
            </div>
            <div className="p3-stack-s">
              <label className="p3-field" htmlFor={`p3-new-se-${i}`}>Ends</label>
              <input id={`p3-new-se-${i}`} className="p3-in" type="time" value={s.end} onChange={(e) => set(i, { end: e.target.value })} data-testid="p3-new-sess-end" />
            </div>
          </div>
          {levelsApplyTo(s.type) && (
            <div className="p3-chips" role="group" aria-label={`Session ${i + 1}: level`}>
              {LEVEL_KEYS.map((l) => (
                <button key={l} type="button" aria-pressed={s.levels.includes(l)} onClick={() => set(i, { levels: toggle(s.levels, l) })}>{LEVEL_LABEL[l]}</button>
              ))}
            </div>
          )}
          {teachers && addRoleFor(s.type) === 'teaching' && (() => {
            const people = s.people ?? [];
            return (
              <PeopleGroup
                label="Teachers"
                people={people.map((p) => ({ id: p.profileId, name: p.name, canRemove: true }))}
                role={people.length >= PEOPLE_PER_SESSION_MAX ? null : 'teaching'}
                hint={people.length >= PEOPLE_PER_SESSION_MAX ? `Up to ${PEOPLE_PER_SESSION_MAX} people on a session.` : undefined}
                onIds={new Set(people.map((p) => p.profileId))}
                onAdd={(p) => set(i, { people: [...people, { profileId: p.id, name: p.name, role: 'teaching' }] })}
                onRemove={(id) => set(i, { people: people.filter((p) => p.profileId !== id) })}
              />
            );
          })()}
          <button type="button" className="p3-link p3-danger-t" onClick={() => onChange(d.sessions.filter((_, j) => j !== i))} data-testid="p3-new-sess-remove">Remove this session</button>
        </div>
      ))}
      {problem && <p className="p3-error" data-testid="p3-new-sess-problem">{problem}</p>}
      <button type="button" className="p3-btn p3-btn-line" onClick={() => onChange([...d.sessions, { ...emptyForm('party'), title: TYPE_LABEL.party }])} data-testid="p3-new-sess-add">Add a session</button>
      <button type="button" className="p3-btn" onClick={onClose} data-testid="p3-new-sess-done">Done</button>
    </Sheet>
  );
}

/** Description: free text for the event page, up to DESCRIPTION_MAX letters. Save keeps it, Cancel drops the edit. */
export function DescriptionSheet({ value, onSave, onClose }: { value: string; onSave: (v: string) => void; onClose: () => void }) {
  const [text, setText] = useState(value);
  return (
    <Sheet title="Description" onClose={onClose}>
      <label className="p3-field" htmlFor="p3-new-desc">What should dancers know?</label>
      <textarea id="p3-new-desc" className="p3-in" rows={6} maxLength={DESCRIPTION_MAX} value={text} onChange={(e) => setText(e.target.value)} data-testid="p3-new-desc" />
      <p className="p3-note" data-testid="p3-new-desc-count">{text.length}/{DESCRIPTION_MAX}</p>
      <button type="button" className="p3-btn" onClick={() => onSave(text)} data-testid="p3-new-desc-save">Save</button>
      <button type="button" className="p3-btn p3-btn-line" onClick={onClose} data-testid="p3-new-desc-cancel">Cancel</button>
    </Sheet>
  );
}

/** Price basics: how dancers pay (going live needs it), a price or two, a ticket link. Paid tickets with Stripe are added from the event's Tickets sheet. */
export interface CreateStripeFirst { connected: boolean; busy: boolean; why: string | null; onConnect: () => void }

export const STRIPE_FIRST = {
  title: 'Sell tickets in the app',
  body: 'Dancers pay by card. Money goes to your bank. We take no commission. About 5 minutes to set up.',
  button: 'Connect Stripe',
  connectedBody: 'Dancers pay by card in the app. Add your tickets and prices from the event\u2019s Tickets sheet once it is saved.',
  other: 'Other ways',
  ownSite: 'Use my own ticket site',
} as const;

export function PriceSheet({ d, today, onChange, onClose, stripe }: { d: CreateDraft; today: string; onChange: (p: Partial<CreateDraft>) => void; onClose: () => void; stripe?: CreateStripeFirst }) {
  const free = d.pay.includes('free');
  const first = !!stripe;
  const [ownSite, setOwnSite] = useState(() => d.pay.includes('ticket_link') || !!d.ticketUrl);
  const methods = first ? PAYMENT_METHODS.filter((m) => m !== 'ticket_link') : PAYMENT_METHODS;
  const showTicket = first ? ownSite && !free : d.pay.includes('ticket_link');
  const problem = rowProblems(d, today).price;
  const local = currencyOfCountry(useVenueCountry(d.venue?.id));
  const setRow = (i: number, r: PriceRow) => onChange({ prices: d.prices.map((x, j) => (j === i ? r : x)) });
  const full = d.prices.length >= MAX_PASSES;
  return (
    <Sheet title="Price" onClose={onClose}>
      {stripe && (
        <div className="p3-card p3-stack-s" style={{ border: '2px solid #F26B1D', background: '#FFF1E8' }} data-testid="p3-new-stripe-card" aria-label={STRIPE_FIRST.title}>
          <strong>{STRIPE_FIRST.title}</strong>
          <p className="p3-note">{stripe.connected ? STRIPE_FIRST.connectedBody : STRIPE_FIRST.body}</p>
          {!stripe.connected && (
            <>
              {stripe.why && <p className="p3-note" style={{ fontWeight: 700 }} id="p3-new-stripe-why" data-testid="p3-new-stripe-why">{stripe.why}</p>}
              <button type="button" className="p3-btn" style={{ minHeight: 42 }} disabled={stripe.busy || !!stripe.why} aria-describedby={stripe.why ? 'p3-new-stripe-why' : undefined} aria-busy={stripe.busy || undefined} onClick={stripe.onConnect} data-testid="p3-new-stripe-connect">{STRIPE_FIRST.button}</button>
            </>
          )}
        </div>
      )}
      <p className="p3-field" id="p3-new-pay">{first ? STRIPE_FIRST.other : 'How do dancers pay?'}</p>
      <div className="p3-chips" role="group" aria-labelledby="p3-new-pay" data-testid="p3-new-pay">
        {methods.map((m) => (
          <button key={m} type="button" aria-pressed={d.pay.includes(m)} onClick={() => onChange({ pay: togglePay(d.pay, m) })} data-testid={`p3-new-pay-${m}`}>{PAYMENT_LABEL[m]}</button>
        ))}
      </div>
      <p className="p3-note">{free ? 'Shows as Free on the event.' : 'Pick every way that works. Free stands on its own.'}</p>
      {!free && (
        <div className="p3-stack-s" data-testid="p3-new-prices">
          {d.prices.map((r, i) => (
            <PriceCard key={r.id} row={r} i={i} off={false} local={local} onChange={(x) => setRow(i, x)} onRemove={() => onChange({ prices: d.prices.filter((_, j) => j !== i) })} />
          ))}
          <button type="button" className="p3-btn p3-btn-line" disabled={full} aria-describedby={full ? 'p3-new-price-full' : undefined}
            onClick={() => onChange({ prices: [...d.prices, newPriceRow(nextCurrency(d.prices, local))] })} data-testid="p3-new-price-add">Add a price</button>
          {full && <p className="p3-note" id="p3-new-price-full">Up to {MAX_PASSES} prices. Remove one to add another.</p>}
        </div>
      )}
      {first && !showTicket && !free && (
        <button type="button" className="p3-link" style={{ minHeight: 44, textDecoration: 'underline', textAlign: 'left' }} data-testid="p3-new-own-site"
          onClick={() => { setOwnSite(true); if (!d.pay.includes('ticket_link')) onChange({ pay: togglePay(d.pay, 'ticket_link') }); }}>{STRIPE_FIRST.ownSite}</button>
      )}
      {showTicket && (
        <>
          <label className="p3-field" htmlFor="p3-new-ticket">Ticket link</label>
          <input id="p3-new-ticket" className="p3-in" type="url" inputMode="url" placeholder="https://" value={d.ticketUrl} onChange={(e) => onChange({ ticketUrl: e.target.value })} data-testid="p3-new-ticket" />
          <p className="p3-note">Must start with https://</p>
        </>
      )}
      {problem && <p className="p3-error" data-testid="p3-new-price-problem">{problem}</p>}
      <button type="button" className="p3-btn" onClick={onClose} data-testid="p3-new-price-done">Done</button>
    </Sheet>
  );
}
