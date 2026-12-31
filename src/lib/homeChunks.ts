/**
 * The two homes a Profile tap can end on. One instance each, shared by the route
 * table and gate/AllowedRedirect, which fetches the code before it sends the
 * person on: otherwise the route's dark fallback flashes between the two.
 */
import { preloadableLazy } from '@/lib/lazyWithRetry';

export const DancerApp = preloadableLazy(() => import('@/modules/dancer-app/dancer-app'));
export const OrganiserP3Area = /* @__PURE__ */ preloadableLazy(() => import('@/modules/organiser/p3/shell/P3Routes'));
// /account/o: an organiser passes through it on the way to P3 while flags.signinHint is off.
export const OrganiserArea = /* @__PURE__ */ preloadableLazy(() => import('@/modules/organiser/shell/OrganiserRoutes'));
export const R4Shell = /* @__PURE__ */ preloadableLazy(() => import('@/modules/organiser/p3/r4/R4Shell').then((m) => ({ default: m.R4Shell })));
export const R4Home = /* @__PURE__ */ preloadableLazy(() => import('@/modules/organiser/p3/app/OrgEventsScreen').then((m) => ({ default: m.OrgEventsScreen })));
