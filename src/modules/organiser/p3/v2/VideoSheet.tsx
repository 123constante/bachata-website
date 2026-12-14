import { useRef, useState } from 'react';
import { parseVenueVideoUrl } from '@/lib/parseVenueVideoUrl';
import { uploadToR2, MAX_VIDEO_BYTES } from '@/lib/uploadToR2';
import { V2Sheet } from './V2Sheet';
import { savedLabel, type SheetMode } from './WhereSheet';
import { VID } from './copyVideo';
import './videoSheet.css';

const LIMIT = 10;
const VID_PLACEHOLDER = 'Or paste a YouTube link';
const SOCIAL = /^https?:\/\/([a-z0-9-]+\.)*(instagram\.com|instagr\.am|tiktok\.com)(\/|$)/i;

/** A gallery item is a video when it is a YouTube / Vimeo link or a direct video file. Same rule as FlyerSheet. */
export function isVideoItem(url: string): boolean {
  const v = parseVenueVideoUrl(url);
  if (!v) return false;
  return v.kind !== 'direct' || /\.(mp4|webm|mov|m4v)(\?|$)/i.test(url);
}

/** Why a typed link cannot be added, or null when it can. */
function linkProblem(raw: string): 'social' | 'bad' | null {
  const t = raw.trim();
  if (SOCIAL.test(t)) return 'social';
  if (!/^https?:\/\/\S+$/i.test(t) || !parseVenueVideoUrl(t)) return 'bad';
  return null;
}

/**
 * SH-VID (flag organiserMatchEventPage): the video lives in the gallery list (as today's link field did), so every write is
 * `onGallery(next, label)` with the caller's scope. Flyer and photos are carried through unchanged. Opening and closing an untouched sheet sends nothing.
 */
export function VideoSheet({ gallery, mode, dateWords, onGallery, onClose, onSaved }: {
  gallery: string[]; mode: SheetMode; dateWords: string;
  /** Called after a save went through (added, or removed). The night page closes the sheet and shows its note from here. */
  onSaved?: (what: 'added' | 'removed') => void;
  onGallery: (next: string[], label: string) => void | Promise<unknown>; onClose: () => void;
}) {
  const [link, setLink] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [social, setSocial] = useState(false);
  const closed = useRef(false);
  const fileIn = useRef<HTMLInputElement>(null);
  const idx = gallery.findIndex(isVideoItem);
  const has = idx >= 0;
  const label = savedLabel(mode, dateWords);
  // A replacement keeps the video's place; a new video goes last.
  const withVideo = (u: string) => (has ? gallery.map((g, k) => (k === idx ? u : g)) : [...gallery, u]);
  const noRoom = !has && gallery.length >= LIMIT;
  const scope = mode === 'night' ? VID.night(dateWords) : mode === 'usual' ? VID.every : null;

  const save = async (next: string[], then?: () => void): Promise<boolean> => {
    setBusy(true); setErr(null);
    try { await onGallery(next, label); then?.(); return true; }
    catch (e) { setErr(e instanceof Error && e.message ? e.message : VID.failed); return false; }
    finally { setBusy(false); }
  };
  const close = () => { closed.current = true; onClose(); };

  const addLink = async () => {
    const t = link.trim();
    if (!t) return;
    const p = linkProblem(t);
    setSocial(p === 'social');
    if (p) { setErr(p === 'social' ? null : VID.badLink); return; }
    if (noRoom) { setErr(VID.full); return; }
    await save(withVideo(t), () => { setLink(''); onSaved?.('added'); });
  };
  const upload = async (f: File | undefined) => {
    if (!f) return;
    setSocial(false);
    if (!f.type.startsWith('video/')) { setErr(VID.wrongType); return; }
    if (f.size > MAX_VIDEO_BYTES) { setErr(VID.tooBig((f.size / 1048576).toFixed(1))); return; }
    setErr(null); setBusy(true);
    let url: string;
    try { url = await uploadToR2(f, 'venue-videos'); }
    catch (e) { setBusy(false); const m = e instanceof Error ? e.message : ''; setErr(!m || /photo|jpg|png|webp/i.test(m) ? VID.failed : m); return; }
    setBusy(false);
    if (closed.current) return; // closed while uploading: nothing is saved
    await save(withVideo(url), () => onSaved?.('added'));
  };
  const remove = () => void save(gallery.filter((_, k) => k !== idx), () => onSaved?.('removed'));

  const errP = err && <p className="vs1-bad" role="alert" data-testid="video-error">{err}</p>;
  const scopeP = scope && <p className="vs1-why" data-testid="video-scope">{scope}</p>;
  const picker = (word: string) => (
    <>
      <label className="vs1-main vs1-up" data-testid="video-upload" aria-disabled={busy || noRoom}>{busy ? VID.uploading : word}
        <input ref={fileIn} type="file" accept="video/*" className="vs1-file" disabled={busy || noRoom} data-testid="video-file"
          onChange={(e) => { void upload(e.target.files?.[0]); e.target.value = ''; }} />
      </label>
      {noRoom && <p className="vs1-why" data-testid="video-full">{VID.full}</p>}
    </>
  );

  return (
    <V2Sheet open title={VID.title} onClose={close} closeWord={VID.close} className="vs1">
      {has ? (
        <>
          <div className="vs1-prev" data-testid="video-preview" aria-hidden="true">&#9654;</div>
          {picker(VID.different)}
          {errP}
          <button type="button" className="vs1-quiet" style={{ marginTop: 10 }} data-testid="video-remove" disabled={busy} onClick={remove}>{VID.remove}</button>
          {scopeP}
        </>
      ) : (
        <>
          {picker(VID.upload)}
          <div className="vs1-row">
            <input type="url" className="vs1-in" aria-label={VID.linkLabel} placeholder={VID_PLACEHOLDER} value={link} disabled={busy || noRoom} data-testid="video-link"
              onChange={(e) => { setLink(e.target.value); setErr(null); setSocial(false); }} />
            <button type="button" className="vs1-main" data-testid="video-add" disabled={busy || noRoom || !link.trim()} onClick={() => void addLink()}>{VID.add}</button>
          </div>
          {social && <p className="vs1-bad" data-testid="video-social">{VID.social}</p>}
          {errP}
          <p className="vs1-why">{VID.why}</p>
          {scopeP}
        </>
      )}
    </V2Sheet>
  );
}
