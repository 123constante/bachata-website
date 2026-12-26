Branch: claude/hunt-lost-reply-2
Size: 11 files, 440 lines
Brief-version: 2

# Bug hunt B59 + B76: a lost reply is "unknown", never a definite answer

The work is already written: apply the patch below (base 1823714a7, `git apply`), then make the one fix under it, run the tests and open the PR. Never run `gh api`.

## What main lacks
- extends: account delete treats a lost reply as not deleted -- grep: eraseAccount in src/lib/accountSettings.ts
- extends: erase and export pages call a dropped connection a dead link -- grep: invalid in src/pages/EraseGuestEntry.tsx

## Files
- `src/lib/accountSettings.ts`
- `src/lib/accountDeletionCopy.ts`
- `src/lib/guestEntryToken.ts` (new)
- `src/pages/AccountSettings.tsx`
- `src/pages/EraseGuestEntry.tsx`
- `src/pages/ExportGuestEntry.tsx`
- `src/components/guest-entry/GuestTokenNotice.tsx` (new)
- the 4 test files in the patch

## One fix to add (review FAIL)
In `eraseAccount` (`src/lib/accountSettings.ts`) any unrecognised `code` in an error body counts as a definite server answer, so a platform error such as 546 `{ code: "WORKER_LIMIT" }` or a 504 `IDLE_TIMEOUT` after the delete committed still says "your account was not deleted".
- Skip the status check only for refusals and the function's own pre-delete codes: `not_authenticated`, `not_signed_in`, `confirm_required`, `method_not_allowed`.
- Return `failed` after the status check only when the code is `delete_failed` or `media_delete_failed` and the state is `none`. Otherwise return `unknown`.
- Add a test row: 546 reply `{ code: "WORKER_LIMIT" }`, status `none`, expects `unknown`.

## Six situations
- Signed out: erase and export links work signed out; account delete needs sign-in.
- No signal: says it could not confirm, or offers Try again.
- Reload or Back: the link is read again.
- Second save: a repeat delete returns the existing status; the erase button is disabled while erasing.
- Account type: same for all.
- Off or not loaded: a failed read is retryable, never "not valid".

## Checklist
Done when:
- `npm run test:unit`, lint and typecheck (include new test files) pass.
- PR body from the template, with "## Verified" and "## Not verified".
- Push once. Never merge, approve or deploy.

