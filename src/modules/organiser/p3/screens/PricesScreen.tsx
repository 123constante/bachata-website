import { useState } from 'react';
import { PAYMENT_LABEL, togglePayment } from '@/modules/organiser/events/paymentModel';
import { useVenueCountry } from '@/modules/organiser/shared/towns';
import { currencyOfCountry } from '@/modules/organiser/shared/currencies';
import { newPriceRow, nextCurrency, type PriceRow } from '@/modules/organiser/events/seriesExtras';
import type { EventWorkspace } from '@/modules/organiser/events/eventModel';
import { londonTodayKey } from '@/lib/londonDate';
import { L, hasOneDate, saveWordsFor } from '@/modules/organiser/p3/model';
import { datesAreCapped, differentDatesCount, differentLine } from '@/modules/organiser/p3/model/differentDates';
import {
  isFree, payChoices, pricesBlocker, pricesDraftOf, pricesLockOf, pricesPlan, pricesSpecs, setFree, storedPriceCount,
} from '@/modules/organiser/p3/data/prices';
import { trayLines } from '@/modules/organiser/p3/model/saveModel';
import { P3_PATHS } from '@/modules/organiser/p3/shell/paths';
import { EditTray, useBackToEvent, useEditForm, useEditLock, useKeptEdit, useSaveRun } from '@/modules/organiser/p3/screens/EditTray';
import { WeekShell } from '@/modules/organiser/p3/v2/WeekShell';
import { KEPT_COPY, dropKept, keepDraft } from '@/modules/organiser/p3/onboarding/keptDraft';
import { WorkspaceGate } from '@/modules/organiser/p3/screens/EventPage';
import { PriceCard } from '@/modules/organiser/p3/screens/PriceCard';
import { ScopeSheet, useScopedRun, type ScopedDone } from '@/modules/organiser/p3/screens/ScopeSheet';
import { scopedChangesOf } from '@/modules/organiser/p3/model/scopeAsk';

