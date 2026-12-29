import { useState } from 'react';
import { BentoTile } from '@/modules/event-page/bento/BentoTile';
import { BLOCK_COLORS, BLOCK_TITLES } from '@/modules/event-page/bento/BentoGrid';

type DescriptionBlockProps = {
  body: string | null;
};

// Min length before the Read more button appears.
const TRUNCATE_AT = 240;
// Whole lines shown while closed, so the text is never cut through a line.
const CLOSED_LINES = 5;

export const DescriptionBlock = ({ body }: DescriptionBlockProps) => {
  const [open, setOpen] = useState(false);

  if (!body || !body.trim()) return null;

  const trimmed = body.trim();
  const long = trimmed.length > TRUNCATE_AT;

  return (
    <BentoTile title={BLOCK_TITLES.description} color={BLOCK_COLORS.description}>
      <p
        className="whitespace-pre-wrap break-words text-[13px] leading-[20px]"
        style={{
          fontFamily: '"Fraunces", Georgia, serif',
          fontWeight: 500,
          color: 'hsl(var(--bento-fg))',
          ...(long && !open
            ? { display: '-webkit-box', WebkitBoxOrient: 'vertical' as const, WebkitLineClamp: CLOSED_LINES, overflow: 'hidden' }
            : {}),
        }}
      >
        {trimmed}
      </p>
      {long && (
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
