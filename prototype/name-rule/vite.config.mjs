// Mockup build only: one self-contained file. The live build never looks in prototype/.
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react-swc';
import path from 'node:path';

const here = import.meta.dirname;
const root = path.resolve(here, '../..');
const at = (file) => JSON.stringify(path.join(here, file).replace(/\\/g, '/'));

/** Each pair is one small addition the build will make to the app file. A miss stops the build: the drawing never lies about the app. */
const swap = (file, code, pairs) => {
  let out = code.replace(/\r\n/g, '\n');
  for (const [from, to] of pairs) {
    if (out.split(from).length !== 2) throw new Error(`name-rule: expected exactly one "${from.slice(0, 60)}" in ${file}`);
    out = out.replace(from, () => to);
  }
  return out;
};

const DANCER4 = [
  // the one field in place of the plain box
  ["import { clearInvitePrefill } from '@/lib/invitePrefill';", `import { clearInvitePrefill } from '@/lib/invitePrefill';\nimport { FirstNameField } from ${at('FirstNameField')};\nimport ${at('nameStep.css')};`],
  ['  if (!field || !copy) {\n    return (\n      <div className="space-y-3" data-testid="dancer4-finalising"', '  const [tried, setTried] = useState(false);\n  if (!field || !copy) {\n    return (\n      <div className="space-y-3" data-testid="dancer4-finalising"'],
  [`        <Input
          autoFocus
          autoComplete="given-name"
          aria-label="First name"
          placeholder="Your first name"
          className="min-h-[44px] text-[16px]"
          value={answers.first_name}
          onChange={(e) => set('first_name', e.target.value)}
        />`, `        <FirstNameField autoFocus value={answers.first_name} tried={tried} savedName={(props as { savedName?: string | null }).savedName ?? null}
          onChange={(v) => { setTried(false); setError(null); set('first_name', v); }} />`],
  // a tap or the keyboard's Go key always gets an answer: the reason turns red by the box, the keyboard stays up
  ['        if (!reason && !photoBusy) void next();', "        if (reason && field === 'first_name') setTried(true);\n        else if (!reason && !photoBusy) void next();"],
  ['<Button type="submit" className={PILL} disabled={reason !== null || saving || photoBusy}', `<Button type="submit" className={PILL + ' nr-pill'} aria-disabled={reason !== null || undefined} onMouseDown={(e) => { if (field === 'first_name') e.preventDefault(); }} disabled={(reason !== null && field !== 'first_name') || saving || photoBusy}`],
  // the reason sits by the box (above the keyboard), not under the button
  ['{reason && <p id="dancer4-reason"', `{reason && field !== 'first_name' && <p id="dancer4-reason"`],
  // one question left: no "Step 1 of 1"
  ['      <div className="flex items-center gap-2">\n        {idx > 0 ? (', `      <div className={total === 1 ? 'hidden' : 'flex items-center gap-2'}>\n        {idx > 0 ? (`],
  // the question is the headline; a failed save is readable on the dark card
  ['<h2 className="text-base font-bold text-foreground" data-testid="dancer4-title">', '<h2 className="nr-title" data-testid="dancer4-title">'],
  ['<p role="alert" className="text-sm text-destructive" data-testid="dancer4-error">', '<p role="alert" className="nr-error" data-testid="dancer4-error">'],
  ["{saving ? 'Saving\\u2026' : isLast ? 'Finish' : 'Next'}", "{saving ? 'Saving\\u2026' : error ? 'Try again' : isLast ? (total === 1 ? 'Save my name' : 'Finish') : 'Next'}"],
];

