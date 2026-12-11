# Review screen inventory (organiserReviewMatch)
All states render via ReviewScreen (OnboardingFlow.tsx:1017) inside ObShell screen="review" (:1082; ObShell.tsx:51 carries data-rm). Copy from reviewCopy (:1038), state from goLiveState (:1039).
1. blocked, 1 left: rows[0] card (:1100), no Show all
2. blocked, several left: card + Show all (:1101)
3. ready: no rows, primary Go live (:1062)
4. live / in review / archived: primary -> onHome (:1061)
5. manager (seat): reviewCopy seat arg (:1038)
6. no page: reviewCopy/status.missing
7. Show all sheet: ObSheet (:1104), rows use rowBtn (:1075)
8. toast: ObToast (:1108) from c.reason (:1062)
Covered by CSS: all 8 (shell-level rules; sheet is portalled outside .p3-ob so unchanged). Coverage 8/8 by selector; visually verified 0/8 (no mockup shot-diff available here).
