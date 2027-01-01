// Teacher home and DJ home, "one thing at a time": shows only what it is given.
// Takes the live screen's props, plus the few below, so it can replace areas/shared/screens/TeacherHome.tsx.
import { Camera, MapPin, Music, Plus, Share2, Sparkles } from 'lucide-react';
import { Face, Go, Quiet, Ring, Skeleton, StateCard, Tag, BLOCKED } from '@/modules/areas/shared/look/parts';
import { WORDS, gigWhen } from '@/modules/areas/shared/look/words';
import type { TeacherHomeProps } from '@/modules/areas/shared/screens/TeacherHome';
import { Menu, One, type MenuRow } from './parts';

export type Missing = 'photo' | 'city' | 'styles' | 'music';
export interface OneHomeProps extends TeacherHomeProps {
  /** The one go-live detail to ask for now; null = nothing. */
  missing: Missing | null;
  onMissing: (m: Missing) => void;
  onClasses: () => void;
  onSwitch: () => void;
}

const ASK = {
  photo: { Icon: Camera, big: 'Add a photo of your face', line: 'So students can find you.', go: 'Add my photo' },
  city: { Icon: MapPin, big: 'Add your city', line: 'Then your page goes live.', go: 'Add my city' },
  styles: { Icon: Sparkles, big: 'Add the styles you teach', line: 'So students know what you teach.', go: 'Add my styles' },
  music: { Icon: Music, big: 'Add the music you play', line: 'So organisers can book you.', go: 'Add my music' },
} as const;

export function TeacherHome(p: OneHomeProps) {
  const w = WORDS[p.role];
  const dj = p.role === 'dj';
  const wrap = (body: JSX.Element) => <div data-testid="teacher-home"><div className="th-col th-body">{body}</div></div>;

  if (p.state === 'signedOut') return wrap(<StateCard {...BLOCKED.signedOut} onAction={p.onSignIn} testid="blocked" />);
  if (p.state === 'noProfile') return wrap(<StateCard {...BLOCKED.noProfile} onAction={p.onFinishDancer} testid="blocked" />);
  if (p.state === 'loading') return wrap(<Skeleton rows={4} label={`Loading your ${dj ? 'DJ' : 'Teacher'} details`} />);
  if (p.state === 'error') return wrap(<StateCard title="Your areas did not load" line="Check your connection, then try again." action="Try again" onAction={p.onRetry} testid="error" />);
  if (p.state === 'notAdded' || p.state === 'saidNo') {
    return wrap(<StateCard title={dj ? 'You have no DJ area yet' : 'You have no teacher area yet'} line="Your dancer area stays as it is." action={dj ? 'Add my DJ area' : 'Add my teacher area'} onAction={p.onAdd} testid="not-added" />);
  }

  const next = p.gigs[0];
  const noDetails = p.pageLive === null || p.detailsFailed;
  const noClasses = p.gigsState === 'ready' && p.gigs.length === 0;
  const share = <Go onClick={p.onSeePage} testid="main"><Share2 size={20} aria-hidden="true" />Share my page</Go>;

  let hero: JSX.Element;
  if (noDetails) {
    hero = <><p className="th-big">Your page details did not load.</p><Go onClick={p.onRetry}>Try again</Go></>;
  } else if (p.missing) {
    const m = p.missing;
    const a = ASK[m];
    hero = (
      <>
        <One icon={<a.Icon size={40} />} big={a.big} line={a.line} />
        <Go onClick={() => p.onMissing(m)} testid="main">{a.go}</Go>
        {m === 'photo' || m === 'city' ? <p className="th-sub" style={{ textAlign: 'center' }}>Your page is hidden until you do. {m === 'photo' && p.hiddenWhy === 'both' ? 'After this: your city.' : ''}</p> : null}
      </>
    );
  } else if (p.main === 'finish') {
    hero = (
      <>
        <div><p className="th-big">Your page is hidden.</p><p className="th-sub">Save your {dj ? 'DJ' : 'teacher'} details so {w.people} can find you.</p></div>
        <Go onClick={p.onEdit} testid="main">Finish your page</Go>
        <Quiet center onClick={p.onTell}>{w.tell}</Quiet>
      </>
    );
  } else if (p.gigsState === 'loading') {
    hero = <Skeleton rows={2} label="Loading your line-ups" />;
  } else if (p.gigsState === 'error') {
    hero = <><div className="th-one"><p className="th-when">&ndash;</p><p className="th-sub">Your line-ups did not load.</p></div><Go onClick={p.onRetry}>Try again</Go></>;
  } else if (noClasses) {
    hero = <><One full icon={<Face photo={p.photo} name={p.name} />} big="Send your page to organisers" line="No line-ups yet. When an organiser adds you to a line-up, it shows here." />{share}</>;
  } else if (!p.gigs.some((g) => g.hasPage)) {
    hero = <><p className="th-big">These events have no page to share yet.</p>{share}</>;
  } else {
    hero = (
      <>
        <div className="th-one" data-testid="next">
          <p className="th-label">{dj ? 'Your next event' : 'Your next class'}</p>
          <p className="th-when">{gigWhen(next)}</p>
          <p style={{ fontWeight: 700, fontSize: 17 }}>{next.event}</p>
        </div>
        <Go onClick={p.onTell} testid="main"><Share2 size={20} aria-hidden="true" />{w.tell}</Go>
      </>
    );
  }

  const rows: MenuRow[] = [];
  if (p.pageLive && p.gigs.length > 0) rows.push({ key: 'classes', label: dj ? 'My events' : 'My classes', value: String(p.dates), onClick: p.onClasses });
  if (!(p.pageLive && noClasses)) rows.push({ key: 'share', label: 'Share my page', onClick: p.onSeePage });
  if (!noDetails) rows.push({ key: 'edit', label: 'Edit details', onClick: p.onEdit });
  rows.push({ key: 'switch', label: 'Switch area', onClick: p.onSwitch });

  return wrap(
    <>
      <div className="th-title">
        <h1>{dj ? 'DJ' : 'Teacher'}</h1>
        {noDetails ? <Tag>Not loaded</Tag> : p.pageLive ? <Tag tone="ok">Live</Tag> : <Tag tone="warn">Hidden</Tag>}
      </div>
      {hero}
      {noDetails ? null : (
        <div className="th-meter">
          <Ring filled={p.measure.filled} total={p.measure.total} size={44}><Face photo={p.photo} name={p.name} className="th-face th-face-s" /></Ring>
          <p className="th-sub">{p.measure.line}</p>
        </div>
      )}
      <Menu rows={rows} testid="menu" />
      {noClasses && !noDetails && !p.missing ? (
        <div className="th-soon"><span className="th-soon-ico"><Plus size={20} aria-hidden="true" /></span><span><b>{w.soonTitle}</b>{w.soonLine}</span></div>
      ) : null}
    </>,
  );
}
