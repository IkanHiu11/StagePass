import { ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';

export function NotFoundPage() {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center px-4 py-20 text-center">
      <div className="w-full rounded-2xl border border-surface-border bg-white p-8 shadow-card">
        <p className="text-sm font-semibold uppercase tracking-wider text-brand-600">404</p>
        <h1 className="mt-2 text-2xl font-bold text-navy-900">Page Not Found</h1>
        <p className="mt-2 text-sm text-navy-600">
          The page you requested does not exist in this phase of StagePass.
        </p>
        <Link
          to="/"
          className="mt-6 inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-700"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to StagePass Home
        </Link>
      </div>
    </div>
  );
}
