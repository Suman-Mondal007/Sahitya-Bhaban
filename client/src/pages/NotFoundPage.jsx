import { Link } from 'react-router-dom';
import { ArrowLeft, Compass } from 'lucide-react';
import { Button, GlassCard, Navbar } from '../components/ui';

export default function NotFoundPage() {
  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main className="flex flex-1 items-center justify-center px-4 py-16">
        <GlassCard strong rounded="3xl" className="max-w-md w-full text-center p-8 sm:p-10">
          <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 ring-1 ring-blue-100">
            <Compass className="h-8 w-8" aria-hidden="true" />
          </div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-blue-600">Error 404</p>
          <h1 className="mt-2 font-serif text-3xl font-bold text-slate-800">Page not found</h1>
          <p className="mt-3 text-sm leading-relaxed text-slate-600">
            The page you are looking for does not exist or may have been moved.
          </p>
          <div className="mt-7">
            <Link to="/">
              <Button icon={ArrowLeft} fullWidth>
                Back to Sahitya Bhavan
              </Button>
            </Link>
          </div>
        </GlassCard>
      </main>
    </div>
  );
}
