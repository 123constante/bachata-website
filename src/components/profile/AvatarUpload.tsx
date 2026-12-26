import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { X, Loader2 } from 'lucide-react';
import { uploadToR2 } from '@/lib/uploadToR2';
import { PersonAvatar } from '@/components/account/profiles/PersonAvatar';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { uploadErrorMessage, validateImageFile } from '@/lib/upload-validation';
import { frameFacePhoto, type FrameRefusal } from '@/lib/faceFrame';
import { CoupleTick, FaceExamples, FaceRefusal, FaceRule, frameWords, type FaceTone } from './FacePhotoParts';
import { useFaceRefusal } from './useFaceRefusal';
import { ZoomConfirm } from './ZoomConfirm';

interface AvatarUploadProps {
  value?: string | null;
  onChange: (url: string) => void;
  userId: string;
  /** The person's first name so far: its initial, or a person glyph with none. */
  name?: string | null;
  /** Optional: told true while a check or upload runs, false when it ends. */
  onBusyChange?: (busy: boolean) => void;
  /** Optional: told true only while the zoom step waits for a tap (nothing uploading), false on every way out. */
  onZoomWaitChange?: (waiting: boolean) => void;
  /** Optional: no new photo can be picked (the caller is saving and will leave). */
  disabled?: boolean;
  /** After a "more than one person" refusal, offer "We are a couple act". */
  allowCouple?: boolean;
  /** Opt-in: render one 190px circle that IS the upload (no button, hint, rule or examples). */
  circle?: boolean;
}

/** Dark when the text colour the block inherits is light (its callers do not say). */
function toneOf(el: HTMLElement | null): FaceTone {
  const m = el ? /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(getComputedStyle(el).color) : null;
  if (!m) return 'light';
  const [r, g, b] = [m[1], m[2], m[3]].map(Number);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 128 ? 'dark' : 'light';
}

