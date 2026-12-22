# Organiser front door (prototype)

One "Add your events" door for every organiser entrance. Made-up data, nothing is sent.
Never reaches the live site. Plan and grid: `FEATURE-organiser-doors.md` (owner plans folder).

Build (from the repo root, on the Dell or Acer):

    npx vite build -c prototype/organiser-doors/vite.config.ts
    node prototype/organiser-doors/inline.mjs

Result: `prototype/organiser-doors/page.html`, one self-contained page.

On the page, "Jump to" picks who is using the phone. "Show mistakes" turns on the error lines.

Look: white, Inter, round buttons, one dark main button (venue-picker style rules).
