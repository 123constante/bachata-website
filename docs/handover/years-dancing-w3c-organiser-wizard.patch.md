# W3c organiser wizard diff (split out of W3)

Reuse for W3c. Apply with `git apply` after removing the fence lines.

```diff
diff --git a/src/modules/organiser/wizard/__tests__/ProfileWizardYears.test.tsx b/src/modules/organiser/wizard/__tests__/ProfileWizardYears.test.tsx
new file mode 100644
index 0000000..e1e112d
--- /dev/null
+++ b/src/modules/organiser/wizard/__tests__/ProfileWizardYears.test.tsx
@@ -0,0 +1,121 @@
+// @vitest-environment jsdom
+/**
+ * A-WEB1b wizard matrix (C15, C16, D26, D27, D50). The server's step list is a
+ * fake at the RPC boundary; the writers are fakes injected at the save
+ * boundary, so "sends nothing" and "sends one key" are counted on them.
+ */
+import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
+import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
+import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
+import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
+
+vi.hoisted(() => vi.stubEnv('VITE_ENABLE_YEARS_LADDER', 'true'));
+const rpc = vi.hoisted(() => vi.fn());
+vi.mock('@/integrations/supabase/client', () => ({ supabase: { auth: {}, rpc, from: vi.fn() } }));
+vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1', email: 'me@x.example' }, session: null }) }));
+vi.mock('@/modules/profile/organiserPublicProfile', async (orig) => ({
+  ...(await orig<object>()),
+  fetchOwnOrganiserEntity: async (id: string) => ({ id, name: 'Ritmo', city_id: 'c1', avatar_url: null, bio: null, instagram: null, website: null, socials: {}, organisation_category: null, founded_year: null }),
+}));
+vi.mock('@/modules/organiser/shared/ownershipApi', async (orig) => ({
+  ...(await orig<object>()),
+  fetchContactSettings: async () => ({ contact_email: null, contact_phone: null, show_phone_publicly: true, show_email_publicly: false, claim_email: null }),
+}));
+
+import type { ProgressStep } from '@/modules/organiser/shared/profileProgress';
+import { ORG_PATHS } from '@/modules/organiser/shell/paths';
+import { ProfileWizardScreen } from '../ProfileWizard';
+import { REQUIRED_HINT, SKIP_LABEL } from '../stepKinds';
+import type { WizardWriters } from '../wizardApi';
+
+type Step = [area: ProgressStep['area'], field: string, required: boolean, done: boolean];
+const steps = (rows: Step[]) => rows.map(([area, field, required, done]) => ({ area, field, required, done }));
+
+let dancerRow: Record<string, unknown>;
+let progress: { percent: number; required_left: number; publish_ready: boolean; steps: ReturnType<typeof steps>; declined: string[] };
+let saveDancer: ReturnType<typeof vi.fn>;
+let saveOrganiser: ReturnType<typeof vi.fn>;
+
+function Where() {
+  const l = useLocation();
+  return <span data-testid="where">{l.pathname}</span>;
+}
+
+function mount(extra: Partial<WizardWriters> = {}) {
+  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
+  const writers = { saveDancer, saveOrganiser, ...extra } as unknown as WizardWriters;
+  return render(
+    <QueryClientProvider client={qc}>
+      <MemoryRouter initialEntries={['/account/o/complete']}>
+        <Routes>
+          <Route path="/account/o/complete" element={<ProfileWizardScreen writers={writers} uploadLogo={async () => 'https://img.example/logo.jpg'} />} />
+          <Route path="*" element={<Where />} />
+        </Routes>
+      </MemoryRouter>
+    </QueryClientProvider>,
+  );
+}
+
+const question = () => screen.getByTestId('wizard-question').textContent;
+const onStep = async (q: string) => waitFor(() => expect(question()).toBe(q));
+
+beforeEach(() => {
+  try { window.localStorage.clear(); } catch { /* jsdom */ }
+  // A prod-shaped my_dancer_edit_v1 row (the keys the wizard reads).
+  dancerRow = { profile_id: 'p1', user_id: 'u1', first_name: 'Ana', surname: 'Diaz', based_city_id: null, dance_role: null, avatar_url: null, nationality: null, languages: [], instagram: null, whatsapp: null, dance_started_year: null, bio: null, website_url: null, favorite_styles: ['Moderna'], achievements: [], other_roles: ['organiser'] };
+  saveDancer = vi.fn(async (delta: Record<string, unknown>) => ({ ...dancerRow, ...delta }));
+  saveOrganiser = vi.fn(async () => ({ kind: 'saved', stored: null, row: null, unmatched: [] }));
+  progress = {
+    percent: 40, required_left: 3, publish_ready: false, declined: [],
+    steps: steps([
+      ['dancer', 'first_name', true, true],
+      ['dancer', 'languages', true, false],
+      ['organiser', 'name', true, true],
+      ['organiser', 'founded_year', true, false],
+      ['teacher', 'years_teaching', false, false],
+      ['dancer', 'surname', false, false],
+      ['dancer', 'favourite_styles', false, false],
+      ['dancer', 'bio', false, false],
+    ]),
+  };
+  rpc.mockReset();
+  rpc.mockImplementation(async (fn: string) => {
+    if (fn === 'organiser_home_v1') return { data: { today: '2026-10-20', organisers: [{ id: 'org-1', name: 'Ritmo', slug: 'ritmo', avatar_url: null, city_id: 'c1', lifecycle_status: 'live', role: 'owner', latest_decision: null, series: [], team: [] }] }, error: null };
+    if (fn === 'my_profile_progress_v1') return { data: progress, error: null };
+    if (fn === 'my_dancer_edit_v1') return { data: dancerRow, error: null };
+    return { data: null, error: { message: `unexpected ${fn}` } };
+  });
+});
+afterEach(cleanup);
+
+const NOW = new Date().getFullYear();
+const row = (n: number) => document.querySelector<HTMLElement>(`[role=radio][data-n="${n}"]`)!;
+const YEAR_Q = 'What year did you start dancing?';
+
+describe('wizard year step, ladder on (W3)', () => {
+  it('shows the list, not a text box; Continue waits for a pick', async () => {
+    progress.steps = steps([['dancer', 'dance_started_year', true, false]]);
+    mount();
+    await onStep(YEAR_Q);
+    expect(screen.queryByRole('textbox')).toBeNull();
+    expect((screen.getByTestId('step-continue') as HTMLButtonElement).disabled).toBe(true);
+  });
+
+  it('pick + Continue saves the same field with now-N', async () => {
+    progress.steps = steps([['dancer', 'dance_started_year', true, false]]);
+    mount();
+    await onStep(YEAR_Q);
+    fireEvent.click(row(9));
+    fireEvent.click(screen.getByTestId('step-continue'));
+    await waitFor(() => expect(saveDancer).toHaveBeenCalledTimes(1));
+    expect(saveDancer.mock.calls[0][0]).toEqual({ dance_started_year: NOW - 9 });
+  });
+
+  it('a stored year reopens on its row', async () => {
+    dancerRow.dance_started_year = NOW - 4;
+    progress.steps = steps([['dancer', 'dance_started_year', true, false]]);
+    mount();
+    await onStep(YEAR_Q);
+    expect(row(4).getAttribute('aria-checked')).toBe('true');
+  });
+});
diff --git a/src/modules/organiser/wizard/registry.tsx b/src/modules/organiser/wizard/registry.tsx
index 26c7293..c998cee 100644
--- a/src/modules/organiser/wizard/registry.tsx
+++ b/src/modules/organiser/wizard/registry.tsx
@@ -23,7 +23,8 @@ import { PHOTO_ACCEPT } from '../edit-in-place/organiserPhotoModel';
 import { countryNameFor, matchCountries, wizardCountries } from './wizardCountries';
 import { DANCE_ROLE_VALUES, type WizardDancer } from './dancerApi';
 import { makeInstagramStep, makePhoneStep } from './contactSteps';
-import { makeChoiceStep, makeElsewhereStep, makeListStep, makePickStep, makeTextStep, makeUploadStep, textOf, type PickResult } from './stepKinds';
+import { flags } from '@/lib/featureFlags';
+import { makeChoiceStep, makeYearsLadderStep, makeElsewhereStep, makeListStep, makePickStep, makeTextStep, makeUploadStep, textOf, type PickResult } from './stepKinds';
 
 export interface WizardSources {
   dancer: WizardDancer | null;
@@ -133,9 +134,11 @@ const ENTRIES: WizardEntry[] = [
   dancer('languages', 'Which languages do you speak?', 'languages', makeListStep('languages', { label: 'Languages', placeholder: 'English' })),
   dancer('instagram', 'What is your Instagram?', 'instagram', makeInstagramStep('instagram', { label: 'Instagram' })),
   dancer('phone_or_whatsapp', 'What is your WhatsApp number?', 'whatsapp', makePhoneStep('phone_or_whatsapp', { label: 'WhatsApp', help: 'It stays private unless you choose to show it.' })),
-  dancer('dance_started_year', 'What year did you start dancing?', 'dance_started_year', makeTextStep('dance_started_year', {
-    label: 'Year you started', inputMode: 'numeric', placeholder: '2018', maxLength: 4, check: checkYear, toValue: (raw) => Number(raw.trim()),
-  })),
+  dancer('dance_started_year', 'What year did you start dancing?', 'dance_started_year', flags.yearsLadder
+    ? makeYearsLadderStep('dance_started_year')
+    : makeTextStep('dance_started_year', {
+      label: 'Year you started', inputMode: 'numeric', placeholder: '2018', maxLength: 4, check: checkYear, toValue: (raw) => Number(raw.trim()),
+    })),
   dancer('surname', 'What is your surname?', 'surname', makeTextStep('surname', { label: 'Surname', autoComplete: 'family-name', maxLength: 60 })),
   dancer('bio', 'Tell dancers about you', 'bio', makeTextStep('bio', { label: 'About you', multiline: true, maxLength: 1000 })),
   dancer('website', 'Do you have a website?', 'website_url', makeTextStep('website', { label: 'Website', inputMode: 'url', placeholder: 'example.com', maxLength: 300 })),
diff --git a/src/modules/organiser/wizard/stepKinds.tsx b/src/modules/organiser/wizard/stepKinds.tsx
index cd7e26a..07603f9 100644
--- a/src/modules/organiser/wizard/stepKinds.tsx
+++ b/src/modules/organiser/wizard/stepKinds.tsx
@@ -11,6 +11,8 @@ import { Camera, Mail, MessageCircle, X } from 'lucide-react';
 import { supportLinks } from '@/modules/organiser/shared/support';
 import { REQUIRED_HINT } from '@/modules/organiser/shared/goLiveKeys';
 import type { WizardStepProps } from '@/modules/areas/wizardStep';
+import { YearsLadder } from '@/modules/dancer-app/screens/edit/YearsLadder';
+import { validStartYear } from '@/lib/yearsDancing';
 import { Chip, FIELD_CLASS, PrimaryButton, useDebounced } from '../ui';
 import { needsTeamHelp } from './dancerApi';
 import { useWizardEnv, type WizardEnv } from './wizardEnv';
@@ -183,6 +185,26 @@ export function makeChoiceStep(key: string, c: { label: string; help?: ReactNode
   return ChoiceStep;
 }
 
+// ---- years dancing ladder (years-dancing W3, behind flags.yearsLadder at the registry) -------
+
+/** The shared ladder as a wizard step: a pick is held, Continue sends the START YEAR (same field, same save as the typed step). */
+export function makeYearsLadderStep(key: string) {
+  function YearsLadderStep({ value, required, saving, error, onAnswer, onSkip }: WizardStepProps) {
+    const id = useId();
+    const [year, setYear] = useState<number | null>(() => validStartYear(value));
+    return (
+      <Frame testId={`step-${key}`}>
+        <YearsLadder value={year} onChange={setYear} disabled={saving} scrollToSelected />
+        <Hint id={`${id}-hint`} required={required} />
+        <StepError error={error} />
+        <StepFooter blank={year === null} required={required} saving={saving} hintId={`${id}-hint`} onContinue={() => year !== null && onAnswer(year)} onSkip={onSkip} />
+      </Frame>
+    );
+  }
+  YearsLadderStep.displayName = `years-ladder:${key}`;
+  return YearsLadderStep;
+}
+
 // ---- a list (D27) -----------------------------------------------------------------------------
 
 export function makeListStep(key: string, c: { label: string; help?: ReactNode; placeholder: string }) {
```
