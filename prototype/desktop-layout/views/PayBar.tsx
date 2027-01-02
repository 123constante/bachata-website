// The "how to pay" bottom bar (solid orange shade 6, owner pick 2026-12-22). This file ships as approved.
// Words only, no tap. Same slot and height as the TICKETS block bar.
// Sizes are explicit px: the public site's html font-size is ~13.5px on phones, so rem shrinks.
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

export const PayBar = ({ words, panel = null }: { words: string | null; panel?: HTMLElement | null }) => {
  // Client-only, like the Tickets bar: a body portal must not render during SSR.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!words || !mounted) return null;
  return createPortal(
    // The two data attributes reserve footer room under the bar (src/index.css).
    <div className="fixed inset-x-0 bottom-0 z-40" data-testid="pay-bar" data-sticky-action-bar="always" data-variant="block">
      <div
        className="mx-auto flex w-full max-w-[430px] items-center justify-center text-center"
        style={{
          minHeight: 'calc(58px + env(safe-area-inset-bottom))',
          padding: '6px 8px calc(6px + env(safe-area-inset-bottom))',
          background: '#ff8200',
          color: '#2c1d02',
          fontFamily: 'Roboto, system-ui, sans-serif',
          fontWeight: 800,
          fontSize: 18,
          lineHeight: 1.25,
        }}
      >
        {words}
      </div>
    </div>,
    panel ?? document.body,
  );
};
