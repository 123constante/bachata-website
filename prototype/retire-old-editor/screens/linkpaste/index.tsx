// MOCKUP ONLY. F: "Paste a link" on step 1, the link screen, and the form it fills. Made-up data.
import { useState } from 'react';
import { SiteFrame } from '../../shared/Frame';
import { StartTile } from '../admincourse/views/StartTile';
import { LinkScreen, type LinkStatus } from './views/LinkScreen';
import { NewNightPage } from '@/modules/organiser/p3/new/NewNightPage';
import { blankCreate, buildableKind, withFirstDate, DRAFT_STORE_KEY } from '@/modules/organiser/p3/new/model';
import { keepFlyerHandoff } from '@/modules/organiser/p3/new/useFlyerRead';

const LINK = 'https://www.facebook.com/events/123456789';
const ORG = '00000000-0000-4000-8000-000000000010';
const cases = [
  { id: 'link-start', label: 'Step 1 with Paste a link' },
  { id: 'link-empty', label: 'Empty' },
  { id: 'link-typed', label: 'Link typed' },
  { id: 'link-reading', label: 'Reading' },
  { id: 'link-bad', label: 'Could not read' },
  { id: 'link-notweb', label: 'Not a link' },
  { id: 'link-cap', label: 'Used up this month' },
  { id: 'link-offline', label: 'No signal' },
  { id: 'link-signedout', label: 'Signed out' },
  { id: 'link-filled', label: 'Form filled from the link' },
];

function Link({ id }: { id: string }) {
  const [link, setLink] = useState(id === 'link-empty' ? '' : id === 'link-notweb' ? 'bachata friday' : LINK);
  const status = (['reading', 'bad', 'notweb', 'cap', 'offline', 'signedout'].find((s) => id === `link-${s}`) ?? 'idle') as LinkStatus;
  return (
    <SiteFrame>
      <div className="p3-theme"><LinkScreen link={link} status={status} onLink={setLink} onRead={() => {}} onType={() => {}} onBack={() => {}} onSignIn={() => {}} /></div>
    </SiteFrame>
  );
}

/** The real one-page form, opened the way "Start from a flyer" opens it. */
function Filled() {
  const [kind] = useState(() => {
    const k = buildableKind('one_date')!;
    const blank = blankCreate('one_date');
    const draft = { ...withFirstDate(blank, '2027-01-15'), organiserId: ORG, name: 'Bachata Friday Social' };
    window.sessionStorage.setItem(DRAFT_STORE_KEY, JSON.stringify(draft));
    keepFlyerHandoff({ seriesId: draft.seriesId, file: new File([], 'none.png'), doubtful: ['firstDate'], venueSaid: 'The Crypt, Farringdon', sessionChoices: [], notes: [{ code: 'from_link', text: 'Filled from your link. Check it, and add your price.' }], baseSessions: draft.sessions, initial: draft, filled: ['name', 'firstDate'] });
    return k;
  });
  return (
    <SiteFrame>
      <div className="p3-theme"><NewNightPage kind={kind} organiser={{ id: ORG, name: 'Salsa Nights London' } as never} pageCount={1} /></div>
    </SiteFrame>
  );
}

function render(id: string) {
  if (id === 'link-filled') return <Filled />;
  if (id === 'link-start') {
    return (
      <SiteFrame>
        <main className="p3-theme"><StartTile value={{}} onChange={() => {}} status="idle" left={[]} onFlyer={() => {}} onLink={() => {}}
          onSignIn={() => {}} onNext={() => {}} onBack={() => {}} /></main>
      </SiteFrame>
    );
  }
  return <Link key={id} id={id} />;
}

export default { cases, render, entry: () => '/' };
