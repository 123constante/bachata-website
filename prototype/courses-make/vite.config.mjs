// Mockup build only: one self-contained file. The live build never looks in prototype/.
// No swaps: every app part is the real one. New parts live in screens/make/.
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react-swc';
import path from 'node:path';

const here = import.meta.dirname;
const root = path.resolve(here, '../..');
// Feature flags the drawing must show ON (same names the live page reads from VITE_ENABLE_*).
// Checked against src/lib/featureFlags.ts.
const on = [
  'ORGANISER_EDITOR_V2', 'EVENT_SHEET_BAR', 'ORGANISER_LOOK_NIGHT', 'WAYS_IN_V2',
  'ORGANISER_HOME_V2', 'ORGANISER_MATCH_HOME', 'ORGANISER_LOOK_EVENTS', 'ORGANISER_MATCH_MY_EVENTS',
  'ORGANISER_MATCH_EVENT_PAGE', 'ORGANISER_MATCH_STATES', 'ORGANISER_MATCH_FINISHED_POPUP',
  'ORGANISER_MATCH_CREATE_PICKER', 'ORGANISER_EXTRA_DATE', 'ORGANISER_DRAFT_V2', 'ORGANISER_PEOPLE_PICKER',
  // Released switches the drawing had left off (FLAG-LOG), so live choices like the raffle's were missing.
  'ORGANISER_MATCH_SELLING', 'EVENT_SIGNUP_QUESTIONS', 'ORGANISER_CANCEL_REFUND', 'ORGANISER_FLYER_READER',
  'ORGANISER_KEEP_PAST', 'ORGANISER_LOOK_CREATE', 'ORGANISER_LOOK_TICKETS', 'ORGANISER_MATCH_CREATE',
  'ORGANISER_MATCH_DRAFTS', 'ORGANISER_MATCH_PAGE_NAME', 'ORGANISER_MATCH_START', 'ORGANISER_PHOTO_HEADER', 'ORGANISER_CREATE_LOOK',
  'ORGANISER_REFUND_ON_LIST', 'ORGANISER_REFUND_ON_NIGHT', 'ORGANISER_REVIEW_MATCH', 'ORGANISER_TEAM_R2',
  'ORGANISER_TICKETING', 'PUBLIC_TICKETING', 'TICKET_CODE_STEP', 'TICKET_COURSE_PRESETS', 'TICKET_ORDERS_V2',
  'TICKET_PICKER_B1', 'TICKET_PRICE_STEPS', 'TICKET_PRICE_STEPS_EDITOR', 'WAYS_IN_REBUILD',
  'ORGANISER_P3', 'ORGANISER_SELF_SERVE', 'ORGANISER_PICKER_LIST',
  'RAFFLE_V2', // live since 21 Nov: the raffle box on the course page
  'GOING', // live since 14 Dec; only counts when VITE_VERCEL_ENV is production (below)
];

