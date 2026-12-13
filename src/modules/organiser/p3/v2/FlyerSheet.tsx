import { useRef, useState } from 'react';
import { MAX_GALLERY } from '../../events/eventModel';
import { uploadEventPicture } from '../../events/media';
import { FLYER_ACCEPT } from '../../shared/flyerModel';
import { parseVenueVideoUrl } from '@/lib/parseVenueVideoUrl';
import { V2Sheet } from './V2Sheet';
import { PhotoSheet } from './PhotoSheet';
import { savedLabel, type SheetMode } from './WhereSheet';
import { V2 } from './copy';
import { flags } from '@/lib/featureFlags';
import { FLY } from './copyFlyer';
import './flyerSheet.css';

const F = V2.flyerPhotos;

/** A gallery item is a video when it is a YouTube / Vimeo link or a direct video file (a stored picture is not). */
function isVideoUrl(url: string): boolean {
  const v = parseVenueVideoUrl(url);
  if (!v) return false;
  return v.kind !== 'direct' || /\.(mp4|webm|mov|m4v)(\?|$)/i.test(url);
}

/** "4 photos, 1 video": photos first, only the non-zero parts. */
export function countWord(urls: string[]): string {
  const v = urls.filter(isVideoUrl).length;
  const p = urls.length - v;
  return [p ? `${p} ${p === 1 ? 'photo' : 'photos'}` : '', v ? `${v} ${v === 1 ? 'video' : 'videos'}` : ''].filter(Boolean).join(', ');
}

/**
 * SH-FLY (today's look; the flag organiserMatchEventPage swaps in FlyerSheetMatch below): flyer + gallery. Controlled; `onFlyer(url|null)` and `onGallery(next, label)` are the caller's writes
 * (night override today; series defaults in slices 10 / 11, NOT built here). Resolves { ok } like OnSave.
 */