## Patch
~~~~diff
diff --git a/src/components/guest-entry/GuestTokenNotice.tsx b/src/components/guest-entry/GuestTokenNotice.tsx
new file mode 100644
index 000000000..88d262ab1
--- /dev/null
+++ b/src/components/guest-entry/GuestTokenNotice.tsx
@@ -0,0 +1,35 @@
+import { Button } from "@/components/ui/button";
+import type { GuestTokenRefusal } from "@/lib/guestEntryToken";
+
+const REFUSAL_COPY: Partial<Record<GuestTokenRefusal, string>> = {
+  invalid_token: "The token does not match any record. The link may have been mistyped.",
+  token_required: "Missing token in the URL.",
+  entry_not_found: "We could not find this sign-up. It may already have been removed.",
+};
+
+/** The server refused this link: trying again cannot help. */
+export function GuestTokenInvalid({ reason }: { reason: GuestTokenRefusal }) {
+  return (
+    <div className="rounded-md border border-destructive/30 bg-destructive/10 p-4 text-sm">
+      <div className="font-medium text-destructive">This link is not valid</div>
+      <div className="text-muted-foreground mt-1">
+        {REFUSAL_COPY[reason] ?? "Please contact the organiser if you believe this is wrong."}
+      </div>
+    </div>
+  );
+}
+
+/** We could not ask the server: says nothing about the link itself. */
+export function GuestTokenRetry({ onRetry }: { onRetry: () => void }) {
+  return (
+    <div role="alert" className="rounded-md border bg-muted/30 p-4 text-sm space-y-3">
+      <div>
+        <div className="font-medium">We could not open this link just now</div>
+        <div className="text-muted-foreground mt-1">Check your connection and try again.</div>
+      </div>
+      <Button onClick={onRetry} size="lg" className="w-full min-h-[44px]">
+        Try again
+      </Button>
+    </div>
+  );
+}
diff --git a/src/lib/__tests__/accountSettings.test.ts b/src/lib/__tests__/accountSettings.test.ts
index 137d47580..547a2dc57 100644
--- a/src/lib/__tests__/accountSettings.test.ts
+++ b/src/lib/__tests__/accountSettings.test.ts
@@ -83,21 +83,54 @@ describe('eraseAccount (edge function account-erase)', () => {
     ['409 sole_organiser_owner + blockers', httpError(409, { ok: false, code: 'sole_organiser_owner', blockers: B }), { kind: 'refused', code: 'sole_organiser_owner', blockers: B }],
     ['409 already_archived', httpError(409, { ok: false, code: 'already_archived' }), { kind: 'refused', code: 'already_archived', blockers: [] }],
     ['429 rate_limited', httpError(429, { ok: false, code: 'rate_limited' }), { kind: 'refused', code: 'rate_limited', blockers: [] }],
-    ['409 with no code is NOT a refusal', httpError(409, { ok: false }), { kind: 'failed' }],
+    ['409 with no code is NOT a refusal', httpError(409, { ok: false }), { kind: 'unknown' }],
     ['500 delete_failed', httpError(500, { ok: false, code: 'delete_failed' }), { kind: 'failed' }],
     ['500 media_delete_failed (old deploy)', httpError(500, { ok: false, code: 'media_delete_failed' }), { kind: 'failed' }],
     ['401 not_authenticated', httpError(401, { ok: false, code: 'not_authenticated' }), { kind: 'failed' }],
     ['422 confirm_required', httpError(422, { ok: false, code: 'confirm_required' }), { kind: 'failed' }],
-    ['network error', { data: null, error: { name: 'FunctionsFetchError', message: 'offline' } }, { kind: 'failed' }],
   ];
   it.each(SHAPES)('%s', async (_n, response, expected) => {
+    h.rpc.mockResolvedValue({ data: { state: 'none' }, error: null });
     h.invoke.mockResolvedValue(response);
     expect(await eraseAccount()).toEqual(expected);
     expect(h.invoke).toHaveBeenCalledWith('account-erase', { body: { confirm: 'DELETE' } });
   });
-  it('a thrown invoke is failed', async () => {
-    h.invoke.mockRejectedValue(new Error('boom'));
-    expect(await eraseAccount()).toEqual({ kind: 'failed' });
+
+  // B59: a lost reply is not a refusal. The account's own deletion status decides, and "failed" (= not deleted)
+  // is never claimed without an answer.
+  const LOST: Array<[string, () => void]> = [
+    ['invoke rejects', () => h.invoke.mockRejectedValue(new Error('boom'))],
+    ['fetch error', () => h.invoke.mockResolvedValue({ data: null, error: { name: 'FunctionsFetchError', message: 'offline', context: new TypeError('Failed to fetch') } })],
+    ['gateway page', () => h.invoke.mockResolvedValue({ data: null, error: { name: 'FunctionsHttpError', context: new Response('<html>', { status: 504 }) } })],
+    ['empty 200', () => h.invoke.mockResolvedValue({ data: null, error: null })],
+  ];
+  describe.each(LOST)('no answer: %s', (_n, lose) => {
+    it.each([
+      ['pending', { data: { state: 'pending' }, error: null }, { kind: 'hidden' }],
+      ['expired', { data: { state: 'expired' }, error: null }, { kind: 'hidden' }],
+      ['none', { data: { state: 'none' }, error: null }, { kind: 'unknown' }],
+      ['unreadable', { data: null, error: { message: 'offline' } }, { kind: 'unknown' }],
+    ])('status %s', async (_s, status, expected) => {
+      lose();
+      h.rpc.mockResolvedValue(status);
+      expect(await eraseAccount()).toEqual(expected);
+      expect(h.rpc).toHaveBeenCalledWith('my_account_deletion_status_v1');
+    });
+    it('status check rejects', async () => {
+      lose();
+      h.rpc.mockRejectedValue(new Error('offline'));
+      expect(await eraseAccount()).toEqual({ kind: 'unknown' });
+    });
+  });
+  it('delete_failed with the account already hidden is hidden', async () => {
+    h.invoke.mockResolvedValue(httpError(500, { ok: false, code: 'delete_failed' }));
+    h.rpc.mockResolvedValue({ data: { state: 'pending' }, error: null });
+    expect(await eraseAccount()).toEqual({ kind: 'hidden' });
+  });
+  it('a refusal never needs the status check', async () => {
+    h.invoke.mockResolvedValue(httpError(403, { ok: false, code: 'admin_account' }));
+    await eraseAccount();
+    expect(h.rpc).not.toHaveBeenCalled();
   });
 });
 
diff --git a/src/lib/__tests__/raffleSession.clear.test.ts b/src/lib/__tests__/raffleSession.clear.test.ts
index 2bfe6f391..79232bd9e 100644
--- a/src/lib/__tests__/raffleSession.clear.test.ts
+++ b/src/lib/__tests__/raffleSession.clear.test.ts
@@ -39,12 +39,12 @@ describe('eraseAccount and the joined mark', () => {
     expect(await eraseAccount()).toEqual({ kind: 'hidden' });
     expect(isRafflePoolJoined()).toBe(false);
   });
-  it('a refusal or a failure keeps the mark', async () => {
+  it('a refusal or an unconfirmed delete keeps the mark', async () => {
     markRafflePoolJoined();
     h.invoke.mockResolvedValue({ data: { ok: false, code: 'admin_account' }, error: null });
     expect((await eraseAccount()).kind).toBe('refused');
     h.invoke.mockRejectedValue(new Error('boom'));
-    expect(await eraseAccount()).toEqual({ kind: 'failed' });
+    expect(await eraseAccount()).toEqual({ kind: 'unknown' });
     expect(isRafflePoolJoined()).toBe(true);
   });
 });
diff --git a/src/lib/accountDeletionCopy.ts b/src/lib/accountDeletionCopy.ts
index d906d84c7..cec0c716e 100644
--- a/src/lib/accountDeletionCopy.ts
+++ b/src/lib/accountDeletionCopy.ts
@@ -35,6 +35,9 @@ export const restoreMessage = (out: RestoreOutcome): string => {
   }
 };
 
