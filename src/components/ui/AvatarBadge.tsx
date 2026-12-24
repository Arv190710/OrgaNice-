import { MediaImage } from '@/components/ui/MediaImage';

function initialsFrom(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'OR';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] || ''}${parts[1][0] || ''}`.toUpperCase();
}

export function AvatarBadge({
  src,
  name,
  className = 'size-10 text-xs',
}: {
  src?: string | null;
  name: string;
  className?: string;
}) {
  if (src && src.trim()) {
    return (
      <span
        aria-hidden="true"
        className={`relative inline-flex shrink-0 overflow-hidden rounded-full border border-[#DFE7E0] bg-[#EEF5F0] ${className}`}
      >
        <MediaImage src={src} alt="" className="h-full w-full object-cover" />
      </span>
    );
  }
  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center rounded-full border border-[#CFE0D4] bg-[#064E3B] font-bold text-white ${className}`}
    >
      {initialsFrom(name)}
    </span>
  );
}
