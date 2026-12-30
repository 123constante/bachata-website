// Give a free night to a friend. These only show things; the data is handed in.
import { useEffect, type ReactNode } from 'react';
import { loadGigPosterFonts } from '@/modules/dancer-app/shell/gigPosterFlag';
import '@/components/raffles/raffleTimeline.css';
import '@/modules/dancer-app/screens/home/raffleNightCards.css';

const Page = ({ title, lead, band, children }: { title: string; lead: string; band?: string; children?: ReactNode }) => {
  useEffect(() => { loadGigPosterFonts(); }, []);
  return (
    <main className="rtl-d rtl-cc">
      <div className="in"><h1>{title}</h1><p className="lead">{lead}</p></div>
      {band && <div role="alert" className="band">{band}</div>}
      {children}
    </main>
  );
};
const Go = (p: { onClick: () => void; children: ReactNode }) => <button type="button" className="go arr" onClick={p.onClick}>{p.children}</button>;

export const KeepMeIn = (p: { kept?: boolean; failed?: boolean; onKeep: () => void; onHome: () => void }) => (p.kept
  ? <Page title="You are back in the draw" lead="We will message you if you win again."><Go onClick={p.onHome}>Go to the home page</Go></Page>
  : <Page title="This free night has gone to someone else" lead="No night was picked in 14 days, so we have paused you from the draw. Want to stay in?" band={p.failed ? 'That did not work. Try again.' : undefined}><Go onClick={p.onKeep}>Keep me in</Go></Page>);
