# Bring people back: drawing, 2026-12-26

Page: https://claude.ai/artifact/QY169WoG7X2ehXZARTzGrf (rules: plans/FEATURE-bring-back.md)

| Screen | In the drawing | Real file at build |
|---|---|---|
| Reminder email 1, 2, photo only | reminderEmail.ts | admin supabase/functions/_shared/photoNudge.ts |
| Resumed question + "Not now" | PosterFrame.tsx (adds onNotNow) | website src/modules/dancer-app/screens/onboarding/PosterFrame.tsx |
| Stop page | StopPhotoEmails.tsx (words only) | website src/pages/StopPhotoEmails.tsx |
| Stop page breadcrumb "Reminder emails" | crumbs.ts stands in | website src/lib/breadcrumbs (route stopPhotoEmails) |
| Daily email lines | main.tsx Daily (example numbers) | cloud task trig_01Lv2YNQ4EQTj74rdpTsMCMK |

Numbers are made up. Not drawn: photo screen (live, unchanged; face-photo3 books it).

Rebuild: `vite build -c prototype/bring-back/vite.config.ts`, then `node prototype/bring-back/inline.mjs`.