// The cream sign-up name step (PosterSteps.tsx): the same small additions, in that screen's own look.
const POSTER = [
  ["import { firstNameProblem } from '@/modules/dancer-app/firstNameRule';", `import { firstNameProblem } from '@/modules/dancer-app/firstNameRule';\nimport { FirstNameField } from ${at('FirstNameField')};\nimport { cleanFirstName, firstNameProblem as nameProblem } from ${at('firstNameRule')};`],
  // the button can be "soft off": grey, but a tap still gets an answer by the box
  ['goId, onGo, after }: { after?: ReactNode;', 'goId, onGo, after, soft }: { soft?: boolean; after?: ReactNode;'],
  ['disabled={disabled || busy} aria-busy={busy || undefined} onClick={onGo}>', 'disabled={(disabled && !soft) || busy} aria-disabled={(soft && disabled) || undefined} onMouseDown={soft ? (e) => e.preventDefault() : undefined} aria-busy={busy || undefined} onClick={onGo}>'],
  ['        {disabled ? why : null}', '        {disabled && !soft ? why : null}'],
  // the new rule; the reason shows only after a tap
  ["  const problem = firstNameProblem(first, 'Enter your first name to continue.');", `  const problem = nameProblem(first);
  const [tried, setTried] = useState(false);
  const saved = profile.first_name ? cleanFirstName(profile.first_name) : '';
  const refused = saved !== '' && nameProblem(saved) !== null;`],
  ['    typed.current = true;\n    setFirstState(v);', '    typed.current = true;\n    setTried(false);\n    setFirstState(v);'],
  ['    if (ready && !busy) onSubmit({ first_name: first.trim() });', '    if (!ready) return setTried(true);\n    if (!busy) onSubmit({ first_name: cleanFirstName(first) });'],
  // a dancer saved with a short name is told why they are asked again, in the heading
  [': <Head title="What do we call you?" line="Your first name is enough." />}', ': refused ? <Head title="Type your full first name" line={<>Your name is saved as <span className="nr-saved">&ldquo;{saved}&rdquo;</span>. Names now need 3 letters or more.</>} /> : <Head title="What do we call you?" line="Your first name is enough." />}'],
  // the one field in place of the plain box; guidance sits under the box, above the keyboard
  ['      <input id="ob-first" className="poster-signup-f" aria-label="First name" placeholder="First name" autoComplete="given-name" enterKeyHint="next" value={first} onChange={(e) => setFirst(e.target.value)} onKeyDown={onEnter} />\n      <Foot error={error} plain={plain} busy={busy} disabled={!ready} why={problem} onGo={submit} />',
   '      <FirstNameField id="ob-first" look="poster" value={first} tried={tried} onChange={setFirst} onEnter={submit} quietText="At least 3 letters." />\n      <Foot soft error={error} plain={plain} busy={busy} disabled={!ready} why={problem} onGo={submit} />'],
];

const COMMUNITY = [
  ["import './community.css';", `import './community.css';\nimport { ListedSlot } from ${at('ListedSlot')};`],
  [`          <div className="cm-ctas">
            <Link className="cm-btn cm-btn-or" to={HOME_ANNOUNCE_HREF}>Create your free profile</Link>
          </div>`, `          <ListedSlot>
            <div className="cm-ctas">
              <Link className="cm-btn cm-btn-or" to={HOME_ANNOUNCE_HREF}>Create your free profile</Link>
            </div>
          </ListedSlot>`],
];

export default defineConfig({
  root: here,
  envDir: here,
  publicDir: false,
  plugins: [
    {
      name: 'name-rule',
      enforce: 'pre',
      // The drawing swaps in the new name rule and words.
      resolveId: (id, from) => (id === './dancer4Model' && /Dancer4Flow\.tsx$/.test(from ?? '') ? path.join(here, 'model.ts') : null),
      transform(code, id) {
        const file = id.split('?')[0].replace(/\\/g, '/');
        if (file.endsWith('/dancer4/Dancer4Flow.tsx')) return swap(file, code, DANCER4);
        if (file.endsWith('/community-page/CommunityPage.tsx')) return swap(file, code, COMMUNITY);
        if (file.endsWith('/screens/onboarding/PosterSteps.tsx')) return swap(file, code, POSTER);
        return null;
      },
    },
    react(),
  ],
  resolve: { alias: { '@': path.join(root, 'src') } },
  css: { postcss: root },
  define: {
    'import.meta.env.VITE_ENABLE_HOME_POLISH': '"true"',
    'import.meta.env.VITE_ENABLE_TEACHER_DETAIL': '"true"',
    'import.meta.env.VITE_ENABLE_ORGANISERS_DIRECTORY': '"true"',
    'import.meta.env.VITE_SUPABASE_URL': '"https://mockup.invalid"',
    'import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY': '"mockup"',
  },
  build: { outDir: process.env.OUT, emptyOutDir: true, modulePreload: false, cssCodeSplit: false, assetsInlineLimit: 1e8, rollupOptions: { output: { inlineDynamicImports: true } } },
});
