import { useEffect, useId, useRef, useState, type ChangeEvent } from 'react';
import { Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { setEarlyBird, setTicketStatus, upsertTicketType } from '../../tickets/ticketsApi';
import {
  EDITOR_STEPS,
  EVERY_DATE_NOTE,
  coversEveryDate,
  connectBlock,
  OPEN_STRIPE_LABEL,
  MAX_PER_ORDER,
  PAYMENTS_WHERE,
  PAYMENTS_WHERE_LINK,
  RESERVED_LOADING,
  SELLING_ELSEWHERE_LINK,
  STRIPE_AT_PRICE_HINT,
  CONNECT_START_ERROR_SHOWN,
  NEXT_STATUS,
  buildUpsert,
  buyerTotal,
  editLock,
  formPence,
  formatPence,
  isoToLondonInput,
  moveBlock,
  paidOf,
  penceOf,
  priceLock,
  reasonMessage,
  reviewRows,
  stepErrors,
  validateForm,
  type FormErrors,
  type MoveContext,
  type SeriesDates,
  type TicketType,
  type TypeForm,
} from '../../tickets/ticketModel';
import type { Step, TypeDraft } from './model';
import { P3_PATHS } from '../shell/paths';
import { P3_TICKET_PATHS } from './paths';
import { StackSheet } from './StackSheet';
import { useGatedCopy } from '../onboarding/gate';
import { GATE_LATE, SELL_HELD } from './gateCopy';
import { flags } from '@/lib/featureFlags';
import {
  EARLY_COUNT_LABEL,
  EARLY_PRICE_LABEL,
  EARLY_STEPS_NOTE,
  EARLY_SWITCH_LABEL,
  FREE_WITH_STEPS,
  STEPS_TITLE,
  STEPS_UNSAVED,
  earlyCommand,
  earlyFormOf,
  earlyInvalid,
  earlyNote,
  earlyReasonMessage,
  type EarlyForm,
} from '../../tickets/priceSteps';
import { managedKey, useCourseDates, useManagedTypes } from './data';
import {
  COURSE_END_LABEL,
  COURSE_HELP,
  COURSE_KIND_LABEL,
  COURSE_START_LABEL,
  NIGHT_KIND_LABEL,
  PRESETS_UNAVAILABLE,
  PRESETS_UNSAVED,
  courseErrors,
  coursePresets,
} from '../../tickets/coursePresets';
import { PriceSteps } from './PriceSteps';

/** The switched-off / not-connected reason, with its "where" words as a real tap target to Get paid. */
export function ReasonText({ text }: { text: string }) {
  if (text !== PAYMENTS_WHERE) return <>{text}</>;
  return (
    <>
      <Link to={P3_TICKET_PATHS.getPaid()} data-testid="tix-payments-where" style={{ display: 'inline-flex', alignItems: 'center', minHeight: 44, textDecoration: 'underline' }}>{PAYMENTS_WHERE_LINK}</Link>
      {text.slice(PAYMENTS_WHERE_LINK.length)}
    </>
  );
}

/** The small plain text link under Connect payments: never a button, 44px tap area. */
export function SellingElsewhere({ seriesId }: { seriesId: string }) {
  return (
    <Link to={P3_PATHS.eventDetails(seriesId)} className="p3-note" data-testid="tix-elsewhere" style={{ display: 'inline-flex', alignItems: 'center', minHeight: 44, textDecoration: 'underline' }}>
      {SELLING_ELSEWHERE_LINK}
    </Link>
  );
}

const STEP_TITLE: Record<Step, string> = { 1: 'Name and price', 2: 'Places and dates', 3: 'Review' };

export interface TypeSheetProps {
  /** null = a new ticket type. */
  type: TicketType | null;
  /** The draft, held by the parent (draftFor) so a re-render or a refetch never resets it. */
  draft: TypeDraft;
  onDraft: (next: TypeDraft) => void;
  organiserId: string;
  seriesId: string;
  ctx: MoveContext;
  hasOrders: boolean;
  /** Sales or orders are still loading: the price waits rather than unlocking then locking (review r1 F5). */
  checking?: boolean;
  /** A one-off's start: the default "Sales close" for a new ticket (eventStartOf). */
  eventStart: string | null;
  /** The event's dates: a series with 2+ upcoming dates gets the "every date" note. */
  series?: SeriesDates | null;
  /** The one Connect payments press (Stripe start), held by the parent so its error outlives this sheet. */
  onboard?: { go: () => Promise<void>; busy: boolean; note: string | null; switchedOff: boolean };
  /** Waiting for Stripe: refetch the account status. */
  onCheck?: () => void;
  /** inFlight: closed while a save was still running (the parent drops the draft so it cannot be sent twice). */
  onClose: (inFlight: boolean) => void;
  /** An answer that arrives after the sheet was closed (landed = saved): the parent shows it. */
  /** `savedTypeId`: a write to this type landed, so its row's old switch reason is stale (review r2 R4). */
  onLate: (text: string, landed: boolean, savedTypeId?: string) => void;
  /** Saved (or nothing to save, changed=false): the parent drops the draft and says the words. */
  onSaved: (announcement: string, changed: boolean) => void;
}

/**
 * Add or edit one ticket type in three steps (the shipped TypeSheet's content, in P3
 * dress): 1 name + price with the Buyer pays box, 2 places and the sales window, 3 review.
 * Back goes one step and keeps every value. An untouched edit sends nothing.
 */
export function TypeSheet({ type, draft, onDraft, organiserId, seriesId, ctx, hasOrders, checking, eventStart, series, onboard, onCheck, onClose, onLate, onSaved }: TypeSheetProps) {
  const { form, step, openMode, closeMode } = draft;
  const [errors, setErrors] = useState<FormErrors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [saving, setSaving] = useState<'sell' | 'save' | 'close' | null>(null);
  const [confirmClose, setConfirmClose] = useState(false);
  const alive = useRef(true);
  useEffect(() => () => { alive.current = false; }, []);
  // F-11: an onboarding refusal (a new ticket, or putting one on sale) opens the shared gate sheet, not "Try again"
  const gated = useGatedCopy();
  /**
   * Late words name the ticket as the list shows it, so they never read as the sheet open now (review r2 R2):
   * the saved name first, which is what the refreshed list shows after a rename (review r3 N1).
   */
  const named = (text: string) => `"${form.name.trim() || type?.name || 'New ticket'}": ${text}`;
  /** A refusal shows in the sheet, or as an alert once the sheet is gone. */
  const refuse = (text: string, lead = 'not saved.') => (alive.current ? setServerError(text) : onLate(named(`${lead} ${text}`), false));
  /**
   * A save that lands after the sheet closed never touches the sheet open now (review r1 F1).
   * `whole: false` is a save whose second half was refused (saved, not on sale): late, an alert.
   */
  const landed = (text: string, whole = true, lateText = named(text)) =>
    alive.current ? onSaved(text, true) : onLate(lateText, whole, type?.id);
  const id = useId();
  const locked = editLock(type, ctx.role);
  const lockedPrice = priceLock(hasOrders);
  const patch = (p: Partial<TypeDraft>) => onDraft({ ...draft, ...p });
  const set = <K extends keyof TypeForm>(k: K, v: TypeForm[K]) => patch({ form: { ...form, [k]: v } });

  // T3: the price steps of this type (flag ticketPriceStepsEditor), read only for an existing type someone can change.
  const stepsOn = flags.ticketPriceStepsEditor && !!type && !locked;
  // Early bird (flag ticketEarlyBird): the manage read is also needed for the switch.
  const earlyFlag = flags.ticketEarlyBird && !!type && !locked;
  const managed = useManagedTypes(seriesId, stepsOn || earlyFlag);
  const managedRow = type ? managed.data?.types.find((r) => r.id === type.id) : undefined;
  const hasSteps = !!managedRow?.hasPriceSteps;
  const queryClient = useQueryClient();
  const [earlyEdit, setEarlyEdit] = useState<EarlyForm | null>(null);
  const [earlyError, setEarlyError] = useState<string | null>(null);
  // The switch: a saved paid ticket with NO price steps; with steps it is not shown at all.
  const earlyShown = earlyFlag && !!managedRow && !hasSteps && (type?.pricePence ?? 0) > 0;
  const early = earlyEdit ?? earlyFormOf(managedRow);
  const earlyOn = earlyShown && early.on;
  const setEarly = (p: Partial<EarlyForm>) => { setEarlyError(null); setEarlyEdit({ ...early, ...p }); };
  // T5 (flag ticketCoursePresets): a new ticket may be a course; a saved course offers early-bird presets.
  const coursesOn = flags.ticketCoursePresets && flags.ticketPriceStepsEditor;
  const newCourse = coursesOn && !type && form.kind === 'course';
  const courseRead = useCourseDates(type?.id, coursesOn && stepsOn);
  // A failed read, or a row this person cannot read, says so (never a silent missing block).
  const presets = !coursesOn || !stepsOn || !managedRow ? null
    : courseRead.isError || (courseRead.isSuccess && !courseRead.data) ? { blocked: PRESETS_UNAVAILABLE, offered: [], skipped: [] }
    : courseRead.data
      ? coursePresets({ kind: courseRead.data.kind, validFrom: courseRead.data.validFrom, basePricePence: managedRow.basePricePence, steps: managedRow.steps, salesOpenAt: type?.salesOpenAt, salesCloseAt: type?.salesCloseAt })
      : null;

  const allErrors = (): FormErrors => {
    const e = validateForm(form, { hasOrders, reserved: type?.reserved ?? 0 });
    // s.2b: a ticket with price changes cannot be made free (the server refuses has_price_steps too).
    if (stepsOn && hasSteps && formPence(form) === 0 && !e.price) e.price = FREE_WITH_STEPS;
    if (newCourse) Object.assign(e, courseErrors(form));
    if (openMode === 'pick' && !form.opensAt && !e.opensAt) e.opensAt = 'Pick a date and time, or choose Now.';
    if (closeMode === 'pick' && !form.closesAt && !e.closesAt) e.closesAt = 'Pick a date and time, or choose another option.';
    return e;
  };

  const next = () => {
    if (step === 3) return;
    const errs = locked ? {} : stepErrors(allErrors(), step);
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;
    patch({ step: (step + 1) as Step });
  };

  const pence = formPence(form);
  // A saved type's reserved count comes from the sales summary; until it has, no capacity floor is known, so
  // nothing is saved (fail closed). A new ticket has none taken.
  const reservedPending = !!type && type.reservedKnown !== true;
  const sellBlock = moveBlock(
    { pricePence: pence ?? 0, reserved: type?.reserved ?? 0, reservedKnown: type ? type.reservedKnown === true : true, capacity: Number(form.capacity) || 0 },
    'on_sale',
    ctx,
  );

  // A paid, complete new ticket with payments not connected: save as a draft and connect, here.
  const connect = !type && !locked && ctx.seriesLive && Object.keys(allErrors()).length === 0 ? connectBlock(pence ?? 0, ctx, onboard ?? { switchedOff: true, note: null }) : null;

  const submit = async (sell: boolean, thenConnect = false) => {
    if (locked || reservedPending) return;
    const errs = allErrors();
    setErrors(errs);
    setServerError(null);
    if (Object.keys(errs).length > 0) {
      patch({ step: Object.keys(stepErrors(errs, 1)).length > 0 ? 1 : 2 });
      return;
    }
    setEarlyError(null);
    // A ticket being made free in this save cannot keep an early price: refuse before anything is written.
    if (earlyShown && early.on && (pence ?? 0) <= 0) {
      setEarlyError('A free ticket cannot have an early bird price. Turn the early bird price off first.');
      patch({ step: 1 });
      return;
    }
    const earlyBad = earlyShown ? earlyInvalid(early) : null;
    if (earlyBad) {
      setEarlyError(earlyReasonMessage(earlyBad));
      patch({ step: 1 });
      return;
    }
    const earlyCmd = earlyShown ? earlyCommand(early, managedRow) : null;
    const upsert = buildUpsert(form, type, { organiserId, seriesId });
    if (!upsert && !earlyCmd) {
      onSaved('Nothing changed, so nothing was saved.', false);
      return;
    }
    setSaving(sell ? 'sell' : 'save');
    // Set once the main fields are written: a later early-bird throw must not say "not saved".
    let mainSaved = false;
    try {
      if (upsert) {
        const out = await upsertTicketType(upsert);
        if (!out.ok) {
          refuse(out.reason === 'has_price_steps' ? FREE_WITH_STEPS : reasonMessage(out.reason));
          return;
        }
        mainSaved = true;
        if (type && !earlyCmd) return landed('Ticket saved.');
        if (!type) return await afterNew(out, sell, thenConnect);
      }
      if (earlyCmd) {
        const e = await setEarlyBird(earlyCmd);
        void queryClient.invalidateQueries({ queryKey: managedKey(seriesId) });
        if (!e.ok) {
          if (alive.current) { setEarlyError(earlyReasonMessage(e.reason)); if (upsert) setServerError('The rest of the ticket was saved, but the early bird price was not.'); }
          else onLate(named(`early bird price not saved. ${earlyReasonMessage(e.reason)}`), false, type?.id);
          return;
        }
        return landed('Ticket saved.');
      }
    } catch (e) {
      if (mainSaved && earlyCmd) {
        void queryClient.invalidateQueries({ queryKey: managedKey(seriesId) });
        const words = gated(e, () => earlyReasonMessage(null));
        if (alive.current) { if (words !== null) setEarlyError(words); setServerError('The rest of the ticket was saved, but the early bird price was not.'); }
        else onLate(named(`early bird price not saved. ${words ?? GATE_LATE}`), false, type?.id);
        return;
      }
      const words = gated(e, () => reasonMessage(null));
      if (words !== null) refuse(words);
      else if (!alive.current) onLate(named(`not saved. ${GATE_LATE}`), false);
    } finally {
      if (alive.current) setSaving(null);
    }
  };

  /** A new ticket's saved answer: connect, draft, or put on sale (unchanged behaviour). */
  const afterNew = async (out: Awaited<ReturnType<typeof upsertTicketType>>, sell: boolean, thenConnect: boolean) => {
    try {
      if (thenConnect && onboard) {
        landed('Ticket saved as a draft. Connecting payments\u2026');
        void onboard.go();
        return;
      }
      if (!sell) return landed('Ticket saved as a draft. Switch it to Selling when you are ready.');
      if (!out.id) return landed('Ticket saved as a draft. Switch it to Selling to put it on sale.');
      const st = await setTicketStatus(out.id, 'on_sale').catch((e: unknown) => ({ ok: false, reason: null, error: e }));
      if (st.ok) landed('Ticket added and on sale.');
      else if ('error' in st && gated(st.error, () => '') === null) landed(SELL_HELD, false);
      else landed(`Ticket saved as a draft, not on sale yet. ${reasonMessage(st.reason)}`, false);
    } catch (e) {
      const words = gated(e, () => reasonMessage(null));
      if (words !== null) refuse(words);
      else if (!alive.current) onLate(named(`not saved. ${GATE_LATE}`), false);
    } finally {
      if (alive.current) setSaving(null);
    }
  };

  const closeForGood = async () => {
    if (!type) return;
    setSaving('close');
    setServerError(null);
    try {
      const out = await setTicketStatus(type.id, 'closed');
      if (out.ok) landed(`${type.name}: sales closed.`, true, named('sales closed.'));
      else refuse(reasonMessage(out.reason), 'sales not closed.');
    } catch {
      refuse(reasonMessage(null), 'sales not closed.');
    } finally {
      if (alive.current) setSaving(null);
    }
  };

  const input = (k: 'name' | 'price' | 'capacity' | 'opensAt' | 'closesAt', extra: Record<string, unknown> = {}) => ({
    id: `${id}-${k}`,
    value: form[k],
    disabled: !!locked,
    onChange: (e: ChangeEvent<HTMLInputElement>) => set(k, e.target.value),
    'aria-invalid': errors[k] ? true : undefined,
    'aria-describedby': errors[k] ? `${id}-${k}-err` : `${id}-${k}-help`,
    className: 'p3-in',
    'data-testid': `tix-form-${k}`,
    ...extra,
  });
  const err = (k: keyof TypeForm) =>
    errors[k] ? <p id={`${id}-${k}-err`} className="p3-note p3-danger-t" data-testid={`tix-err-${k}`}>{errors[k]}</p> : null;

  const total = pence === null ? null : buyerTotal(pence);
  const earlyPence = penceOf(early.price);
  const canClose = !!type && !locked && NEXT_STATUS[type.status].includes('closed');
  const busy = saving !== null;

  const saveChanges = (
    <>
      {reservedPending && (
        <p id={`${id}-reserved`} className="p3-note" data-testid="tix-reserved-pending">{RESERVED_LOADING}</p>
      )}
      <button
        type="button"
        className="p3-btn"
        onClick={() => void submit(false)}
        disabled={busy || reservedPending}
        aria-describedby={reservedPending ? `${id}-reserved` : undefined}
        aria-busy={saving === 'save' || undefined}
        data-testid="tix-save"
      >
        {saving === 'save' ? 'Saving\u2026' : 'Save changes'}
      </button>
    </>
  );
  let footer;
  if (step < 3 && type && !locked) {
    footer = (
      <>
        {saveChanges}
        <button type="button" className="p3-btn p3-btn-line" onClick={next} data-testid="tix-next">Continue</button>
      </>
    );
  } else if (step < 3) {
    footer = <button type="button" className="p3-btn" onClick={next} data-testid="tix-next">Continue</button>;
  } else if (locked) {
    footer = <p className="p3-note" data-testid="tix-form-locked">{locked}</p>;
  } else if (type) {
    footer = saveChanges;
  } else {
    footer = (
      <>
        {connect?.kind === 'check' ? (
          <>
            <p id={`${id}-sell`} className="p3-note" data-testid="tix-connect-line">{connect.line}</p>
            <button type="button" className="p3-btn" disabled aria-describedby={`${id}-sell`} data-testid="tix-sell">Put on sale</button>
            <button type="button" className="p3-btn p3-btn-line" style={{ minHeight: 44 }} onClick={() => onCheck?.()} data-testid="tix-connect">{connect.button}</button>
            <button type="button" className="p3-link" style={{ minHeight: 44, textAlign: 'left' }} onClick={() => void submit(false, true)} disabled={busy || !!onboard?.busy} data-testid="tix-connect-open">{OPEN_STRIPE_LABEL}</button>
            {connect.error && <p role="alert" className="p3-error" data-testid={CONNECT_START_ERROR_SHOWN}>{connect.error}</p>}
          </>
        ) : connect ? (
          <>
            <p className="p3-note" data-testid="tix-connect-line">{connect.line}</p>
            <button
              type="button"
              className="p3-btn"
              style={{ minHeight: 44 }}
              onClick={() => void submit(false, true)}
              disabled={busy || !!onboard?.busy}
              aria-busy={saving === 'save' || undefined}
              data-testid="tix-connect"
            >
              {saving === 'save' ? 'Saving\u2026' : connect.button}
            </button>
            <SellingElsewhere seriesId={seriesId} />
            {connect.error && <p role="alert" className="p3-error" data-testid={CONNECT_START_ERROR_SHOWN}>{connect.error}</p>}
          </>
        ) : (
        <button
          type="button"
          className="p3-btn"
          onClick={() => void submit(true)}
          disabled={!!sellBlock || busy}
          aria-describedby={sellBlock ? `${id}-sell` : undefined}
          aria-busy={saving === 'sell' || undefined}
          data-testid="tix-sell"
        >
          {saving === 'sell' ? 'Putting on sale\u2026' : 'Put on sale'}
        </button>
        )}
        {!connect && sellBlock && <p id={`${id}-sell`} className="p3-note" data-testid="tix-sell-reason"><ReasonText text={sellBlock} /></p>}
        <button type="button" className="p3-btn p3-btn-line" onClick={() => void submit(false)} disabled={busy} data-testid="tix-save">
          {saving === 'save' ? 'Saving\u2026' : 'Save as draft'}
        </button>
      </>
    );
  }

  return (
    <StackSheet
      full
      title={type ? 'Edit ticket' : 'Add a ticket'}
      onClose={() => onClose(saving !== null)}
      // Mid-close, Escape never drops the block to claim nothing is running (review r2 R5): it closes the
      // layer, as Close and the scrim do, and the landing goes through `landed` (review r3 N2).
      onEscape={confirmClose ? () => { if (busy) onClose(true); else setConfirmClose(false); } : undefined}
      viewKey={String(step)}
      onBack={step > 1 && !saving ? () => patch({ step: (step - 1) as Step }) : undefined}
      testId="tix-sheet"
      footer={
        <div className="p3-stack-s">
          {serverError && <p role="alert" className="p3-error" data-testid="tix-form-error">{serverError}</p>}
          {footer}
        </div>
      }
    >
      <div className="p3-stack-s" data-step={step} data-testid="tix-step-body">
        <div className="p3-step-head">
          <strong>{STEP_TITLE[step]}</strong>
          <span data-testid="tix-step">{step} / {EDITOR_STEPS}</span>
        </div>
        <div className="p3-steps" aria-hidden="true">
          {[1, 2, 3].map((n) => <i key={n} data-on={n <= step} />)}
        </div>
        {locked && step < 3 && <p className="p3-note" data-testid="tix-form-locked-top">{locked}</p>}

        {step === 1 && (
          <>
            {coursesOn && !type && (
              <>
                <p className="p3-field">This ticket is for</p>
                <div className="p3-chips" role="group" aria-label="This ticket is for">
                  <button type="button" aria-pressed={!newCourse} data-testid="tix-kind-night" onClick={() => patch({ form: { ...form, kind: 'night', validFrom: '', validTo: '' } })}>{NIGHT_KIND_LABEL}</button>
                  <button type="button" aria-pressed={newCourse} data-testid="tix-kind-course" onClick={() => patch({ form: { ...form, kind: 'course' } })}>{COURSE_KIND_LABEL}</button>
                </div>
                {newCourse && (
                  <>
                    <p className="p3-note">{COURSE_HELP}</p>
                    <label className="p3-field" htmlFor={`${id}-validFrom`}>{COURSE_START_LABEL}</label>
                    <input id={`${id}-validFrom`} type="date" className="p3-in" value={form.validFrom ?? ''} onChange={(e) => set('validFrom', e.target.value)} aria-invalid={errors.validFrom ? true : undefined} data-testid="tix-form-validFrom" />
                    {err('validFrom')}
                    <label className="p3-field" htmlFor={`${id}-validTo`}>{COURSE_END_LABEL}</label>
                    <input id={`${id}-validTo`} type="date" className="p3-in" value={form.validTo ?? ''} onChange={(e) => set('validTo', e.target.value)} aria-invalid={errors.validTo ? true : undefined} data-testid="tix-form-validTo" />
                    {err('validTo')}
                  </>
                )}
              </>
            )}
            <label className="p3-field" htmlFor={`${id}-name`}>Name</label>
            <input {...input('name', { maxLength: 200, autoComplete: 'off', 'data-sheet-autofocus': true })} />
            {err('name')}
            <p id={`${id}-name-help`} className="p3-note">For example Early bird, Standard or Door.</p>
            <label className="p3-field" htmlFor={`${id}-price`}>Price (&pound;)</label>
            <input
              {...input('price', {
                inputMode: 'decimal',
                placeholder: '0.00',
                disabled: !!locked || !!lockedPrice || !!checking,
                onChange: (e: ChangeEvent<HTMLInputElement>) => patch({ form: { ...form, price: e.target.value, paid: paidOf(e.target.value) } }),
              })}
            />
            {err('price')}
            {pence !== null && pence > 0 && !type && <p className="p3-note" data-testid="tix-stripe-hint">{STRIPE_AT_PRICE_HINT}</p>}
            <p id={`${id}-price-help`} className="p3-note" data-testid="tix-price-help">{lockedPrice ?? (checking ? 'Checking sales\u2026' : 'Leave empty or 0 for a free ticket.')}</p>
            {earlyShown && (
              <div className="p3-stack-s" data-testid="tix-early">
                <label className="p3-row" style={{ minHeight: 44 }} htmlFor={`${id}-early-on`}>
                  <span className="p3-grow p3-row-t">{EARLY_SWITCH_LABEL}</span>
                  <input id={`${id}-early-on`} type="checkbox" role="switch" checked={early.on} disabled={busy} onChange={(e) => setEarly({ on: e.target.checked })} data-testid="tix-early-switch" />
                </label>
                {early.on && (
                  <>
                    <label className="p3-field" htmlFor={`${id}-early-price`}>{EARLY_PRICE_LABEL}</label>
                    <input id={`${id}-early-price`} className="p3-in" inputMode="decimal" placeholder="0.00" value={early.price} onChange={(e) => setEarly({ price: e.target.value })} aria-invalid={earlyError ? true : undefined} data-testid="tix-early-price" />
                    <label className="p3-field" htmlFor={`${id}-early-count`}>{EARLY_COUNT_LABEL}</label>
                    <input id={`${id}-early-count`} className="p3-in" inputMode="numeric" value={early.count} onChange={(e) => setEarly({ count: e.target.value })} aria-invalid={earlyError ? true : undefined} data-testid="tix-early-count" />
                    <p className="p3-note" data-testid="tix-early-note">{earlyNote(early.count, pence)}</p>
                  </>
                )}
                {earlyError && <p role="alert" className="p3-note p3-danger-t" data-testid="tix-early-error">{earlyError}</p>}
              </div>
            )}
            <div className="p3-buyer" data-testid="tix-buyer-pays" aria-live="polite">
              <span className="p3-row-s">Buyer pays</span>
              {total === null ? (
                <span className="p3-row-t" data-testid="tix-buyer-total">Enter a price to see it</span>
              ) : earlyOn && earlyPence !== null && earlyPence > 0 && !total.free ? (
                <span className="p3-stat-n" data-testid="tix-buyer-total">{formatPence(buyerTotal(earlyPence).totalPence)} now, {formatPence(total.totalPence)} after</span>
              ) : (
                <>
                  <span className="p3-stat-n" data-testid="tix-buyer-total">{total.free ? 'Free' : formatPence(total.totalPence)}</span>
                  <span className="p3-row-s" data-testid="tix-buyer-line">{total.line}</span>
                </>
              )}
            </div>
            {stepsOn && earlyOn && (
              <section data-testid="tix-steps">
                <strong>{STEPS_TITLE}</strong>
                <p className="p3-note" data-testid="tix-steps-early-note">{EARLY_STEPS_NOTE}</p>
              </section>
            )}
            {stepsOn && !earlyOn && (
              <PriceSteps
                seriesId={seriesId}
                row={managedRow}
                loading={managed.isPending || courseRead.isLoading}
                failed={managed.isError || (managed.isSuccess && !managed.data.ok)}
                onRetry={() => void managed.refetch()}
                hasOrders={hasOrders}
                presets={presets}
                isCourse={courseRead.data?.kind === 'course'}
              />
            )}
            {flags.ticketPriceStepsEditor && !type && pence !== null && pence > 0 && <p className="p3-note" data-testid="tix-steps-unsaved">{STEPS_UNSAVED}</p>}
            {newCourse && pence !== null && pence > 0 && <p className="p3-note" data-testid="tix-presets-unsaved">{PRESETS_UNSAVED}</p>}
          </>
        )}

        {step === 2 && (
          <>
            <label className="p3-field" htmlFor={`${id}-capacity`}>Places</label>
            <input {...input('capacity', { inputMode: 'numeric', placeholder: '20', 'data-sheet-autofocus': true })} />
            {err('capacity')}
            <p id={`${id}-capacity-help`} className="p3-note">How many tickets in total. One order can hold up to {MAX_PER_ORDER}.</p>
            <p className="p3-field">Sales open</p>
            <div className="p3-chips" role="group" aria-label="Sales open">
              <button type="button" aria-pressed={openMode === 'now'} disabled={!!locked} data-testid="tix-open-now" onClick={() => patch({ openMode: 'now', form: { ...form, opensAt: '' } })}>Now</button>
              <button type="button" aria-pressed={openMode === 'pick'} disabled={!!locked} data-testid="tix-open-pick" onClick={() => patch({ openMode: 'pick' })}>Pick a time</button>
            </div>
            {openMode === 'pick' && (
              <>
                <label className="p3-field" htmlFor={`${id}-opensAt`}>Opens (London time)</label>
                <input {...input('opensAt', { type: 'datetime-local' })} />
              </>
            )}
            {err('opensAt')}
            {!(!type && coversEveryDate(series)) && (
              <>
            <p className="p3-field">Sales close</p>
            <div className="p3-chips" role="group" aria-label="Sales close">
              {eventStart && (
                <button type="button" aria-pressed={closeMode === 'event'} disabled={!!locked} data-testid="tix-close-event" onClick={() => patch({ closeMode: 'event', form: { ...form, closesAt: isoToLondonInput(eventStart) } })}>Event start</button>
              )}
              <button type="button" aria-pressed={closeMode === 'never'} disabled={!!locked} data-testid="tix-close-never" onClick={() => patch({ closeMode: 'never', form: { ...form, closesAt: '' } })}>When I stop selling</button>
              <button type="button" aria-pressed={closeMode === 'pick'} disabled={!!locked} data-testid="tix-close-pick" onClick={() => patch({ closeMode: 'pick' })}>Pick a time</button>
            </div>
            {closeMode === 'pick' && (
              <>
                <label className="p3-field" htmlFor={`${id}-closesAt`}>Closes (London time)</label>
                <input {...input('closesAt', { type: 'datetime-local' })} />
              </>
            )}
            {err('closesAt')}
              </>
            )}
            {!type && coversEveryDate(series) && <p className="p3-note" data-testid="tix-every-date">{EVERY_DATE_NOTE}</p>}
          </>
        )}

        {step === 3 && (
          <>
            <div className="p3-card p3-inset p3-tight" data-testid="tix-review">
              <ul className="p3-list p3-flush">
                <li className="p3-row"><span className="p3-row-t" data-testid="tix-review-name">{form.name.trim()}</span></li>
                {reviewRows(form, eventStart).map((r) => (
                  <li key={r.key} className="p3-row" data-testid={`tix-review-${r.key}`}>
                    <span className="p3-grow p3-row-s">{r.label}</span>
                    <span className="p3-row-t p3-plain">{r.value}</span>
                  </li>
                ))}
              </ul>
            </div>
            {!type && !locked && <p className="p3-note">Save as draft keeps it hidden from buyers until you switch it to Selling.</p>}
            {canClose && (
              <div className="p3-stack-s" data-testid="tix-close-area">
                {confirmClose ? (
                  <>
                    <p className="p3-row-t p3-plain">Close sales for good? Nobody can buy this ticket again. Cannot be undone.</p>
                    <div className="p3-pair">
                      <button type="button" className="p3-btn p3-btn-line" onClick={() => setConfirmClose(false)} disabled={busy} data-testid="tix-close-keep">Keep selling</button>
                      <button type="button" className="p3-btn p3-btn-danger" onClick={() => void closeForGood()} disabled={busy} data-testid="tix-close-confirm">
                        {saving === 'close' ? 'Closing\u2026' : 'Close sales'}
                      </button>
                    </div>
                  </>
                ) : (
                  <button type="button" className="p3-btn p3-btn-line" onClick={() => setConfirmClose(true)} data-testid="tix-close">Close sales for good</button>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </StackSheet>
  );
}
