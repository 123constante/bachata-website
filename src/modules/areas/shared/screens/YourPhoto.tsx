// The one "Your photo" block, for teachers and DJs: Edit details and the profile check show the same words and the same
// uploader. The face check, its messages and the "We are a couple act" tick are the shared uploader's own.
import { AvatarUpload } from '@/components/profile/AvatarUpload';

export const PHOTO_TITLE = 'Your photo';
export const PHOTO_LINE = 'Everyone can see your name, city and photo.';

export interface YourPhotoProps {
  value: string | null;
  userId: string;
  name: string | null;
  onChange: (url: string) => void;
  onBusy: (busy: boolean) => void;
  onWaiting: (waiting: boolean) => void;
  disabled?: boolean;
}

export const YourPhoto = (p: YourPhotoProps) => (
  <div data-testid="your-photo">
    <AvatarUpload value={p.value} userId={p.userId} name={p.name} allowCouple disabled={p.disabled} onBusyChange={p.onBusy} onZoomWaitChange={p.onWaiting} onChange={p.onChange} />
  </div>
);
