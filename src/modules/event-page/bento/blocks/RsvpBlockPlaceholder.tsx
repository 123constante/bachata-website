import type { CSSProperties } from 'react';
import { GOING_CHECKIN_ENABLED } from '@/lib/goingCheckin';

// Mirrors RsvpBlock's "Who's going" box in its loading look (title, glow box,
// night line, three blank blocks) so the Suspense fallback holds the box's place
// while its lazy chunk lands. Copied, not imported: RsvpBlock (and the going
// module) importing anything that lives in the event route chunk -- or this file
// importing the going module -- splits that chunk and adds a first-load request.
// rsvpBlock.test.tsx pins these to RsvpBlock's BOX_* / SKELETON_COLOR / BOX_COPY.
export const PLACEHOLDER_TITLE_CLASS = '-mx-2 my-0 pb-[9px] pt-[11px] text-center text-[16px] font-medium uppercase leading-[1.4] tracking-[0.04em]';
export const PLACEHOLDER_TITLE_COLOR = '#b38a4e';
export const PLACEHOLDER_BODY_CLASS = 'rounded-[22px] border p-[16px] text-center text-[15px] leading-[1.4]';
export const PLACEHOLDER_BODY_STYLE: CSSProperties = {
  background: 'radial-gradient(120% 70% at 50% 0,rgba(255,190,60,.28),transparent 70%),#1a2e2a',
  borderColor: 'rgba(255,200,80,.35)',
  color: '#d8ccb0',
};
export const PLACEHOLDER_NIGHT_CLASS = 'm-0 text-center text-[12px] font-bold uppercase leading-[1.4] tracking-[0.08em]';
export const PLACEHOLDER_SKELETON_COLOR = 'rgba(216,204,176,.12)';
/** = BOX_COPY.title / .label (pinned by rsvpBlock.test.tsx). */
export const PLACEHOLDER_WORDS = {
  title: 'Who\u2019s going',
  label: 'Who\u2019s going to this night',
};

const BLOCKS: CSSProperties[] = [
  { width: 120, height: 100, marginTop: 12 },
  { width: 200, height: 46, marginTop: 12 },
  { height: 52, marginTop: 16 },
];

const RsvpBlockPlaceholderInner = () => (
  <section aria-label={PLACEHOLDER_WORDS.label} aria-busy data-testid="rsvp-placeholder">
    <h2 className={PLACEHOLDER_TITLE_CLASS} style={{ color: PLACEHOLDER_TITLE_COLOR }}>
      {PLACEHOLDER_WORDS.title}
    </h2>
    <div className={PLACEHOLDER_BODY_CLASS} style={PLACEHOLDER_BODY_STYLE}>
      <p className={PLACEHOLDER_NIGHT_CLASS} aria-hidden>
        &nbsp;
      </p>
      <div aria-hidden>
        {BLOCKS.map((s, i) => (
          <div key={i} className="mx-auto rounded-[12px]" style={{ ...s, background: PLACEHOLDER_SKELETON_COLOR }} />
        ))}
      </div>
    </div>
  </section>
);

/** Renders nothing while GOING_CHECKIN_ENABLED is off (no gap while the block loads). */
export const RsvpBlockPlaceholder = () => (GOING_CHECKIN_ENABLED ? <RsvpBlockPlaceholderInner /> : null);
