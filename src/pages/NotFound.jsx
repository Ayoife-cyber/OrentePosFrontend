import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center text-center">
      <h1 className="text-2xl font-bold">Page not found</h1>
      <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">That address doesn't match anything in the POS.</p>
      <Link to="/" className="mt-5 rounded-xl bg-amber px-4 py-2 text-sm font-semibold text-ink hover:bg-amber-deep hover:text-white">
        Back to dashboard
      </Link>
    </div>
  );
}
