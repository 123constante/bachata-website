# BRIEF: ticketing slice 1, B6 admin banner + audit writes in the v3 ticket editor

Brief-version: 2
Size: 5 files, 300 lines
Mockup: screen 7 "Admin editing for an organiser" (banner only). Exact CSS from the mockup, paste as is: `.admin{background:#1a1a1a;color:#fff;font-size:12px;padding:6px 14px}`. Mockup text: `Editing as admin for Organiser B · logged` (the name is the real organiser name; no organiser name known = `Editing as admin for this organiser · logged`). The mockup's amber "changed 4 minutes ago" box and the "History" line are NOT in B6 (later slice); do not build them.
Repo: bachata-website. Branch: claude/tix-s1-b6 (new PR off main, switch ticketEditorV3 stays OFF). Brief branch: brief/tix-s1-b6-admin-banner.
Read first: src/modules/organiser/p3/tickets3/TicketEditor.tsx (EditorShell ~105-115, Loaded ~419-476 where `role` comes from home.data, save paths ~224 and ~264), src/hooks/useIsAdmin.ts, src/modules/organiser/p3/v2/TicketSheetV2.tsx:71 writeTicket, src/modules/organiser/tickets/ticketsApi.ts (db() helper at ~35, WriteResult, setTicketStatus ~347), tickets3/ticketList.css, tickets3/__tests__/promo.matrix.test.tsx (test style), docs/briefs/INVENTORY-tix-s1-editor.md.

## Facts (checked on prod, 2026-12-03, counts and definitions only)
- Slice 0 is applied: table `ticket_audit_log` (id, created_at, series_id, ticket_type_id, order_id, actor_user_id, acted_as, action, detail jsonb), RPC `ticket_audit_write_v1(p_series uuid, p_ticket_type uuid, p_order uuid, p_action text, p_detail jsonb) returns uuid`, `ticket_audit_list_v1`, `ticket_can_v1`. The log has 0 rows: NO ticket write RPC calls the audit function today. This PR does not change any of that (no migration, no RPC change).
- `ticket_audit_write_v1` decides `acted_as` itself: 'organiser' when the caller holds an owner or manager seat on the ticket's organiser, else 'admin'. The client never sends who it is.
- Allowed actions (else error 22023): ticket_create, ticket_edit, ticket_price, ticket_status, order_refund, checkin_undo. `p_detail` must be a flat object: keys `^[a-z_]{1,40}$`, values only number, boolean, null or a uuid string. Free text, names, emails are refused. Not authenticated = 42501; not allowed = 42501.
- Admin check on the website is `useIsAdmin()` (src/hooks/useIsAdmin.ts). It only decides what to show; the server re-checks.
- `role` in `Loaded` is the viewer's seat on the organiser (owner / manager / null). Admin viewing an organiser they hold no seat on has role null. Admin who ALSO holds an owner or manager seat is acting as organiser: no banner.

## What to build
0. FIRST update the INVENTORY.md for this slice, docs/briefs/INVENTORY-tix-s1-editor.md, BEFORE building: add a "B6 re-check: Admin banner and audit" block listing every field/state of the admin banner and the audit trail in the admin app (repo bachata-admin-11april; no ticket form there = "none (admin app has no ticket form)", not a gap), current Website (v1 TicketsEntry, v2 TicketSheetV2: any admin cue, any audit call: expected none), and the public buyer page (none), each with file:line. Covered or GAP each. End with ONE coverage count line (count the lines you add).
1. New file src/modules/organiser/p3/tickets3/ticketAudit.ts: `export async function auditTicketWrite(a: { seriesId: string; ticketTypeId: string | null; action: 'ticket_create' | 'ticket_edit' | 'ticket_price' | 'ticket_status'; detail?: Record<string, number | boolean | null | string> }): Promise<void>` calling `ticket_audit_write_v1` (p_order null) through the same untyped `db()` helper pattern as ticketsApi.ts (export a small helper from ticketsApi if db() is not exported; touching ticketsApi.ts is OK for that one export only). BEST EFFORT: never throws, never blocks a save, a failure only does `console.warn('ticket audit not written')` with the error code (no ids, no names). Callers pass only ids and numbers (price_pence, capacity, was_price_pence), never text.
2. TicketEditor.tsx:
   - `AdminBanner`: shown above the title (inside EditorShell, before `.tix3-top`) ONLY when `useIsAdmin().isAdmin` is true AND `role` is null AND not still pending. Markup: `<div className="tix3-admin" role="note" data-testid="tix3-admin-banner">Editing as admin for {organiserName} &middot; logged</div>`. organiserName: the organiser's name if `home.data` or the workspace already carries it for orgId (research where; do not add a new query); if none, the fallback wording in the Mockup line above.
   - After a SUCCESSFUL save only (writeTicket result ok): `void auditTicketWrite(...)` with action `ticket_create` for a new ticket, else `ticket_edit`; and ALSO `ticket_price` when the stored base price or any price step changed in this save (detail `{ price_pence, was_price_pence }`). The v1 undo path (~224) audits as `ticket_edit` with detail `{ undo: true }`. An untouched save sends no command and no audit. Audit runs for organisers AND admins (one log for every ticket write; the server labels who).
   - A failed save writes no audit. A failed audit changes nothing the user sees.
   - Status changes made from the list (TicketList.tsx) are NOT in B6: add them to the INVENTORY block as a GAP named "list status change not audited" (follow-up B6b), do not build.