// The live course page is not edited by a drawing. These are the exact lines the build changes later (src/ keeps its own until then);
// a line that is not found stops the build, so the list can never go stale.
const PAGE_CHANGES = {
  'src/modules/event-page/bento/blocks/WeeksLadderBlock.tsx': [
    // SD9: a course has classes.
    ["{today ? 'Today' : 'Next session'}", "{today ? 'Today' : 'Next class'}"],
    // SD12: three lines nobody typed and no screen asks for.
    [`        {!finished && (
          <ul className="mt-3 flex text-center flex-col gap-1 text-[12px]" style={{ color: 'hsl(var(--bento-fg))' }}>
            <li>No partner needed, you&rsquo;ll swap partners</li>
            <li>Most people come alone</li>
            <li>First class: come 10 minutes early</li>
          </ul>
        )}
`, ''],
    // SD11: how to pay shows with or without a price.
    ['{!finished && booking && <CourseBookingFacts booking={booking} />}', `{!finished && booking && <CourseBookingFacts booking={booking} />}
          {!finished && booking?.pay && <p className="text-[12px]" style={{ color: 'hsl(var(--bento-fg))' }}>{booking.pay === 'Free' ? 'Free' : 'How to pay: ' + booking.pay}</p>}`],
    // D6: every class cancelled is not "finished".
    ["const headline = finished || !next\n", "const headline = !going.length ? 'This course is cancelled' : finished || !next\n"],
  ],
  'src/modules/event-page/bento/blocks/DateBlock.tsx': [
    ['          No date announced yet\n', "          {isEnded ? 'Finished' : 'No date announced yet'}\n"],
  ],
  // SD9: a course has classes, not nights. In the build this is a course line of its own; other events keep "night".
  'src/modules/going/goingCopy.ts': [
    ["cancelled: 'The organiser cancelled this night.',", "cancelled: 'The organiser cancelled this class.',"],
  ],
  // A cancelled course says "This course"; every other event keeps "This event".
  'src/modules/event-page/bento/EventCancelledBanner.tsx': [
    ['  reasonLabel?: string | null;\n', '  reasonLabel?: string | null;\n  isCourse?: boolean;\n'],
    ['({ reasonLabel }: EventCancelledBannerProps)', '({ reasonLabel, isCourse = false }: EventCancelledBannerProps)'],
    ['            This event has been cancelled\n', "            {isCourse ? 'This course' : 'This event'} has been cancelled\n"],
  ],
  'src/modules/event-page/bento/blocks/CoverBlock.tsx': [
    ['  isCancelled?: boolean;\n', '  isCancelled?: boolean;\n  isCourse?: boolean;\n'],
    ['  isCancelled = false,\n', '  isCancelled = false,\n  isCourse = false,\n'],
    ['                This event will not take place\n', "                {isCourse ? 'This course' : 'This event'} will not take place\n"],
  ],
  'src/modules/event-page/bento/BentoPage.tsx': [
    // DC4: the page says it is a course at the top, with or without a price.
    ['        <EventTopBoxes\n', `        {isMultiDateType && !!snapshot?.course?.classes.length && (
          <p className="mb-2 text-center text-[12px] font-extrabold uppercase tracking-[0.08em]" style={{ color: 'hsl(var(--bento-accent))' }}>{'Course \\u00b7 ' + snapshot.course.classes.length + ' classes'}</p>
        )}
        <EventTopBoxes\n`],
    ['              <EventCancelledBanner\n', '              <EventCancelledBanner\n                isCourse={isMultiDateType}\n'],
    ['            isCancelled={pageModel.page.isCancelled}\n          />', '            isCancelled={pageModel.page.isCancelled}\n            isCourse={isMultiDateType}\n          />'],
    // V2: a finished course's date tile says Finished, not "No date announced yet".
    ['            isEnded={isEnded}\n', '            isEnded={isEnded || snapshot?.course?.finished === true}\n'],
    ["import { parsePayment, payBarWords } from '@/lib/paymentMethods';", "import { parsePayment, payBarWords, paymentText } from '@/lib/paymentMethods';"],
    ['booking={courseView ?? undefined}', 'booking={courseView ? { ...courseView, pay: nightLive ? paymentText(parsePayment(pageModel.eventInfo.paymentMethods)) : null } : undefined}'],
  ],
};
const pageChanges = () => ({
  name: 'course-page-changes',
  enforce: 'pre',
  transform(code, id) {
    const file = path.relative(root, id.split('?')[0]).split(path.sep).join('/');
    const list = PAGE_CHANGES[file];
    if (!list) return null;
    let out = code.replace(/\r\n/g, '\n');
    for (const [from, to] of list) {
      if (out.split(from).length !== 2) throw new Error(`course page change not found once in ${file}: ${from.slice(0, 80)}`);
      out = out.replace(from, () => to);
    }
    return { code: out, map: null };
  },
});

export default defineConfig({
  root: here,
  envDir: here,
  plugins: [pageChanges(), react()],
  resolve: { alias: [
    { find: '@', replacement: path.join(root, 'src') },
  ] },
  css: { postcss: root },
  define: {
    ...Object.fromEntries(on.map((k) => [`import.meta.env.VITE_ENABLE_${k}`, '"true"'])),
    'import.meta.env.VITE_VERCEL_ENV': '"production"',
    'import.meta.env.VITE_SUPABASE_URL': '"https://mockup.invalid"',
    'import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY': '"mockup"',
  },
  build: { outDir: process.env.OUT, emptyOutDir: true, modulePreload: false, cssCodeSplit: false, assetsInlineLimit: 1e8, rollupOptions: { output: { inlineDynamicImports: true } } },
});
