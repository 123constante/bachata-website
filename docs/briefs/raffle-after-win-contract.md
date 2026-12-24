# Contract: raffle after a win (all three jobs build to this)
Facts and rules: docs/briefs/raffle-after-win-feature.md (read all of it, incl. "Critique 2"). Where it and this file differ, this file wins on names, the feature file wins on behaviour.
Names marked (new) must exist exactly as written. New fields are additive; old callers keep working.

## DB (built by the database job)
- (new) raffle_win_cant_come_v1(p_win_id uuid, p_occurrence_id uuid) -> jsonb {status}. authenticated only; caller must own the win. status: 'reopened' | 'passed' (night has started) | 'checked_in' | 'cancelled' (night is cancelled) | 'used' (one give-back already used) | 'not_yours'. Bound to the night: an old night id never touches a newer lock. Second call after success returns 'reopened' and changes nothing.
- raffle_my_wins_v1 also returns reopened wins, and each win gains: can_give_back boolean; night_started boolean; night_cancelled boolean; pick_again null | {reason: 'cancelled'|'gave_back', old_night: 'YYYY-MM-DD', choose_by: 'YYYY-MM-DD', pick_path: '/...'} . pick_path is a website path that opens the pick list for the signed-in winner (ends ?again=1 and skips the "You won!" screen).
- organiser_raffle_nights_v1: past nights return their winners even after a no-show; each winner gains win_id uuid, came 'yes'|'no'|null, scanned boolean.
- (new) raffle_organiser_came_v1(p_win_id uuid, p_occurrence_id uuid, p_came boolean) -> jsonb {status: 'saved'|'view_only'|'not_yours'|'not_past'}. Roles admin/owner/manager of the night's team.
- (new) table raffle_email_queue(id, win_id, occurrence_id, kind 'cancelled'|'day_before', due_at, sent_at, attempts int), unique (win_id, occurrence_id, kind). No client access.
- (new) service-role only: raffle_email_due_v1(p_limit int) -> rows {id, kind, to_email, first_name, title, venue, night_date, choose_by, path, can_give_back}. It claims the rows and re-checks every send condition (S3, S6, S7) so the sender decides nothing. (new) raffle_email_sent_v1(p_id uuid, p_ok boolean, p_error text).
- The "You're in" ticket email stays on its existing path (raffle_email_claim_v1); the database job makes a re-pick send it again with a new QR (P4, P8).

## Website paths
- (new) /dashboard/cant-come?win=<uuid>&night=<uuid> : the confirm page. Signed out: sign in, then back here. Opening it changes nothing.
- Email "Choose another night" link = the `path` from raffle_email_due_v1 (/dashboard for cancelled). Day-before "I can't come" link = /dashboard/cant-come?win&night.