export const AvatarUpload: React.FC<AvatarUploadProps> = ({ 
  value, 
  onChange, 
  userId,
  name = null,
  onBusyChange,
  onZoomWaitChange,
  disabled = false,
  allowCouple = false,
  circle = false,
}) => {
  const { toast } = useToast();
  const [isUploading, setIsUploading] = useState(false);
  const [isChecking, setIsChecking] = useState(false);
  const [tone, setTone] = useState<FaceTone>('light');
  const rootRef = useRef<HTMLDivElement>(null);
  const busyRef = useRef(false);
  const phaseRef = useRef<'checking' | 'zoom' | 'uploading' | null>(null);
  const mountedRef = useRef(true);
  const busyCbRef = useRef(onBusyChange);
  useLayoutEffect(() => { busyCbRef.current = onBusyChange; });
  const frame = useFaceRefusal<FrameRefusal>();
  const [zoom, setZoom] = useState<{ original: File; blob: Blob; faces: 1 | 2 } | null>(null);
  const [coupleShown, setCoupleShown] = useState(false);
  const [couple, setCouple] = useState(false);
  const refusedRef = useRef<File | null>(null);
  const pickRef = useRef(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useLayoutEffect(() => { setTone(toneOf(rootRef.current)); }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      // A check still running: nothing will follow, so release the caller now. An upload
      // still running releases it itself, after onChange (the caller must not save without the photo).
      // The zoom-confirm step is the same: nothing uploads without a tap.
      if (busyRef.current && phaseRef.current !== 'uploading') busyCbRef.current?.(false);
    };
  }, []);

  /** Ends a check or upload: busy off (an unmounted block releases only after an upload). */
  const settle = () => {
    const wasUploading = phaseRef.current === 'uploading';
    busyRef.current = false;
    phaseRef.current = null;
    if (mountedRef.current) {
      setIsChecking(false);
      setIsUploading(false);
      busyCbRef.current?.(false);
    } else if (wasUploading) {
      busyCbRef.current?.(false);
    }
  };

  /** Uploads after the frame check passed; the photo reaches the caller even if unmounted. */
  const sendPhoto = async (photo: Blob, ext: string) => {
    phaseRef.current = 'uploading';
    setIsChecking(false);
    setIsUploading(true);
    const publicUrl = await uploadToR2(photo, 'avatars', `${userId}-${Math.random()}.${ext}`);
    onChange(publicUrl);
    if (!mountedRef.current) return;
    refusedRef.current = null;
    setZoom(null);
  };

  // Frame the photo BEFORE the upload; ok goes up as picked, zoom waits for
  // "Use this photo", refused never uploads. Busy holds from the pick through the zoom step.
  const checkFrame = async (file: File | null, faces: 1 | 2, recheck = false) => {
    if (busyRef.current) return;
    const mine = ++pickRef.current;
    const live = () => mountedRef.current && pickRef.current === mine;
    busyRef.current = true;
    phaseRef.current = 'checking';
    frame.clear();
    refusedRef.current = null; // the tick must never re-check an older photo (re-set below if refused)
    setIsChecking(true);
    busyCbRef.current?.(true);
    try {
      if (!file) throw new Error('You must select an image to upload.');
      const check = validateImageFile(file);
      if (check.ok === false) throw new Error(check.message);
      const r = await frameFacePhoto(file, { faces });
      if (!live()) return;
      if (r.kind === 'refused') {
        refusedRef.current = file;
        frame.refuse(r.reason, file, !recheck); // a tick re-check is the same photo: not counted again
        if (allowCouple && r.reason === 'many') setCoupleShown(true);
        return;
      }
      refusedRef.current = null;
      if (r.kind === 'zoom') {
        phaseRef.current = 'zoom';
        setIsChecking(false);
        setZoom({ original: file, blob: r.blob, faces });
        return;
      }
      await sendPhoto(file, file.name.split('.').pop() ?? 'jpg');
    } catch (error: unknown) {
      if (!live()) return;
      toast({ title: "Upload failed", description: uploadErrorMessage(error), variant: "destructive" });
    } finally {
      if (phaseRef.current !== 'zoom') settle();
    }
  };

  const handleFramePick = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    event.target.value = ''; // picking the same file again re-checks it
    void checkFrame(file, couple ? 2 : 1);
  };

  const sendZoomed = async () => {
    if (!zoom || phaseRef.current !== 'zoom') return;
    const mine = pickRef.current;
    try {
      await sendPhoto(zoom.blob, 'jpg');
    } catch (error: unknown) {
      if (!mountedRef.current || pickRef.current !== mine) return settle();
      // Stay on the zoom step (still busy) so "Use this photo" can be tried again.
      phaseRef.current = 'zoom';
      setIsUploading(false);
      toast({ title: "Upload failed", description: uploadErrorMessage(error), variant: "destructive" });
      return;
    }
    settle();
  };

  const chooseAnother = () => {
    if (phaseRef.current !== 'zoom') return;
    flushSync(() => setZoom(null)); // the picker input is back in the DOM before the click
    settle();
    inputRef.current?.click();
  };

  const tickCouple = (checked: boolean) => {
    setCouple(checked);
    if (refusedRef.current) void checkFrame(refusedRef.current, checked ? 2 : 1, true);
  };

  const handleRemove = () => {
    frame.clear();
    refusedRef.current = null; // the tick must never re-check a photo no longer shown
    onChange('');
  };

  const busy = isUploading || isChecking;
  // Zoom shown and nothing uploading: the person is deciding, not waiting on us.
  const zoomWaiting = !!zoom && !isUploading;
  const zoomCbRef = useRef(onZoomWaitChange);
  useLayoutEffect(() => { zoomCbRef.current = onZoomWaitChange; });
  useEffect(() => { zoomCbRef.current?.(zoomWaiting); }, [zoomWaiting]);
  useEffect(() => () => { zoomCbRef.current?.(false); }, []);
  const locked = busy || disabled;
  // Spec cases 12/14: plain no-photo disc, 26px red Remove, full-opacity weight-400 button.
  // Specs 11/19/21/22: a see-through grey disc on the page.
  const DISC = 'rgba(136, 136, 136, 0.267)';

  const row = (
    <div className="flex items-center" style={{ gap: 18 }}>
      <div className="relative group">
        {!value ? (
          <div
            data-testid={isChecking ? 'avatar-upload-checking' : 'avatar-upload-empty'}
            style={{ width: 88, height: 88, borderRadius: '50%', background: DISC }}
          />
        ) : (
          /* The ONE PersonAvatar draws the saved photo. */
          <PersonAvatar
            photoUrl={value}
            name={name}
            size={88}
            loading="eager"
            imgTestId="avatar-upload-photo"
          />
        )}
        
        {value && (
          <button
            type="button"
            onClick={handleRemove}
            disabled={busy}
            aria-label="Remove photo"
            className="absolute flex items-center justify-center rounded-full text-white"
            style={{ top: -6, right: -6, width: 26, height: 26, padding: 0, background: 'rgb(192, 54, 44)' }}
          >
            <X className="w-3 h-3" style={{ width: 14, height: 14 }} />
          </button>
        )}
      </div>

      <div className="flex-1">
        <div className="flex items-center gap-3" aria-live="polite">
          <Button 
            type="button" 
            variant="outline" 
            disabled={locked}
            className="relative min-h-[44px] overflow-hidden"
            style={{
              height: 48, padding: '0 16px', fontSize: 15, lineHeight: '21px', fontWeight: 400, borderRadius: 8, opacity: 1,
              // specs 11-22: see-through with a #777 border, not the host theme's outline box
              background: 'transparent', border: '1px solid #777777', color: tone === 'dark' ? '#f5f5f5' : '#17141a',
            }}
          >
            {isChecking ? (
              <>Checking your photo&hellip;</>
            ) : isUploading ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Uploading...
              </>
            ) : (
              <>
                Upload Photo
              </>
            )}
            <input 
              type="file" 
              className="absolute inset-0 opacity-0 cursor-pointer" 
              accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
              ref={inputRef}
              onChange={handleFramePick}
              disabled={locked}
            />
          </Button>
        </div>
        <p className="text-[10px] text-muted-foreground" style={{ fontSize: 11, lineHeight: '15.4px', margin: '6px 0 0' }}>
          Recommended: Square JPG or PNG.
        </p>
      </div>
    </div>
  );

  if (circle) {
    const status = isChecking ? <>Checking your photo&hellip;</> : isUploading ? <>Uploading...</> : null;
    return (
      <div ref={rootRef} data-testid="face-photo-block" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}>
        {zoom ? (
          <ZoomConfirm
            original={zoom.original}
            zoomed={zoom.blob}
            faces={zoom.faces}
            tone={tone}
            busy={isUploading || disabled}
            onUse={() => void sendZoomed()}
            onChooseAnother={chooseAnother}
          />
        ) : (
          <div style={{ position: 'relative', width: 190, height: 190, margin: '18px auto', flex: 'none' }} aria-live="polite">
            <div
              className="face"
              data-testid={value ? 'avatar-upload-photo' : isChecking ? 'avatar-upload-checking' : 'avatar-upload-empty'}
              style={{ position: 'relative', width: 190, height: 190, margin: 0, borderRadius: '50%', overflow: 'hidden', border: value ? '2px solid #151311' : '2px dashed #151311', display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center', fontSize: 17, fontWeight: 700 }}
            >
              {value && <PersonAvatar photoUrl={value} name={null} size={186} loading="eager" />}
              {(status || !value) && (
                <span style={value ? { position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(255,255,255,0.8)' } : undefined}>
                  {status ?? 'Tap to add'}
                </span>
              )}
              <input
                type="file"
                aria-label={value ? 'Change your photo' : 'Add your photo'}
                style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', opacity: 0, cursor: 'pointer' }}
                accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
                ref={inputRef}
                onChange={handleFramePick}
                disabled={locked}
              />
            </div>
            {value && (
              <button
                type="button"
                onClick={handleRemove}
                disabled={busy}
                aria-label="Remove photo"
                className="absolute flex items-center justify-center rounded-full text-white"
                style={{ top: 4, right: 4, width: 44, height: 44, padding: 0, background: 'rgb(192, 54, 44)', zIndex: 1 }}
              >
                <X style={{ width: 18, height: 18 }} />
              </button>
            )}
          </div>
        )}
        {!zoom && frame.refusal && (
          <FaceRefusal verdict="none" words={frameWords(frame.refusal.verdict, false)} photoUrl={frame.refusal.url} canZoom={false} tone={tone} showHelp={frame.refusals >= 2} />
        )}
        {!zoom && coupleShown && <CoupleTick checked={couple} onChange={tickCouple} disabled={locked} tone={tone} />}
      </div>
    );
  }

  return (
    <div ref={rootRef} data-testid="face-photo-block" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {zoom ? (
        <ZoomConfirm
          original={zoom.original}
          zoomed={zoom.blob}
          faces={zoom.faces}
          tone={tone}
          busy={isUploading || disabled}
          onUse={() => void sendZoomed()}
          onChooseAnother={chooseAnother}
        />
      ) : (
        <>
          <FaceRule />
          {/* No saved photo only (specs 11/19/21/22 show them, 12/14 do not); back after Remove. */}
          {!value && <FaceExamples />}
          {row}
          {frame.refusal && (
            <FaceRefusal
              verdict="none" /* unused: words given */
              words={frameWords(frame.refusal.verdict, false)}
              photoUrl={frame.refusal.url}
              canZoom={false}
              tone={tone}
              showHelp={frame.refusals >= 2}
            />
          )}
          {coupleShown && <CoupleTick checked={couple} onChange={tickCouple} disabled={locked} tone={tone} />}
        </>
      )}
    </div>
  );
};
