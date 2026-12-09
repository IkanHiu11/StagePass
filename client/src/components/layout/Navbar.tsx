import { LogOut, QrCode, Receipt, ShieldCheck, Ticket, User as UserIcon } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { StatusBadge } from '../common/StatusBadge';

export function Navbar() {
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <header className="sticky top-0 z-30 border-b border-surface-border bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link to="/" className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-600 text-white shadow-sm">
            <Ticket className="h-5 w-5" />
          </span>
          <div className="flex flex-col">
            <span className="text-lg font-bold tracking-tight text-navy-900">StagePass</span>
            <span className="text-[11px] font-medium text-navy-600">Event Ticketing System</span>
          </div>
        </Link>

        <nav className="flex items-center gap-3 sm:gap-5" aria-label="Primary Navigation">
          <Link
            to="/"
            className="hidden text-sm font-medium text-navy-700 transition-colors hover:text-brand-600 sm:inline-block"
          >
            Home
          </Link>
          <Link
            to="/events"
            className="text-sm font-medium text-navy-700 transition-colors hover:text-brand-600"
          >
            Events
          </Link>

          {isAuthenticated && user ? (
            <>
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-navy-700 transition-colors hover:text-brand-600"
              >
                <UserIcon className="h-4 w-4" />
                <span>Dashboard</span>
              </Link>

              <Link
                to="/transactions"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-navy-700 transition-colors hover:text-brand-600"
              >
                <Receipt className="h-4 w-4" />
                <span>My Bookings</span>
              </Link>

              <Link
                to="/tickets"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-navy-700 transition-colors hover:text-brand-600"
              >
                <QrCode className="h-4 w-4" />
                <span>My Tickets</span>
              </Link>

              {user.role === 'ADMIN' ? (
                <>
                  <Link
                    to="/admin/users"
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-700 transition-colors hover:text-brand-800"
                  >
                    <span>Users</span>
                  </Link>
                  <Link
                    to="/admin/events"
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-700 transition-colors hover:text-brand-800"
                  >
                    <ShieldCheck className="h-4 w-4" />
                    <span>Events</span>
                  </Link>
                  <Link
                    to="/admin/transactions"
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-700 transition-colors hover:text-brand-800"
                  >
                    <span>Transactions</span>
                  </Link>
                  <Link
                    to="/admin/payments"
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-700 transition-colors hover:text-brand-800"
                  >
                    <span>Payments</span>
                  </Link>
                  <Link
                    to="/admin/check-in"
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-700 transition-colors hover:text-brand-800"
                  >
                    <span>Check-In</span>
                  </Link>
                </>
              ) : null}

              <div className="hidden items-center gap-2 border-l border-surface-border pl-4 sm:flex">
                <span className="text-xs font-semibold text-navy-800">{user.name}</span>
                <StatusBadge
                  label={user.role}
                  tone={user.role === 'ADMIN' ? 'success' : 'info'}
                />
              </div>

              <button
                type="button"
                onClick={() => void handleLogout()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-surface-border bg-white px-3 py-1.5 text-xs font-semibold text-navy-800 shadow-sm transition-colors hover:bg-slate-50"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Logout</span>
              </button>
            </>
          ) : (
            <>
              <Link
                to="/login"
                className="rounded-lg px-3 py-2 text-sm font-semibold text-navy-700 transition-colors hover:bg-brand-50 hover:text-brand-700"
              >
                Sign In
              </Link>
              <Link
                to="/register"
                className="rounded-lg bg-brand-600 px-3.5 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-brand-700"
              >
                Create Account
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
