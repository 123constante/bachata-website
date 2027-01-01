# WEBSITE: teacher-area-review-fixes

Brief-version: 2
Branch: claude/teacher-area-home
Fix-of: #4003
Size: 20 files, 600 lines
Design: https://claude.ai/artifact/8ZU92tPyDcaujZ4R55DzQZ (committed: docs/design/teacher-area-redraw/journey.html)
Dev server: none needed

One fix job after review and screen compare of #4003. Owner approved the drawing ("Build this"). No switch, no migration.

## Read first
- docs/design/teacher-area-redraw/journey.html is the truth; specs/<case>.md gives exact sizes and text. FEATURE.md says the behaviour.
- Commit and push after every step. Never run gh api. If context runs short, push and write what is left.

## Files
src/modules/teacher-claim/ClaimAnyonePage.tsx
src/modules/class-join/teacherClaimApi.ts
src/modules/class-join/TeacherClaimPage.tsx
src/modules/teacher-way-in/questionsParts.tsx
src/modules/teacher-way-in/useInviteTap.ts
src/modules/teacher-way-in/TeacherDancerJourney.tsx
src/modules/teacher-way-in/views/
src/modules/areas/teacher/
src/modules/areas/shared/

## What main lacks
- an "Already claimed" screen for a class claim link that is already taken -- grep: taken
- readable joining text -- grep: teachJoin

## Deliverables
1. FIRST: apply the patch below (git apply), which clears the two red CI checks (hook lint, knip). Never silence lint with eslint-disable.
2. BLOCKING: teacherClaimApi.ts has no 'taken' in ClaimPeekStatus/PEEK, so peek_teacher_claim_link_v1 'taken' becomes 'invalid' and TeacherClaimPage shows "This link doesn't work any more". Show "Already claimed". Test peek 'taken'.
3. ClaimAnyonePage: a used admin link opened by a signed-in person who is not the owner shows "Already claimed" (update the test that locks the old words).
4. TeacherDancerJourney decline: after answerDoYou('teacher', false) succeeds, keep({ intent: false }) at once, so a later "yes" is sent even if saveMyBuyerRoles failed. Test it.
5. New DJ home says "Your page is hidden. Check your city and save it again" when photo and city are saved and only a DJ detail (DJ name) is missing; the City row then cannot be saved. Find the server rule for what hides a DJ page, and make the message and the tap point at what is really missing.
6. Grey body text on all cream joining, claim and undo screens renders 11.9px, drawing says 15px: a site-wide p rule beats views/teachJoin.css. Fix the specificity there only.
7. Joining photo step shows the drawn camera ring PLUS an empty grey circle and five example pictures: show the drawing's one ring. Do NOT change the shared photo uploader (another open PR changes it); hide or style from the teacher screens.
8. Edit details photo ring is empty; the drawing has initials in it.
9. Teacher home: "Your page is live" text touches the pill edges; the My profile ring is orange, drawing says purple.
10. Joining questions (lead, country, dancing years, partner, WhatsApp, years taught, ideal partner) keep the old sign-up look: other back arrow, no title, grey button, Continue mid-screen. Match the drawing inside the teacher joining journey only; the dancer sign-up must not change (other open PRs restyle it).
11. "Switched off" and "Something went wrong" lack the drawn Back arrow. "Please sign in with the email code first": text runs into the button, button not at the bottom.
12. Match the drawing where it is only looks: area city chips, music label, years number not in a box, DJ details "Leader or follower" row, private lessons pill. Never remove a stored field or a live rule (for example "How far do you travel?", "Class skills") to match: list it in your report as "cannot match" with the reason.

## Six situations (test each line that is not n/a)
- Signed out: claim links show "Already claimed" signed out too.
- No signal: unchanged behaviour, typed input kept.
- Reload or Back: unchanged behaviour.
- Second save: unchanged behaviour.
- Account type: DJ gets DJ words, never "students".
- Off or not loaded: never a wrong advice line while data is loading.

## Rules
- Do NOT open a PR; #4003 already exists. Push your branch only.
- Only the Files above plus their tests.
- Before the last push run: npm run check:dancer-area-isolation, node scripts/check-hook-lint.mjs origin/main, node scripts/check-knip.mjs, the typecheck ratchet and the tests you touched.
- Report a table: deliverable | done / not done / cannot match.

