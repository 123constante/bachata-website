Brief-version: 2
Size: 4 files, 60 lines
# Raffle PR A2 (Website): delete-account line + clear the "joined" mark, branch claude/raffle-a2-website
Never run `gh api`. Read this brief with `git fetch origin brief/raffle-a2-website && git show FETCH_HEAD:docs/briefs/BRIEF-raffle-a2-website.md`.
Design: owner-approved mockup https://claude.ai/artifact/MMT2mbN8P5U1DnM9eQwjra (S11 Delete account screen; text is exact, layout unchanged).
Context: admin PR A1 (merged) takes a deleted account out of the raffle. Two Website changes follow. No switch needed (text + a storage clear; owner approved the exact text).
1. src/pages/AccountSettings.tsx, the "What happens" list (about line 493, beside "Sign in within 30 days to undo it: your account comes back as it was."): add ONE new `<li>` right after it, same classes as its siblings, exact text: You leave the raffle. A free entry you have not used is cancelled. You can join again. (Use plain ASCII punctuation as written; no entities needed.)
2. src/lib/raffleSession.ts: add and export `clearRafflePoolJoined(): void` next to markRafflePoolJoined. It removes `rafflePoolJoinedKey` from BOTH localStorage and sessionStorage, each in its own try/catch (storage can throw), no-op when window is undefined.
3. src/lib/accountSettings.ts eraseAccount(): when the result kind is "hidden", call clearRafflePoolJoined() before returning (so after a delete and a restore the phone does not still show "You're in" with no join button). Do NOT clear on refused or failed. Import from ./raffleSession.
4. Tests (vitest, add to an existing test file for these modules or create src/lib/__tests__/raffleSession.clear.test.ts): clearRafflePoolJoined removes the key from both storages and does not throw when storage throws; eraseAccount hidden clears the key; refused and failed leave it set. Add one render/text assertion for the new list line if an AccountSettings delete-screen test exists.
No INVENTORY.md is needed (one list line and a storage clear, copy fixed by the owner), but end the PR body with a coverage count: "N of N places" from your grep of every reader or writer of rafflePoolJoinedKey.
Do NOT touch anything else. Max 4 files. Use explicit px sizes only if you add any style (you should not). Push once. Last commit subject ends with [worker-done <ticket>]. PR body from ~/.claude/docs/pr-body-template.md; say "Verified on real data: n/a, text and storage clear only".

## What main lacks
- The clear helper does not exist on main -- grep: clearRafflePoolJoined

## Files
- src/pages/AccountSettings.tsx
- src/lib/raffleSession.ts
- src/lib/accountSettings.ts
- src/lib/__tests__/raffleSession.clear.test.ts