function FlyerSheetToday({ seriesId, flyer, gallery, mode, dateWords, dayName, changed, onFlyer, onGallery, onBackToUsual, onClose }: {
  seriesId: string; flyer: string | null; gallery: string[]; mode: SheetMode; dateWords: string; dayName: string; changed?: boolean;
  onFlyer: (url: string | null, label: string) => void | Promise<unknown>;
  onGallery: (next: string[], label: string) => void | Promise<unknown>;
  onBackToUsual?: () => void | Promise<unknown>; onClose: () => void;
}) {
  const [open, setOpen] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [link, setLink] = useState('');
  const [linkErr, setLinkErr] = useState<string | null>(null);
  const flyerIn = useRef<HTMLInputElement>(null);
  const photosIn = useRef<HTMLInputElement>(null);
  const night = mode === 'night';
  const full = gallery.length >= MAX_GALLERY;
  const label = savedLabel(mode, dateWords);

  const chooseFlyer = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    setBusy(true); setErr(null);
    try { await onFlyer(await uploadEventPicture(seriesId, file), label); } catch (e) { setErr(e instanceof Error ? e.message : String(e)); } finally { setBusy(false); }
  };
  const addPhotos = async (files: FileList | null) => {
    const picked = Array.from(files ?? []).slice(0, Math.max(0, MAX_GALLERY - gallery.length));
    if (!picked.length) return;
    setBusy(true); setErr(null);
    try {
      const urls: string[] = [];
      for (const f of picked) urls.push(await uploadEventPicture(seriesId, f));
      await onGallery([...gallery, ...urls], label);
    } catch (e) { setErr(e instanceof Error ? e.message : String(e)); } finally { setBusy(false); }
  };
  const addVideo = async () => {
    const v = link.trim();
    if (!v) return;
    if (!/^https?:\/\/\S+$/i.test(v)) { setLinkErr(F.badLink); return; }
    setLinkErr(null);
    try { await onGallery([...gallery, v], label); } catch (e) { setErr(e instanceof Error ? e.message : String(e)); return; }
    setLink('');
  };
  const remove = async (i: number) => {
    const video = isVideoUrl(gallery[i]);
    setOpen(null);
    try { await onGallery(gallery.filter((_, k) => k !== i), video ? F.videoRemoved : F.photoRemoved); } catch (e) { setErr(e instanceof Error ? e.message : String(e)); }
  };

  if (open !== null && gallery[open] !== undefined) {
    return <PhotoSheet url={gallery[open]} video={isVideoUrl(gallery[open])} onRemove={() => remove(open)} onBack={() => setOpen(null)} onClose={onClose} />;
  }
  const count = countWord(gallery);
  return (
    <V2Sheet open title={V2.flyerAndPhotos} onClose={onClose}>
      <div className="grp" data-mode={mode}>
        <div className={flyer ? 'flyer f1' : 'flyer none'} data-testid="flyer-preview"
          style={{ borderRadius: 8, aspectRatio: '4 / 3', ...(flyer ? { backgroundImage: `url(${flyer})`, backgroundSize: 'cover', backgroundPosition: 'center' } : {}) }}>
          {!flyer && <span>{V2.noFlyer}</span>}
        </div>
        {!flyer && <p className="hint" data-testid="flyer-required">{F.required}</p>}
        <button type="button" className="btn sec" data-testid="flyer-choose" disabled={busy} onClick={() => flyerIn.current?.click()}>{busy ? F.uploading : F.choose}</button>
        <input ref={flyerIn} type="file" accept={FLYER_ACCEPT} hidden data-testid="flyer-file" onChange={(e) => { void chooseFlyer(e.target.files); e.target.value = ''; }} />

        {night && changed && onBackToUsual && <button type="button" className="btn sec" data-testid="flyer-back" onClick={() => { void onBackToUsual(); onClose(); }}>{F.backToUsual}</button>}
        <div className="lab">{night ? F.labNight : F.lab}{count ? ` · ${count}` : ''}</div>
        <p className="txt">{night ? F.textNight : mode === 'oneOff' ? F.textOneOff : F.textEvery(dayName)}</p>
        {gallery.length ? (
          <>
            <div className="ggrid" data-testid="gallery-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
              {gallery.map((u, i) => {
                const video = isVideoUrl(u);
                return (
                  <button key={`${i}-${u}`} type="button" data-testid="gallery-tile" aria-label={F.tile(video ? F.video : F.photo, i + 1)} onClick={() => setOpen(i)}
                    style={{ aspectRatio: '1', borderRadius: 8, border: 0, padding: 0, color: '#FFFFFF', fontSize: 24, cursor: 'pointer', background: video ? 'linear-gradient(#14161C,#565B69)' : '#E9E9E9' }}>
                    {video ? <span className="gplay" aria-hidden="true">&#9654;</span> : <img src={u} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: 8, display: 'block' }} />}
                  </button>
                );
              })}
            </div>
            <p className="hint">{F.hint}</p>
          </>
        ) : <p className="hint">{F.empty}</p>}
        {full && <p className="hint" data-testid="gallery-full">{F.atLimit}</p>}
        <button type="button" className="btn sec" data-testid="gallery-add" disabled={busy || full} onClick={() => photosIn.current?.click()}>{busy ? F.uploading : F.addPhotos}</button>
        <input ref={photosIn} type="file" accept={FLYER_ACCEPT} multiple hidden data-testid="gallery-file" onChange={(e) => { void addPhotos(e.target.files); e.target.value = ''; }} />
        {err && <p className="hint" role="alert" data-testid="flyer-error" style={{ color: '#B42318' }}>{err}</p>}
        <label className="flab" htmlFor="fl-video">{F.videoField}</label>
        <input id="fl-video" type="url" className="fld" placeholder={F.videoPlaceholder} value={link} disabled={full} onChange={(e) => { setLink(e.target.value); setLinkErr(null); }} />
        {linkErr && <p className="hint" role="alert" style={{ color: '#B42318' }}>{linkErr}</p>}
        <button type="button" className="btn sec" data-testid="video-add" disabled={busy || full} onClick={() => void addVideo()}>{F.addVideo}</button>
      </div>
    </V2Sheet>
  );
}

type FlyerProps = React.ComponentProps<typeof FlyerSheetToday> & {
  /** Flyer AND gallery in ONE save run (the caller sends both steps together). A second run would carry the first run's old version and be refused. */
  onBoth?: (flyer: string | null, gallery: string[], label: string) => void | Promise<unknown>;
};

/** The new look holds 10 pictures (the stored-data limit MAX_GALLERY is left alone). */
const LIMIT = 10;

/** Flag off: today's sheet, untouched. Flag on: the event-page look. */
export function FlyerSheet(props: FlyerProps) {
  return flags.organiserMatchEventPage ? <FlyerSheetMatch {...props} /> : <FlyerSheetToday {...props} />;
}

type View = { k: 'grid' } | { k: 'main' } | { k: 'tile'; i: number } | { k: 'add' };