## Patch for deliverable 1
```diff
diff --git a/src/modules/teacher-claim/ClaimAnyonePage.tsx b/src/modules/teacher-claim/ClaimAnyonePage.tsx
index c0b16aa8a..bf04e6ea3 100644
--- a/src/modules/teacher-claim/ClaimAnyonePage.tsx
+++ b/src/modules/teacher-claim/ClaimAnyonePage.tsx
@@ -40,6 +40,18 @@ type Claim = {
   redeemLink: (token: string) => Promise<{ status: RedeemStatus; ok: boolean; roles: ClaimRole[] }>;
   surface: 'claim_anyone' | 'teacher_link_claim';
 };
+// claim-unproven: the same "Check your email" screen for a new claim and for the owner's own used link.
+function CheckEmail({ token, email, onProven }: { token: string; email: string | undefined; onProven: () => void }) {
+  // First code send failed: the "sign in with the email code first" line stays hidden until a send works.
+  const [sendFailed, setSendFailed] = useState(false);
+  return (
+    <TeachJoinShell bar="Check your email">
+      {!sendFailed && <p className="tj-line" data-testid="claim-unproven">Please sign in with the email code first, so we know it is you.</p>}
+      <EmailCodeProof look={PROOF} onSendFailed={setSendFailed} email={email ?? ''} returnTo={teacherLinkReturnTo(token)} onProven={onProven} />
+    </TeachJoinShell>
+  );
+}
+
 export function ClaimScreen({ token, peekLink, redeemLink, surface }: Claim) {
   // Sign-in doors (flag): the email box signed out, kept up while its own code signs in (it leaves through /auth/callback).
   const [signingIn, setSigningIn] = useState(false);
@@ -70,8 +82,6 @@ export function ClaimScreen({ token, peekLink, redeemLink, surface }: Claim) {
   // 'unproven' a session without an email code (Google or password): prove the email, then redeem again.
   const [mine, setMine] = useState<'wait' | 'refused' | 'error' | 'unproven'>('wait');
   const [mineTry, setMineTry] = useState(0);
-  // First code send failed: the "sign in with the email code first" line stays hidden until a send works.
-  const [sendFailed, setSendFailed] = useState(false);
   useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
 
   useEffect(() => {
@@ -122,21 +132,14 @@ export function ClaimScreen({ token, peekLink, redeemLink, surface }: Claim) {
   const door = useInviteTap({ link: teacherLinkReturnTo(token), signedIn: !signedOut, open, run: () => void redeem() });
   const authHref = (mode: 'signup' | 'signin') => `/auth?mode=${mode}&returnTo=${encodeURIComponent(teacherLinkReturnTo(token))}`;
 
-  // claim-unproven: the same "Check your email" screen for a new claim and for the owner's own used link.
-  const checkEmail = (onProven: () => void) => (
-    <TeachJoinShell bar="Check your email">
-      {!sendFailed && <p className="tj-line" data-testid="claim-unproven">Please sign in with the email code first, so we know it is you.</p>}
-      <EmailCodeProof look={PROOF} onSendFailed={setSendFailed} email={user?.email ?? ''} returnTo={teacherLinkReturnTo(token)} onProven={onProven} />
-    </TeachJoinShell>
-  );
   const mineAgain = () => { setMine('wait'); setMineTry((n) => n + 1); };
 
   if (failed) return <InviteBroke onAgain={() => setAttempt((n) => n + 1)} />;
   if (!peek || resolving) return <InviteWait />;
-  if (usedByMe) return mine === 'error' ? <InviteBroke onAgain={mineAgain} /> : mine === 'unproven' ? checkEmail(mineAgain) : mine === 'refused' ? ended(null) : <InviteWait />;
+  if (usedByMe) return mine === 'error' ? <InviteBroke onAgain={mineAgain} /> : mine === 'unproven' ? <CheckEmail token={token} email={user?.email} onProven={mineAgain} /> : mine === 'refused' ? ended(null) : <InviteWait />;
   if (link === 'sign_in') return <LinkUsed signIn={authHref('signin')} />;
   if (peek.status !== 'open') return ended(null);
-  if (outcome === 'email_unproven') return checkEmail(() => { setOutcome(null); void redeem(); });
+  if (outcome === 'email_unproven') return <CheckEmail token={token} email={user?.email} onProven={() => { setOutcome(null); void redeem(); }} />;
   if (outcome) return ended(outcome);
   if (door.asking) return (
     // The roles /auth?mode=signup stores for a new account from this link: Dancer plus the profile's own.
diff --git a/src/modules/teacher-way-in/questionsParts.tsx b/src/modules/teacher-way-in/questionsParts.tsx
index 6b8b5b87d..e8fbc7977 100644
--- a/src/modules/teacher-way-in/questionsParts.tsx
+++ b/src/modules/teacher-way-in/questionsParts.tsx
@@ -15,7 +15,7 @@ export const faultOf = (e: unknown): Fault => {
   if (NO_SIGNAL.test(known.raw ?? '')) return { text: refusalLine('offline'), plain: false };
   return { text: known.message, plain: known.field !== null };
 };
-export const messageUs = (words: string) => window.open(dancerMessageUsUrl(words), '_blank', 'noopener,noreferrer');
+const messageUs = (words: string) => window.open(dancerMessageUsUrl(words), '_blank', 'noopener,noreferrer');
 export const flip = (all: readonly string[], v: string) => (all.includes(v) ? all.filter((x) => x !== v) : [...all, v]);
 
 export const Poster = ({ n, onBack, onChangeCapture, children }: { n?: number | string; onBack?: () => void; onChangeCapture?: FormEventHandler; children: ReactNode }) => (
diff --git a/src/modules/teacher-way-in/useInviteTap.ts b/src/modules/teacher-way-in/useInviteTap.ts
index 7c826647e..0b301e5f4 100644
--- a/src/modules/teacher-way-in/useInviteTap.ts
+++ b/src/modules/teacher-way-in/useInviteTap.ts
@@ -10,9 +10,11 @@ export function useInviteTap({ link, signedIn, open, run }: { /** The address of
   const forget = useCallback(() => { inviteTap.drop(link); setTapped(false); }, [link]);
   useEffect(() => {
     if (!open || !signedIn || !tapped) return;
-    forget();
+    inviteTap.drop(link);
+    // State is cleared after the effect, never inside it (react-hooks/set-state-in-effect).
+    queueMicrotask(() => setTapped(false));
     latest.current();
-  }, [open, signedIn, tapped, forget]);
+  }, [open, signedIn, tapped, link]);
   return {
     /** Signed out and tapped: the email step. */
     asking: open && !signedIn && tapped,
diff --git a/src/modules/teacher-way-in/views/CityAndPhoto.tsx b/src/modules/teacher-way-in/views/CityAndPhoto.tsx
index a548f3856..a83c7f4d4 100644
--- a/src/modules/teacher-way-in/views/CityAndPhoto.tsx
+++ b/src/modules/teacher-way-in/views/CityAndPhoto.tsx
@@ -29,6 +29,7 @@ export const TeachCity = ({ n, busy, problem, saved, uid, onSubmit, onBack }: Om
     setQuery(q);
     setPick(c);
     setWrong(false);
+    setFound(null);
     cityDraft.write(uid, base, { query: q, pick: c });
   };
   const send = () => (pick ? onSubmit(pick.id) : setWrong(true));
@@ -36,7 +37,6 @@ export const TeachCity = ({ n, busy, problem, saved, uid, onSubmit, onBack }: Om
   useEffect(() => {
     if (!choosing) return;
     let live = true;
-    setFound(null);
     const t = setTimeout(() => {
       rpcLoose('search_cities_any_v1', { p_query: query.trim(), p_limit: LIMIT }).then(
         (r) => { if (live) setFound(r.error ? 'failed' : toCities(r.data)); },
@@ -71,7 +71,7 @@ export const TeachCity = ({ n, busy, problem, saved, uid, onSubmit, onBack }: Om
           {failed ? (
             <div style={{ marginTop: 10 }}>
               <JoinErr>The city search did not load. Check your connection and try again.</JoinErr>
-              <JoinQuiet onClick={() => setAttempt((a) => a + 1)}>Try the search again</JoinQuiet>
+              <JoinQuiet onClick={() => { setFound(null); setAttempt((a) => a + 1); }}>Try the search again</JoinQuiet>
             </div>
           ) : found === null ? <p className="tj-line" role="status" style={{ marginTop: 10 }}>Searching&hellip;</p>
             : rows.length === 0 ? <p className="tj-line" style={{ marginTop: 10 }}>No city found.</p> : (
```
