import { useSearchParams } from 'react-router-dom';
import { cn } from '../../utils/cn';
import { CLASS_FILTER_VALUES } from '../../config/classes';

/**
 * Reusable ClassFilter component (chips or dropdown).
 * Syncs selected class with URL query param (?class=8) when syncUrl is true.
 */
export default function ClassFilter({
  value,
  onChange,
  variant = 'chips',
  syncUrl = true,
  storageKey = '',
  className = '',
}) {
  const [searchParams, setSearchParams] = useSearchParams();

  const resolvedValue = (() => {
    if (value !== undefined && value !== null) return String(value);
    if (syncUrl) {
      const fromUrl = searchParams.get('class');
      if (fromUrl && CLASS_FILTER_VALUES.includes(fromUrl)) return fromUrl;
    }
    if (storageKey) {
      try {
        const saved = sessionStorage.getItem(storageKey);
        if (saved && CLASS_FILTER_VALUES.includes(saved)) return saved;
      } catch {
        // ignore storage errors
      }
    }
    return 'all';
  })();

  const handleSelect = (next) => {
    if (syncUrl) {
      const updated = new URLSearchParams(searchParams);
      if (next === 'all') {
        updated.delete('class');
      } else {
        updated.set('class', next);
      }
      setSearchParams(updated, { replace: true });
    }
    if (storageKey) {
      try {
        sessionStorage.setItem(storageKey, next);
      } catch {
        // ignore storage errors
      }
    }
    onChange?.(next);
  };

  if (variant === 'select') {
    return (
      <select
        aria-label="Filter by class"
        value={resolvedValue}
        onChange={(e) => handleSelect(e.target.value)}
        className={cn(
          'min-h-[44px] rounded-xl border border-slate-200/90 bg-white/80 px-3.5 py-2 text-sm font-semibold text-slate-700',
          'backdrop-blur-md transition-all focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/30',
          'dark:border-white/10 dark:bg-white/5 dark:text-slate-100',
          className
        )}
      >
        <option value="all">All Classes</option>
        {CLASS_FILTER_VALUES.slice(1).map((cls) => (
          <option key={cls} value={cls}>
            Class {cls}
          </option>
        ))}
      </select>
    );
  }

  return (
    <div
      role="group"
      aria-label="Filter by class"
      className={cn('flex flex-wrap items-center gap-1.5', className)}
    >
      {CLASS_FILTER_VALUES.map((cls) => {
        const active = resolvedValue === cls;
        return (
          <button
            key={cls}
            type="button"
            onClick={() => handleSelect(cls)}
            className={cn(
              'min-h-[38px] rounded-full border px-3 text-xs font-bold transition-all active:scale-95',
              active
                ? 'border-blue-500 bg-blue-600 text-white shadow-sm'
                : 'border-white/75 bg-white/70 text-slate-600 hover:bg-blue-50 hover:text-blue-700 dark:border-white/10 dark:bg-white/5 dark:text-slate-300 dark:hover:bg-white/10'
            )}
          >
            {cls === 'all' ? 'All' : `Class ${cls}`}
          </button>
        );
      })}
    </div>
  );
}
