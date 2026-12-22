# Organiser page details (read from origin/main 2026-12-22)
- Card "Complete your page" (edit-in-place/parts.tsx CompleteCard): "X of Y done", bar, rows, "Show more" after 3. Rows from fieldRules.ts PROMPTED_FIELDS: photo (Essential), year started (Essential), Instagram (Recommended). Hidden when all saved.
- Dashboard (p3/r4/R4HomeMore.tsx): existing row "N answers left" = go-live questions, NOT page details. New row is separate.
- Add: website (Optional), About (Recommended). Progress becomes X of 5. Both already have edit sheets.
- Row only renders where R4HomeMatch showMore is true: confirm it shows for a new organiser with no events (not verified).
- Real data: 23 claimed organisers; missing year 14, About 13, website 9, photo 1, Instagram 1.
- Picked 2026-12-22: next-event name on the dashboard is tappable (arrow), opens the event; live is plain text today.
