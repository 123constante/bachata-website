import type { MouseEvent } from 'react';

/**
 * Link held while a face photo is busy: the link stays in place but does not leave
 * (React 18 has no `inert` prop). Off: no attributes. `tabIndex` -1 only when asked.
 */
export function holdProps(hold: boolean, opts: { tabIndex?: boolean } = {}) {
  if (!hold) return {};
  return {
    'aria-disabled': true as const,
    ...(opts.tabIndex ? { tabIndex: -1 } : {}),
    onClick: (e: MouseEvent) => e.preventDefault(),
  };
}
