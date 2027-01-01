// Share my page: the person's public page and the one button that sends it. Shows only what it is given.
import type { DetailRow } from '@/lib/areaPaths';
import { Face, Go, Quiet, Skeleton } from '../look/parts';
import { WORDS, type Role } from '../look/words';
import { DJ_NEED, type DjNeed } from './TeacherHome';

export interface SharePageScreenProps {
  role: Role;
  name: string;
  photo?: string;
  /** null = the page details did not load. */
  pageLive: boolean | null;
  /** DJ only: what the page misses first. */
  djNeed: DjNeed;
  /** What a hidden teacher page still misses. */
  hasPhoto: boolean;
  hasCity: boolean;
  /** The public address as shown (no https://). Empty = not known. */
  address: string;
  /** The link could not be copied: say how to do it by hand. */
  copyFailed: boolean;
  onShare: () => void;
  onSeePage: () => void;
  onDetails: () => void;
  /** One row of Edit details, on its own screen. */
  onRow: (row: DetailRow) => void;
  onRetry: () => void;
  /** The page reads are still on their way. */
  loading?: boolean;
}

export function SharePageScreen(p: SharePageScreenProps) {
  if (p.loading) return <div className="th-col th3-body"><Skeleton rows={2} label="Loading your page" /></div>;
  if (p.pageLive === null || (p.pageLive && !p.address)) {
    return (
      <div className="th-col th3-body" data-testid="details-error">
        <h2 className="th3-big th3-left">Your page details did not load.</h2>
        <Go onClick={p.onRetry}>Try again</Go>
      </div>
    );
  }
  // The photo and city rule is the teacher page's only (pageLiveOf).
  const dj = p.djNeed ? DJ_NEED[p.djNeed] : null;
  const miss = dj ? dj.what : p.role === 'dj' || (p.hasPhoto && p.hasCity) ? null : p.hasPhoto ? 'your city' : p.hasCity ? 'a photo' : 'a photo and city';
  const finish = () => (p.djNeed ? p.onRow(p.djNeed) : p.role === 'dj' ? p.onDetails() : p.onRow(p.hasPhoto ? 'city' : 'photo'));
  return (
    <div className="th-col th3-body th3-fill" data-testid="share-page">
      <div className="th3-one">
        <span className="th3-ring" aria-hidden="true"><Face photo={p.photo} name={p.name} className="th3-face" /></span>
        <h2 className="th3-big">{p.name}</h2>
        {p.address ? <p className="th3-line th3-address" data-testid="page-address">{p.address}</p> : null}
      </div>
      {p.pageLive ? null : (
        <p className="th3-err" role="status" data-testid="hidden-line">
          Your page is hidden. {miss ? `Add ${miss} first.` : `Save your ${p.role === 'dj' ? 'DJ' : 'teacher'} details first.`}
        </p>
      )}
      <div className="th3-foot">
        {p.pageLive
          ? <Go onClick={p.onShare} testid="main">Share</Go>
          : <Go onClick={finish} testid="main">{dj ? dj.button : miss === 'your city' ? 'Add my city' : miss ? 'Add my photo' : `Finish your ${WORDS[p.role].pageName}`}</Go>}
        {p.copyFailed ? <p className="th3-line th3-mid" role="alert">Copy did not work. Press and hold the link above to copy it.</p> : null}
        {p.pageLive ? <Quiet center onClick={p.onSeePage} testid="see-page">See my page</Quiet> : null}
      </div>
    </div>
  );
}
