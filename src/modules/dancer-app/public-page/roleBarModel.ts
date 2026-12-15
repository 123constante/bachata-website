// The W2-C role bar on the public dancer page, blended into the teal ground.
// Owner 2026-10-22: the bar must melt into the page at the sides AND the bottom (no visible box),
// and the page shows ONE Back: the bar's "Back to <name>" replaces the page's own Back.
//
// The bar itself (labels, links, pills) is the person-page RoleSwitchView, built from the ONE
// mapping (useRoleSwitch). Only its ground is drawn here, so the dancer page owns its own seam.
import { SEAM, WALL } from '@/modules/person-page/wall/tokens';

/** Where the warm ground fades into the teal: in at the top, out at the bottom and at both sides. */
export const DANCER_BAR_FADE = { top: 12, bottom: 32, side: 24 } as const;

/** Top to bottom: clear -> warm -> clear. */
export const DANCER_BAR_FILL =
  `linear-gradient(to bottom, ${SEAM.clear} 0px, ${WALL.page} ${DANCER_BAR_FADE.top}px, ` +
  `${WALL.page} calc(100% - ${DANCER_BAR_FADE.bottom}px), ${SEAM.clear} 100%)`;

/** Left to right, as a mask on the ground's own layer (never on the text, which must stay solid). */
export const DANCER_BAR_SIDES =
  `linear-gradient(to right, transparent 0px, black ${DANCER_BAR_FADE.side}px, ` +
  `black calc(100% - ${DANCER_BAR_FADE.side}px), transparent 100%)`;
