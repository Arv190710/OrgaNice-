'use client';

import React from 'react';
import Link from 'next/link';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { X } from 'lucide-react';
import { normalizeTag, formatTagDisplay } from '@/lib/utils';

export interface TagChipProps {
  /** The tag string to display, e.g. "Artificial Intelligence" or "#hackathon" */
  tag: string;
  /** Explicit slug override. If omitted, generated via normalizeTag(tag) */
  slug?: string;
  /** Explicit href override. Default: `/tags/${normalizeTag(tag)}` */
  href?: string;
  /** Active / selected state (inverts colors to high-contrast charcoal) */
  active?: boolean;
  /** Whether the chip is interactive. If false, renders as a static span */
  clickable?: boolean;
  /** Size variant: xs (cards), sm (detail views), md (filters/headers) */
  size?: 'xs' | 'sm' | 'md';
  /** Color theme variant */
  variant?: 'default' | 'active' | 'subtle' | 'outline' | 'emerald';
  /** Whether to render leading hash '#' symbol. Default: true */
  showHash?: boolean;
  /** Optional remove callback (renders a clean 'x' icon) */
  onRemove?: (tag: string, e: React.MouseEvent) => void;
  /** Optional click handler (renders button instead of Link) */
  onClick?: (tag: string, e: React.MouseEvent) => void;
  /** Additional custom Tailwind classes */
  className?: string;
  /** Children override (if custom text is desired) */
  children?: React.ReactNode;
}

export const TagChip: React.FC<TagChipProps> = ({
  tag,
  slug,
  href,
  active = false,
  clickable = true,
  size = 'sm',
  variant = 'default',
  showHash = true,
  onRemove,
  onClick,
  className,
  children,
}) => {
  const cleanTag = tag ? tag.trim().replace(/^#+/, '') : '';
  const targetSlug = slug || normalizeTag(cleanTag);
  const displayText = children || formatTagDisplay(cleanTag, showHash);

  const baseStyles =
    'inline-flex items-center font-medium rounded-full transition-all duration-150 select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 focus-visible:ring-offset-1';

  const sizeStyles = {
    xs: 'text-[10px] px-2 py-0.5 gap-1',
    sm: 'text-[11px] px-2.5 py-0.5 gap-1.5',
    md: 'text-xs px-3 py-1 gap-1.5',
  };

  const variantStyles = {
    default:
      'bg-slate-100 text-slate-700 border border-slate-200/80 hover:bg-slate-200/80 hover:text-slate-900 hover:border-slate-300',
    active:
      'bg-slate-900 text-white border border-slate-900 shadow-sm hover:bg-slate-800',
    subtle:
      'bg-slate-50 text-slate-600 border border-slate-200/60 hover:bg-slate-100 hover:text-slate-800',
    outline:
      'bg-transparent text-slate-600 border border-slate-300 hover:bg-slate-50 hover:text-slate-900',
    emerald:
      'bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100 hover:border-emerald-300',
  };

  // Determine active styling
  const resolvedVariant = active ? 'active' : variant;
  const interactiveStyles = clickable ? 'cursor-pointer active:scale-[0.97]' : 'cursor-default';

  const combinedClasses = twMerge(
    clsx(
      baseStyles,
      sizeStyles[size],
      variantStyles[resolvedVariant],
      interactiveStyles,
      className
    )
  );

  const renderRemoveButton = () => {
    if (!onRemove) return null;
    return (
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          onRemove(cleanTag, e);
        }}
        className={clsx(
          'rounded-full p-0.5 -mr-1 transition-colors flex items-center justify-center focus:outline-none',
          active
            ? 'text-slate-300 hover:text-white hover:bg-white/20'
            : 'text-slate-400 hover:text-slate-700 hover:bg-black/10'
        )}
        aria-label={`Remove ${cleanTag} tag`}
      >
        <X className={size === 'xs' ? 'w-2.5 h-2.5' : 'w-3 h-3'} />
      </button>
    );
  };

  // 1. Static Non-Clickable Mode
  if (!clickable) {
    return (
      <span className={combinedClasses}>
        <span>{displayText}</span>
        {renderRemoveButton()}
      </span>
    );
  }

  // 2. Button Interactive Mode (for Filters & Actions)
  if (onClick && !href) {
    return (
      <button
        type="button"
        onClick={(e) => onClick(cleanTag, e)}
        className={combinedClasses}
      >
        <span>{displayText}</span>
        {renderRemoveButton()}
      </button>
    );
  }

  // 3. Navigation Link Mode (Live feed tag filtering)
  const targetHref = href || `/feed?tag=${encodeURIComponent(targetSlug)}`;

  return (
    <Link href={targetHref} className={combinedClasses}>
      <span>{displayText}</span>
      {renderRemoveButton()}
    </Link>
  );
};
