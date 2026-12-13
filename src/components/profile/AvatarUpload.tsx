import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Upload, X, Loader2 } from 'lucide-react';
import { uploadToR2 } from '@/lib/uploadToR2';
import { PersonAvatar } from '@/components/account/profiles/PersonAvatar';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { uploadErrorMessage, validateImageFile } from '@/lib/upload-validation';
import { flags } from '@/lib/featureFlags';
import { checkFacePhoto } from '@/lib/facePhoto';
import { FaceExamples, FaceRefusal, FaceRule, type FaceRefusalVerdict, type FaceTone } from './FacePhotoParts';

interface AvatarUploadProps {
  value?: string | null;
  onChange: (url: string) => void;
  userId: string;
  /** The person's first name so far: its initial, or a person glyph with none. */
  name?: string | null;
  /** Optional: told true while a check or upload runs, false when it ends. */
  onBusyChange?: (busy: boolean) => void;
  /** Optional: no new photo can be picked (the caller is saving and will leave). */
  disabled?: boolean;
}

type Refusal = { verdict: FaceRefusalVerdict; url: string | null };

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
  disabled = false
}) => {
  const { toast } = useToast();
  const [isUploading, setIsUploading] = useState(false);
  const face = flags.facePhoto;
  const [isChecking, setIsChecking] = useState(false);
  const [refusal, setRefusal] = useState<Refusal | null>(null);
  const [refusals, setRefusals] = useState(0);
  const [accepted, setAccepted] = useState(false);
  const [tone, setTone] = useState<FaceTone>('light');
  const rootRef = useRef<HTMLDivElement>(null);
  const busyRef = useRef(false);
  const phaseRef = useRef<'checking' | 'uploading' | null>(null);
  const mountedRef = useRef(true);
  const refusedUrlRef = useRef<string | null>(null);
  const busyCbRef = useRef(onBusyChange);
  busyCbRef.current = onBusyChange;

  useLayoutEffect(() => { if (face) setTone(toneOf(rootRef.current)); }, [face]);

  const showRefusal = (next: Refusal | null) => {
    if (refusedUrlRef.current) URL.revokeObjectURL(refusedUrlRef.current);
    refusedUrlRef.current = next?.url ?? null;
    setRefusal(next);
  };

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (refusedUrlRef.current) URL.revokeObjectURL(refusedUrlRef.current);
      refusedUrlRef.current = null;
      // A check still running: nothing will follow, so release the caller now. An upload
      // still running releases it itself, after onChange (the caller must not save without the photo).
      if (busyRef.current && phaseRef.current === 'checking') busyCbRef.current?.(false);
    };
  }, []);

  const handleUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    try {
      setIsUploading(true);
      onBusyChange?.(true);
      
      if (!event.target.files || event.target.files.length === 0) {
        throw new Error('You must select an image to upload.');
      }

      const file = event.target.files[0];
      const check = validateImageFile(file);
      if (check.ok === false) throw new Error(check.message);

      const fileExt = file.name.split('.').pop();
      const fileName = `${userId}-${Math.random()}.${fileExt}`;
      const filePath = `${fileName}`;

      const publicUrl = await uploadToR2(file, 'avatars', filePath);

      onChange(publicUrl);
      
      toast({
        title: "Photo uploaded!",
        description: "Looking good.",
      });

    } catch (error: unknown) {
      toast({
        title: "Upload failed",
        description: uploadErrorMessage(error),
        variant: "destructive",
      });
    } finally {
      setIsUploading(false);
      onBusyChange?.(false);
    }
  };

  // flags.facePhoto: the one-face check runs BEFORE the upload; a refused photo is never uploaded.
  const handleFaceUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    event.target.value = ''; // picking the same file again re-checks it
    if (busyRef.current) return;
    busyRef.current = true;
    phaseRef.current = 'checking';
    showRefusal(null);
    setIsChecking(true);
    onBusyChange?.(true);
    try {
      if (!file) throw new Error('You must select an image to upload.');
      const check = validateImageFile(file);
      if (check.ok === false) throw new Error(check.message);

      const verdict = await checkFacePhoto(file);
      if (!mountedRef.current) return;
      if (verdict !== 'ok' && verdict !== 'unchecked') {
        showRefusal({ verdict, url: URL.createObjectURL(file) });
        setRefusals((n) => n + 1);
        return;
      }

      phaseRef.current = 'uploading';
      setIsChecking(false);
      setIsUploading(true);
      const fileExt = file.name.split('.').pop();
      const publicUrl = await uploadToR2(file, 'avatars', `${userId}-${Math.random()}.${fileExt}`);
      // The check passed: the photo reaches the caller even if this block unmounted (as flag off).
      onChange(publicUrl);
      if (!mountedRef.current) return;
      setAccepted(true);
      toast({ title: "Photo uploaded!", description: "Looking good." });
    } catch (error: unknown) {
      if (!mountedRef.current) return;
      toast({ title: "Upload failed", description: uploadErrorMessage(error), variant: "destructive" });
    } finally {
      const wasUploading = phaseRef.current === 'uploading';
      busyRef.current = false;
      phaseRef.current = null;
      if (mountedRef.current) {
        setIsChecking(false);
        setIsUploading(false);
        busyCbRef.current?.(false);
      } else if (wasUploading) {
        busyCbRef.current?.(false); // unmounted mid-upload: released only now, after onChange
      }
    }
  };

  const handleRemove = () => {
    if (face) showRefusal(null);
    onChange('');
  };

  const busy = isUploading || isChecking;
  const locked = busy || disabled;
  // Spec cases 12/14: plain no-photo disc, 26px red Remove, full-opacity weight-400 button.
  const DISC = 'rgb(33, 33, 33)';

  const row = (
    <div className={face ? 'flex items-center' : 'flex items-center gap-6'} style={face ? { gap: 18 } : undefined}>
      <div className="relative group">
        {face && !value ? (
          <div
            data-testid={isChecking ? 'avatar-upload-checking' : 'avatar-upload-empty'}
            style={{ width: 88, height: 88, borderRadius: '50%', background: DISC }}
          />
        ) : (
          /* The ONE PersonAvatar: its no-photo disc is the site's muted tone, never a see-through blank. */
          <PersonAvatar
            photoUrl={value || null}
            name={name}
            size={88}
            loading="eager"
            imgTestId="avatar-upload-photo"
            placeholderTestId="avatar-upload-empty"
          />
        )}
        
        {value && (
          <button
            type="button"
            onClick={handleRemove}
            disabled={face && busy}
            aria-label="Remove photo"
            className={face
              ? 'absolute flex items-center justify-center rounded-full text-white'
              : 'absolute -top-2 -right-2 p-1.5 bg-destructive text-destructive-foreground rounded-full hover:bg-destructive/90 transition-colors'}
            style={face ? { top: -6, right: -6, width: 26, height: 26, padding: 0, background: 'rgb(192, 54, 44)' } : undefined}
          >
            <X className="w-3 h-3" style={face ? { width: 14, height: 14 } : undefined} />
          </button>
        )}
      </div>

      <div className={face ? 'flex-1' : 'flex-1 space-y-2'}>
        <div className="flex items-center gap-3" aria-live={face ? 'polite' : undefined}>
          <Button 
            type="button" 
            variant="outline" 
            disabled={locked}
            className="relative min-h-[44px] overflow-hidden"
            style={face ? { height: 44, padding: '0 16px', fontSize: 15, lineHeight: '21px', fontWeight: 400, borderRadius: 8, opacity: 1 } : undefined}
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
                {!face && <Upload className="w-4 h-4 mr-2" />}
                Upload Photo
              </>
            )}
            <input 
              type="file" 
              className="absolute inset-0 opacity-0 cursor-pointer" 
              accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
              onChange={face ? handleFaceUpload : handleUpload}
              disabled={locked}
            />
          </Button>
        </div>
        <p className="text-[10px] text-muted-foreground" style={face ? { fontSize: 11, lineHeight: '15.4px', margin: 0 } : undefined}>
          Recommended: Square JPG or PNG, max 2MB.
        </p>
      </div>
    </div>
  );

  if (!face) return row;

  return (
    <div ref={rootRef} data-testid="face-photo-block" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <FaceRule />
      {!accepted && <FaceExamples />}
      {row}
      {refusal && (
        <FaceRefusal verdict={refusal.verdict} photoUrl={refusal.url} canZoom={false} tone={tone} showHelp={refusals >= 2} />
      )}
    </div>
  );
};
