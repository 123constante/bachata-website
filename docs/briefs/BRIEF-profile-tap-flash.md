# BRIEF: Profile tap, no dark flash before the home (website#3657)

Brief-version: 2
Repo: 123constante/bachata-website
Branch: claude/profile-tap-mockup
Fix-of: #3657
Size: 5 files, 80 lines

Read this brief with `git fetch origin brief/profile-tap-mockup && git show FETCH_HEAD:docs/briefs/BRIEF-profile-tap-flash.md`. Never run `gh api`.
Start from the branch head (659931c03 or later). Do not branch from main.

## Aim
Between the loading screen and the person's home, a dark page shows for 50-100 ms, for dancer and organiser.
Cause: `AllowedRedirect` and `AnimatedRoutes` hold separate `lazy()` instances, so the route suspends once even
with the code downloaded, and the dark `RouteFallback` draws. Same for `R4Shell` / `R4Home` in `P3Routes`.

## What main lacks
- changes: a lazy component that can be fetched ahead of its first draw -- grep: preloadableLazy

## Files
- src/lib/homeChunks.ts (new, content below)
- src/lib/lazyWithRetry.ts
- src/components/AnimatedRoutes.tsx
- src/modules/organiser/p3/shell/P3Routes.tsx
- src/modules/dancer-app/gate/AllowedRedirect.tsx

## What to build
Apply the patch below (`git apply --ignore-whitespace`, files are CRLF; keep CRLF), then create `src/lib/homeChunks.ts` (CRLF).
Add the new file to a guard allow-list only if a check asks for it.

```ts
/**
 * The two homes a Profile tap can end on. One instance each, shared by the route
 * table and gate/AllowedRedirect, which fetches the code before it sends the
 * person on: otherwise the route's dark fallback flashes between the two.
 */
import { preloadableLazy } from '@/lib/lazyWithRetry';

export const DancerApp = preloadableLazy(() => import('@/modules/dancer-app/dancer-app'));
export const OrganiserP3Area = /* @__PURE__ */ preloadableLazy(() => import('@/modules/organiser/p3/shell/P3Routes'));
export const R4Shell = /* @__PURE__ */ preloadableLazy(() => import('@/modules/organiser/p3/r4/R4Shell').then((m) => ({ default: m.R4Shell })));
export const R4Home = /* @__PURE__ */ preloadableLazy(() => import('@/modules/organiser/p3/r4/R4Home').then((m) => ({ default: m.R4Home })));
```

Add tests that fail without the fix: (1) a preloaded `preloadableLazy` component draws with no Suspense fallback;
(2) `AllowedRedirect` does not navigate until the home's code has arrived, and still navigates when the fetch fails.
Run the unit tests, type check, lint chain and build (bundle budgets). Push early.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: unchanged, AllowedRedirect only loads for a signed-in person.
- No signal: a failed code fetch still navigates and the route retries; a hanging fetch keeps the loading screen, which shows Try again after 15 s.
- Reload or back: unchanged, the redirect is still a replace.
- Second save: n/a because nothing is saved here.
- Account type: dancer lands on /app, organiser and both on /account/p3; each fetches its own home first.
- Off or not loaded: with flags.organiserP3 off nothing organiser is fetched; a stale chunk reloads once through safeDynamicImport.

