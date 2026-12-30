// Festival pictures. This file only shows things.
import { PhotoOrderGrid } from '@/modules/organiser/p3/screens/PhotoOrderGrid';
import { StateCard } from '@/modules/organiser/p3/screens/parts';
import type { Photos } from '@/modules/organiser/p3/model/photoOrder';
import './festival.css';

export function FestivalPictures({ photos, readOnly, busy, failed, onRetry, onPhotos, onAdd, onBack }: { photos: Photos; readOnly: boolean; busy: boolean; failed: string | null; onRetry: (() => void) | null; onPhotos: (p: Photos) => void; onAdd: () => void; onBack: () => void }) {
  return (
    <div className="p3-screen fe-stack">
      <button type="button" className="p3-link fe-back" onClick={onBack}>&larr; The festival</button>
      <h2 className="p3-name">Pictures</h2>
      {!photos.cover && !photos.gallery.length
        ? <StateCard title="No pictures yet" testId="fe-pictures-empty"><p>The first picture is the cover dancers see.</p></StateCard>
        : photos.cover && !photos.gallery.length
          // The shared grid never lets a lone cover go and points at a control this screen does not have.
          ? <><div className="p3-photos"><div className="p3-photo"><img src={photos.cover} alt="Cover" loading="lazy" /><span className="p3-photo-badge">Cover</span></div></div>
            {!readOnly && <button type="button" className="p3-link p3-danger-t" disabled={busy} onClick={() => onPhotos({ cover: '', gallery: [] })}>Remove this picture</button>}</>
          : <PhotoOrderGrid photos={photos} off={readOnly || busy} onPhotos={onPhotos} />}
      {busy && <p className="p3-note" role="status">Saving&hellip;</p>}
      {failed && <p className="p3-note p3-danger-t" role="alert">{failed}</p>}
      {failed && onRetry && <button type="button" className="p3-btn p3-btn-line" disabled={busy} onClick={onRetry}>Try again</button>}
      {!readOnly && <button type="button" className="as-go" disabled={busy} onClick={onAdd}>Add pictures</button>}
    </div>
  );
}