function Prices({ ws }: { ws: EventWorkspace }) {
  const kept = useKeptEdit(ws, 'prices', pricesDraftOf, pricesLockOf(ws) ? ['rows'] : []);
  const form = useEditForm(ws, pricesDraftOf, pricesSpecs(ws), kept);
  const save = useSaveRun(ws.series.id);
  const words = saveWordsFor(hasOneDate(ws.dates.length, ws.total), ws.series.lifecycle_status);
  const back = useBackToEvent(ws.series.id, form.dirty);
  const lock = useEditLock(ws);
  const rowsLock = pricesLockOf(ws);
  const local = currencyOfCountry(useVenueCountry(ws.series.default_venue_id));
  const { draft, set } = form;
  const free = isFree(draft);
  const off = !!lock || save.busy;
  const choices = payChoices(ws);
  const different = differentLine(differentDatesCount(ws, londonTodayKey()).price, datesAreCapped(ws));
  const freeSwitchShown = choices.length > 1;
  const blocker = pricesBlocker(ws, form.base, draft);
  const plan = pricesPlan(ws, form.base, draft);
  const lines = trayLines(form.lines, plan, blocker);
  const setRow = (i: number, r: PriceRow) => set({ rows: draft.rows.map((x, j) => (j === i ? r : x)) });

  const scoped = scopedChangesOf(plan);
  const scopedRun = useScopedRun(ws.series.id);
  const [asking, setAsking] = useState(false);
  const askable = scoped.fields.length > 0 && !hasOneDate(ws.dates.length, ws.total);

  const runPlain = async () => {
    const res = await save.run(plan, form.version, (v) => form.landed(v));
    // a gate refusal keeps the typing for this event, so the checklist's "Back to your event" brings it back
    if (res.gated) keepDraft(ws.series.id, { screen: 'prices', draft, base: form.base });
    if (res.ok) { dropKept(ws.series.id); form.saved(res.version); back(words.pricesSaved); }
  };
  const onSave = async () => {
    if (askable) { setAsking(true); return; }
    await runPlain();
  };
  const scopedDone = (d: ScopedDone) => {
    setAsking(false);
    dropKept(ws.series.id);
    form.saved(d.scope === 'all_dates' ? d.reply.newVersion : null);
    back(d.scope === 'this_date' && d.day ? words.savedDate(d.day) : [words.pricesSaved, d.keptLine].filter(Boolean).join(' '));
  };

  return (
    <WeekShell back={L.back} to={P3_PATHS.event(ws.series.id)} title={L.prices} small={ws.series.name} data-testid="p3-prices">
      <p className="nb-why">{L.pricesIntro}</p>
      {lock && (
        <div className="p3-warn" data-testid="p3-prices-lock">
          <p className="p3-plain">{lock}</p>
        </div>
      )}
      {kept && form.dirty && <p className="p3-note p3-kept" role="status" data-testid="p3-prices-kept">{KEPT_COPY.line}</p>}
      {freeSwitchShown && (
        <div data-testid="p3-free">
          <div className="nb-chips" role="group">
            <button type="button" className="nb-chip" aria-pressed={!free} disabled={off} onClick={() => { if (free) set(setFree(draft, false)); }}>Paid</button>
            <button type="button" className="nb-chip" aria-pressed={free} disabled={off} onClick={() => { if (!free) set(setFree(draft, true)); }} data-testid="p3-free-switch">{L.pricesFree}</button>
          </div>
          {free && <p className="nb-why">{L.pricesFreeSub}</p>}
        </div>
      )}
      {!free && (
        rowsLock ? (
          <div className="p3-warn" data-testid="p3-prices-rows-lock">
            <p className="p3-plain">{L.pricesLockedCount(storedPriceCount(ws))}</p>
            <p className="p3-plain">{rowsLock}</p>
          </div>
        ) : (
          <div className="p3-stack-s" data-testid="p3-price-rows">
            {draft.rows.length === 0 && <p className="p3-note" data-testid="p3-prices-empty">{L.pricesNone(freeSwitchShown)}</p>}
            {draft.rows.map((r, i) => (
              <PriceCard key={r.id} row={r} i={i} off={off} local={local} onChange={(x) => setRow(i, x)} onRemove={() => set({ rows: draft.rows.filter((_, j) => j !== i) })} />
            ))}
            <button type="button" className="nb-add" disabled={off} onClick={() => set({ rows: [...draft.rows, newPriceRow(nextCurrency(draft.rows, local))] })} data-testid="p3-price-add">+ {L.pricesAdd}</button>
          </div>
        )
      )}
      {different && <p className="p3-note" data-testid="p3-different-on-price">{different}</p>}
      <h3 className="wk-head">{L.payHow}</h3>
      <p className="nb-why">{choices.length === 1 ? L.payFestival : L.payHelp}</p>
      <div className="p3-chips" role="group" aria-label={L.payHow} data-testid="p3-pay">
        {choices.map((m) => (
          <button key={m} type="button" aria-pressed={draft.methods.includes(m)} disabled={off}
            onClick={() => set({ methods: togglePayment(draft.methods, m) })} data-testid="p3-pay-chip">{PAYMENT_LABEL[m]}</button>
        ))}
      </div>
      <EditTray lines={lines} elsewhere={form.elsewhere} problem={blocker} lock={lock} busy={save.busy} error={save.error}
        onSave={() => void onSave()} labels={words} onUndo={() => { form.undo(); save.clearError(); }} onRestart={() => { form.restart(); save.forget(); scopedRun.forget(); }} />
      {asking && (
        <ScopeSheet seriesId={ws.series.id} fields={scoped.fields} changes={scoped.changes} unscopedChanged={scoped.unscopedChanged}
          seriesVersion={form.version} dateVersion={(id) => ws.dates.find((x) => x.id === id)?.version ?? null} run={scopedRun.send}
          onPlain={() => { setAsking(false); void runPlain(); }} onDone={scopedDone}
          onGated={() => { setAsking(false); keepDraft(ws.series.id, { screen: 'prices', draft, base: form.base }); }} onClose={() => setAsking(false)} />
      )}
    </WeekShell>
  );
}

/** C3 "Prices" (P3 W3a): the price list, "It's free" and how to pay, one save for all dates. */
export function PricesScreen() {
  return <WorkspaceGate>{(ws) => <Prices key={ws.series.id} ws={ws} />}</WorkspaceGate>;
}