## Patch
```diff
diff --git a/src/components/AnimatedRoutes.tsx b/src/components/AnimatedRoutes.tsx
index 7dbe1d5bb..9df8cb864 100644
--- a/src/components/AnimatedRoutes.tsx
+++ b/src/components/AnimatedRoutes.tsx
@@ -12,6 +12,7 @@ import { flags } from "@/lib/featureFlags";
 import { buildCityPath } from "@/lib/cityPath";
 import { AuthGuard } from "@/components/auth/AuthGuard";
 import { lazyWithRetry } from "@/lib/lazyWithRetry";
+import { DancerApp, OrganiserP3Area } from "@/lib/homeChunks";
 // The dancer area (/app/*): ONE lazy chunk, dancer-app. RedirectIfAllowed is the
 // small eager wrapper around three of today's account pages: it makes its gate
 // request only for a signed-in visitor and loads its organiser check lazily.
@@ -54,7 +55,6 @@ const OrganiserArea = lazyWithRetry(() => import("@/modules/organiser/shell/Orga
 // import too, about 0.35 KB gz off the chunk every catchall route loads first. The other
 // flag-gated lazies here were measured the same way and left alone: dropping them re-cuts
 // /event's chunks (Raffles) or saves under 20 B.
-const OrganiserP3Area = /* @__PURE__ */ lazyWithRetry(() => import("@/modules/organiser/p3/shell/P3Routes"));
 // Organiser ticketing (S3): its own lazy chunk, mounted only while flags.organiserTicketing is on.
 const LegacyTicketsRedirect = lazyWithRetry(() => import("@/modules/organiser/tickets/LegacyTicketsRedirect"));
 // The person areas (AREA_PATHS): Your areas, teacher, DJ. One lazy chunk; its AuthGuard lives inside it.
@@ -101,7 +101,6 @@ const MyTicketsPage = lazyWithRetry(() => import("@/modules/tickets/MyTicketsPag
 const Terms = lazyWithRetry(() => import("../pages/Terms"));
 const AccountRestore = lazyWithRetry(() => import("../pages/AccountRestore"));
 const NotFound = lazyWithRetry(() => import("../pages/NotFound"));
-const DancerApp = lazyWithRetry(() => import("@/modules/dancer-app/dancer-app"));
 // Old party-chat links (bell items, cards) land here and move on to the dancer-shell path.
 const PartyChatLegacyRedirect = () => <Navigate to={`/app/party-chat/${useParams().chatId ?? ""}`} replace />;
 const EraseGuestEntry = lazyWithRetry(() => import("../pages/EraseGuestEntry"));
diff --git a/src/lib/lazyWithRetry.ts b/src/lib/lazyWithRetry.ts
index 16ccc6352..a2e925e81 100644
--- a/src/lib/lazyWithRetry.ts
+++ b/src/lib/lazyWithRetry.ts
@@ -10,7 +10,7 @@
 // up fresh HTML instead. Detection + the once-per-session reload flag live in
 // `lib/staleChunk.ts`, shared with the vite:preloadError handler (main.tsx).
 
-import { lazy, type ComponentType, type LazyExoticComponent } from "react";
+import { createElement, lazy, useState, type ComponentType, type LazyExoticComponent } from "react";
 import {
   isStaleChunkError,
   attemptChunkReloadOnce,
@@ -43,3 +43,28 @@ export function lazyWithRetry<T extends ComponentType<unknown>>(
   // never-settling promise keeps React's Suspense fallback up until the reload.
   return lazy(() => safeDynamicImport(factory));
 }
+
+// A lazy component whose code can be fetched ahead of it. Once fetched it draws
+// at once: plain lazy() suspends on its first draw even then, flashing the fallback.
+export function preloadableLazy<P extends object>(factory: () => Promise<{ default: ComponentType<P> }>) {
+  let loaded: ComponentType<P> | undefined;
+  let pending: Promise<{ default: ComponentType<P> }> | undefined;
+  const preload = () =>
+    (pending ??= safeDynamicImport(factory).then(
+      (mod) => {
+        loaded = mod.default;
+        return mod;
+      },
+      (err: unknown) => {
+        pending = undefined;
+        throw err;
+      },
+    ));
+  const Lazy = lazy(preload) as unknown as ComponentType<P>;
+  function Preloadable(props: P) {
+    // Chosen once: swapping later would remount the screen.
+    const [Screen] = useState<ComponentType<P>>(() => loaded ?? Lazy);
+    return createElement(Screen, props);
+  }
+  return Object.assign(Preloadable, { preload });
+}
diff --git a/src/modules/dancer-app/gate/AllowedRedirect.tsx b/src/modules/dancer-app/gate/AllowedRedirect.tsx
index 3097eb681..682d8a67f 100644
--- a/src/modules/dancer-app/gate/AllowedRedirect.tsx
+++ b/src/modules/dancer-app/gate/AllowedRedirect.tsx
@@ -7,7 +7,7 @@ import { ErrorBoundary } from '@/components/ErrorBoundary';
 import { ProfileLoadingCover, TimedProfileLoading } from '@/components/profile-loading/ProfileLoading';
 import { photoOnly } from '@/lib/authRouting';
 import { flags } from '@/lib/featureFlags';
-import { lazyWithRetry } from '@/lib/lazyWithRetry';
+import { DancerApp, OrganiserP3Area, R4Home, R4Shell } from '@/lib/homeChunks';
 import { myPersonaQueryKey } from '@/lib/myPersona';
 import { readHomeShape, rememberHomeShape } from '@/lib/profileHomeShape';
 import { accountPagesStaleTime, ACCOUNT_HOME_PATH, RETURN_TO_PARAM, isLegacyAccountLink } from '@/lib/accountRouting';
@@ -25,13 +25,14 @@ import type { DancerAreaState } from './useDancerArea';
 import '@/modules/organiser/p3/theme/p3.css';
 import '@/modules/organiser/p3/r4/r4.css';
 
-// The dancer shape sits in the real dancer shell. Same chunk as the dancer home, so drawing it preloads the home.
-const DancerApp = lazyWithRetry(() => import('../dancer-app'));
-
 /** The organiser home's code, asked for while /account is still deciding. A miss is retried by the home itself. */
-const preloadOrganiserHome = () => {
-  if (!flags.organiserP3) return;
-  for (const load of [() => import('@/modules/organiser/p3/shell/P3Routes'), () => import('@/modules/organiser/p3/r4/R4Shell'), () => import('@/modules/organiser/p3/r4/R4Home')]) load().catch(() => undefined);
+const preloadOrganiserHome = (): Promise<unknown> =>
+  flags.organiserP3 ? Promise.all([OrganiserP3Area.preload(), R4Shell.preload(), R4Home.preload()]) : Promise.resolve();
+
+/** The code of the home a redirect lands on, when it is one of the two. */
+const preloadHome = (to: string): Promise<unknown> => {
+  if (to.startsWith('/app')) return DancerApp.preload();
+  return to.startsWith('/account/p3') ? preloadOrganiserHome() : Promise.resolve();
 };
 
 /**
@@ -91,7 +92,7 @@ const AllowedRedirect = ({ area, children }: { area: DancerAreaState; children:
   }, [userId, goingHome]);
   const organiserNext = shape === 'organiser' || goingHome === 'organiser';
   useEffect(() => {
-    if (organiserNext) preloadOrganiserHome();
+    if (organiserNext) preloadOrganiserHome().catch(() => undefined);
   }, [organiserNext]);
 
   const retry = () => {
@@ -105,6 +106,20 @@ const AllowedRedirect = ({ area, children }: { area: DancerAreaState; children:
 
   const covered = !shown && step.kind !== 'stay';
   const target = shown ? (facts.area === 'allowed' && !facts.setupMarker ? allowedRedirectTarget(facts, view) : null) : step.kind === 'go' ? step.to : null;
+  // The home's code first: the loading screen stays until the next page can draw at once.
+  // A miss goes on too: the route asks again, or says so.
+  const [arrived, setArrived] = useState<string | null>(null);
+  useEffect(() => {
+    if (!target) return;
+    let live = true;
+    const go = () => {
+      if (live) setArrived(target);
+    };
+    preloadHome(target).then(go, go);
+    return () => {
+      live = false;
+    };
+  }, [target]);
   const plain = <TimedProfileLoading shape={shape} failed={step.kind === 'failed'} onRetry={retry} />;
   return (
     <>
@@ -118,7 +133,7 @@ const AllowedRedirect = ({ area, children }: { area: DancerAreaState; children:
         </ProfileLoadingCover>
       )}
       {(shown || sending || step.kind === 'stay' || step.kind === 'leave') && <Suspense fallback={covered ? null : <ProfileLoadingCover>{plain}</ProfileLoadingCover>}>{children}</Suspense>}
-      {target && <Navigate to={target} replace />}
+      {target && arrived === target && <Navigate to={target} replace />}
     </>
   );
 };
diff --git a/src/modules/organiser/p3/shell/P3Routes.tsx b/src/modules/organiser/p3/shell/P3Routes.tsx
index 87b3f0fb7..eccad2abe 100644
--- a/src/modules/organiser/p3/shell/P3Routes.tsx
+++ b/src/modules/organiser/p3/shell/P3Routes.tsx
@@ -1,6 +1,7 @@
 import { Suspense, type ReactNode } from 'react';
 import { Navigate, Route, Routes, useLocation, useParams, useSearchParams, type Params } from 'react-router-dom';
 import { lazyWithRetry } from '@/lib/lazyWithRetry';
+import { R4Home, R4Shell } from '@/lib/homeChunks';
 import { AuthGuard } from '@/components/auth/AuthGuard';
 import { useNoindexMeta } from '@/hooks/useNoindexMeta';
 import { flags } from '@/lib/featureFlags';
@@ -13,8 +14,6 @@ import { P3_BASE, P3_PATHS } from './paths';
 import { P3RouteBoundary, type P3RouteBack, type P3RouteFrame } from './P3RouteBoundary';
 
 // Organiser Round 4 is the only organiser UI: white + orange shell and screens, lazy so none lands in the app's first load.
-const R4Shell = lazyWithRetry(() => import('../r4/R4Shell').then((m) => ({ default: m.R4Shell })));
-const R4Home = lazyWithRetry(() => import('../r4/R4Home').then((m) => ({ default: m.R4Home })));
 const R4Events = lazyWithRetry(() => import('../r4/R4Events').then((m) => ({ default: m.R4Events })));
 const R4Night = lazyWithRetry(() => import('../r4/R4Night').then((m) => ({ default: m.R4Night })));
 const R4EditNight = lazyWithRetry(() => import('../r4/R4EditNight').then((m) => ({ default: m.R4EditNight })));
```
