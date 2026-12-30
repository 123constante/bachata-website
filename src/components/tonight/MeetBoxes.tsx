import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useProfileCompletion } from '@/hooks/useProfileCompletion';
import { buildSignInHref, stashPendingReturnTo } from '@/lib/authRouting';
import { flags } from '@/lib/featureFlags';
import { lazyWithRetry } from '@/lib/lazyWithRetry';
import { PartnerStepOverlay } from './dancerAppSeam';
import JoinBox from './JoinBox';
import PartnerBox from './PartnerBox';
import { clearTonightTap, writeTonightTap } from './tonightTap';
import { useTonightMeet } from './useTonightMeet';

const SeeWhoPanel = lazyWithRetry(() => import('./SeeWhoPanel'));
const SignInPopup = lazyWithRetry(() => import('@/components/auth/SignInPopup'));

type Open = 'list' | 'ask' | 'photo' | 'step' | 'meet' | 'partner' | null;

/** The two boxes at the top of Tonight and everything they open. Its reads never touch the event list. */
const MeetBoxes = ({ citySlug, todayKey }: { citySlug: string; todayKey: string }) => {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [open, setOpen] = useState<Open>(null);
  const profile = useProfileCompletion();

  const showList = useCallback(() => setOpen('list'), []);
  const m = useTonightMeet(citySlug, todayKey, pathname, (why) => signIn(why), showList, open === 'meet' || open === 'partner');
  const { city, meet, userId } = m;
  const rememberJoin = () => city && meet && writeTonightTap({ kind: 'join', cityId: city.id, date: meet.date, userId: null });

  // ?see=who (the Dancers page): See who opens once the boxes have loaded. Read once, then gone from the address.
  const [search, setSearch] = useSearchParams();
  const linked = search.get('see') === 'who';
  const [wanted, setWanted] = useState(linked);
  // Where sign-in comes back to: here, with See who open when that is what they came for.
  const back = useRef(pathname);
  useEffect(() => {
    if (!linked) return;
    setWanted(true);
    const rest = new URLSearchParams(search);
    rest.delete('see');
    setSearch(rest, { replace: true });
  }, [linked, search, setSearch]);
  useEffect(() => {
    if (!wanted || linked || !city || !meet) return;
    setWanted(false);
    void partner('ask', true);
  }, [wanted, linked, city, meet]); // eslint-disable-line react-hooks/exhaustive-deps

  // The sign-in box when it is on, else the sign-in page; both come back here.
  function signIn(why: 'meet' | 'partner', to = pathname) {
    back.current = to;
    if (flags.signinPopup) return setOpen(why);
    if (why === 'meet') rememberJoin();
    else clearTonightTap();
    stashPendingReturnTo(to);
    navigate(buildSignInHref(to, 'signup'));
  }

  const partner = async (next: 'ask' | 'step', fromLink = false) => {
    if (!city || !meet) return;
    if (!userId) return signIn('partner', fromLink ? `${pathname}?see=who` : pathname);
    if (meet.needsPhoto && next === 'ask') return setOpen('photo');
    if (meet.partner.meLooking) return setOpen('list');
    const status = profile.status === 'loading' ? (await profile.refetch()).status : profile.status;
    if (status === 'no_profile') return m.finishProfile({ kind: 'partner', cityId: city.id, date: meet.date, userId });
    setOpen(next);
  };

  return (
    <>
      <div className="duo">
        <JoinBox meet={meet} failed={m.failed} offline={m.offline} busy={m.busy} error={m.error} onJoin={m.join} onLeave={m.leave} onRetry={m.retry} />
        {city && meet && <PartnerBox partner={meet.partner} city={city.name} onSeeWho={() => void partner('ask')} onSayLooking={() => void partner('step')} />}
      </div>
      <Suspense fallback={null}>
        {(open === 'list' || open === 'ask' || open === 'photo') && city && userId && (
          <SeeWhoPanel mode={open} city={city} userId={userId} onLooking={() => setOpen('step')} onClose={() => setOpen(null)} />
        )}
        {open === 'step' && (
          <PartnerStepOverlay
            start="sheet"
            backLabel="Back to Tonight"
            onSaved={(looking) => { void m.refresh(); setOpen(looking ? 'list' : null); }}
            onClose={() => setOpen(null)}
          />
        )}
        {(open === 'meet' || open === 'partner') && (
          <SignInPopup
            door={open}
            returnTo={back.current}
            onRemember={open === 'meet' ? rememberJoin : clearTonightTap}
            onClose={() => { clearTonightTap(); setOpen(null); }}
            onSignedIn={(href) => navigate(href, { replace: true })}
            onSignedInElsewhere={() => setOpen(null)}
          />
        )}
      </Suspense>
    </>
  );
};

export default MeetBoxes;
