# HANDOVER: tix s1 B6 admin banner + audit

Done: `ticketAudit.ts` (best-effort ticket_audit_write_v1), `AdminBanner` + `.tix3-admin` in the v3 editor, audit after successful save (create / edit / price), `db` exported from ticketsApi, adminBanner.matrix test (17), INVENTORY B6 block.
Left: list status change audit (B6b); v1/v2 editors not audited (removed after switch on); History / "changed 4 minutes ago" box (later slice).
Organiser name: only known when the viewer holds a seat; an admin with no seat always sees the fallback wording "this organiser" (no name source found without a new query).
Not verified: walk at 390x844 as a real admin; audit rows in prod; undo path (no v1-style undo exists in the v3 editor, so no `{ undo: true }` audit).
tsc run on branch head: 0 errors.
