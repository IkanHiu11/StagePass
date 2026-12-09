import { useCallback, useEffect, useState } from 'react';
import { Eye, Pencil, Search, Trash2, Users } from 'lucide-react';
import { ConfirmationModal } from '../components/common/ConfirmationModal';
import { EmptyState } from '../components/common/EmptyState';
import { LoadingState } from '../components/common/LoadingState';
import { useAuth } from '../contexts/AuthContext';
import {
  deleteManagedUser,
  fetchManagedUser,
  fetchManagedUsers,
  updateManagedUser,
  type ManagedUser,
} from '../services/user.service';
import type { User } from '../types/models';
import { getApiErrorMessage } from '../utils/error';

export function AdminUsersPage() {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState<User[]>([]);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [selected, setSelected] = useState<ManagedUser | null>(null);
  const [editing, setEditing] = useState<User | null>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [saving, setSaving] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<User | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await fetchManagedUsers({ search: search.trim() || undefined, page, limit: 10 });
      setUsers(result.users);
      setTotalPages(result.meta.totalPages);
    } catch (cause) {
      setError(getApiErrorMessage(cause, 'Unable to load users.'));
    } finally {
      setLoading(false);
    }
  }, [search, page]);

  useEffect(() => { void loadUsers(); }, [loadUsers]);

  const openDetails = async (target: User) => {
    setMessage(null);
    try {
      setSelected(await fetchManagedUser(target.id));
    } catch (cause) {
      setError(getApiErrorMessage(cause, 'Unable to load user details.'));
    }
  };

  const beginEdit = (target: User) => {
    setEditing(target);
    setName(target.name);
    setEmail(target.email);
    setError(null);
    setMessage(null);
  };

  const saveEdit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editing) return;
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      const updated = await updateManagedUser(editing.id, { name, email });
      setEditing(null);
      setSelected((current) => current?.id === updated.id ? { ...current, ...updated } : current);
      setMessage(`Updated ${updated.name}.`);
      await loadUsers();
    } catch (cause) {
      setError(getApiErrorMessage(cause, 'Unable to update user.'));
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    setError(null);
    setMessage(null);
    try {
      await deleteManagedUser(pendingDelete.id);
      setMessage(`Deleted ${pendingDelete.name}.`);
      if (selected?.id === pendingDelete.id) setSelected(null);
      setPendingDelete(null);
      await loadUsers();
    } catch (cause) {
      setError(getApiErrorMessage(cause, 'Unable to delete user.'));
      setPendingDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6">
      <header className="flex flex-col justify-between gap-4 rounded-2xl border border-brand-100 bg-white p-6 shadow-card sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">Manage Users</h1>
          <p className="mt-1 text-sm text-navy-600">View and update user profiles. Accounts with historical records cannot be deleted.</p>
        </div>
        <Users className="h-8 w-8 text-brand-600" aria-hidden="true" />
      </header>

      {message && <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{message}</p>}
      {error && <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p>}

      <section className="space-y-4 rounded-2xl border border-surface-border bg-white p-5 shadow-card" aria-label="Registered users">
        <label className="relative block max-w-lg">
          <Search className="absolute left-3 top-3 h-4 w-4 text-navy-500" aria-hidden="true" />
          <input
            aria-label="Search users"
            value={search}
            onChange={(event) => { setSearch(event.target.value); setPage(1); }}
            placeholder="Search by name or email"
            className="w-full rounded-lg border border-surface-border py-2.5 pl-9 pr-3 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100"
          />
        </label>

        {loading ? <LoadingState label="Loading users..." /> : error && users.length === 0 ? null : users.length === 0 ? (
          <EmptyState title="No users found" description="Try another search, or clear the search field." />
        ) : (
          <div className="overflow-x-auto rounded-xl border border-surface-border">
            <table className="min-w-full divide-y divide-surface-border text-left text-sm">
              <thead className="bg-surface-page text-xs uppercase tracking-wide text-navy-600">
                <tr><th className="px-4 py-3">Name</th><th className="px-4 py-3">Email</th><th className="px-4 py-3">Role</th><th className="px-4 py-3">Registered</th><th className="px-4 py-3 text-right">Actions</th></tr>
              </thead>
              <tbody className="divide-y divide-surface-border">
                {users.map((row) => (
                  <tr key={row.id} className="hover:bg-surface-page/50">
                    <td className="px-4 py-3 font-semibold text-navy-900">{row.name}</td>
                    <td className="px-4 py-3 text-navy-700">{row.email}</td>
                    <td className="px-4 py-3"><span className="rounded-full bg-brand-50 px-2.5 py-1 text-xs font-semibold text-brand-700">{row.role}</span></td>
                    <td className="whitespace-nowrap px-4 py-3 text-navy-600">{new Date(row.createdAt).toLocaleDateString()}</td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-2">
                        <button type="button" aria-label={`View ${row.name}`} onClick={() => void openDetails(row)} className="rounded-lg border p-2 text-navy-700 hover:bg-slate-50"><Eye className="h-4 w-4" /></button>
                        <button type="button" aria-label={`Edit ${row.name}`} onClick={() => beginEdit(row)} className="rounded-lg border p-2 text-brand-700 hover:bg-brand-50"><Pencil className="h-4 w-4" /></button>
                        <button type="button" aria-label={`Delete ${row.name}`} disabled={row.id === currentUser?.id} title={row.id === currentUser?.id ? 'You cannot delete your own account' : 'Delete user'} onClick={() => setPendingDelete(row)} className="rounded-lg border border-rose-200 p-2 text-rose-700 hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-40"><Trash2 className="h-4 w-4" /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {!loading && users.length > 0 && <div className="flex items-center justify-end gap-3 text-sm">
          <button type="button" disabled={page <= 1} onClick={() => setPage((value) => value - 1)} className="rounded border px-3 py-1.5 disabled:opacity-40">Previous</button>
          <span>Page {page} of {totalPages}</span>
          <button type="button" disabled={page >= totalPages} onClick={() => setPage((value) => value + 1)} className="rounded border px-3 py-1.5 disabled:opacity-40">Next</button>
        </div>}
      </section>

      {selected && <section aria-label="User details" className="rounded-2xl border border-brand-100 bg-white p-5 shadow-card">
        <div className="flex items-start justify-between gap-3">
          <div><h2 className="text-lg font-bold text-navy-900">User details</h2><p className="text-sm text-navy-600">{selected.name} · {selected.email}</p></div>
          <button type="button" onClick={() => setSelected(null)} className="rounded border px-3 py-1 text-sm">Close</button>
        </div>
        <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-3">
          <div><dt className="text-navy-500">Role</dt><dd className="font-semibold">{selected.role}</dd></div>
          <div><dt className="text-navy-500">Transactions</dt><dd className="font-semibold">{selected._count?.transactions ?? 0}</dd></div>
          <div><dt className="text-navy-500">Payment reviews / check-ins</dt><dd className="font-semibold">{selected._count?.paymentVerifications ?? 0} / {selected._count?.checkedInTickets ?? 0}</dd></div>
        </dl>
      </section>}

      {editing && <div className="fixed inset-0 z-40 flex items-center justify-center bg-navy-900/50 p-4" role="dialog" aria-modal="true" aria-labelledby="edit-user-heading">
        <form onSubmit={(event) => void saveEdit(event)} className="w-full max-w-lg space-y-4 rounded-2xl bg-white p-6 shadow-xl">
          <div><h2 id="edit-user-heading" className="text-lg font-bold text-navy-900">Edit User</h2><p className="text-sm text-navy-600">Role and password cannot be changed here.</p></div>
          <label className="block text-sm font-medium">Name<input required minLength={2} maxLength={120} value={name} onChange={(event) => setName(event.target.value)} className="mt-1 w-full rounded-lg border px-3 py-2" /></label>
          <label className="block text-sm font-medium">Email<input required type="email" maxLength={255} value={email} onChange={(event) => setEmail(event.target.value)} className="mt-1 w-full rounded-lg border px-3 py-2" /></label>
          <div className="flex justify-end gap-2"><button type="button" disabled={saving} onClick={() => setEditing(null)} className="rounded-lg border px-4 py-2 text-sm">Cancel</button><button type="submit" disabled={saving} className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{saving ? 'Saving…' : 'Save changes'}</button></div>
        </form>
      </div>}

      <ConfirmationModal
        isOpen={Boolean(pendingDelete)}
        title="Delete User"
        description={pendingDelete ? `Permanently delete ${pendingDelete.name} (${pendingDelete.email})? Users with transactions, payment-review history, or check-ins are protected and cannot be deleted.` : ''}
        confirmLabel="Delete User"
        loading={deleting}
        onConfirm={() => void confirmDelete()}
        onCancel={() => setPendingDelete(null)}
      />
    </main>
  );
}