+/** The delete got no answer and the account could not confirm it either: never claim it was, or was not, deleted. */
+export const DELETE_UNCONFIRMED = "We could not confirm that. Check your connection and try again.";
+
 /** One human message per refusal; anything unknown is the generic retry line. */
 export const deleteRefusalMessage = (code: string | null): string => {
   switch (code) {
diff --git a/src/lib/accountSettings.ts b/src/lib/accountSettings.ts
index fb4d317a3..f4da5a8a8 100644
--- a/src/lib/accountSettings.ts
+++ b/src/lib/accountSettings.ts
@@ -99,7 +99,10 @@ export const fetchEraseCheck = async (): Promise<EraseCheck> => {
 export type EraseOutcome =
   | { kind: "hidden" }
   | { kind: "refused"; code: DeleteRefusalCode; blockers: EraseBlocker[] }
-  | { kind: "failed" };
+  /** The server answered and nothing was deleted. */
+  | { kind: "failed" }
+  /** No usable answer (B59): the delete may or may not have gone through. Never say it did not. */
+  | { kind: "unknown" };
 
 type ErasePayload = { ok?: boolean; hidden?: boolean; code?: string; blockers?: EraseBlocker[] };
 
@@ -122,23 +125,44 @@ const clearIfHidden = (o: EraseOutcome): EraseOutcome => {
   return o;
 };
 
-/** Hides the account (restorable for 30 days); the edge function runs it as the caller. */
-export const eraseAccount = async (): Promise<EraseOutcome> => {
+/**
+ * No clear answer to the delete: ask the account itself. The sign-in outlives a delete (delete = hide), so the
+ * deletion status says it, not getUser. Called by name, not through lib/accountDeletion (chunk note at the top).
+ * null = could not ask.
+ */
+const readDeletionState = async (): Promise<string | null> => {
+  try {
+    const { data, error } = await rpcLoose("my_account_deletion_status_v1");
+    return error ? null : ((data as { state?: string } | null)?.state ?? null);
+  } catch {
+    return null;
+  }
+};
+
+/** The function's answer, or null when none arrived (no signal, a gateway page, a lost reply). */
+const callErase = async (): Promise<ErasePayload | null> => {
   try {
     const supabase = await getSupabase();
     const { data, error } = await supabase.functions.invoke("account-erase", { body: { confirm: ERASE_CONFIRM_WORD } });
-    if (!error) return clearIfHidden(classifyErase(data as ErasePayload | null));
+    if (!error) return data as ErasePayload | null;
     const ctx = (error as { context?: unknown }).context;
-    if (ctx instanceof Response) {
-      const body = (await ctx.json().catch(() => null)) as ErasePayload | null;
-      return clearIfHidden(classifyErase(body));
-    }
-    return { kind: "failed" };
+    return ctx instanceof Response ? ((await ctx.json()) as ErasePayload | null) : null;
   } catch {
-    return { kind: "failed" };
+    return null;
   }
 };
 
+/** Hides the account (restorable for 30 days); the edge function runs it as the caller. A repeat call is safe. */
+export const eraseAccount = async (): Promise<EraseOutcome> => {
+  const payload = await callErase();
+  const out = classifyErase(payload);
+  // delete_failed can also be the function losing ITS reply from the database, so it is checked too.
+  if (out.kind !== "failed" || (payload?.code && payload.code !== "delete_failed")) return clearIfHidden(out);
+  const state = await readDeletionState();
+  if (state === "pending" || state === "expired") return clearIfHidden({ kind: "hidden" });
+  return payload?.code && state === "none" ? out : { kind: "unknown" };
+};
+
 export type EraseFact = {
   kind: "can_erase" | "admin" | "sole_owner" | "blocked_unknown";
   /** Plain words, shown identically wherever the check is read. */
diff --git a/src/lib/guestEntryToken.ts b/src/lib/guestEntryToken.ts
new file mode 100644
index 000000000..65bded403
--- /dev/null
+++ b/src/lib/guestEntryToken.ts
@@ -0,0 +1,29 @@
+// The one reading of a guest-entry token reply (/erase/:token and /export/:token, B76):
+// did the server refuse the link, or could we not ask? Only a known answer from the
+// server means the link is dead; anything else can be tried again.
+
+const REFUSALS = ["token_required", "invalid_token", "token_consumed", "entry_not_found", "entry_already_removed"] as const;
+export type GuestTokenRefusal = (typeof REFUSALS)[number];
+
+export type GuestTokenReply =
+  | { kind: "ok"; payload: Record<string, unknown> }
+  | { kind: "refused"; reason: GuestTokenRefusal }
+  | { kind: "retry" };
+
+/** Postgres "invalid input syntax": the token in the address is not a uuid, so no retry can help. */
+const NOT_A_UUID = "22P02";
+
+type RpcReply = { data: unknown; error: { code?: string } | null };
+
+export const readGuestTokenReply = async (call: () => PromiseLike<RpcReply>): Promise<GuestTokenReply> => {
+  try {
+    const { data, error } = await call();
+    if (error) return error.code === NOT_A_UUID ? { kind: "refused", reason: "invalid_token" } : { kind: "retry" };
+    const payload = (data ?? {}) as Record<string, unknown>;
+    if (payload.ok === true) return { kind: "ok", payload };
+    const reason = REFUSALS.find((r) => r === payload.reason);
+    return reason ? { kind: "refused", reason } : { kind: "retry" };
+  } catch {
+    return { kind: "retry" };
+  }
+};
diff --git a/src/pages/AccountSettings.tsx b/src/pages/AccountSettings.tsx
index 95514ec16..cb9afb208 100644
--- a/src/pages/AccountSettings.tsx
+++ b/src/pages/AccountSettings.tsx
@@ -30,7 +30,7 @@ import {
   type EraseBlocker,
   type EraseCode,
 } from "@/lib/accountSettings";
-import { ACCOUNT_CONTACT_EMAIL, OTHER_DEVICES_NOT_SIGNED_OUT, deleteRefusalMessage } from "@/lib/accountDeletionCopy";
+import { ACCOUNT_CONTACT_EMAIL, DELETE_UNCONFIRMED, OTHER_DEVICES_NOT_SIGNED_OUT, deleteRefusalMessage } from "@/lib/accountDeletionCopy";
 import { toast } from "@/hooks/use-toast";
 import { SIGN_OUT_FAILED, useSignOutToHome } from "@/components/account/profiles/signOutToHome";
 import { flags } from "@/lib/featureFlags";
@@ -479,7 +479,7 @@ export function Delete() {
     }
     setBusy(false);
     if (out.kind === "refused") setLate({ code: out.code, blockers: out.blockers });
-    else setError(deleteRefusalMessage(null));
+    else setError(out.kind === "unknown" ? DELETE_UNCONFIRMED : deleteRefusalMessage(null));
   };
 
   const reason = blocked
diff --git a/src/pages/EraseGuestEntry.tsx b/src/pages/EraseGuestEntry.tsx
index e537b617e..c548b80ff 100644
--- a/src/pages/EraseGuestEntry.tsx
+++ b/src/pages/EraseGuestEntry.tsx
@@ -20,9 +20,11 @@ import { useParams } from "react-router-dom";
 import GlobalLayout from "@/components/layout/GlobalLayout";
 import { Button } from "@/components/ui/button";
 import { supabase } from "@/integrations/supabase/client";
+import { GuestTokenInvalid, GuestTokenRetry } from "@/components/guest-entry/GuestTokenNotice";
+import { readGuestTokenReply, type GuestTokenRefusal } from "@/lib/guestEntryToken";
 import { useSeo } from "@/lib/seo";
 
-type Phase = "loading" | "preview" | "consumed" | "invalid" | "erasing" | "done";
+type Phase = "loading" | "preview" | "consumed" | "invalid" | "retry" | "erasing" | "done";
 
 interface EntryPreview {
   kind: "raffle" | "guest_list";
@@ -35,7 +37,9 @@ export default function EraseGuestEntry() {
   const { token } = useParams<{ token: string }>();
   const [phase, setPhase] = useState<Phase>("loading");
   const [entry, setEntry] = useState<EntryPreview | null>(null);
-  const [errorMsg, setErrorMsg] = useState<string | null>(null);
+  const [refusal, setRefusal] = useState<GuestTokenRefusal>("token_required");
+  const [attempt, setAttempt] = useState(0);
+  const [eraseUnconfirmed, setEraseUnconfirmed] = useState(false);
 
   useSeo({
     title: "Erase guest entry data",
@@ -50,50 +54,46 @@ export default function EraseGuestEntry() {
     }
     let cancelled = false;
     (async () => {
-      const { data, error } = await supabase.rpc("dancer_export_my_guest_entries_v1", {
-        p_token: token,
-      });
+      const reply = await readGuestTokenReply(() =>
+        supabase.rpc("dancer_export_my_guest_entries_v1", { p_token: token }),
+      );
       if (cancelled) return;
-      if (error) {
-        setErrorMsg(error.message);
-        setPhase("invalid");
+      if (reply.kind === "retry") {
+        setPhase("retry");
         return;
       }
-      const payload = (data ?? {}) as {
-        ok?: boolean;
-        reason?: string;
-        entry?: EntryPreview;
-      };
-      if (!payload.ok) {
-        if (payload.reason === "token_consumed") {
-          setPhase("consumed");
-        } else {
-          setErrorMsg(payload.reason ?? "invalid_token");
-          setPhase("invalid");
-        }
+      if (reply.kind === "refused") {
+        setRefusal(reply.reason);
+        setPhase(reply.reason === "token_consumed" ? "consumed" : "invalid");
         return;
       }
+      const payload = reply.payload as { entry?: EntryPreview };
       setEntry(payload.entry ?? null);
       setPhase("preview");
     })();
     return () => {
       cancelled = true;
     };
-  }, [token]);
+  }, [token, attempt]);
+
+  const retry = () => {
+    setPhase("loading");
+    setAttempt((n) => n + 1);
+  };
 
   const handleErase = async () => {
     if (!token) return;
     setPhase("erasing");
-    setErrorMsg(null);
-    const { data, error } = await supabase.rpc("dancer_erase_guest_entry_v1", {
-      p_token: token,
-    });
-    if (error) {
-      setErrorMsg(error.message);
+    setEraseUnconfirmed(false);
+    const reply = await readGuestTokenReply(() =>
+      supabase.rpc("dancer_erase_guest_entry_v1", { p_token: token }),
+    );
+    // No answer: the erase may have gone through. Asking again is safe (the server is idempotent).
+    if (reply.kind === "retry") {
+      setEraseUnconfirmed(true);
       setPhase("preview");
       return;
     }
-    const payload = (data ?? {}) as { ok?: boolean; reason?: string; already_consumed?: boolean };
     // reason=entry_already_removed: the token's target entry no longer
     // exists (e.g. a second erasure link for the same entry, clicked after
     // the first already erased it). Nothing was freshly erased here, so
@@ -103,16 +103,12 @@ export default function EraseGuestEntry() {
     // which previously rendered the same "Erased" success banner as a real
     // erasure. Route both cases to the existing "consumed" (nothing more to
     // do) messaging instead.
-    if (!payload.ok) {
-      if (payload.reason === "entry_already_removed") {
-        setPhase("consumed");
-        return;
-      }
-      setErrorMsg(payload.reason ?? "erase_failed");
-      setPhase("preview");
+    if (reply.kind === "refused") {
+      setRefusal(reply.reason);
+      setPhase(reply.reason === "entry_already_removed" ? "consumed" : "invalid");
       return;
     }
-    if (payload.already_consumed) {
+    if (reply.payload.already_consumed) {
       setPhase("consumed");
       return;
     }
@@ -133,18 +129,9 @@ export default function EraseGuestEntry() {
             <div className="text-sm text-muted-foreground">Looking up your entry...</div>
           )}
 
-          {phase === "invalid" && (
-            <div className="rounded-md border border-destructive/30 bg-destructive/10 p-4 text-sm">
-              <div className="font-medium text-destructive">This link is not valid</div>
-              <div className="text-muted-foreground mt-1">
-                {errorMsg === "invalid_token"
-                  ? "The token does not match any record. The link may have been mistyped."
-                  : errorMsg === "token_required"
-                  ? "Missing token in the URL."
-                  : errorMsg ?? "Please contact the organiser if you believe this is wrong."}
-              </div>
-            </div>
-          )}
+          {phase === "invalid" && <GuestTokenInvalid reason={refusal} />}
+
+          {phase === "retry" && <GuestTokenRetry onRetry={retry} />}
 
           {phase === "consumed" && (
             <div className="rounded-md border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm">
@@ -181,9 +168,9 @@ export default function EraseGuestEntry() {
                 )}
               </div>
 
-              {errorMsg && (
-                <div className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
-                  {errorMsg}
+              {eraseUnconfirmed && (
+                <div role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
+                  We could not confirm that. Check your connection and try again.
                 </div>
               )}
 
diff --git a/src/pages/ExportGuestEntry.tsx b/src/pages/ExportGuestEntry.tsx
index 7d8d5de47..f75165546 100644
--- a/src/pages/ExportGuestEntry.tsx
+++ b/src/pages/ExportGuestEntry.tsx
@@ -13,6 +13,8 @@ import { useParams } from "react-router-dom";
 import GlobalLayout from "@/components/layout/GlobalLayout";
 import { Button } from "@/components/ui/button";
 import { supabase } from "@/integrations/supabase/client";
+import { GuestTokenInvalid, GuestTokenRetry } from "@/components/guest-entry/GuestTokenNotice";
+import { readGuestTokenReply, type GuestTokenRefusal } from "@/lib/guestEntryToken";
 import { useSeo } from "@/lib/seo";
 /** "24 Nov 2026" in London time. Falls back to the raw value if it is not a date. */
 export const formatAgreedDate = (iso: string): string => {
@@ -43,13 +45,14 @@ const EXPORT_FIELDS = [
 const pickExportFields = (raw: EntryPayload): EntryPayload =>
   Object.fromEntries(EXPORT_FIELDS.filter((k) => k in raw).map((k) => [k, raw[k]])) as unknown as EntryPayload;
 
-type Phase = "loading" | "ready" | "consumed" | "invalid";
+type Phase = "loading" | "ready" | "consumed" | "invalid" | "retry";
 
 export default function ExportGuestEntry() {
   const { token } = useParams<{ token: string }>();
   const [phase, setPhase] = useState<Phase>("loading");
   const [entry, setEntry] = useState<EntryPayload | null>(null);
-  const [errorMsg, setErrorMsg] = useState<string | null>(null);
+  const [refusal, setRefusal] = useState<GuestTokenRefusal>("token_required");
+  const [attempt, setAttempt] = useState(0);
 
   useSeo({
     title: "Export guest entry data",
@@ -64,36 +67,32 @@ export default function ExportGuestEntry() {
     }
     let cancelled = false;
     (async () => {
-      const { data, error } = await supabase.rpc("dancer_export_my_guest_entries_v1", {
-        p_token: token,
-      });
+      const reply = await readGuestTokenReply(() =>
+        supabase.rpc("dancer_export_my_guest_entries_v1", { p_token: token }),
+      );
       if (cancelled) return;
-      if (error) {
-        setErrorMsg(error.message);
-        setPhase("invalid");
+      if (reply.kind === "retry") {
+        setPhase("retry");
         return;
       }
-      const payload = (data ?? {}) as {
-        ok?: boolean;
-        reason?: string;
-        entry?: EntryPayload;
-      };
-      if (!payload.ok) {
-        if (payload.reason === "token_consumed") {
-          setPhase("consumed");
-        } else {
-          setErrorMsg(payload.reason ?? "invalid_token");
-          setPhase("invalid");
-        }
+      if (reply.kind === "refused") {
+        setRefusal(reply.reason);
+        setPhase(reply.reason === "token_consumed" ? "consumed" : "invalid");
         return;
       }
+      const payload = reply.payload as { entry?: EntryPayload };
       setEntry(payload.entry ? pickExportFields(payload.entry) : null);
       setPhase("ready");
     })();
     return () => {
       cancelled = true;
     };
-  }, [token]);
+  }, [token, attempt]);
+
+  const retry = () => {
+    setPhase("loading");
+    setAttempt((n) => n + 1);
+  };
 
   const handleDownload = () => {
     if (!entry) return;
@@ -121,18 +120,9 @@ export default function ExportGuestEntry() {
             <div className="text-sm text-muted-foreground">Looking up your entry...</div>
           )}
 
-          {phase === "invalid" && (
-            <div className="rounded-md border border-destructive/30 bg-destructive/10 p-4 text-sm">
-              <div className="font-medium text-destructive">This link is not valid</div>
-              <div className="text-muted-foreground mt-1">
-                {errorMsg === "invalid_token"
-                  ? "The token does not match any record. The link may have been mistyped."
-                  : errorMsg === "token_required"
-                  ? "Missing token in the URL."
-                  : errorMsg ?? "Please contact the organiser if you believe this is wrong."}
-              </div>
-            </div>
-          )}
+          {phase === "invalid" && <GuestTokenInvalid reason={refusal} />}
+
+          {phase === "retry" && <GuestTokenRetry onRetry={retry} />}
 
           {phase === "consumed" && (
             <div className="rounded-md border border-amber-500/30 bg-amber-500/10 p-4 text-sm">
diff --git a/src/pages/__tests__/AccountSettings.test.tsx b/src/pages/__tests__/AccountSettings.test.tsx
index ca7135454..592db83cd 100644
--- a/src/pages/__tests__/AccountSettings.test.tsx
+++ b/src/pages/__tests__/AccountSettings.test.tsx
@@ -365,6 +365,17 @@ describe('ownership + delete: the same fact on both screens', () => {
     expect(h.signOut).not.toHaveBeenCalled();
   });
 
+  it('no answer (B59): says it could not confirm, never "not deleted"; can be tried again', async () => {
+    h.erase.mockResolvedValue({ kind: 'unknown' });
+    mount('/account/settings/delete');
+    fireEvent.change(await screen.findByTestId('delete-type-input'), { target: { value: 'DELETE' } });
+    fireEvent.click(screen.getByTestId('delete-confirm'));
+    const msg = await screen.findByTestId('delete-error');
+    expect(msg.textContent).toBe('We could not confirm that. Check your connection and try again.');
+    expect(h.signOut).not.toHaveBeenCalled();
+    expect((screen.getByTestId('delete-confirm') as HTMLButtonElement).disabled).toBe(false);
+  });
+
   it('an unknown failure: generic message with retry, nothing deleted, no sign-out', async () => {
     h.erase.mockResolvedValue({ kind: 'failed' });
     mount('/account/settings/delete');
diff --git a/src/pages/__tests__/guestEntryTokenRetry.test.tsx b/src/pages/__tests__/guestEntryTokenRetry.test.tsx
new file mode 100644
index 000000000..5fe4d5b85
--- /dev/null
+++ b/src/pages/__tests__/guestEntryTokenRetry.test.tsx
@@ -0,0 +1,98 @@
+// @vitest-environment jsdom
+// B76: a dropped connection is not a dead link. Both pages split "refused" from "could not ask".
+import { cleanup, fireEvent, render, screen } from "@testing-library/react";
+import { MemoryRouter, Route, Routes } from "react-router-dom";
+import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
+import EraseGuestEntry from "../EraseGuestEntry";
+import ExportGuestEntry from "../ExportGuestEntry";
+
+const rpc = vi.hoisted(() => vi.fn());
+vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc } }));
+vi.mock("@/components/layout/GlobalLayout", () => ({ default: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
+vi.mock("@/lib/seo", () => ({ useSeo: () => undefined }));
+
+const ENTRY = { kind: "raffle", id: "e1", event_id: "ev1", first_name: "Sam", status: "entered", created_at: "2026-12-01T10:00:00Z", deleted_at: null };
+const OK = { data: { ok: true, entry: ENTRY }, error: null };
+const refused = (reason: string) => ({ data: { ok: false, reason }, error: null });
+const OFFLINE = { data: null, error: { code: "", message: "TypeError: Failed to fetch" } };
+const UNCONFIRMED = /We could not confirm that\. Check your connection and try again\./;
+
+const PAGES = [
+  { path: "erase", Page: EraseGuestEntry, ready: "Erase my data" },
+  { path: "export", Page: ExportGuestEntry, ready: "Download as JSON" },
+];
+const mount = ({ path, Page }: (typeof PAGES)[number]) =>
+  render(
+    <MemoryRouter initialEntries={[`/${path}/t`]}>
+      <Routes><Route path={`/${path}/:token`} element={<Page />} /></Routes>
+    </MemoryRouter>,
+  );
+
+beforeEach(() => { rpc.mockReset(); });
+afterEach(cleanup);
+
+describe.each(PAGES)("/$path/:token", (p) => {
+  it.each([
+    ["a network error", () => rpc.mockResolvedValueOnce(OFFLINE)],
+    ["a rejected call", () => rpc.mockRejectedValueOnce(new Error("socket_boom"))],
+    ["a server fault", () => rpc.mockResolvedValueOnce({ data: null, error: { code: "57014", message: "canceling statement" } })],
+    ["an empty reply", () => rpc.mockResolvedValueOnce({ data: null, error: null })],
+  ])("%s offers Try again, never 'not valid' or raw text; retry opens it", async (_n, fail) => {
+    fail();
+    mount(p);
+    const again = await screen.findByRole("button", { name: "Try again" });
+    expect(document.body.textContent).not.toMatch(/not valid|Failed to fetch|socket_boom|canceling/);
+    rpc.mockResolvedValue(OK);
+    fireEvent.click(again);
+    expect(await screen.findByRole("button", { name: p.ready })).toBeTruthy();
+    expect(rpc).toHaveBeenCalledTimes(2);
+  });
+
+  it.each([
+    ["invalid_token", refused("invalid_token")],
+    ["entry_not_found", refused("entry_not_found")],
+    ["a token that is not a uuid", { data: null, error: { code: "22P02", message: "invalid input syntax for type uuid" } }],
+  ])("%s is not valid, with words and no Try again", async (_n, reply) => {
+    rpc.mockResolvedValue(reply);
+    mount(p);
+    expect(await screen.findByText("This link is not valid")).toBeTruthy();
+    expect(document.body.textContent).not.toMatch(/entry_not_found|invalid_token|input syntax/);
+    expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
+  });
+
+  it("a used token keeps its own message", async () => {
+    rpc.mockResolvedValue(refused("token_consumed"));
+    mount(p);
+    expect(await screen.findByText(/already erased|used to erase/)).toBeTruthy();
+    expect(screen.queryByText("This link is not valid")).toBeNull();
+  });
+});
+
+describe("the erase itself", () => {
+  const erase = async () => fireEvent.click(await screen.findByRole("button", { name: "Erase my data" }));
+
+  it("a lost reply is unconfirmed; a second tap finds it already erased", async () => {
+    rpc.mockResolvedValueOnce(OK).mockResolvedValueOnce(OFFLINE);
+    mount(PAGES[0]);
+    await erase();
+    expect((await screen.findByRole("alert")).textContent).toMatch(UNCONFIRMED);
+    expect(document.body.textContent).not.toMatch(/Failed to fetch/);
+    rpc.mockResolvedValueOnce({ data: { ok: true, already_consumed: true }, error: null });
+    await erase();
+    expect(await screen.findByText("Your data was already erased")).toBeTruthy();
+  });
+
+  it("entry_already_removed reads as already erased", async () => {
+    rpc.mockResolvedValueOnce(OK).mockResolvedValueOnce(refused("entry_already_removed"));
+    mount(PAGES[0]);
+    await erase();
+    expect(await screen.findByText("Your data was already erased")).toBeTruthy();
+  });
+
+  it("a clean erase says Erased", async () => {
+    rpc.mockResolvedValueOnce(OK).mockResolvedValueOnce({ data: { ok: true, already_consumed: false }, error: null });
+    mount(PAGES[0]);
+    await erase();
+    expect(await screen.findByText("Erased")).toBeTruthy();
+  });
+});
~~~~