/** One grid: the flyer is "Main", the gallery follows. Every write is the caller's (onFlyer / onGallery); an untouched sheet sends nothing. */
function FlyerSheetMatch({ seriesId, flyer, gallery, mode, dateWords, changed, onFlyer, onGallery, onBoth, onBackToUsual, onClose }: FlyerProps) {
  const [view, setView] = useState<View>({ k: 'grid' });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [link, setLink] = useState('');
  const photosIn = useRef<HTMLInputElement>(null);
  const label = savedLabel(mode, dateWords);
  const full = gallery.length >= LIMIT;
  // With no flyer yet the first pick becomes it, so one more picture fits.
  const room = Math.max(0, LIMIT - gallery.length + (flyer ? 0 : 1));
  const firstPhoto = gallery.findIndex((u) => !isVideoUrl(u));
  const both = async (f: string | null, g: string[]) => {
    if (onBoth) await onBoth(f, g, label);
    else { await onFlyer(f, label); await onGallery(g, label); }
  };

  const run = async (fn: () => void | Promise<unknown>, then?: View): Promise<boolean> => {
    setBusy(true); setErr(null);
    try { await fn(); if (then) setView(then); return true; } catch (e) { setErr(e instanceof Error ? e.message : String(e)); return false; } finally { setBusy(false); }
  };
  // Photo i becomes Main and the old Main takes its place: one save run. A video never becomes Main.
  const swapIn = (i: number) => async () => {
    if (isVideoUrl(gallery[i])) throw new Error(FLY.videoNotMain);
    const next = gallery.filter((_, k) => k !== i);
    if (flyer) next.splice(i, 0, flyer);
    await both(gallery[i], next);
  };
  const move = (i: number, d: -1 | 1) => run(async () => {
    const next = [...gallery];
    [next[i], next[i + d]] = [next[i + d], next[i]];
    await onGallery(next, label);
  }, { k: 'tile', i: i + d });
  const removeAt = (i: number) => run(() => onGallery(gallery.filter((_, k) => k !== i), isVideoUrl(gallery[i]) ? V2.flyerPhotos.videoRemoved : V2.flyerPhotos.photoRemoved), { k: 'grid' });
  const removeMain = () => run(async () => { if (firstPhoto < 0) throw new Error(FLY.needFlyer); await both(gallery[firstPhoto], gallery.filter((_, k) => k !== firstPhoto)); }, { k: 'grid' });

  const addPhotos = async (files: FileList | null) => {
    const all = Array.from(files ?? []);
    const picked = all.slice(0, room);
    if (!picked.length) { if (all.length) setNote(FLY.added(0, all.length, LIMIT)); return; }
    setNote(null);
    const ok = await run(async () => {
      const urls: string[] = [];
      for (const f of picked) urls.push(await uploadEventPicture(seriesId, f));
      if (!flyer) await both(urls[0], [...gallery, ...urls.slice(1)]);
      else await onGallery([...gallery, ...urls], label);
    }, { k: 'grid' });
    if (ok && all.length > picked.length) setNote(FLY.added(picked.length, all.length - picked.length, LIMIT));
  };
  const addVideo = async () => {
    const v = link.trim();
    if (!v) return;
    if (!/^https?:\/\/\S+$/i.test(v)) { setErr(V2.flyerPhotos.badLink); return; }
    if (!flyer) { setErr(FLY.videoFirst); return; }
    if (await run(() => onGallery([...gallery, v], label), { k: 'grid' })) setLink('');
  };

  const head = (title: string) => ({ open: true as const, title, onClose, closeWord: FLY.close, className: 'fl1' });
  const back = <button type="button" className="fl1-btn" data-testid="fl-back" disabled={busy} onClick={() => { setErr(null); setView({ k: 'grid' }); }}>{FLY.back}</button>;
  const errP = err && <p className="fl1-err" role="alert" data-testid="flyer-error">{err}</p>;
  const prev = (url: string, video: boolean) => (
    <div className={video ? 'fl1-prev vid' : 'fl1-prev'} data-testid="photo-big">{video ? <span aria-hidden="true">&#9654;</span> : <img src={url} alt="" />}</div>
  );
  const moves = (i: number | null) => {
    const last = gallery.length - 1;
    // First gallery photo moves up into Main; a video cannot, and Main can only swap with a photo.
    const earlier = i === null || (i === 0 && isVideoUrl(gallery[0]));
    const later = i === null ? firstPhoto < 0 : i >= last;
    return (
      <div className="fl1-two">
        <button type="button" className="fl1-btn" data-testid="fl-earlier" disabled={busy || earlier} onClick={() => { if (i === null) return; void (i === 0 ? run(swapIn(0), { k: 'grid' }) : move(i, -1)); }}>{FLY.moveEarlier}</button>
        <button type="button" className="fl1-btn" data-testid="fl-later" disabled={busy || later}
          onClick={() => void (i === null ? run(swapIn(firstPhoto), { k: 'grid' }) : move(i, 1))}>{FLY.moveLater}</button>
      </div>
    );
  };

  if (view.k === 'add') {
    return (
      <V2Sheet {...head(FLY.addTitle)}>
        <button type="button" className="fl1-btn dark" data-testid="gallery-add" disabled={busy || full} onClick={() => photosIn.current?.click()}>{busy ? FLY.uploading : FLY.fromPhone}</button>
        <input ref={photosIn} type="file" accept={FLYER_ACCEPT} multiple hidden data-testid="gallery-file" onChange={(e) => { void addPhotos(e.target.files); e.target.value = ''; }} />
        <label className="fl1-lab" htmlFor="fl1-video">{FLY.videoField}
          <input id="fl1-video" type="url" className="fl1-in" placeholder="https://" value={link} disabled={full} onChange={(e) => { setLink(e.target.value); setErr(null); }} />
        </label>
        <button type="button" className="fl1-btn" data-testid="video-add" disabled={busy || full || !link.trim()} onClick={() => void addVideo()}>{FLY.addVideo}</button>
        {errP}
        {back}
      </V2Sheet>
    );
  }
  if (view.k === 'main' && flyer) {
    return (
      <V2Sheet {...head(FLY.mainTitle)}>
        {prev(flyer, false)}
        <p className="fl1-why c">{FLY.mainWhy}</p>
        {moves(null)}
        <button type="button" className="fl1-quiet" data-testid="fl-remove" style={{ marginTop: 10 }} disabled={busy || firstPhoto < 0} onClick={() => void removeMain()}>{FLY.remove}</button>
        {firstPhoto < 0 && <p className="fl1-why c">{FLY.needFlyer}</p>}
        {errP}
        {back}
      </V2Sheet>
    );
  }
  if (view.k === 'tile' && gallery[view.i] !== undefined) {
    const i = view.i;
    const video = isVideoUrl(gallery[i]);
    return (
      <V2Sheet {...head(video ? FLY.videoTitle : FLY.photoTitle)}>
        {prev(gallery[i], video)}
        <button type="button" className="fl1-btn dark" data-testid="fl-make-main" disabled={busy || video} onClick={() => void run(swapIn(i), { k: 'grid' })}>{FLY.makeMain}</button>
        {video && <p className="fl1-why c">{FLY.videoNotMain}</p>}
        {moves(i)}
        <button type="button" className="fl1-quiet" data-testid="photo-remove" style={{ marginTop: 10 }} disabled={busy} onClick={() => void removeAt(i)}>{FLY.remove}</button>
        {errP}
        {back}
      </V2Sheet>
    );
  }

  const empty = !flyer && gallery.length === 0;
  return (
    <V2Sheet {...head(FLY.title)}>
      <p className="fl1-why">{empty ? FLY.start : FLY.tapHint}</p>
      {mode === 'night' && <p className="fl1-why">{FLY.thisNight(dateWords)}</p>}
      {note && <p className="fl1-note" data-testid="fl-note">{note}</p>}
      <div className="fl1-pics" data-testid="gallery-grid" style={{ gridAutoRows: '154.8px' }}>
        {flyer && (
          <button type="button" className="fl1-tile big" data-testid="flyer-preview" aria-label={FLY.mainTile} onClick={() => setView({ k: 'main' })}>
            <img src={flyer} alt="" /><span className="fl1-badge">&#9733; {FLY.main}</span>
          </button>
        )}
        {gallery.map((u, i) => {
          const video = isVideoUrl(u);
          return (
            <button key={`${i}-${u}`} type="button" className={video ? 'fl1-tile vid' : 'fl1-tile'} data-testid="gallery-tile"
              aria-label={FLY.tile(video ? V2.flyerPhotos.video : V2.flyerPhotos.photo, i + 1)} onClick={() => setView({ k: 'tile', i })}>
              {video ? <span aria-hidden="true">&#9654;</span> : <img src={u} alt="" loading="lazy" />}
            </button>
          );
        })}
        <button type="button" className={empty ? 'fl1-addtile big' : 'fl1-addtile'} data-testid="fl-add-tile" disabled={full} onClick={() => setView({ k: 'add' })}>{full ? FLY.full : FLY.add}</button>
      </div>
      {full && <p className="fl1-why c" data-testid="gallery-full">{FLY.fullHint(gallery.length, LIMIT)}</p>}
      {errP}
      {mode === 'night' && changed && onBackToUsual && <button type="button" className="fl1-btn" data-testid="flyer-back" onClick={() => { void onBackToUsual(); onClose(); }}>{V2.flyerPhotos.backToUsual}</button>}
      <button type="button" className="fl1-btn dark" data-testid="fl-done" onClick={onClose}>{FLY.done}</button>
    </V2Sheet>
  );
}
