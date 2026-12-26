Branch: claude/hunt-kind-keep-2
Size: 10 files, 470 lines
Brief-version: 2

# Bug hunt B80 + P761: changing the kind of night keeps what was typed; Back on a saved draft saves it all

The work is already written: apply the patch below (base 1823714a7, `git apply`), run the tests, fix what they show with the smallest change, and open the PR. Never run `gh api`.

Owner decision: changing the kind of night KEEPS what was typed, on the same draft. Back and phone back on a saved draft save everything, like Cancel does.

## What main lacks
- extends: picking another kind of night starts a blank form and leaves a stray draft -- grep: forgetStoredDraft in src/modules/organiser/p3/new/CreateStepsV2.parts.tsx
- extends: Back on a saved draft drops sessions, extra dates and an unsent flyer -- grep: leaveSheetNeeded in src/modules/organiser/p3/new/model.ts

## Files
- `src/modules/organiser/p3/new/CreateFlow.tsx`
- `src/modules/organiser/p3/new/CreateStepsV2.parts.tsx`
- `src/modules/organiser/p3/new/CreateStepsV2.tsx`
- `src/modules/organiser/p3/new/model.ts`
- `src/modules/organiser/p3/new/sheetsNameDate.tsx`
- `src/modules/organiser/p3/new/useCreateSave.ts`
- `src/modules/organiser/p3/new/__tests__/createStepsV2.closeFlush.test.tsx`
- `src/modules/organiser/p3/new/__tests__/review1.test.tsx`
- `src/modules/organiser/p3/new/__tests__/kindKeep.test.tsx` (new)
- `src/modules/organiser/shared/selfServeApi.ts`

## Check before the PR
- Repeating to one date calls the existing `admin_collapse_series_to_one_off_p5`. It has only run against a mock. Confirm its arguments against the generated types.
- Two overlapping saves must not show a "Try again" card. List in "## Not verified" anything you cannot prove.

## Six situations
- Signed out: the screen needs sign-in, unchanged.
- No signal: typed input is kept; a refused save says so.
- Reload or Back: the stored draft comes back with the same id.
- Second save: one server draft only, never a second.
- Account type: organisers only, unchanged.
- Off or not loaded: flags organiserLookCreate and organiserDraftV2 are on; the old FormStep is unchanged.

## Checklist
Done when:
- `npm run test:unit`, lint and typecheck (include new test files) pass.
- PR body from the template, with "## Verified" and "## Not verified".
- Push once. Never merge, approve or deploy.

## Patch
~~~~diff
diff --git a/src/modules/organiser/p3/new/CreateFlow.tsx b/src/modules/organiser/p3/new/CreateFlow.tsx
index 4e6f8b5e1..d29ce11b0 100644
--- a/src/modules/organiser/p3/new/CreateFlow.tsx
+++ b/src/modules/organiser/p3/new/CreateFlow.tsx
@@ -15,7 +15,7 @@ import { useStripe } from '../tickets/data';
 import { canSetUpPayouts } from '../../tickets/ticketModel';
 import {
   COPY, KINDS, RESULT_COPY, addChosenDate, afterKind, backOf, blankCreate, buildableKind, chosenDates, descriptionLine, draftBlock, isUntouched,
-  leaveSheetNeeded, liveBlock, notSavedLine, parseAt, parseStoredDraft, priceLine, removeChosenDate, repeatLine, rowProblems, sessionsLine, whenLine, withFirstDate,
+  leaveSheetNeeded, leaveWords, liveBlock, notSavedLine, parseAt, parseStoredDraft, priceLine, removeChosenDate, repeatLine, rowProblems, sessionsLine, whenLine, withFirstDate,
   DRAFT_STORE_KEY, NAME_MAX, type CreateDraft, type CreateKind, type KindInfo,
 } from './model';
 import { LANDED_PARAM, claimStoredDraft, forgetStoredDraft, readEarlyResume, useCreateSave, type EarlyResume } from './useCreateSave';
@@ -32,6 +32,7 @@ import { FlyerStart } from './FlyerStart';
 import { applySessionChoices, type DraftFieldKey, type SessionChoice } from './flyerToDraft';
 import { fieldSig, flyerHandoffFor, flyerReaderOn, forgetFlyerHandoff, recordFlyerSave } from './useFlyerRead';
 import { CreateStepsV2, KindTilesStep } from './CreateStepsV2';
+import { keepForKind } from './CreateStepsV2.parts';
 import { NewNightPage } from './NewNightPage';
 import { KitLoading, KitScreen, NoSignalBanner, StateBlock } from '../../ui/StateKit';
 import { DELETE_DRAFT_TO, QUOTA_COPY } from './serverDraft';
