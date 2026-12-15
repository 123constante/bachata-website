# new-night-a handover (part A, one-page draft shell)

Done: flag `organiserMatchCreate` (off); `NewNightPage` + `newNight.css` per the two frozen JSON specs; CreateFlow mounts it behind the flag after the same start gate; `bootDraft` exported from CreateStepsV2 and reused; useCreateSave with early save on; refusal card / NoSignalBanner + Try again reused; Go live only calls setSheet('gaps'). 5 vitest cases pass; tsc 0 errors; check:mojibake clean.

Left / next: no PR could be opened (gh pr / gh api unavailable to this worker). Open one from `claude/new-night-a`. No INVENTORY.md written (brief wants it in the PR body). Not walked in a browser at 390x844. Music and Organisers rows are plain (no sheet yet). No leave prompt (nothing editable in part A; sessionStorage draft kept). Chrome hidden by a fixed full-screen root plus a `:has()` rule (the existing picker "bare" mode needs organiserMatchCreatePicker).
Not verified: pixel match vs specs, prod data shapes, full CI jobs, pre-ship.

## Review fixes (fix1) handover
Done: sid replace in URL, boot.open redirect, .nn-dt 31px and back link 40px with ::after 44px touch area, plain space after arrow, 4 tests (no-signal, named Go live, sid reload, boot.open). tsc run on 10abd42: 0 errors in branch files.
Left: PR #3055 body NOT edited (gh api is forbidden this run). Paste docs/briefs/new-night-a-fix1-prbody.md into the PR body (both check scripts exit 0 on it). Browser walk at 390x844 not done.
