'use client';

import { useEffect, useRef, useState, type ImgHTMLAttributes } from 'react';

type MediaImageProps = Omit<ImgHTMLAttributes<HTMLImageElement>, 'src'> & { src?: string; alt: string; fallbackSrc?: string };

function isSafeImageSrc(value?: string): value is string {
  if (!value) return false;
  const trimmed = value.trim();
  if ((trimmed.startsWith('/images/') || trimmed.startsWith('/api/profile/avatar/')) && !trimmed.startsWith('//')) return true;
  try {
    const parsed = new URL(trimmed);
    return (parsed.protocol === 'https:' || parsed.protocol === 'http:') && !parsed.username && !parsed.password;
  } catch {
    return false;
  }
}

/** Preserve the image box and accessible description when remote media is unavailable. */
export function MediaImage({ src, alt, fallbackSrc, onError, ...props }: MediaImageProps) {
  const ref = useRef<HTMLImageElement>(null);
  const [failure, setFailure] = useState<{ src: string; fallback: string } | null>(null);
  const safeSrc = isSafeImageSrc(src) ? src : undefined;
  const safeFallback = isSafeImageSrc(fallbackSrc) ? fallbackSrc : '/images/event-placeholder.svg';
  const fallbackFor = (image: HTMLImageElement) => {
    const box = image.getBoundingClientRect();
    return box.width > box.height * 1.4 ? '/images/event-placeholder.svg' : '/images/organization-default-avatar.svg';
  };
  useEffect(() => {
    if (safeSrc && !safeSrc.startsWith('/images/') && ref.current?.complete && ref.current.naturalWidth === 0) {
      setFailure({ src: safeSrc, fallback: fallbackFor(ref.current) });
    }
  }, [safeSrc]);
  const resolvedSrc = !safeSrc ? safeFallback : failure?.src === safeSrc ? (isSafeImageSrc(fallbackSrc) ? fallbackSrc : failure.fallback) : safeSrc;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img {...props} ref={ref} src={resolvedSrc} alt={alt} referrerPolicy="no-referrer" onError={(event) => {
      if (resolvedSrc?.startsWith('/images/')) return;
      setFailure({ src: safeSrc || '', fallback: fallbackFor(event.currentTarget) });
      onError?.(event);
    }} />
  );
}
