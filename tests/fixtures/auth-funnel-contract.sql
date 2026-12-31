-- Pinned copy of the allowlists in admin PR #820 (claude/account-system-db),
-- migrations 20261122190000 (table CHECKs) + 20261122330000 (writer, landing-only state ids),
-- plus the nine org_* steps of the organiser front door (admin PRs 3668 and 3673; read from production 2026-12-23).
-- trackAuthStep.contract.test.ts fails if src/lib/trackAuthStep.ts drifts from these lists.
-- Re-pin when admin changes them. The four photo_* names: photo nudge, admin change already live (website#3572).
-- The fifteen q_* names and the outcomes shown and skipped: profile questions (website#3652); the admin change ships
-- separately and is NOT live yet (production read 2026-12-25), so until then those calls are refused and swallowed.
-- The five join_* names: join card; the admin change ships separately and is NOT live yet (production read
-- 2026-12-26), so until then those calls are refused and swallowed.
-- The nine v3_* names: sign-up question counter; admin PR 3773. NOT in the production constraint yet (production read
-- 2026-12-27), so until the admin migration is applied those calls are refused and swallowed.
-- The six delete_* names: delete-account counts. The admin change ships separately and may NOT be live yet,
-- so until then those calls are refused and swallowed.
-- The five delete_why_* names: the reason picked on the first delete step. The admin change (branch claude/delete-why-db)
-- ships separately and must be applied before this list is live.
CONSTRAINT auth_funnel_daily_step_chk CHECK (step IN ('auth_view', 'code_sent', 'code_ok', 'code_fail',
    'callback', 'landing', 'onboarding_end', 'invite_redeem', 'claim', 'join_redeem', 'ticket_role',
    'org_email', 'org_code', 'org_name', 'org_photo', 'org_event', 'org_venue', 'org_flyer', 'org_pay', 'org_live',
    'photo_reached', 'photo_picked', 'photo_refused', 'photo_saved',
    'q_nationality', 'q_year', 'q_partner', 'q_whatsapp', 'q_languages', 'q_styles', 'q_bio', 'q_instagram',
    'q_surname', 'q_phone', 'q_display', 'q_songs', 'q_achievements', 'q_facebook', 'q_website',
    'join_home', 'join_classes', 'join_parties', 'join_weekday', 'join_tonight',
    'v3_name', 'v3_city', 'v3_lead', 'v3_roles', 'v3_styles', 'v3_years', 'v3_partner', 'v3_photo', 'v3_bio',
    'delete_view', 'delete_blocked', 'delete_hide_instead', 'delete_tap', 'delete_done', 'delete_unknown',
    'delete_why_messages', 'delete_why_stopped', 'delete_why_privacy', 'delete_why_broken', 'delete_why_other')),
CONSTRAINT auth_funnel_daily_outcome_chk CHECK (outcome IN ('ok', 'wrong', 'expired', 'timeout',
    'fallback', 'refused', 'error', 'shown', 'skipped') OR (step = 'landing' AND outcome ~ '^S-[A-Z0-9-]{1,20}$')),
