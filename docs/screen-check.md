# Screen check: built screen vs mockup spec

`scripts/screen-check.mjs` opens each case at 390x844 in Playwright chromium and compares the
screen with its spec JSON (`docs/design/<flow>/spec/<Case>.json`). Run it, and get exit 0, before
reporting a screen done. Exit 0 means no difference in what is compared (not border, radius,
padding, font family, spacing, alignment, opacity or added inputs/images); it does not replace a
side-by-side look.

```bash
# specs live on a brief branch: copy them out first
mkdir -p /tmp/spec && for f in $(git ls-tree --name-only origin/brief/signup-poster docs/design/signup-poster/spec/); do git show origin/brief/signup-poster:$f > /tmp/spec/$(basename $f); done
node scripts/screen-check.mjs scripts/screen-check.cases.mjs --spec /tmp/spec [--case Name] [--out dir]
node scripts/screen-check.mjs --self-test
```

- It starts the dev server itself on port 4178 with the cases file's `env` flags (`--app-dir` = the
  checkout to serve), or uses yours with `--base-url http://127.0.0.1:PORT` (started with the same flags).
- Output: one line per difference `case, element, property, spec value, built value`, a PNG per
  case in `--out` (default `screen-check-out/`). Exit 0 = no difference, 1 = differs, 2 = cannot run.
  A case that never shows its `reach` text is 2, never a pass.
- Text is compared per element's own text (its direct text nodes, trimmed, joined with one space, first 120 characters), the way the spec records it.
- A built wrapper with no own text and exactly one text-bearing descendant stands for that label (box, background, margin from the wrapper; text and font from the descendant) when its box is closer to the spec box than the descendant's; it and the descendant are then both consumed, never extras.
- Compared: x, y, width, height (2px), font size and line height (0.5px), weight, text colour,
  background colour, margin. Missing spec text and extra buttons or lines are differences.
- All Supabase calls are answered in the browser from the case's `rpc` map; nothing reaches a project.

**Add a case** (no script change): add an entry to `cases` in `scripts/screen-check.cases.mjs` with
`key` (= spec file name), `steps` (`goto`, `click`, `clickRole`, `fill`, `file`, `offline`, `waitText`,
`wait`), `reach` (text that proves the state is on screen), `rpc` (RPC or function name -> answer, or a
function returning `{ status, body }` / `{ abort: true }`) and `anchors` (spec class -> selector, for the
main button and photo circle). **Known-good exceptions** go in `exceptions` with a `reason`; every run prints them.
