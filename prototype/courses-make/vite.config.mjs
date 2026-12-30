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
const B = 'src/modules/event-page/bento/';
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
    // F1, F2: joining closed or book first, so the box never reads as the way onto the course.
    ['            seriesLifecycle={snapshot.event.lifecycleStatus}\n', `            seriesLifecycle={snapshot.event.lifecycleStatus}
            courseLine={!courseView || snapshot.event.signupRule === 'drop_in' ? null : courseView.bar.kind === 'words' && courseView.bar.words === JOIN_CLOSED ? 'On this course? Tap I\\u2019m going.' : 'Booked already? Tap I\\u2019m going.'}\n`],
    ['  seriesLifecycle: string | null;\n};', '  seriesLifecycle: string | null;\n  courseLine: string | null;\n};'],
    ['  seriesLifecycle,\n}: RsvpSlotProps)', '  seriesLifecycle,\n  courseLine,\n}: RsvpSlotProps)'],
    ['        seriesLifecycle={seriesLifecycle}\n', '        seriesLifecycle={seriesLifecycle}\n        courseLine={courseLine}\n'],
    ['import { courseBookingOf, typedPrice } from', 'import { BOOK_FIRST, JOIN_CLOSED, courseBookingOf, typedPrice } from'],
    // F3: no booking link, so the bar goes to the organiser's contact on this page. No contact shown: the words stay.
    ['        payWords={barPayWords}\n', `        payWords={barPayWords}
        onAsk={isMultiDateType && barPayWords === BOOK_FIRST && snapshot?.organisers.length === 1 && [snapshot.organiserCard.slot1, snapshot.organiserCard.slot2].some((s) => s && { website: snapshot.organisers[0].website, instagram: snapshot.organisers[0].instagram, facebook: snapshot.organisers[0].facebook, contact_phone: snapshot.organisers[0].contactPhone }[s]) ? () => {
          const card = document.querySelector('[data-block-id="organiser-card"]');
          card?.scrollIntoView({ block: 'center' });
          card?.querySelector('a')?.focus({ preventScroll: true });
        } : undefined}\n`],
  ],
  [B + 'EventStickyActionBar.tsx']: [
    ['  ticketLabel?: string;\n};', '  ticketLabel?: string;\n  onAsk?: () => void;\n};'],
    ["  ticketLabel = 'TICKETS',\n}", "  ticketLabel = 'TICKETS',\n  onAsk,\n}"],
    ["if (kind === 'pay') return <>{createPortal", "if (kind === 'pay' && !onAsk) return <>{createPortal"],
    ["              {kind === 'buy' && (\n                <button type=\"button\" onClick={handleBuyInSite} data-testid=\"buy-in-site\"", "              {kind === 'pay' && onAsk && <button type=\"button\" onClick={onAsk} data-testid=\"ask-to-book\" data-primary=\"true\" style={{ ...GO, fontSize: 14 }}>Ask the organiser to book</button>}\n              {kind === 'buy' && (\n                <button type=\"button\" onClick={handleBuyInSite} data-testid=\"buy-in-site\""],
  ],
  [B + 'blocks/RsvpBlock.tsx']: [
    ['  seriesLifecycle: string | null;\n};', '  seriesLifecycle: string | null;\n  /** A course to book first or closed: who the button is for. */\n  courseLine?: string | null;\n};'],
    ['occurrence, seriesLifecycle }: RsvpBlockProps)', 'occurrence, seriesLifecycle, courseLine }: RsvpBlockProps)'],
    ['  const box = whosGoingBox({', '  const facts = whosGoingBox({'],
    ["  // Date only, no time (owner).\n", `  // No "1st, will it be you?" on such a course: the button books nothing.
  const box: WhosGoingBox = courseLine && facts.action && !facts.line ? { ...facts, ...(facts.faces ? {} : { num: null, sub: null }), line: { text: courseLine, bad: false } } : facts;
  // Date only, no time (owner).\n`],
  ],
  [B + 'blocks/courseBooking.ts']: [
    // F5: "pay as you go" is only true when they can just turn up.
    ["note: i.coursePrice != null ? 'Pay as you go' : null", "note: i.coursePrice != null ? (i.dropIn ? 'Pay as you go' : 'Book each class') : null"],
  ],
  // The raffle on a course: "class", never "night", and class 1 only. In the build these are extra course lines; other events keep theirs.
  'src/lib/raffleBoard.ts': [
    ["'Winners can pick this event once it is less than 60 days away.'", "'Winners can pick class 1 of this course once it is less than 60 days away.'"],
  ],
  [B + 'blocks/RaffleBlock.tsx']: [
    ['<p className="ey">Win a free night</p>\n          <h2', '<p className="ey">Win a free class</p>\n          <h2'],
    ['<p className="ey">Win a free night</p>\n              <h2', '<p className="ey">Win a free class</p>\n              <h2'],
    ['<h2 className="rtl-h2">Win a free night</h2>', '<h2 className="rtl-h2">Win a free class</h2>'],
    ['\n            <p className="sub">Won this event</p>', '\n            <p className="sub">Won a free class here</p>'],
    ['\n              <p className="sub">Won this event</p>', '\n              <p className="sub">Won a free class here</p>'],
  ],
  [B + 'modals/RaffleEntryDialog.tsx']: [
    ["'One entry puts you in the draw for every event.'}\n                </DialogDescription>\n", `'One entry puts you in every draw on the site.'}
                </DialogDescription>
                {nightName && <p className="tell" data-testid="raffle-course-line">{'If you win and pick this course, you get class 1 free. Pick it before it starts, ' + nightName + '.'}</p>}\n`],
    ['<>Your number is in the draw for every event. We', '<>Your number is in every draw. We'],
    ['Free &middot; one phone number covers every event', 'Free &middot; one phone number covers every draw'],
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
