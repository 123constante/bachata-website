import { optimizedImageUrl } from '@/lib/imageCdn';
import { usePhotoFallback } from '@/modules/person-page/frame/usePhotoFallback';

/** A lazy photo filling its positioned box, in place of a CSS background. A broken one renders nothing. */
export function FestivalPhoto({ src, width, position = 'center' }: { src: string; width: number; position?: string }) {
  const { showPhoto, imgProps } = usePhotoFallback(optimizedImageUrl(src, width));
  if (!showPhoto) return null;
  return (
    <img
      {...imgProps}
      src={optimizedImageUrl(src, width)}
      alt=""
      loading="lazy"
      decoding="async"
      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: position, borderRadius: 'inherit' }}
    />
  );
}
