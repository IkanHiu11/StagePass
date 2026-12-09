import { CalendarCog, LogOut, ShieldCheck, Users } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { StatusBadge } from '../components/common/StatusBadge';
import { useAuth } from '../contexts/AuthContext';

export function AdminDashboardPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-10 sm:px-6">
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-brand-200 bg-white p-6 shadow-card sm:flex-row sm:items-center sm:p-8">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2.5">
            <StatusBadge label="ADMIN" tone="success" />
            <span className="text-xs font-medium text-navy-600">Role-Protected Workspace</span>
          </div>
          <h1 className="text-2xl font-bold text-navy-900">StagePass Admin Console</h1>
          <p className="text-sm text-navy-600">
            Signed in as <span className="font-semibold text-navy-900">{user?.name}</span> (
            {user?.email})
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

      <div className="rounded-xl border border-surface-border bg-white p-6 shadow-card">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <ShieldCheck className="mt-0.5 h-5 w-5 text-brand-600" />
            <div>
              <h2 className="text-base font-semibold text-navy-900">
                Admin Authorization Verified
              </h2>
              <p className="mt-1 text-sm text-navy-600">
                Manage published, draft, and cancelled events, pricing, and capacity from the
                Event Management console.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Link
              to="/admin/users"
              className="inline-flex shrink-0 items-center gap-2 rounded-lg border border-brand-200 bg-brand-50 px-4 py-2.5 text-sm font-semibold text-brand-700 hover:bg-brand-100"
            >
              <Users className="h-4 w-4" />
              Manage Users
            </Link>
            <Link
              to="/admin/events"
              className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-brand-700"
            >
              <CalendarCog className="h-4 w-4" />
              Manage Events
            </Link>
            <Link
              to="/admin/transactions"
              className="inline-flex shrink-0 items-center gap-2 rounded-lg border border-brand-200 bg-brand-50 px-4 py-2.5 text-sm font-semibold text-brand-700 hover:bg-brand-100"
            >
              View Transactions
            </Link>
            <Link
              to="/admin/payments"
              className="inline-flex shrink-0 items-center gap-2 rounded-lg border border-brand-200 bg-brand-50 px-4 py-2.5 text-sm font-semibold text-brand-700 hover:bg-brand-100"
            >
              Verify Payments
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
