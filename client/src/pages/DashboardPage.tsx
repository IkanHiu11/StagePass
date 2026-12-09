import { LogOut, Mail, Receipt, Shield, Ticket, UserCheck } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { StatusBadge } from '../components/common/StatusBadge';
import { useAuth } from '../contexts/AuthContext';

export function DashboardPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-10 sm:px-6">
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-surface-border bg-white p-6 shadow-card sm:flex-row sm:items-center sm:p-8">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2.5">
            <StatusBadge label={user?.role ?? 'USER'} tone="info" />
            <span className="text-xs font-medium text-navy-600">Authenticated Session</span>
          </div>
          <h1 className="text-2xl font-bold text-navy-900">Welcome, {user?.name}</h1>
          <p className="text-sm text-navy-600">
            Your StagePass account is active and protected via HTTP-only JWT cookies.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void handleLogout()}
          className="inline-flex items-center justify-center gap-2 rounded-lg border border-surface-border bg-white px-4 py-2.5 text-sm font-semibold text-navy-800 shadow-sm transition-colors hover:bg-slate-50"
        >
          <LogOut className="h-4 w-4" />
          Sign Out
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-surface-border bg-white p-5 shadow-card">
          <div className="flex items-center gap-2 text-sm font-semibold text-navy-900">
            <Mail className="h-4 w-4 text-brand-600" />
            Account Email
          </div>
          <p className="mt-2 text-sm text-navy-700">{user?.email}</p>
        </div>

        <div className="rounded-xl border border-surface-border bg-white p-5 shadow-card">
          <div className="flex items-center gap-2 text-sm font-semibold text-navy-900">
            <Shield className="h-4 w-4 text-brand-600" />
            Access Role
          </div>
          <p className="mt-2 text-sm text-navy-700">{user?.role}</p>
        </div>
      </div>

      <div className="rounded-xl border border-brand-100 bg-brand-50/70 p-5">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <UserCheck className="mt-0.5 h-5 w-5 text-brand-600" />
            <div>
              <h2 className="text-sm font-semibold text-navy-900">Your Ticketing Workspace</h2>
              <p className="mt-1 text-sm text-navy-600">
                Browse upcoming events, reserve tickets, and manage your pending bookings.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              to="/events"
              className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-brand-700"
            >
              <Ticket className="h-3.5 w-3.5" />
              Browse Events
            </Link>
            <Link
              to="/transactions"
              className="inline-flex items-center gap-1.5 rounded-lg border border-brand-200 bg-white px-3.5 py-2 text-xs font-semibold text-brand-700 hover:bg-brand-50"
            >
              <Receipt className="h-3.5 w-3.5" />
              My Transactions
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
