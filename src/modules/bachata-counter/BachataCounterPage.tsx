/** /bachata-counter: the counter screen, wired to its player. Rendered by app/routes/bachata-counter.tsx. */
import { useEffect, useState, useSyncExternalStore } from 'react';
import { SITE_ORIGIN, type SeoInput } from '@/lib/seo';
import { BachataCounterScreen } from './BachataCounterScreen';
import { CounterPlayer } from './counterPlayer';

export const SEO_INPUT: SeoInput = {
  title: 'Bachata Counter: learn to count bachata | Bachata Calendar',
  description: 'Hear and see the bachata count, 1 to 8, part by part through a real song. Free, no sign-in.',
  canonical: `${SITE_ORIGIN}/bachata-counter`,
};

export default function BachataCounterPage() {
  const [player] = useState(() => new CounterPlayer());
  const view = useSyncExternalStore(player.subscribe, player.getView, player.getView);
  useEffect(() => {
    player.start();
    return player.stop;
  }, [player]);
  return (
    <BachataCounterScreen
      view={view}
      onPlay={player.togglePlay}
      onPrev={player.previous}
      onNext={player.next}
      onLoop={player.toggleLoop}
      onPart={player.jump}
      onSong={player.pickSong}
    />
  );
}
