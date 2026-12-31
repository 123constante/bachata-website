// The Tonight page's own markup (src/pages/Tonight.tsx) around the join box, with made-up data passed in.
import '@/components/tonight/tonight.css';
import type { ReactNode } from 'react';
import PartnerBox from '@/components/tonight/PartnerBox';
import type { TonightMeet } from '@/components/tonight/meetApi';
import JoinBox from './JoinBox';

type Props = { dayLabel: string; city: string; meet: TonightMeet; onJoin: () => void; onSeeWho: () => void; onSayLooking: () => void; children?: ReactNode };

const TonightView = ({ dayLabel, city, meet, onJoin, onSeeWho, onSayLooking, children }: Props) => (
  <>
    <div className="tn-ground" aria-hidden="true" />
    <div className="tn">
      <div className="hero">
        <h1>Tonight</h1>
        <p>{dayLabel} &middot; {city}</p>
      </div>
      <div className="wrap">
        <div className="duo">
          <JoinBox meet={meet} failed={false} offline={false} busy={null} error={null} onJoin={onJoin} onRetry={() => {}} />
          <PartnerBox partner={meet.partner} city={city} onSeeWho={onSeeWho} onSayLooking={onSayLooking} />
        </div>
        {children}
        <p className="intro">What&rsquo;s on for bachata dancers in {city} tonight - socials, classes, warm-ups and after-parties happening in the next few hours.</p>
      </div>
    </div>
  </>
);

export default TonightView;
