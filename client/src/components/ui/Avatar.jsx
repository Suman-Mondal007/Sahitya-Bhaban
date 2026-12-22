import { useState } from 'react';
import { cn } from '../../utils/cn';
import { avatarUrl } from '../../utils/cloudinaryUrl';

const SIZES = {
  sm: { cls: 'h-9 w-9 text-xs', px: 96 },
  md: { cls: 'h-11 w-11 text-sm', px: 128 },
  lg: { cls: 'h-14 w-14 text-base', px: 160 },
  xl: { cls: 'h-20 w-20 text-xl', px: 240 },
};

function getInitials(name = '') {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'SB';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export default function Avatar({ name = '', src, size = 'md', className }) {
  const meta = SIZES[size] || SIZES.md;
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);

  const optimizedSrc = src ? avatarUrl(src, meta.px) : '';

  if (optimizedSrc && !failed) {
    return (
      <div
        className={cn(
          'relative shrink-0 overflow-hidden rounded-full ring-2 ring-white shadow-sm bg-blue-100/70',
          meta.cls,
          className
        )}
      >
        {!loaded && (
          <div
            aria-hidden="true"
            className="skeleton-shimmer absolute inset-0 rounded-full"
          />
        )}
        <img
          src={optimizedSrc}
          alt={name || 'Profile avatar'}
          loading="lazy"
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
          className={cn(
            'h-full w-full object-cover transition-opacity duration-300',
            loaded ? 'opacity-100' : 'opacity-0'
          )}
        />
      </div>
    );
  }

  return (
    <div
      aria-label={name || 'Avatar'}
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full font-bold text-white shadow-sm ring-2 ring-white/80',
        'bg-gradient-to-br from-blue-500 via-blue-600 to-indigo-600',
        meta.cls,
        className
      )}
    >
      {getInitials(name)}
    </div>
  );
}
