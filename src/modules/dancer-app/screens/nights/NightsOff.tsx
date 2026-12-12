import { Suspense } from 'react';
import { EmptyState } from '@/modules/organiser/ui';
import { MoonArt } from '../art';
import { ScreenTitle } from '../blocks';
import { FIND_A_NIGHT } from '../../copy/sharedCopy';
import { NIGHTS_OFF_LINE } from './nightsDates';
import { PARTY_CHAT_ENABLED } from './partyChatFlag';
import { PartyChatCard } from './partyChatCardLazy';
import { PartyWeekPicker } from './partyWeekPickerLazy';
import { NIGHTS_POSTER_CARD_ENABLED, PARTY_WEEK_ENABLED } from './partyWeekApi';
import { DANCER_RATE_ENABLED } from './heldRatings';
import { RateList } from './rateListLazy';

/**
 * The Nights screen while the going switch is off: nothing about going renders, no
 * going RPC runs, and none of the going module is loaded (NightsScreen.tsx). Only the
 * way to find a night (the home link top left, D130), plus the flagged party card.
 */
export const NightsOff = () => (
  <div data-testid="dancer-screen-nights" className="nights-poster-off grid gap-[12px]">
    {!NIGHTS_POSTER_CARD_ENABLED() && <ScreenTitle className="nights-poster-ptitle">Nights</ScreenTitle>}
    {PARTY_WEEK_ENABLED() ? (
      <Suspense fallback={null}>
        <PartyWeekPicker where="nights" />
      </Suspense>
    ) : PARTY_CHAT_ENABLED() && (
      <Suspense fallback={null}>
        <PartyChatCard />
      </Suspense>
    )}
    {DANCER_RATE_ENABLED() ? (
      <Suspense fallback={null}>
        <RateList hasPast={false} onSeePast={() => {}} />
      </Suspense>
    ) : (
      <EmptyState
        testId="nights-empty"
        icon={<MoonArt />}
        title={NIGHTS_OFF_LINE}
        body={<span className="block">{FIND_A_NIGHT}</span>}
      />
    )}
  </div>
);