@@ -70,10 +71,10 @@ function KindStep({ organiserId, pageCount, forName, back }: { organiserId: stri
   const pick = (k: KindInfo) => {
     if (k.deferred) return;
     forgetFlyerHandoff();
-    // review 1 F5: Back to the kinds and the same kind again keeps what was typed; another kind starts blank.
+    // review 1 F5: Back to the kinds and a kind again keeps what was typed; another kind too (B80, keepForKind).
     // review 2 R2-2: a draft whose create landed is never picked up again from here.
     const kept = storedDraft();
-    if (!kept || kept.created || kept.kind !== k.kind) forgetStoredDraft();
+    if (!kept || kept.created) forgetStoredDraft();
     navigate(afterKind(k.kind, organiserId, pageCount));
   };
   return (
@@ -173,7 +174,7 @@ function FormStep({ kind, organiser, pageCount }: { kind: KindInfo; organiser: H
   const navigate = useNavigate();
   const today = useLondonToday();
   const [params] = useSearchParams();
-  const [boot] = useState(() => bootDraft(kind.kind, params.get(LANDED_PARAM), flags.organiserDraftV2));
+  const [boot] = useState(() => { keepForKind(kind.kind, null); return bootDraft(kind.kind, params.get(LANDED_PARAM), flags.organiserDraftV2); });
   const [d, setD] = useState<CreateDraft>(boot.draft);
   // Start from a flyer: what the reader found, kept in memory for this draft only (a reload drops it)
   const [flyer] = useState(() => (boot.open ? null : flyerHandoffFor(boot.draft.seriesId)));
@@ -577,15 +578,15 @@ function FormStep({ kind, organiser, pageCount }: { kind: KindInfo; organiser: H
       {sheet === 'price' && <PriceSheet d={d} today={today} onChange={set} onClose={() => setSheet(null)}
         stripe={CREATE_LOOK && flags.stripeNudgeV2 && canSetUpPayouts(organiser.role) && stripeState !== null ? { connected: stripeState === 'connected', busy, why: draftWhy, onConnect: () => { setSheet(null); void save.run(false, P3_TICKET_PATHS.getPaid(organiser.id)); } } : undefined} />}
       {sheet === 'leave' && CREATE_LOOK && (
-        <Sheet title={COPY.leaveLookTitle} onClose={keepEditing}>
-          <p className="p3-note">{COPY.leaveLookBody}</p>
+        <Sheet title={leaveWords(d, draftWhy, true).title} onClose={keepEditing}>
+          <p className="p3-note">{leaveWords(d, draftWhy, true).body}</p>
           <button type="button" className="p3-btn" onClick={keepEditing} data-testid="p3-new-keep-editing">Keep editing</button>
           <button type="button" className="p3-btn p3-btn-line p3-danger-t" onClick={leaveNow} data-testid="p3-new-leave-discard">Leave without saving</button>
         </Sheet>
       )}
       {sheet === 'leave' && !CREATE_LOOK && (
-        <Sheet title={COPY.leaveTitle} onClose={() => setSheet(null)}>
-          <p className="p3-note">{draftWhy ? COPY.leaveNoName : COPY.leaveBody}</p>
+        <Sheet title={leaveWords(d, draftWhy, false).title} onClose={() => setSheet(null)}>
+          <p className="p3-note">{leaveWords(d, draftWhy, false).body}</p>
           <button type="button" className="p3-btn" onClick={() => setSheet(null)} data-testid="p3-new-keep-going">Keep going</button>
           <button type="button" className="p3-btn p3-btn-line" disabled={!!draftWhy} aria-describedby={draftWhy ? 'p3-new-leave-why' : undefined}
             onClick={() => { setSheet(null); void save.run(false); }} data-testid="p3-new-leave-save">Save as a draft and leave</button>
diff --git a/src/modules/organiser/p3/new/CreateStepsV2.parts.tsx b/src/modules/organiser/p3/new/CreateStepsV2.parts.tsx
index e68f400d0..46b17e71d 100644
--- a/src/modules/organiser/p3/new/CreateStepsV2.parts.tsx
+++ b/src/modules/organiser/p3/new/CreateStepsV2.parts.tsx
@@ -3,8 +3,8 @@ import { useNavigate, useSearchParams } from 'react-router-dom';
 import { useLondonToday } from '@/hooks/useLondonToday';
 import { flags } from '@/lib/featureFlags';
 import { P3_PATHS } from '@/modules/organiser/p3/shell/paths';
-import { COPY, KINDS, afterKind, backOf, parseStoredDraft, DRAFT_STORE_KEY, type CreateKind, type KindInfo } from '@/modules/organiser/p3/new/model';
-import { LANDED_PARAM, forgetStoredDraft } from '@/modules/organiser/p3/new/useCreateSave';
+import { COPY, KINDS, afterKind, backOf, changeKind, parseStoredDraft, DRAFT_STORE_KEY, type CreateKind, type KindInfo } from '@/modules/organiser/p3/new/model';
+import { LANDED_PARAM, forgetStoredDraft, readEarlyResume } from '@/modules/organiser/p3/new/useCreateSave';
 import { FlyerStart } from '@/modules/organiser/p3/new/FlyerStart';
 import { flyerReaderOn, forgetFlyerHandoff } from '@/modules/organiser/p3/new/useFlyerRead';
 import { WeekShell } from '@/modules/organiser/p3/v2/WeekShell';
@@ -32,6 +32,17 @@ export function storedDraft() {
   try { return parseStoredDraft(window.sessionStorage.getItem(DRAFT_STORE_KEY)); } catch { return null; }
 }
 
+/**
+ * B80: another kind takes the stored draft over, so what was typed (and its server draft) stays. A created draft only when
+ * picked on its own screen (`landedId`, R2-2); one a Save half finished keeps its kind (its dates may be on the server).
+ */
+export function keepForKind(kind: CreateKind, landedId: string | null) {
+  const kept = storedDraft();
+  if (!kept || kept.kind === kind) return;
+  if (kept.created && (kept.seriesId !== landedId || readEarlyResume(kept.seriesId)?.coverLeft)) return;
+  try { window.sessionStorage.setItem(DRAFT_STORE_KEY, JSON.stringify(changeKind(kept, kind))); } catch { /* storage off */ }
+}
+
 const MAIN: CreateKind[] = ['one_date', 'weekly', 'workshop'];
 const MORE: CreateKind[] = ['monthly', 'class_party', 'other_dates', 'course', 'festival', 'online'];
 const MAIN_LABEL: Partial<Record<CreateKind, string>> = { workshop: 'Festival or workshop' };
@@ -48,10 +59,12 @@ export function KindTilesStep({ organiserId, pageCount, current }: { organiserId
     if (k.deferred) return;
     forgetFlyerHandoff();
     const kept = storedDraft();
-    // S2.13 R1: the same kind again on the screen that holds this created draft (its sid on the link) keeps the draft and its sid
+    // S2.13 R1: a kind picked on the screen that holds this created draft (its sid on the link) keeps the draft and its sid;
+    // B80: another kind too
     const sid = params.get(LANDED_PARAM);
-    const held = flags.organiserDraftV2 && !!kept?.created && kept.kind === k.kind && current === k.kind && !!sid && kept.seriesId === sid;
-    if (!held && (!kept || kept.created || kept.kind !== k.kind)) forgetStoredDraft();
+    const held = flags.organiserDraftV2 && !!kept?.created && !!current && !!sid && kept.seriesId === sid;
+    if (!held && (!kept || kept.created)) forgetStoredDraft();
+    keepForKind(k.kind, held ? sid : null);
     const to = afterKind(k.kind, organiserId, pageCount);
     const url = to.includes('at=form') ? `${to}&step=2` : to;
     navigate(held && sid ? `${url}&${LANDED_PARAM}=${encodeURIComponent(sid)}` : url);
diff --git a/src/modules/organiser/p3/new/CreateStepsV2.tsx b/src/modules/organiser/p3/new/CreateStepsV2.tsx
index 76b79ef46..866e11c8c 100644
--- a/src/modules/organiser/p3/new/CreateStepsV2.tsx
+++ b/src/modules/organiser/p3/new/CreateStepsV2.tsx
@@ -17,7 +17,7 @@ import { rowsOf } from '@/modules/organiser/p3/data/home';
 import { latestTeachers } from '@/modules/organiser/p3/new/lastTeachers';
 import { SessionsSheetLook } from '@/modules/organiser/p3/new/SessionsSheetLook';
 import {
-  COPY, RESULT_COPY, addChosenDate, backOf, blankCreate, chosenDates, descriptionLine, draftBlock, isUntouched, leaveSheetNeeded, liveBlock, notSavedLine,
+  COPY, RESULT_COPY, addChosenDate, backOf, blankCreate, chosenDates, descriptionLine, draftBlock, isUntouched, leaveSheetNeeded, leaveWords, liveBlock, notSavedLine,
   priceLine, removeChosenDate, repeatLine, rowProblems, sessionsLine, togglePay, whenLine, withFirstDate, DRAFT_STORE_KEY, NAME_MAX,
   type CreateDraft, type CreateKind, type KindInfo,
 } from '@/modules/organiser/p3/new/model';
@@ -28,7 +28,7 @@ import { fullDate } from '@/modules/organiser/shared/dateWords';
 import { applySessionChoices, type DraftFieldKey, type SessionChoice } from '@/modules/organiser/p3/new/flyerToDraft';
 import { useKeptFlyer } from '@/modules/organiser/p3/new/flyerStore';
 import { fieldSig, flyerHandoffFor, forgetFlyerHandoff, recordFlyerSave } from '@/modules/organiser/p3/new/useFlyerRead';
-import { Field, KindTilesStep, Shell, storedDraft } from '@/modules/organiser/p3/new/CreateStepsV2.parts';
+import { Field, KindTilesStep, Shell, keepForKind, storedDraft } from '@/modules/organiser/p3/new/CreateStepsV2.parts';
 import '@/modules/organiser/p3/new/create.css';
 
 export { KindTilesStep };
@@ -60,7 +60,9 @@ export function CreateStepsV2({ kind, organiser, pageCount }: { kind: KindInfo;
   const [params, setParams] = useSearchParams();
   const raw = Number(params.get('step'));
   const step = raw >= 1 && raw <= TOTAL ? raw : 2;
-  const [boot] = useState(() => bootDraft(kind.kind, params.get(LANDED_PARAM), flags.organiserDraftV2));
+  const [boot] = useState(() => { keepForKind(kind.kind, null); return bootDraft(kind.kind, params.get(LANDED_PARAM), flags.organiserDraftV2); });
+  // B80: an older history entry of this created draft names the kind it had then: the link follows the draft, never the reverse
+  const oldKind = boot.draft.kind !== kind.kind;
   const [d, setD] = useState<CreateDraft>(boot.draft);
   const [flyer] = useState(() => (boot.open ? null : flyerHandoffFor(boot.draft.seriesId)));
   const [choices, setChoices] = useState<SessionChoice[]>(() => flyer?.sessionChoices ?? []);
@@ -75,7 +77,7 @@ export function CreateStepsV2({ kind, organiser, pageCount }: { kind: KindInfo;
   const guardOn = useRef(false);
   const CREATE_LOOK = createLookOn();
   const [addDate, setAddDate] = useState('');
-  const save = useCreateSave({ draft: d, cover, organiser, today, earlyOn: flags.organiserDraftV2, resume: boot.resume, onCreated: () => {
+  const save = useCreateSave({ draft: d, cover, organiser, today, earlyOn: flags.organiserDraftV2 && !oldKind, resume: boot.resume, onCreated: () => {
     if (flyer) { recordFlyerSave(flyer, dNow.current); forgetFlyerHandoff(); }
     setD((x) => ({ ...x, created: true }));
   } });
@@ -135,7 +137,7 @@ export function CreateStepsV2({ kind, organiser, pageCount }: { kind: KindInfo;
   const stripeState = useStripe(flags.stripeNudgeV2 && CREATE_LOOK ? organiser.id : undefined).state;
   // S2.12 F1: Back (link and phone back) keeps the query as it is, `sid` included, the way goStep does
   const stepUrl = (n: number) => { const q = new URLSearchParams(params); q.set('step', String(n)); return `${pathname}?${q.toString()}`; };
-  const title = step === 2 ? 'Name and date' : step === 3 ? 'Tickets' : 'Ready to go live?';
+  const title = step === 1 ? 'What kind of night?' : step === 2 ? 'Name and date' : step === 3 ? 'Tickets' : 'Ready to go live?';
   const small = `New event \u00b7 step ${step} of ${TOTAL}`;
   const back = step === 1 ? { to: P3_PATHS.events, label: 'Back' } : { to: stepUrl(step - 1), label: 'Back' };
   const goStep = (n: number) => setParams((p) => { const q = new URLSearchParams(p); q.set('step', String(n)); return q; });
@@ -147,7 +149,11 @@ export function CreateStepsV2({ kind, organiser, pageCount }: { kind: KindInfo;
   };
   // Leave guard (as CreateFlow): step 1 Back, Cancel and the phone back open the sheet (Back between steps never does); a tab close asks the browser.
   const backTo = step === 1 ? P3_PATHS.events : back.to;
-  const guardNow = CREATE_LOOK && leaveSheetNeeded(d, hasCover) && (stateNow === 'idle' || stateNow === 'busy' || stateNow === 'failed');
+  // P761: a draft already on the server leaves step 1 the way Cancel does (saves all of it, then goes); a blocked one opens the sheet.
+  const savesOnBack = step === 1 && !!d.created && !boot.open && !oldKind && (stateNow === 'idle' || stateNow === 'busy');
+  const cancelNow = useRef(cancel);
+  useEffect(() => { cancelNow.current = cancel; });
+  const guardNow = savesOnBack || (CREATE_LOOK && leaveSheetNeeded(d, hasCover) && (stateNow === 'idle' || stateNow === 'busy' || stateNow === 'failed'));
   useEffect(() => {
     if (!guardNow) return;
     const onClick = (e: MouseEvent) => {
@@ -155,6 +161,7 @@ export function CreateStepsV2({ kind, organiser, pageCount }: { kind: KindInfo;
       if (!a || step > 1) return; // between steps Back just goes to the previous step
       e.preventDefault();
       e.stopPropagation();
+      if (savesOnBack) { cancelNow.current(); return; }
       setLeaveTo(backTo);
       setSheet('leave');
     };
@@ -162,10 +169,11 @@ export function CreateStepsV2({ kind, organiser, pageCount }: { kind: KindInfo;
       if (!guardOn.current) return;
       guardOn.current = false;
       if (step > 1) { navigate(backTo); return; } // phone back between steps: previous step, no sheet
+      if (savesOnBack) { cancelNow.current(); return; }
       setLeaveTo(backTo);
       setSheet('leave');
     };
-    const onUnload = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ''; };
+    const onUnload = (e: BeforeUnloadEvent) => { if (savesOnBack) return; e.preventDefault(); e.returnValue = ''; };
     if (!guardOn.current) { try { window.history.pushState({ p3LeaveGuard: 1 }, ''); guardOn.current = true; } catch { /* history off */ } }
     document.addEventListener('click', onClick, true);
     window.addEventListener('popstate', onPop);
@@ -175,21 +183,21 @@ export function CreateStepsV2({ kind, organiser, pageCount }: { kind: KindInfo;
       window.removeEventListener('popstate', onPop);
       window.removeEventListener('beforeunload', onUnload);
     };
-  }, [guardNow, guard, backTo, step]);
+  }, [guardNow, guard, backTo, step, savesOnBack]);
   const keepEditing = () => { setSheet(null); setGuard((g) => g + 1); };
   const leaveNow = () => { guardOn.current = false; forgetFlyerHandoff(); forgetStoredDraft(); navigate(leaveTo); };
   const leaveSheet = (<>
     {sheet === 'leave' && CREATE_LOOK && (
-      <Sheet title={COPY.leaveLookTitle} onClose={keepEditing}>
-        <p className="p3-note">{COPY.leaveLookBody}</p>
+      <Sheet title={leaveWords(d, draftWhy, true).title} onClose={keepEditing}>
+        <p className="p3-note">{leaveWords(d, draftWhy, true).body}</p>
         <button type="button" className="p3-btn" onClick={keepEditing} data-testid="p3-new-keep-editing">Keep editing</button>
         <button type="button" className="p3-btn p3-btn-line p3-danger-t" onClick={leaveNow} data-testid="p3-new-leave-discard">Leave without saving</button>
       </Sheet>
     )}
     {sheet === 'leave' && !CREATE_LOOK && (
-      <Sheet title={COPY.leaveTitle} onClose={() => setSheet(null)}>
-        <p className="p3-note">{draftWhy ? COPY.leaveNoName : COPY.leaveBody}</p>
-        <button type="button" className="p3-btn" onClick={() => setSheet(null)} data-testid="p3-new-keep-going">Keep going</button>
+      <Sheet title={leaveWords(d, draftWhy, false).title} onClose={keepEditing}>
+        <p className="p3-note">{leaveWords(d, draftWhy, false).body}</p>
+        <button type="button" className="p3-btn" onClick={keepEditing} data-testid="p3-new-keep-going">Keep going</button>
         <button type="button" className="p3-btn p3-btn-line" disabled={!!draftWhy} aria-describedby={draftWhy ? 'p3-new-leave-why' : undefined}
           onClick={() => { setSheet(null); void save.run(false); }} data-testid="p3-new-leave-save">Save as a draft and leave</button>
         {draftWhy && <p className="p3-note" id="p3-new-leave-why">{draftWhy}</p>}
@@ -199,7 +207,9 @@ export function CreateStepsV2({ kind, organiser, pageCount }: { kind: KindInfo;
   </>);
 
   if (boot.open) return <Navigate to={P3_PATHS.event(boot.open)} replace />;
-  if (step === 1) return <><KindTilesStep organiserId={organiser.id} pageCount={pageCount} current={kind.kind} />{leaveSheet}</>;
+  if (oldKind) { const q = new URLSearchParams(params); q.set('kind', boot.draft.kind); return <Navigate to={`${pathname}?${q.toString()}`} replace />; }
+  // a save from step 1 that stopped half way shows its card (below), never a silent stay on the kinds
+  if (step === 1 && (stateNow === 'idle' || stateNow === 'busy' || stateNow === 'failed')) return <><KindTilesStep organiserId={organiser.id} pageCount={pageCount} current={kind.kind} />{leaveSheet}</>;
 
   const pickCover = (file: File | undefined) => {
     if (!file) return;
diff --git a/src/modules/organiser/p3/new/__tests__/createStepsV2.closeFlush.test.tsx b/src/modules/organiser/p3/new/__tests__/createStepsV2.closeFlush.test.tsx
index 14df68668..6b95dcd17 100644
--- a/src/modules/organiser/p3/new/__tests__/createStepsV2.closeFlush.test.tsx
+++ b/src/modules/organiser/p3/new/__tests__/createStepsV2.closeFlush.test.tsx
@@ -159,7 +159,7 @@ describe('S2.13 R1: Back to step 1, then the same kind again', () => {
     expect(creates()).toHaveLength(1);
   });
 
-  it('a DIFFERENT kind still starts a new blank event', async () => {
+  it('B80: a DIFFERENT kind keeps what was typed and the same server draft', async () => {
     at(FORM);
     await type('Salsa Sunday');
     await date('2026-12-05');
@@ -167,7 +167,12 @@ describe('S2.13 R1: Back to step 1, then the same kind again', () => {
     fireEvent.click(screen.getByTestId('org-back'));
     fireEvent.click(await screen.findByTestId('p3-new-kind-weekly'));
     await waitFor(() => expect(where()).toContain('kind=weekly'));
-    expect(where()).not.toContain('sid=');
+    await screen.findByTestId('p3-steps-details');
+    expect(where()).toContain('sid=');
+    expect(name()).toBe('Salsa Sunday');
+    await waitFor(() => expect(upserts().some((e) => e.command.payload.format === 'recurring')).toBe(true), { timeout: 3000 });
+    expect(creates()).toHaveLength(1);
+    expect(new Set(sent.map((e) => e.target_id)).size).toBe(1);
   });
 
   it('switch OFF: re-tapping the kind gives the link as on main (no sid, nothing sent)', async () => {
diff --git a/src/modules/organiser/p3/new/__tests__/kindKeep.test.tsx b/src/modules/organiser/p3/new/__tests__/kindKeep.test.tsx
new file mode 100644
index 000000000..8b7022bbf
--- /dev/null
+++ b/src/modules/organiser/p3/new/__tests__/kindKeep.test.tsx
@@ -0,0 +1,223 @@
+// @vitest-environment jsdom
+import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
+import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
+import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
+import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
+
+// B80: another kind of night keeps what was typed and the same server draft. P761: Back on a saved draft saves it all, as Cancel does.
+const rpc = vi.hoisted(() => vi.fn());
+vi.mock('@/lib/featureFlags', async (orig) => {
+  const real = (await orig()) as { flags: Record<string, unknown> };
+  return { flags: new Proxy(real.flags, { get: (t, k) => (k === 'organiserDraftV2' || k === 'organiserLookCreate' ? true : k === 'organiserMatchCreate' ? false : t[k as string]) }) };
+});
+vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc, from: vi.fn(), storage: { from: vi.fn() } } }));
+vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
+vi.mock('@/hooks/useLondonToday', () => ({ useLondonToday: () => '2026-11-02' }));
+vi.mock('../../../events/media', () => ({ uploadEventPicture: vi.fn() }));
+vi.mock('../../../shared/createCity', () => ({ resolveCreateCityId: async () => 'c1' }));
+vi.mock('../../../home/onboarding/golive/profileLeft', () => ({ profileQuestionsLeft: async () => false }));
+
+import CreateFlow from '../CreateFlow';
+import { COPY, blankCreate, changeKind, dateStays, parseStoredDraft, withFirstDate, type CreateDraft, type CreateKind } from '../model';
+import { forgetServerFormat } from '../useCreateSave';
+import { P3_BASE, P3_PATHS } from '../../shell/paths';
+import { rawWorkspace } from '../../../events/__tests__/fixtures';
+
+type Env = { target_id: string; expected_version?: number; command: { kind: string; payload: Record<string, unknown> } };
+type Row = { id: string; occurrence_date: string; lifecycle_status: string; version: number };
+/** The draft as prod keeps it (format rules, the one-date row, remove twice), read from the admin functions 2026-12-26. */
+const srv = { version: 0, format: '', rule: null as unknown, rows: [] as Row[] };
+let sent: Env[] = [];
+let collapses: Env[] = [];
+let refused = 0;
+const isCreate = (e: Env) => Array.isArray(e.command.payload[['organiser', 'ids'].join('_')]);
+const refuse = (message: string) => { refused += 1; return { data: null, error: { code: 'P0001', message } }; };
+const ok = () => ({ data: { ok: true, new_version: (srv.version += 1) }, error: null });
+
+function command(e: Env) {
+  const { kind, payload } = e.command;
+  sent.push(e);
+  if (!isCreate(e) && e.expected_version !== undefined && e.expected_version !== srv.version) return refuse('version_conflict');
+  if (kind === 'series.upsert') {
+    if (srv.format === 'recurring' && payload.format === 'one_off') return refuse('permission_denied: format_needs_collapse');
+    if (typeof payload.format === 'string') srv.format = payload.format;
+    const day = payload.default_start_date;
+    if (srv.format === 'one_off' && typeof day === 'string') srv.rows = [{ id: 'first', occurrence_date: day, lifecycle_status: 'scheduled', version: 1 }];
+  }
+  if (kind === 'series.set_recurrence') srv.rule = payload;
+  if (kind === 'series.add_date') srv.rows.push({ id: `row-${payload.date}`, occurrence_date: String(payload.date), lifecycle_status: 'scheduled', version: 1 });
+  if (kind === 'series.remove_date') {
+    const row = srv.rows.find((r) => r.id === payload.occurrence_id);
+    if (!row) return refuse('not_found');
+    if (row.lifecycle_status === 'scheduled') row.lifecycle_status = 'cancelled';
+    else srv.rows = srv.rows.filter((r) => r !== row);
+  }
+  return ok();
+}
+
+beforeEach(() => {
+  Object.assign(srv, { version: 0, format: '', rule: null, rows: [] });
+  sent = []; collapses = []; refused = 0;
+  window.sessionStorage.clear();
+  rpc.mockReset();
+  rpc.mockImplementation(async (fn: string, args: { p_envelope?: Env; p_series_id?: string }) => {
+    if (fn === 'organiser_home_v1') return { data: { today: '2026-11-02', organisers: [{ id: 'org1', name: 'Latin Nights', slug: null, avatar_url: null, city_id: 'c1', lifecycle_status: 'live', role: 'owner', latest_decision: null, series: [] }] }, error: null };
+    if (fn === 'admin_event_workspace_p5') {
+      return srv.version
+        ? { data: rawWorkspace({ id: args.p_series_id, lifecycle_status: 'draft', version: srv.version, format: srv.format, recurrence_rule: srv.rule }, srv.rows.map((r) => ({ ...r }))), error: null }
+        : { data: null, error: { message: 'not found' } };
+    }
+    if (fn === 'admin_collapse_series_to_one_off_p5') {
+      const e = args.p_envelope!;
+      collapses.push(e);
+      const keep = srv.rows.find((r) => r.id === e.command.payload.survivor_occurrence_id && r.lifecycle_status === 'scheduled');
+      if (!keep || srv.format === 'one_off' || e.expected_version !== srv.version) return refuse('invalid_payload');
+      Object.assign(srv, { format: 'one_off', rule: null, rows: [keep] });
+      return ok();
+    }
+    return fn === 'series_command_p5' ? command(args.p_envelope!) : { data: [], error: null };
+  });
+});
+afterEach(() => { cleanup(); vi.unstubAllEnvs(); });
+
+function Where() { const { pathname, search } = useLocation(); return <output data-testid="where">{pathname + search}</output>; }
+const open = (kind: CreateKind) => render(
+  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
+    <MemoryRouter initialEntries={[`${P3_PATHS.createStep('form', kind, null)}&step=2`]}>
+      <Routes><Route path={`${P3_BASE}/create`} element={<CreateFlow />} /><Route path="*" element={<span />} /></Routes><Where />
+    </MemoryRouter>
+  </QueryClientProvider>,
+);
+const where = () => screen.getByTestId('where').textContent ?? '';
+const type = async (v: string) => fireEvent.change(await screen.findByTestId('p3-new-name'), { target: { value: v } });
+const date = async (v: string) => fireEvent.change(await screen.findByTestId('p3-new-first'), { target: { value: v } });
+const SLOW = { timeout: 4000 };
+const dates = () => srv.rows.map((r) => r.occurrence_date);
+
+async function savedDraft(kind: CreateKind) {
+  open(kind);
+  await type('Salsa Saturday');
+  await date('2026-12-05');
+  await waitFor(() => expect(where()).toContain('sid='), SLOW);
+}
+/** Back from step 2 to the kinds. */
+async function toKinds() {
+  fireEvent.click(screen.getByTestId('org-back'));
+  await screen.findByTestId('p3-new-kind-one_date');
+}
+async function pickKind(kind: CreateKind) {
+  await toKinds();
+  fireEvent.click(screen.getByTestId(`p3-new-kind-${kind}`));
+  await screen.findByTestId('p3-steps-details');
+  await waitFor(() => expect(where()).toContain(`kind=${kind}`));
+}
+const oneDraft = () => {
+  expect(sent.filter(isCreate)).toHaveLength(1);
+  expect(new Set([...sent, ...collapses].map((e) => e.target_id)).size).toBe(1);
+};
+
+describe('changeKind', () => {
+  const typed: CreateDraft = {
+    ...withFirstDate(blankCreate('one_date', 's1'), '2026-12-05'), name: 'Salsa', description: 'Bring shoes', ticketUrl: 'https://t.example/1',
+    pay: ['door'] as unknown as CreateDraft['pay'], created: true,
+  };
+
+  it('keeps the draft and everything typed; the new kind brings its own repeat rule', () => {
+    const w = changeKind(typed, 'weekly');
+    expect(w).toMatchObject({ seriesId: 's1', kind: 'weekly', name: 'Salsa', firstDate: '2026-12-05', description: 'Bring shoes', ticketUrl: 'https://t.example/1', pay: ['door'], created: true, hadOneDate: true });
+    expect(w.repeat).toEqual(withFirstDate(blankCreate('weekly', 's1'), '2026-12-05').repeat);
+  });
+  it('drops what cannot fit: extra dates go with "Other dates", the rule with weekly', () => {
+    expect(changeKind({ ...typed, kind: 'other_dates', extraDates: ['2026-12-12'] }, 'one_date').extraDates).toEqual([]);
+    const back = changeKind(changeKind(typed, 'weekly'), 'one_date');
+    expect(back.repeat).toEqual(blankCreate('one_date', 's1').repeat);
+  });
+  it('sessions nobody touched become the new kind\u2019s own; typed ones stay', () => {
+    expect(changeKind(typed, 'class_party').sessions).toEqual(blankCreate('class_party', 's1').sessions);
+    const sessions = typed.sessions.map((s) => ({ ...s, title: 'My own party' }));
+    expect(changeKind({ ...typed, sessions }, 'class_party').sessions).toEqual(sessions);
+  });
+  it('a reload still knows the server may hold the old date', () => {
+    expect(parseStoredDraft(JSON.stringify(changeKind(typed, 'weekly')))?.hadOneDate).toBe(true);
+  });
+  it('dateStays: only the dates the new rule makes, from the first date on', () => {
+    const w = changeKind(typed, 'weekly');
+    expect(['2026-12-05', '2026-12-12', '2026-11-28', '2026-12-06'].map((x) => dateStays(w, x))).toEqual([true, true, false, false]);
+    const two = { ...w, repeat: { ...w.repeat, interval: 2 } };
+    expect(['2026-12-12', '2026-12-19'].map((x) => dateStays(two, x))).toEqual([false, true]);
+  });
+});
+
+describe('B80: the kind changes after the draft is on the server', () => {
+  it('weekly to one date: same draft, the text stays, the server ends with the one date', async () => {
+    await savedDraft('weekly');
+    await pickKind('one_date');
+    expect((screen.getByTestId('p3-new-name') as HTMLInputElement).value).toBe('Salsa Saturday');
+    expect((screen.getByTestId('p3-new-first') as HTMLInputElement).value).toBe('2026-12-05');
+    await waitFor(() => expect(srv.format).toBe('one_off'), SLOW);
+    expect(dates()).toEqual(['2026-12-05']);
+    expect(collapses).toHaveLength(1);
+    expect(refused).toBe(0);
+    oneDraft();
+  });
+
+  it('weekly to one date after a reload (format not known here): the refusal is recovered from, no error shown', async () => {
+    await savedDraft('weekly');
+    forgetServerFormat(sent[0].target_id);
+    await pickKind('one_date');
+    await waitFor(() => expect(srv.format).toBe('one_off'), SLOW);
+    expect(refused).toBe(1);
+    expect(screen.queryByTestId('p3-new-early-refused')).toBeNull();
+    oneDraft();
+  });
+
+  it('one date to weekly with a new first date: the old date does not stay on the server', async () => {
+    await savedDraft('one_date');
+    expect(dates()).toEqual(['2026-12-05']);
+    await pickKind('weekly');
+    await date('2026-12-11');
+    await toKinds();
+    fireEvent.click(screen.getByTestId('org-back'));
+    await waitFor(() => expect(where()).toBe(P3_PATHS.events), SLOW);
+    expect(srv.format).toBe('recurring');
+    expect(srv.rule).toBeTruthy();
+    expect(dates()).not.toContain('2026-12-05');
+    oneDraft();
+  });
+});
+
+describe('P761: leaving step 1 with a draft on the server', () => {
+  const programme = () => sent.some((e) => e.command.kind === 'series.set_program');
+
+  it('Back saves all of it, no warning, then My events', async () => {
+    await savedDraft('one_date');
+    await toKinds();
+    expect(programme()).toBe(false);
+    fireEvent.click(screen.getByTestId('org-back'));
+    expect(screen.queryByTestId('p3-new-leave-discard')).toBeNull();
+    await waitFor(() => expect(where()).toBe(P3_PATHS.events), SLOW);
+    expect(programme()).toBe(true);
+    oneDraft();
+  });
+
+  it('the phone back does the same', async () => {
+    await savedDraft('one_date');
+    await toKinds();
+    act(() => { window.dispatchEvent(new PopStateEvent('popstate')); });
+    await waitFor(() => expect(where()).toBe(P3_PATHS.events), SLOW);
+    expect(programme()).toBe(true);
+  });
+
+  it.each(['true', 'false'])('a blocked row (look %s): the sheet says the draft is saved, never that all is lost', async (look) => {
+    vi.stubEnv('VITE_ENABLE_ORGANISER_CREATE_LOOK', look);
+    await savedDraft('one_date');
+    await type('');
+    await toKinds();
+    fireEvent.click(screen.getByTestId('org-back'));
+    await screen.findByTestId('p3-new-leave-discard');
+    expect(document.body.textContent).toContain(COPY.leaveSavedTitle);
+    expect(document.body.textContent).toContain(COPY.leaveSavedBody);
+    expect(document.body.textContent).not.toContain(COPY.leaveLookBody);
+    expect(where()).toContain('/create');
+  });
+});
diff --git a/src/modules/organiser/p3/new/__tests__/review1.test.tsx b/src/modules/organiser/p3/new/__tests__/review1.test.tsx
index 4df0edf67..c3b36cfdf 100644
--- a/src/modules/organiser/p3/new/__tests__/review1.test.tsx
+++ b/src/modules/organiser/p3/new/__tests__/review1.test.tsx
@@ -189,15 +189,15 @@ describe('F4: a double tap sends once, and the buttons are off while it saves',
   });
 });
 
-describe('F5: Back to the kind picker keeps the draft for the same kind', () => {
-  it('Back, the same kind again: what was typed is still there; another kind starts blank', async () => {
+describe('F5: Back to the kind picker keeps the draft', () => {
+  it('Back, the same kind again: what was typed is still there; another kind keeps it too (B80)', async () => {
     await named('weekly', 'Friday Bachata');
     fireEvent.click(screen.getByTestId('org-back'));
     fireEvent.click(await screen.findByTestId('p3-new-kind-weekly'));
     expect(((await screen.findByTestId('p3-new-name')) as HTMLInputElement).value).toBe('Friday Bachata');
     fireEvent.click(screen.getByTestId('org-back'));
     fireEvent.click(await screen.findByTestId('p3-new-kind-monthly'));
-    expect(((await screen.findByTestId('p3-new-name')) as HTMLInputElement).value).toBe('');
+    expect(((await screen.findByTestId('p3-new-name')) as HTMLInputElement).value).toBe('Friday Bachata');
   });
 });
 
diff --git a/src/modules/organiser/p3/new/model.ts b/src/modules/organiser/p3/new/model.ts
index 8a7d5c9cc..1726a1b0d 100644
--- a/src/modules/organiser/p3/new/model.ts
+++ b/src/modules/organiser/p3/new/model.ts
@@ -87,6 +87,8 @@ export interface CreateDraft {
   raffle?: boolean;
   /** Kept only in storage: the create landed (review 1 F1), so this draft is opened, never created again. */
   created?: true;
+  /** The kind went from one date to a repeating one: the server's draft may still hold the old date (useCreateSave.dropOldDate). */
+  hadOneDate?: true;
 }
 
 export const NAME_MAX = 120;
@@ -111,6 +113,23 @@ export function blankCreate(kind: CreateKind, seriesId: string = newSeriesId()):
   };
 }
 
+/**
+ * Another kind of night for the same draft (B80): everything typed stays, on the same series id. Only what cannot fit goes:
+ * the old kind's repeat rule, extra dates, and sessions nobody touched (they become the new kind's own blank ones).
+ */
+export function changeKind(d: CreateDraft, kind: CreateKind): CreateDraft {
+  if (kind === d.kind) return d;
+  const blank = blankCreate(kind, d.seriesId);
+  const oldBlank = JSON.stringify(blankCreate(d.kind, d.seriesId).sessions);
+  const sessions = JSON.stringify(d.sessions) === oldBlank ? blank.sessions : d.sessions;
+  const hadOneDate = !!d.firstDate && kindInfo(d.kind)?.format === 'one_off' && kindInfo(kind)?.format === 'recurring';
+  const base: CreateDraft = {
+    ...d, kind, repeat: blank.repeat, sessions, extraDates: kindInfo(kind)?.when === 'dates' ? d.extraDates : [],
+    ...(hadOneDate ? { hadOneDate: true as const } : {}),
+  };
+  return withFirstDate(base, d.firstDate);
+}
+
 /** What the draft means, everything but its id (what "untouched" is measured on). */
 function createSig(d: CreateDraft): string {
   return JSON.stringify({
@@ -125,6 +144,13 @@ export const isUntouched = (d: CreateDraft, hasCover = false): boolean => !hasCo
 /** Option C leave sheet: the draft has something typed and its create has not landed. */
 export const leaveSheetNeeded = (d: CreateDraft, hasCover = false): boolean => !d.created && !isUntouched(d, hasCover);
 
+/** The leave sheet's words. A draft already on the server is not lost: only the latest changes are, and `why` says what stops them (P761). */
+export function leaveWords(d: CreateDraft, why: string | null, look: boolean): { title: string; body: string } {
+  if (d.created) return { title: COPY.leaveSavedTitle, body: why ? `${COPY.leaveSavedBody} ${why}` : COPY.leaveSavedBody };
+  if (look) return { title: COPY.leaveLookTitle, body: COPY.leaveLookBody };
+  return { title: COPY.leaveTitle, body: why ? COPY.leaveNoName : COPY.leaveBody };
+}
+
 // ---- dates ------------------------------------------------------------------------------
 
 const ISO = /^\d{4}-\d{2}-\d{2}$/;
@@ -163,6 +189,18 @@ function setChosen(d: CreateDraft, dates: string[]): CreateDraft {
 export const addChosenDate = (d: CreateDraft, date: string) => setChosen(d, [...chosenDates(d), date]);
 export const removeChosenDate = (d: CreateDraft, date: string) => setChosen(d, chosenDates(d).filter((x) => x !== date));
 
+/** Whether a date the server holds from before a kind change still belongs to this draft: picked, or one the rule makes. */
+export function dateStays(d: CreateDraft, date: string): boolean {
+  if (chosenDates(d).includes(date)) return true;
+  if (kindInfo(d.kind)?.when !== 'repeat' || !d.firstDate || date < d.firstDate || !firstDateFits(d.repeat, date)) return false;
+  const [y, m] = partsOf(date);
+  const [fy, fm] = partsOf(d.firstDate);
+  // Monday-based week number, so every weekday of one week counts as the same week
+  const week = (x: string) => Math.floor((Date.parse(`${x}T00:00:00Z`) / 86_400_000 + 3) / 7);
+  const apart = d.repeat.freq === 'weekly' ? week(date) - week(d.firstDate) : (y - fy) * 12 + m - fm;
+  return apart % d.repeat.interval === 0;
+}
+
 /** Whether the first date is one of the rule's own dates (else the event would get a stray first date). */
 export function firstDateFits(r: RepeatDraft, date: string): boolean {
   if (r.freq === 'weekly') return r.weekdays.includes(weekdayOf(date));
@@ -223,6 +261,8 @@ export const COPY = {
   leaveNoName: 'Nothing is saved yet. To keep it as a draft, add a name first.',
   leaveLookTitle: "Your event isn't saved yet",
   leaveLookBody: 'If you leave now, what you entered is lost.',
+  leaveSavedTitle: 'Your last changes are not saved yet',
+  leaveSavedBody: 'Your draft is saved. If you leave now, only your last changes are lost.',
 } as const;
 
 const list = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
@@ -486,6 +526,7 @@ export function parseStoredDraft(raw: string | null): CreateDraft | null {
       ...(Array.isArray(d.videoUrls) && d.videoUrls.length ? { videoUrls: d.videoUrls.filter((x): x is string => typeof x === 'string') } : {}),
       ...(d.raffle === true ? { raffle: true } : {}),
       ...(d.created === true ? { created: true as const } : {}),
+      ...(d.hadOneDate === true ? { hadOneDate: true as const } : {}),
     };
   } catch {
     return null;
diff --git a/src/modules/organiser/p3/new/sheetsNameDate.tsx b/src/modules/organiser/p3/new/sheetsNameDate.tsx
index 89da81e47..ac117cfc3 100644
--- a/src/modules/organiser/p3/new/sheetsNameDate.tsx
+++ b/src/modules/organiser/p3/new/sheetsNameDate.tsx
@@ -1,6 +1,6 @@
 import { useState } from 'react';
 import { hasNotedFormat, heldFormat } from './useCreateSave';
-import { COPY, NAME_MAX, blankCreate, kindInfo, withFirstDate, type CreateDraft, type CreateKind } from './model';
+import { COPY, NAME_MAX, changeKind, kindInfo, withFirstDate, type CreateDraft, type CreateKind } from './model';
 
 /** The When chips, in the mockup's order, and the draft kind each one writes. */
 const REPEATS: { label: string; kind: CreateKind }[] = [
@@ -38,8 +38,8 @@ export function DateSheet({ draft, commit, close, today }: SheetProps) {
   const active = (c: { kind: CreateKind }) => shape(kind) === shape(c.kind) && (shape(kind) !== 'repeat' || kind === c.kind);
   const past = date !== '' && date < today;
   const dirty = kind !== draft.kind || date !== draft.firstDate;
-  // The server refuses a repeating row turned into one_off (format_needs_collapse) and then refuses every later sync, and this
-  // site has no collapse command. So "One event" is off while the format the SERVER holds repeats (not the draft's kind: a row
+  // The server refuses a repeating row turned into one_off on an upsert (format_needs_collapse), and this sheet
+  // does not offer the collapse useCreateSave sends after a kind picked at step 1. So "One event" is off while the format the SERVER holds repeats (not the draft's kind: a row
   // still one_off can go back and forth, and a tap made before the row existed is re-checked in done()).
   const locked = (c: { kind: CreateKind }) => (draft.created === true || hasNotedFormat(draft.seriesId)) && heldFormat(draft) === 'recurring' && shape(c.kind) === 'date';
   const pick = (c: { kind: CreateKind }) => { if (!locked(c) && !active(c)) setKind(c.kind); };
@@ -48,14 +48,8 @@ export function DateSheet({ draft, commit, close, today }: SheetProps) {
     if (past) return;
     // the row may have landed since the tap: a refused kind stays as it was and the reason line shows
     if (kind !== draft.kind && locked({ kind })) { setKind(draft.kind); return; }
-    commit((d) => {
-      // Sessions still the old type's untouched blank ones become the new type's blank ones; sessions the person changed stay.
-      const blank = blankCreate(kind, d.seriesId);
-      const oldBlank = JSON.stringify(blankCreate(d.kind, d.seriesId).sessions);
-      const sessions = JSON.stringify(d.sessions) === oldBlank ? blank.sessions : d.sessions;
-      const base: CreateDraft = kind === d.kind ? d : { ...d, kind, repeat: blank.repeat, sessions, extraDates: shape(kind) === 'dates' ? d.extraDates : [] };
-      return withFirstDate(base, date);
-    });
+    // Sessions still the old type's untouched blank ones become the new type's blank ones; sessions the person changed stay.
+    commit((d) => withFirstDate(changeKind(d, kind), date));
     close();
   };
   return (
diff --git a/src/modules/organiser/p3/new/useCreateSave.ts b/src/modules/organiser/p3/new/useCreateSave.ts
index 480210cc6..d4c31c452 100644
--- a/src/modules/organiser/p3/new/useCreateSave.ts
+++ b/src/modules/organiser/p3/new/useCreateSave.ts
@@ -3,8 +3,8 @@ import { useLocation, useNavigate, type NavigateOptions } from 'react-router-dom
 import { useQueryClient } from '@tanstack/react-query';
 import { invalidatePublicEventCaches } from '../../shared/publicCache';
 import { supabase } from '@/integrations/supabase/client';
-import { DATE_COMMANDS_MAX, ORGANISER_HOME_KEY, createSeriesCommand, fetchSeriesWorkspace, runDateCommands, runSeriesCommand, runSeriesCommandKeepalive, type CommandResponse, type HomeOrganiser } from '../../shared/selfServeApi';
-import { envelope, newIdempotencyKey, upsertCommand } from '../../shared/seriesCommands';
+import { DATE_COMMANDS_MAX, ORGANISER_HOME_KEY, collapseToOneDate, createSeriesCommand, fetchSeriesWorkspace, runDateCommands, runSeriesCommand, runSeriesCommandKeepalive, type CommandResponse, type HomeOrganiser } from '../../shared/selfServeApi';
+import { addDateCommand, envelope, newIdempotencyKey, upsertCommand, type OwnerCommand } from '../../shared/seriesCommands';
 import { commandErrorMessage, isOnboardingRefusal } from '../../shared/selfServeErrors';
 import { resolveCreateCityId } from '../../shared/createCity';
 import { uploadEventPicture } from '../../events/media';
@@ -14,7 +14,7 @@ import { repeatFailure } from '../model/repeat';
 import { removeCommand } from '../data/eventPage';
 import { P3_PATHS } from '../shell/paths';
 import { useGatedCopy } from '../onboarding/gate';
-import { DRAFT_STORE_KEY, RESULT_COPY, buildableKind, coverCommand, createPayload, draftBlock, kindInfo, savePlan, type CreateDraft, type CreateKind, type StepKey } from './model';
+import { DRAFT_STORE_KEY, RESULT_COPY, buildableKind, coverCommand, createPayload, dateStays, draftBlock, kindInfo, parseStoredDraft, savePlan, type CreateDraft, type CreateKind, type StepKey } from './model';
 import { dropFlyer, flyerJobsDone, flyerLoading, isFlyerKept, noteUploaded, storedSeriesId, uploadedUrl } from './flyerStore';
 import { EARLY_CREATE_DEBOUNCE_MS, isOffline, quotaMessage, shouldCreateNow, type QuotaMessage } from './serverDraft';
 
@@ -115,7 +115,11 @@ export function claimStoredDraft(userId: string | null) {
 
 /** Review 1 F1: once the create lands, the kept draft says so, so a remount opens that draft instead of creating it again. */
 function rememberCreated(draft: CreateDraft) {
-  try { window.sessionStorage.setItem(DRAFT_STORE_KEY, JSON.stringify({ ...draft, created: true })); } catch { /* storage off */ }
+  try {
+    // B80: the kind may have changed while the create was going: the stored copy of this same draft is the newer one
+    const kept = parseStoredDraft(window.sessionStorage.getItem(DRAFT_STORE_KEY));
+    window.sessionStorage.setItem(DRAFT_STORE_KEY, JSON.stringify({ ...(kept?.seriesId === draft.seriesId ? kept : draft), created: true }));
+  } catch { /* storage off */ }
 }
 
 /** S2.2 (organiserDraftV2): the create sent as soon as there is a name. A refusal keeps every typed character. */
@@ -318,6 +322,47 @@ export function useCreateSave({ draft, cover, organiser, today, onCreated, early
     else await reread();
   };
 
+  /** One more command on the draft, at the version it has now. */
+  const sendNow = async (cmd: OwnerCommand, sig: string) => {
+    const res = await runSeriesCommand(envelope(seriesId, version.current, cmd, keyFor(sig)));
+    if (typeof res?.new_version === 'number') version.current = res.new_version;
+    else await reread();
+  };
+
+  /** B80: a repeating row whose night is now one date. The server keeps one real date of it, so the first date is put on it first. */
+  const makeOneDate = async () => {
+    if (!draft.firstDate) return; // no date to keep yet: it goes with the first date
+    const theDate = (ws: Awaited<ReturnType<typeof fetchSeriesWorkspace>>) => ws.dates.find((x) => x.occurrence_date === draft.firstDate && x.lifecycle_status === 'scheduled');
+    let ws = await fetchSeriesWorkspace(seriesId);
+    version.current = ws.series.version;
+    if (ws.series.format !== 'one_off') { // already done when its reply was lost
+      if (!theDate(ws)) {
+        await sendNow(addDateCommand(draft.firstDate), `one_date|${ws.series.version}|${draft.firstDate}`);
+        ws = await fetchSeriesWorkspace(seriesId);
+        version.current = ws.series.version;
+      }
+      const keep = theDate(ws);
+      if (!keep) throw new Error('first date not found');
+      const res = await collapseToOneDate(seriesId, ws.series.version, keep.id, keyFor(`collapse|${ws.series.version}|${keep.id}`));
+      if (typeof res?.new_version === 'number') version.current = res.new_version;
+      else await reread();
+    }
+    noteServerFormat(seriesId, 'one_off');
+  };
+
+  /** B80: one date turned repeating keeps its old date row on the server. One that is no longer part of the night goes (cancel, then delete). */
+  const dropOldDate = async () => {
+    const ws = await fetchSeriesWorkspace(seriesId);
+    if (ws.series.recurrence_rule) return; // the rule landed: its dates are the server's own
+    version.current = ws.series.version;
+    for (const x of ws.dates) {
+      if (x.occurrence_date < today || dateStays(draft, x.occurrence_date)) continue;
+      const cmd: OwnerCommand = { kind: 'series.remove_date', payload: { occurrence_id: x.id } };
+      if (x.lifecycle_status === 'scheduled') await sendNow(cmd, `old_date|cancel|${x.id}`);
+      await sendNow(cmd, `old_date|delete|${x.id}`);
+    }
+  };
+
   /** S2.2: after an early create, what was typed since goes as one upsert at the draft's version (skipped when unchanged). */
   const syncFields = async (unload = false) => {
     if (!earlyLanded.current) return;
@@ -328,9 +373,19 @@ export function useCreateSave({ draft, cover, organiser, today, onCreated, early
     // B1: an emptied key is cleared on the server too, each in the form the server takes (EMPTIED_VALUE);
     // S3: an emptied city is left out (never null)
     for (const k of earlyKeys.current) if (!(k in payload) && k !== 'default_city_id') payload[k] = k in EMPTIED_VALUE ? EMPTIED_VALUE[k] : null;
+    const wholeSig = JSON.stringify(upsertCommand(payload));
+    if (fieldsSent.current === wholeSig) return;
+    // B80: a repeating row never takes `one_off` on an upsert: the fields go without it, then makeOneDate turns the row
+    const toOneDate = payload.format === 'one_off' && serverFormats.get(seriesId) === 'recurring';
+    if (toOneDate) delete payload.format;
     const cmd = upsertCommand(payload);
     const sig = JSON.stringify(cmd);
-    if (fieldsSent.current === sig) return;
+    const finish = async () => {
+      if (!toOneDate) return;
+      await makeOneDate();
+      if (serverFormats.get(seriesId) === 'one_off') { fieldsSent.current = wholeSig; rememberEarly(); }
+    };
+    if (fieldsSent.current === sig) return finish();
     // a repeating format may land even when the reply is lost, so it counts as held from the send
     // fix 6: a read-back that throws, or a send the server refuses, gives the note back (nothing was sent / nothing landed)
     const undoFormat = payload.format === 'recurring' ? noteServerFormat(seriesId, 'recurring') : null;
@@ -357,6 +412,11 @@ export function useCreateSave({ draft, cover, organiser, today, onCreated, early
       // S2.7 A1: the stored copy says so too, so a reload then still sends
       // S2.8 N3: the keys it carried may be on the server, so one emptied later is cleared too
       else { earlyKeys.current = [...new Set([...earlyKeys.current, ...Object.keys(payload)])]; fieldsSent.current = null; rememberEarly(); }
+      // B80: the row is repeating and this screen did not know (a reload): now it does, so send again the way it takes
+      if (payload.format === 'one_off' && /format_needs_collapse/.test(String((e as { message?: unknown } | null)?.message))) {
+        noteServerFormat(seriesId, 'recurring');
+        return syncFields();
+      }
       throw e;
     }
     fieldsSeq.current += 1;
@@ -367,6 +427,7 @@ export function useCreateSave({ draft, cover, organiser, today, onCreated, early
     rememberEarly();
     if (typeof res?.new_version === 'number') version.current = res.new_version;
     else await reread();
+    await finish();
   };
 
   /** S2.2b: the early draft's sync state, kept in this tab so a reload resumes the form (cleared once Save takes over). */
@@ -491,6 +552,7 @@ export function useCreateSave({ draft, cover, organiser, today, onCreated, early
       if (earlyLanded.current) {
         at = 'create';
         await syncFields();
+        if (draft.hadOneDate && kindInfo(draft.kind)?.format === 'recurring') await dropOldDate();
         // Save takes over from here: a reload during or after it opens the draft's page, as before
         tookOver.current = true;
       }
diff --git a/src/modules/organiser/shared/selfServeApi.ts b/src/modules/organiser/shared/selfServeApi.ts
index 4a1b3fee6..64cc0165b 100644
--- a/src/modules/organiser/shared/selfServeApi.ts
+++ b/src/modules/organiser/shared/selfServeApi.ts
@@ -323,6 +323,19 @@ export async function runSeriesCommand(env: CommandEnvelope): Promise<CommandRes
   return (data ?? { ok: true }) as unknown as CommandResponse;
 }
 
+/**
+ * A repeating draft back to one date, keeping `occurrenceId`: series.upsert refuses that change (format_needs_collapse).
+ * Its own RPC, open to the event's organiser; the rule goes and every other coming date is cancelled.
+ */
+export async function collapseToOneDate(seriesId: string, version: number, occurrenceId: string, key: string): Promise<CommandResponse> {
+  const { data, error } = await supabase.rpc('admin_collapse_series_to_one_off_p5', { p_envelope: {
+    target_id: seriesId, expected_version: version, idempotency_key: key,
+    command: { kind: 'series.collapse_to_one_off', payload: { survivor_occurrence_id: occurrenceId } },
+  } });
+  if (error) throw error;
+  return (data ?? { ok: true }) as unknown as CommandResponse;
+}
+
 /**
  * S2.13: the same command for a page that is closing. `supabase.rpc` first awaits the auth lock
  * (`_getSessionToken` -> `auth.getSession()`), then sends a plain fetch; on unload the first never
~~~~
