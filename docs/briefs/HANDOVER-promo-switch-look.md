# Handover: promo switch look
Done: added `.p3-theme button.p3-switch::after { content: none; }` (p3.css) and tests/client/promoSwitchLook.test.ts (fails on unfixed CSS, passes fixed).
Step 0: `p3-switch` users: TicketsEntry.tsx and PromoSection.tsx (both `<button>` with `<i>` knob, none rely on ::after); GuestListSheet.tsx and PricesScreen.tsx (`<span>` in `.p3-check-switch`, unaffected).
Not verified: pixels not measured; no browser walk. tsc: 0 errors. npm run lint: 4 links red (onboarding-write-doors, no-social-word, lint:architecture, rpc-typing), all in untouched files, pre-existing on main.
