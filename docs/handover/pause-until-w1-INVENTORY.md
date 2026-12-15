# pause-until W1 inventory

Touched fields / functions (line numbers on origin/main before the change):

1. src/lib/featureFlags.ts:392 -- `flags.teacherOtherCities` is the last key; new `pauseUntil` added after it (before `} as const` at :393).
2. scripts/flag-expiry.json:`expires` (was `{}`) -- new key `pauseUntil` = 2027-01-12.
3. src/modules/organiser/shared/seriesCommands.ts:214 -- `lifecycleCommand(to)` gains optional `opts.backOn`.
4. src/modules/organiser/shared/seriesCommands.ts (after :214) -- new `setBackOnCommand`.
5. src/modules/organiser/events/eventModel.ts:36 -- interface field `backOn` next to `pausedOn`.
6. src/modules/organiser/events/eventModel.ts:92 -- `parseEventWorkspace` reads `row.back_on`.
7. src/modules/organiser/p3/data/pauseError.ts -- new `mapPauseError`.
8. Callers of lifecycleCommand (unchanged call shape): publicCache.test.tsx:82-86, runCommands.test.tsx:13, seriesCommands.test.ts:110,125.
9. Readers of pausedOn (untouched): p3/data/eventPage.ts:332,339.

Coverage: 9 of 9 listed sites accounted for (6 edited/created, 3 caller groups unchanged).
