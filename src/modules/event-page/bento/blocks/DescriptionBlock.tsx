import { useLayoutEffect, useRef, useState } from 'react';
import { BentoTile } from '@/modules/event-page/bento/BentoTile';
import { BLOCK_COLORS, BLOCK_TITLES } from '@/modules/event-page/bento/BentoGrid';

type DescriptionBlockProps = {
  body: string | null;
};

// Whole lines shown while closed, so the text is never cut through a line.
const CLOSED_LINES = 5;

export const DescriptionBlock = ({ body }: DescriptionBlockProps) => {
  const [open, setOpen] = useState(false);
  const [clipped, setClipped] = useState(false);
  const textRef = useRef<HTMLParagraphElement>(null);
  // The button shows only when the closed text really hides something.
  useLayoutEffect(() => {
    const el = textRef.current;
    if (!el || open) return;
    const check = () => setClipped(el.scrollHeight > el.clientHeight + 1);
    check();
    // The web font loads late: it can push text past the clamp without resizing the box.
    document.fonts?.addEventListener('loadingdone', check);
    const watch = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(check);
    watch?.observe(el);
    return () => {
      document.fonts?.removeEventListener('loadingdone', check);
      watch?.disconnect();
    };
  }, [body, open]);

  if (!body || !body.trim()) return null;

  const trimmed = body.trim();

  return (
    <BentoTile title={BLOCK_TITLES.description} color={BLOCK_COLORS.description}>
      <p
        ref={textRef}
        className="whitespace-pre-wrap break-words text-[13px] leading-[20px]"
        style={{
          fontFamily: '"Fraunces", Georgia, serif',
          fontWeight: 500,
          color: 'hsl(var(--bento-fg))',
          ...(!open
            ? { display: '-webkit-box', WebkitBoxOrient: 'vertical' as const, WebkitLineClamp: CLOSED_LINES, overflow: 'hidden' }
            : {}),
        }}
      >
        {trimmed}
      </p>
      {(clipped || open) && (
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
          className="mt-[12px] flex h-[44px] w-full items-center justify-center rounded-[12px] border border-[#d9a441] bg-transparent text-[14px] font-bold text-[#d9a441]"
        >
          {open ? 'Show less' : 'Read more'}
        </button>
      )}
    </BentoTile>
  );
};
