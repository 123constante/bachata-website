# Fix the one new type error on Website main (found by P349)

Size: 1 files, 5 lines

`npm run typecheck` on main (9be4fc330) reports one error that was not there before:

`src/modules/organiser/p3/screens/__tests__/headlinersScreen.test.tsx` TS2339 Property 'refetchOnReconnect' does not exist on type 'QueryOptions<unknown, Error, unknown, readonly unknown[], never>'.

It is at about line 295: `expect(q?.options.refetchOnReconnect).toBe(false);`
The option is set at runtime (`HeadlinersScreen.tsx` line 57); only the test's static type lacks it.

Fix the test's type only (for example read `q?.options` as `QueryObserverOptions` or a narrow cast). Do not weaken the assertion. Do not change the screen.

Done: that test file passes, `npm run typecheck` shows no error in it, PR against main with a "Verified / Not verified" block in the body.
