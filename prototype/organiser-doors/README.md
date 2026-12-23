# Organiser front door (prototype)

One "Add your events" door for every organiser entrance. Made-up data, nothing is sent.
Never reaches the live site. Plan and grid: `FEATURE-organiser-doors.md` (owner plans folder).

Build (from the repo root, on the Dell or Acer):

    npx vite build -c prototype/organiser-doors/vite.config.ts
    node prototype/organiser-doors/inline.mjs

Result: `prototype/organiser-doors/page.html`, one self-contained page.

On the page, "Jump to" picks who is using the phone. "Show mistakes" turns on the error lines.

Proof: `spec/` holds all 44 cases (json, md and png each; `spec/_index.json` lists them).
`app.checks.json` is the click-only list for prove.cjs: the screens clicks can reach from the door.
`selftest.mjs` types its way through the rest at 320 wide and prints what each screen says:

    node prototype/organiser-doors/selftest.mjs prototype/organiser-doors/page.html

`CHECKLIST.md` is a copy of the plan and grid.

Look: white, Inter, round buttons, one dark main button (venue-picker style rules).
