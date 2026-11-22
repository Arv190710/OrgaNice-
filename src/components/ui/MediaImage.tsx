'use client';

import { useEffect, useRef, useState, type ImgHTMLAttributes } from 'react';

type MediaImageProps = Omit<ImgHTMLAttributes<HTMLImageElement>, 'src'> & { src?: string; alt: string; fallbackSrc?: string };

/** Preserve the image box and accessible description when remote media is unavailable. */
export function MediaImage({ src, alt, fallbackSrc, onError, ...props }: MediaImageProps) {
  const ref = useRef<HTMLImageElement>(null);
  const [failure, setFailure] = useState<{ src: string; fallback: string } | null>(null);
  const fallbackFor = (image: HTMLImageElement) => {
    const box = image.getBoundingClientRect();
    return box.width > box.height * 1.4 ? '/images/event-placeholder.svg' : '/images/organization-default-avatar.svg';
  };
  useEffect(() => {
    if (src && !src.startsWith('/images/') && ref.current?.complete && ref.current.naturalWidth === 0) {
      setFailure({ src, fallback: fallbackFor(ref.current) });
    }
  }, [src]);
  const resolvedSrc = !src ? fallbackSrc || '/images/event-placeholder.svg' : failure?.src === src ? fallbackSrc || failure.fallback : src;
  return (
    // Local data URLs remain supported by the offline upload flow.
    // eslint-disable-next-line @next/next/no-img-element
    <img {...props} ref={ref} src={resolvedSrc} alt={alt} onError={(event) => {
      if (resolvedSrc?.startsWith('/images/')) return;
      setFailure({ src: src || '', fallback: fallbackFor(event.currentTarget) });
      onError?.(event);
    }} />
  );
}