3. ticketList.css: add `.tix3-admin` with exactly `background:#1a1a1a;color:#fff;font-size:12px;padding:6px 14px` (nothing else; if it must break out of a container padding use a negative margin only if needed and say so in the PR). The `.admin` mockup values are the contract: do not restyle, do not add colour tokens.
4. No change to buyer files, PromoSection, any RPC, any migration, ticketsApi write functions, v1 TicketsEntry or v2 TicketSheetV2 behaviour (v1/v2 are NOT audited in this PR; list as GAP "v1/v2 editors not audited" in INVENTORY, they are removed after the switch is on).

## Situations (each a test, tickets3/__tests__/adminBanner.matrix.test.tsx, new; must fail on main because t `tix3-admin-banner` and `ticket_audit_write_v1` do not exist)
- Admin with no seat (isAdmin true, role null): banner present with exact text and class `tix3-admin`; organiser name shown when known, fallback text when not.
- Organiser owner, manager: no banner. Admin who is also owner/manager (isAdmin true, role 'owner'): no banner.
- isAdmin still pending, or isAdmin query error: no banner, editor fully usable (never blocks).
- Past/ended event (readOnly) as admin: banner still shown, no Save, no audit.
- Audit on save: new ticket -> one `ticket_audit_write_v1` call, action ticket_create, p_series = series id, p_ticket_type = new id, p_order null, detail only numbers (assert every value type and key regex `^[a-z_]{1,40}$`). Edit name only -> ticket_edit, no ticket_price. Edit price -> ticket_edit + ticket_price with price_pence and was_price_pence. Untouched save -> no write command and no audit.
- Audit failure (mock rejects with 42501; mock throws a network error): save still succeeds, user sees the normal saved state, typed input kept, one console.warn, no thrown error.
- Save failure: no audit call.
- Slow phone: audit is not awaited (the editor navigates back / shows saved before the audit promise resolves; assert with a never-resolving audit mock).
- Typed input never lost: banner appearing late (isAdmin resolves after typing) does not reset the form or the draft.
- Manager role: saves audit (server labels 'organiser'); no money field added.
- Lots (127 dates) and 100+ promo codes still render with the banner (no horizontal overflow class).
- Consistency: no short weekday or month names in the new text (run G1 in consistency.matrix.test.tsx); entity written as `&middot;` in JSX.
- Accessibility: banner role="note", text contrast white on #1a1a1a, not a button, not focusable.
Failure list: sign-in ended during audit (swallowed, warn), audit refused as not_authorised (swallowed, warn), still saving (STILL_SAVING as today).

## What main lacks
- the v3 editor shows no admin cue and writes no audit rows -- grep: tix3-admin-banner, auditTicketWrite

## Files
- src/modules/organiser/p3/tickets3/TicketEditor.tsx (edit: banner, audit calls, ~45 lines)
- src/modules/organiser/p3/tickets3/ticketAudit.ts (new, ~35 lines)
- src/modules/organiser/p3/tickets3/ticketList.css (edit: 1 class, ~3 lines)
- src/modules/organiser/p3/tickets3/__tests__/adminBanner.matrix.test.tsx (new, ~190 lines)
- docs/briefs/INVENTORY-tix-s1-editor.md (edit: B6 block)
(ticketsApi.ts: only if db() needs exporting, one line; then 6 files, still under the size limit.)

## Rules
No new RPC, no migration, no change to any server function. With the switch off nothing changes anywhere. Run every CI step that applies (lint chain, unit, check:images AUDIT_STRICT=1, consistency.matrix G1) before pushing. PR body from the template with a "Verified on real data" block (honest "Not verified": not walked at 390x844 as a real admin, audit rows not seen in prod, no organiser-name source confirmed unless you found one).
