# Bring people back: drawing, 2026-12-26

Page: https://claude.ai/artifact/QY169WoG7X2ehXZARTzGrf (rules: plans/FEATURE-bring-back.md)

| Screen | In the drawing | Real file at build |
|---|---|---|
| Reminder email 1, 2, photo only | reminderEmail.ts | admin supabase/functions/_shared/photoNudge.ts |
| Welcome back (face wall) | WelcomeBack.tsx, FaceWall.tsx, faces.ts (stock faces) | new screen in website onboarding; faces from teachers/DJs public photos |
| Resumed question + "Not now" | PosterFrame.tsx (adds onNotNow) | website src/modules/dancer-app/screens/onboarding/PosterFrame.tsx |
| Stop page | StopPhotoEmails.tsx (pause first: snooze or stop; snooze needs new photo_nudge_snooze_v1 + third email) | website src/pages/StopPhotoEmails.tsx |
| Stop page breadcrumb "Reminder emails" | crumbs.ts stands in | website src/lib/breadcrumbs (route stopPhotoEmails) |
| Daily email lines | main.tsx Daily (example numbers) | cloud task trig_01Lv2YNQ4EQTj74rdpTsMCMK |

Numbers are made up. Not drawn: photo screen (live, unchanged; face-photo3 books it).

Rebuild: `vite build -c prototype/bring-back/vite.config.ts`, then `node prototype/bring-back/inline.mjs`.
