# Editor save bugs: handover (2026-12-25)

Branch `claude/editor-save-bugs`, PR #3646 (opened by the bot). Brief: `docs/briefs/editor-save-bugs.md` on `brief/editor-save-bugs`.

## Done
All three bugs in the brief, with tests. tsc run on d6090ca: 0 errors in branch files.

## Open
1. **The PR body still has TO FILL lines.** `gh pr edit` is refused in cloud sessions (GraphQL) and the task forbids `gh api`. Paste the body below; both body checkers pass on it.
2. CI results and the preview URL were not read, for the same reason.
3. Not run in a browser: the venue and flyer pairs.

## Red here, not from this branch
- Lint chain: `check:no-social-word`, `lint:architecture` (50 violations, same as main), `check:rpc-typing`, `check:wallclock-brand`, `check:years-dancing-formatter`, `check:journey-grid`: also red on main. `check:years-dancing-formatter:self-test` is red here; main was not checked.
- Full unit suite: 12 `.contract` tests need a live Supabase key; 5 in `tests/integrityCouldNotRun.test.ts` also fail on main in this sandbox. The other 3 failures in that run were a temporary walk spec and a file being edited while the suite ran; both files pass on their own now. The full suite was not run again on the final commit.

## PR body
Restore each `###` below to `##` when pasting.

### What an organiser notices
- "Saved" is true. Changing a name to Alpha, then Beta, then back to Alpha now really saves Alpha.
- Setting a night's venue on a draft, changing a night's flyer, and going live from a new first date save completely or not at all. If go live is refused, no date has moved.
- Undo works straight after a save, without waiting for the page to reload.
- Music and Who runs it: if someone else changed the list first, pressing Done again keeps their change and adds yours.
- A refused save shows its real reason. On a phone it could say only "Not saved. Try again."

### How
- `runHeld` remembers only cancel and programme steps. When a write lands, or its answer is lost, older keys for that event or date are dropped, so an earlier value is never replayed.
- Steps marked `together` go in one `event_command_batch_p5` call. The refused part is named first.
- Read on prod: `set_override`, `series.upsert` and `set_lifecycle` change only their own row's version, so a series command does not make a date later in the same batch stale. `restart_from` does rewrite dates; that batch holds event commands only.
- Files beyond the brief's list: `selfServeApi.ts` (the RPC call, next to the other batch calls) and `scripts/onboarding-write-doors.json` (a required guard lists every write RPC).

### Still not all-or-nothing
- One date's classes, and those plus "later nights too" (programme saves).
- Cancelling or bringing back more than 60 nights (groups of 60).
- A class moved from one date to the event (event first, then the date).
- Ticket pay changes (ticket types, then the event). Their own Undo still uses the version the page last read.

### Tests changed, and why
- `editorModel.fixround`: 4 assertions said a landed name or night change is skipped on retry. That skip is bug 1; it is now written again as a new command.
- `draftPutLive`, `nightTabGoLive`, `goLiveBarPayoutsFallback`: go live now uses the editor's save runner, so the mocks moved. `draftPutLive` also checks that a refusal no longer says the passed dates are gone.

### Verified on real data
- Shapes surveyed: read-only counts on prod by status, format, missing cover or venue, and dates with their own venue or flyer. Live weekly 44 events (36 upcoming dates with own venue, 39 with own flyer), drafts 5, paused 2, ended 32. The three RPC bodies were read on prod.
- Checks run: the first 12 new tests in saveBugs.test.tsx were run on the old code and all 12 failed there (2 more were added after review and not run on it); organiser editor tests 1757 pass; tsc 0 errors; knip, mojibake, dancer-area isolation and onboarding-write-doors pass.
- NOT verified: no real save was made on prod (read-only access), so the batch call was tested against a fake built from the prod function.

### Phone QA
- Sizes checked: 390x844 and 320x844, no sideways scroll
- Walked: Music with a conflict then Done again; Put it live from a new first date, refused then accepted (fake server, new event page flag on)
- Not verified: venue and flyer pairs in a browser (tests only); a real phone; the preview URL

tsc run on d6090ca: 0 errors in branch files.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiDk7Ck8kD62CMx7GTb
