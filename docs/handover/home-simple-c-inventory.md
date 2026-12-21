# Inventory: home-simple C (Switch pill dot + sheet "answers left")

SwitchPill.tsx: role organiser/teacher/dj colours (ROLE_PILL); photo vs initial vs failed-photo fallback; `open` (aria-expanded); NEW `dot` (gold #c9931a, 22px, white 2px border, top-right, spec 26) with aria-label "Switch profile, answers left".
SwitchSheetV2.tsx: state loading / failed / ready; cards dancer, organiser(s), teacher (held), dj (held); current card (Showing tag) vs other (chevron); Add-a-profile cards; NEW statusFact line under non-organiser cards ("N answers left · Finish your profile"); pill vs plain button trigger; no query client = no dot, no line.
answersLeft.ts (new): per area dancer/teacher/dj: held? declined? required and not done count; progress loading/failed = {}.
useProfileProgress (profileProgress.ts): data / loading / error; steps {area, field, required, done}; declined[].
Coverage: all listed states have a test in answersLeft.test.tsx. GAP: no browser walk at 390x844 (no prod login in this worker).
