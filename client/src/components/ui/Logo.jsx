import { Link } from 'react-router-dom';
import { BookOpen } from 'lucide-react';

export default function Logo({ to = '/', size = 'md' }) {
  const compact = size === 'sm';

  return (
    <Link
      to={to}
      className="group inline-flex items-center gap-2.5 rounded-xl py-1 pr-2 transition-opacity hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
    >
      <span
        className={`flex items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white shadow-md shadow-blue-500/25 transition-transform duration-200 group-hover:scale-105 ${
          compact ? 'h-9 w-9' : 'h-10 w-10'
        }`}
      >
        <BookOpen className={compact ? 'h-4 w-4' : 'h-5 w-5'} aria-hidden="true" />
      </span>
      <span className="flex flex-col leading-none">
        <span
          className={`font-serif font-bold tracking-tight text-slate-800 ${
            compact ? 'text-base sm:text-lg' : 'text-lg sm:text-xl'
          }`}
        >
          Sahitya Bhavan
        </span>
        <span className="mt-0.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-blue-600">
          Classes 1 – 12
        </span>
      </span>
    </Link>
  );
}
