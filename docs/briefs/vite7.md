# Upgrade Vite 5.4 to 7 (stage 1 of the Cloudflare move), no visible change

Brief-version: 2

Size: 5 files, 100 lines

(Hand-written lines; package-lock.json not counted.)

## What main lacks
`package.json` on main pins `vite ^5.4.21`. The Cloudflare Workers plugin needs a newer Vite.

## Files
- package.json
- package-lock.json
- vite.config.ts
- .nvmrc
- .github/workflows/ (read only unless a Node version must change)

## Design
No screen changes. The live site must look and behave the same after this PR.

## Do
1. `vite` to `^7.3.8` in `package.json`. Change other packages only where Vite 7 needs it, and name each one in the PR.
2. Keep `package-lock.json` churn minimal: install only what changed, never delete and regenerate the lockfile.
3. Pin `build.target` in `vite.config.ts` to what Vite 5 shipped by default, so old phones keep working: `['es2020','edge88','firefox78','chrome87','safari14']`. Check `cssTarget` follows it.
4. Vite 7 needs Node 20.19+ or 22.12+. Check `engines`, `.nvmrc` and every workflow's Node version; say what Vercel will use. If a workflow file must change, do not edit it: say so in the PR.
5. Keep the manual chunk rules (`vite.chunks.ts`). Compare chunk list and first-load sizes before and after; `perf-budgets.json` checks must pass without raising budgets.

## Do not
- Add anything Cloudflare (no plugin, no wrangler). Branch `claude/cf-spike-local` (PR #3519) is a reference for versions only.
- Change app code unless the build or a test breaks because of Vite 7.
- Run `gh api`. Read this brief with `git fetch origin brief/vite7 && git show FETCH_HEAD:docs/briefs/vite7.md`.

## Proof in the PR
- Build, unit tests, e2e smoke and lint chain results.
- Before/after table: chunk names, sizes, first-load request count.
- Preview: `/`, `/parties`, one `/event/<slug>` and one event subdomain path render with no console error at 390x844, or say it was not walked.
