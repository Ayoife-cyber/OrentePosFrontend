import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../context/ThemeContext.jsx';

export default function AuthLayout({ businessName, logo, title, subtitle, children }) {
  const { theme, toggleTheme } = useTheme();
  const displayName = businessName || 'Orente Treat and More';
  const logoSrc = logo || '/brand-logo.jpg';

  return (
    <div className="flex min-h-screen flex-col justify-between bg-slate-100 px-4 py-8 text-ink dark:bg-night dark:text-slate-100">
      <div className="mx-auto flex w-full max-w-md items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="flex h-11 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-white px-2 py-1 shadow-xs dark:border-slate-700">
            <img src={logoSrc} alt={displayName} className="h-9 w-auto max-w-[110px] object-contain" />
          </div>
          <div>
            <p className="text-sm font-bold leading-tight">{displayName}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">Point of Sale</p>
          </div>
        </div>

        <button
          type="button"
          onClick={toggleTheme}
          aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
          className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
        </button>
      </div>

      <main className="mx-auto my-8 w-full max-w-md rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm sm:p-8 dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-5 flex justify-center rounded-xl bg-white p-2.5 dark:border dark:border-slate-800">
          <img src={logoSrc} alt={displayName} className="h-16 w-auto max-w-full object-contain" />
        </div>
        <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{subtitle}</p>}
        <div className="mt-6">{children}</div>
      </main>

      <footer className="text-center text-xs text-slate-400 dark:text-slate-500">
        {displayName} · POS
      </footer>
    </div>
  );
}
