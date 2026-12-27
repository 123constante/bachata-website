// MOCKUP STAND-IN for bento/blocks/DateBlock: with no coming date it says so (checklist done sentence 4)
// instead of "TBA". Every other night is drawn by the real tile. Imports from this folder get the real file.
import type { ComponentProps } from 'react';
import { BentoTile } from '@/modules/event-page/bento/BentoTile';
import { BLOCK_COLORS, BLOCK_TITLES } from '@/modules/event-page/bento/BentoGrid';
import { DateBlock as RealDateBlock } from '@/modules/event-page/bento/blocks/DateBlock';

export * from '@/modules/event-page/bento/blocks/DateBlock';

export const DateBlock = (props: ComponentProps<typeof RealDateBlock>) => (props.occurrence || props.backOn
  ? <RealDateBlock {...props} />
  : (
    <BentoTile title={BLOCK_TITLES.date} color={BLOCK_COLORS.date}>
      <div className="flex flex-1 items-center justify-center text-center text-[11px]" style={{ color: '#a59474' }}>
        No date announced yet
      </div>
    </BentoTile>
  ));
