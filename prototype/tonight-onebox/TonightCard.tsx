// The meet-up question inside Tonight's dark box. Show-only: reads and saves live in the caller.
import type { ComponentProps } from 'react';
import MeetCard from '@/modules/dancer-app/screens/meetup/MeetCard';
import WhichParty from '@/modules/dancer-app/screens/meetup/WhichParty';
import './tonightCard.css';

type Props = {
  status: 'loading' | 'failed' | 'ready';
  onRetry: () => void;
  /** "Which party?", while that is being asked. */
  which: ComponentProps<typeof WhichParty> | null;
  card: ComponentProps<typeof MeetCard>;
};

const TonightCard = ({ status, onRetry, which, card }: Props) => (
  <div className="tnq" data-testid="meet-my-picks">
    {status === 'loading' ? (
      <div className="card" role="status" aria-label="Loading" data-testid="meet-loading"><div className="wait"><i /><i /><i /></div></div>
    ) : status === 'failed' ? (
      <div className="card" data-testid="meet-stand-in">
        <p className="lockd" role="status">We couldn&rsquo;t load this. Check your connection.</p>
        <button type="button" className="skip" data-testid="meet-retry" onClick={onRetry}>Try again</button>
      </div>
    ) : which ? <WhichParty {...which} /> : <MeetCard {...card} />}
  </div>
);

export default TonightCard;
