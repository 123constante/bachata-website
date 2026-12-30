import * as Dialog from '@radix-ui/react-dialog';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { ListSkeleton, RetryNotice } from '@/modules/home-map/cards/cards';
import { photoScreenHref } from '@/lib/authRouting';
import { emitProfileView } from '@/lib/profileViewEmit';
import { dropPhoneBack, usePhoneBack } from './dancerAppSeam';
import { fetchSeekers, lookingCount, seekerLine, type MeetCity, type Seeker } from './meetApi';
import { AnonFace } from './PartnerBox';

/** Tonight with See who open: read once by MeetBoxes. */
const SEE_WHO_HREF = '/tonight?see=who';

type Props = { mode: 'list' | 'ask' | 'photo'; city: MeetCity; userId: string; onLooking: () => void; onClose: () => void };

const Row = ({ s }: { s: Seeker }) => {
  const inner = (
    <>
      <span className="pic">{s.avatar ? <img src={s.avatar} alt="" width={44} height={44} loading="lazy" /> : <AnonFace />}</span>
      <span className="tx"><b>{s.me ? 'You' : s.name}</b><span>{seekerLine(s)}</span></span>
    </>
  );
  if (s.me) return <li className="row">{inner}</li>;
  return (
    <li>
      {/* replace: the panel's own history entry becomes the profile, so Back lands on Tonight. */}
      <Link replace className="row" to={`/dancers/${s.id}`} data-testid="seeker-row" onClick={() => emitProfileView({ personId: s.id, profileType: 'dancer', context: 'tonight:partner' })}>
        {inner}<span className="ch" aria-hidden="true">&rsaquo;</span>
      </Link>
    </li>
  );
};

/** "See who" on Tonight: the list, the ask when this dancer is not looking, or the photo they need first. Back, the cross, the shade and Escape close it. */
const SeeWhoPanel = ({ mode, city, userId, onLooking, onClose }: Props) => {
  const close = () => dropPhoneBack(onClose);
  usePhoneBack(true, close);
  const q = useQuery({ queryKey: ['tonight-seekers', city.id, userId], queryFn: () => fetchSeekers(city.id), enabled: mode === 'list', staleTime: 0 });
  // null = the server says this dancer is not looking (changed on another device).
  const ask = mode === 'ask' || q.data === null;
  const photo = mode === 'photo' || q.data === 'photo';
  const rows = Array.isArray(q.data) ? q.data : [];
  const navigate = useNavigate();
  return (
    <Dialog.Root open onOpenChange={(o) => !o && close()}>
      <Dialog.Portal>
        <Dialog.Overlay className="tn-shade" />
        <Dialog.Content className="tn tn-sheet" aria-describedby={undefined} data-testid="see-who-panel">
          <div className="grab" />
          <Dialog.Close className="x" aria-label="Close">&times;</Dialog.Close>
          {photo ? (
            <>
              <Dialog.Title>Add your photo to see who</Dialog.Title>
              <p>You see who is looking once they can see you too, and that needs a photo.</p>
              {/* replace: as a dancer's row, so Back from the photo screen lands on Tonight. */}
              <button type="button" className="pri" onClick={() => navigate(photoScreenHref(SEE_WHO_HREF, '/tonight'), { replace: true })} data-testid="add-my-photo">Add my photo</button>
            </>
          ) : ask ? (
            <>
              <Dialog.Title>Looking for a partner too?</Dialog.Title>
              <p>You see who is looking once you say you are looking too. They will then see you.</p>
              <button type="button" className="pri" onClick={onLooking} data-testid="im-looking">I&rsquo;m looking for a partner</button>
              <button type="button" className="sec" onClick={close}>Not now</button>
            </>
          ) : q.data ? (
            <>
              <Dialog.Title>{lookingCount(rows.length, city.name)}</Dialog.Title>
              <p>{rows.length === 0 ? 'Nobody to show yet. You are saved as looking.' : rows.length === 1 && rows[0].me ? 'You are the only one so far.' : 'Tap a dancer to see more.'}</p>
              <ul>{rows.map((s) => <Row key={s.id} s={s} />)}</ul>
            </>
          ) : (
            <>
              <Dialog.Title>Find a Dance Partner</Dialog.Title>
              {q.isError || q.fetchStatus === 'paused' ? (
                <RetryNotice message={q.fetchStatus === 'paused' ? 'No signal' : 'We couldn\u2019t load the dancers just now.'} onRetry={() => void q.refetch()} />
              ) : <div role="status" aria-label="Loading dancers"><ListSkeleton rows={4} /></div>}
            </>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
};

export default SeeWhoPanel;
