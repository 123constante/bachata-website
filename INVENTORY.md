# INVENTORY raffle-expiry fix1
1. model.ts:56 warn n<=3 -> n<=7. FIXED. Mockup: last 7 days orange.
2. RaffleWin.tsx:259 / PickScreen.tsx: pick had no pill. FIXED (daysLeft prop, DaysLeftPill under PICK_WINDOW, gated by winExpiryOn). Admin/public: no GAP.
3. StatusScreen.tsx:59: none + 0 days -> "Last day". FIXED.
Coverage: 3 of 3 fixed.
