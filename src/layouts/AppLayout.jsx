import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  BarChart3,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Plus,
  Receipt,
  Settings,
  ShoppingBag,
  Sun,
  Users,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useTheme } from '../context/ThemeContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { changePassword } from '../services/authService.js';
import { getErrorMessage } from '../services/api.js';
import Modal from '../components/Modal.jsx';
import FormField from '../components/FormField.jsx';
import Alert from '../components/Alert.jsx';
import Spinner from '../components/Spinner.jsx';

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/pos', label: 'POS Checkout', icon: ShoppingBag },
  { to: '/sales', label: 'Sales History', icon: Receipt },
  { to: '/menu', label: 'Products & Menu', icon: UtensilsCrossed, adminOnly: true },
  { to: '/reports', label: 'Reports', icon: BarChart3, adminOnly: true },
  { to: '/staff', label: 'Staff & Audit', icon: Users, adminOnly: true },
  { to: '/settings', label: 'Settings', icon: Settings, adminOnly: true },
];

export default function AppLayout() {
  const { user, business, isAdmin, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const toast = useToast();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [pwOpen, setPwOpen] = useState(false);
  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [pwError, setPwError] = useState('');
  const [pwSaving, setPwSaving] = useState(false);
  const location = useLocation();

  const openChangePassword = () => {
    setSidebarOpen(false);
    setPwForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    setPwError('');
    setPwOpen(true);
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPwError('');
    if (pwForm.newPassword !== pwForm.confirmPassword) {
      setPwError('New passwords do not match.');
      return;
    }
    setPwSaving(true);
    try {
      await changePassword({
        currentPassword: pwForm.currentPassword,
        newPassword: pwForm.newPassword,
      });
      toast.success('Password changed. Other active sessions have been signed out.');
      setPwOpen(false);
    } catch (err) {
      setPwError(getErrorMessage(err));
    } finally {
      setPwSaving(false);
    }
  };

  const items = NAV_ITEMS.filter((item) => !item.adminOnly || isAdmin);
  const businessName = business?.businessName || 'Restaurant POS';
  const currentTitle = items.find((i) => (i.end ? location.pathname === i.to : location.pathname.startsWith(i.to)))?.label || 'POS';

  useEffect(() => {
    document.title = `${currentTitle} | ${businessName}`;
  }, [currentTitle, businessName]);

  const navContent = (
    <div className="flex h-full flex-col bg-ink text-slate-200 dark:bg-slate-950">
      <div className="flex h-16 items-center justify-between border-b border-white/10 px-4">
        <Link to="/" onClick={() => setSidebarOpen(false)} className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-10 w-14 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white p-1 shadow-xs">
            <img
              src={business?.logo || '/brand-logo.jpg'}
              alt={businessName}
              className="h-full w-full object-contain"
            />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-white">{businessName}</p>
            <p className="text-[11px] font-medium text-slate-400">Restaurant & Lounge POS</p>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close navigation"
          className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white lg:hidden"
        >
          <X size={18} />
        </button>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {items.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            onClick={() => setSidebarOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-amber text-ink font-semibold shadow-sm'
                  : 'text-slate-300 hover:bg-white/10 hover:text-white'
              }`
            }
          >
            <Icon size={18} className="shrink-0" />
            <span className="truncate">{label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="border-t border-white/10 p-3">
        <div className="mb-2 flex items-center gap-2.5 rounded-xl bg-white/5 px-3 py-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-amber/20 text-xs font-bold text-amber">
            {(user?.fullName || 'U').slice(0, 2).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-white">{user?.fullName}</p>
            <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">{user?.role}</p>
          </div>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={openChangePassword}
            title="Change my password"
            className="flex items-center justify-center gap-1.5 rounded-xl border border-white/10 px-3 py-2 text-xs font-medium text-slate-300 transition-colors hover:bg-white/10 hover:text-white"
          >
            <KeyRound size={15} />
            Password
          </button>
          <button
            type="button"
            onClick={logout}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/10 px-3 py-2 text-xs font-medium text-slate-300 transition-colors hover:bg-red-500/20 hover:text-red-200"
          >
            <LogOut size={15} />
            Sign out
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50 text-ink dark:bg-night dark:text-slate-100">
      {/* Desktop sidebar */}
      <aside className="no-print hidden w-64 shrink-0 border-r border-slate-200/10 lg:sticky lg:top-0 lg:block lg:h-screen">
        {navContent}
      </aside>

      {/* Mobile drawer */}
      {sidebarOpen && (
        <div className="no-print fixed inset-0 z-40 flex lg:hidden">
          <div className="fixed inset-0 bg-black/50 backdrop-blur-[1px]" onClick={() => setSidebarOpen(false)} />
          <aside className="relative z-50 w-64 max-w-[82vw] shadow-xl">{navContent}</aside>
        </div>
      )}

      {/* Main area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-slate-200/80 bg-white/95 px-4 backdrop-blur sm:px-6 dark:border-slate-800 dark:bg-slate-900/95">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 lg:hidden dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <Menu size={18} />
            </button>
            <h2 className="truncate text-base font-bold sm:text-lg">{currentTitle}</h2>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            {location.pathname !== '/pos' && (
              <Link
                to="/pos"
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-amber px-3.5 text-sm font-semibold text-ink transition-colors hover:bg-amber-deep hover:text-white"
              >
                <Plus size={16} />
                <span>New Order</span>
              </Link>
            )}

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
            </button>
          </div>
        </header>

        <main className="min-w-0 flex-1 p-4 sm:p-6">
          <Outlet />
        </main>
      </div>

      <Modal
        open={pwOpen}
        onClose={() => !pwSaving && setPwOpen(false)}
        title="Change My Password"
        subtitle="Changing your password immediately signs out all other devices."
        size="sm"
      >
        <form onSubmit={handleChangePassword} className="space-y-4">
          {pwError && <Alert>{pwError}</Alert>}
          <FormField
            label="Current password"
            id="cur-pw"
            type="password"
            autoComplete="current-password"
            value={pwForm.currentPassword}
            onChange={(e) => setPwForm((f) => ({ ...f, currentPassword: e.target.value }))}
            required
            autoFocus
          />
          <FormField
            label="New password"
            id="new-pw"
            type="password"
            autoComplete="new-password"
            hint="Min. 8 chars with at least one letter and one number"
            value={pwForm.newPassword}
            onChange={(e) => setPwForm((f) => ({ ...f, newPassword: e.target.value }))}
            required
          />
          <FormField
            label="Confirm new password"
            id="conf-pw"
            type="password"
            autoComplete="new-password"
            value={pwForm.confirmPassword}
            onChange={(e) => setPwForm((f) => ({ ...f, confirmPassword: e.target.value }))}
            required
          />
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              disabled={pwSaving}
              onClick={() => setPwOpen(false)}
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={pwSaving}
              className="inline-flex items-center gap-2 rounded-xl bg-amber px-4 py-2 text-sm font-semibold text-ink hover:bg-amber-deep hover:text-white disabled:opacity-60"
            >
              {pwSaving && <Spinner size={15} />}
              Update Password
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
