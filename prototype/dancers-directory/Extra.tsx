// Drawing only: other screens this change touches. Dancer page parts are the app's real ones.
import * as Dialog from '@radix-ui/react-dialog';
import { DancerCards } from '@/modules/person-page/restore/DancerCards';
import { Header } from '@/modules/person-page/restore/Header';
import { TopRow } from '@/modules/person-page/restore/TopRow';
import { rt } from '@/modules/person-page/restore/tokens';
import type { DancerPublicViewModel } from '@/modules/profile/dancerPublicProfile';
import '@/components/tonight/tonight.css';

export type ExtraCase = 'page-today' | 'page-after' | 'row-can' | 'row-photo' | 'who-photo';

const view = (looking: boolean) => ({
  yearsDancing: '2', partnerRole: 'Follower', favoriteStyles: ['Bachata Sensual', 'Dominican Bachata'],
  lookingForPartner: looking, partnerSearchRole: 'Leader', partnerPracticeGoals: ['Social dancing', 'Practice'],
  partnerDetailsText: 'Weekday evenings suit me.', partnerSearchLevel: [], favoriteSongs: [], achievementLines: [],
  nationality: 'british', connectLinks: {},
}) as unknown as DancerPublicViewModel;

const page = { minHeight: '60vh', background: '#0B1426', color: rt.ink, fontFamily: rt.fonts.body, fontSize: 13 } as const;
const column = { maxWidth: 480, margin: '0 auto', padding: '0 12px 24px', display: 'flex', flexDirection: 'column', gap: 14 } as const;

export function Extra({ which }: { which: ExtraCase }) {
  if (which === 'who-photo') {
    return (
      <Dialog.Root open>
        <Dialog.Portal>
          <Dialog.Overlay className="tn-shade" />
          <Dialog.Content className="tn tn-sheet" aria-describedby={undefined}>
            <div className="grab" />
            <Dialog.Close className="x" aria-label="Close">&times;</Dialog.Close>
            <Dialog.Title>Add your photo to see who</Dialog.Title>
            <p>You see who is looking once they can see you too, and that needs a photo.</p>
            <button type="button" className="pri">Add my photo</button>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    );
  }
  if (which === 'row-can' || which === 'row-photo') {
    return (
      <div style={page}>
        <div style={{ ...column, paddingTop: 16 }}>
          <div style={{ fontSize: 13, fontWeight: 700 }}>Dance partner</div>
          <div style={{ marginTop: -8, minHeight: 44, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, padding: '8px 12px', borderRadius: 10, border: '1px solid rgba(255,255,255,0.18)', fontSize: 15 }}>
            <span>Looking for a leader for social dancing</span><span aria-hidden>&rsaquo;</span>
          </div>
          <p style={{ margin: '-8px 0 0', color: rt.mute }}>
            {which === 'row-can' ? 'Dancers looking for a partner can see you.' : 'Add your photo so dancers looking for a partner can see you.'}
          </p>
        </div>
      </div>
    );
  }
  return (
    <div style={page}>
      <div style={column}>
        <TopRow backHref="/dancers" shareUrl="https://bachatacalendar.co.uk/dancers/sam" shareTitle="Sam" />
        <Header name="Sam" photo={null} nationality="british" city="London" />
        <DancerCards view={view(which === 'page-today')} extras={null} />
      </div>
    </div>
  );
}
