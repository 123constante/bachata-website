# HANDOVER: tix s1 B6 admin banner (audit moved out)

Done: AdminBanner + .tix3-admin in the v3 editor (admin with no seat only), adminBanner.matrix test (no audit rpc on save; banner has no "logged"), INVENTORY B6 block.
Audit NOT built: ticket_audit_write_v1 is service_role only on prod (deliberate), so the browser cannot call it. Server-side audit inside the ticket write RPCs is open problem P315 (B6b). Also unaudited: list status change, v1/v2 editors, early-bird-only save.
Organiser name: only known when the viewer holds a seat; an admin with no seat always sees the fallback wording "this organiser".
Not verified: walk at 390x844 as a real admin.
