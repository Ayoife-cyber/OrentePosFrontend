import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  KeyRound,
  Pencil,
  Shield,
  UserCheck,
  UserPlus,
  Users,
  UserX,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import {
  createStaff,
  deactivateStaff,
  getStaff,
  getStaffActivity,
  updateStaff,
} from '../services/staffService.js';
import { getAuditLogs } from '../services/auditService.js';
import { getErrorMessage } from '../services/api.js';
import { formatDate, formatDateTime, formatMoney } from '../utils/format.js';
import Modal from '../components/Modal.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import FormField from '../components/FormField.jsx';
import Spinner from '../components/Spinner.jsx';
import StatusBadge from '../components/StatusBadge.jsx';

const EMPTY_STAFF = {
  fullName: '',
  username: '',
  email: '',
  role: 'CASHIER',
  password: '',
  isActive: true,
};

export default function Staff() {
  const { user: currentUser, business } = useAuth();
  const toast = useToast();
  const currency = business?.currency || '₦';

  const [tab, setTab] = useState('staff');
  const [staff, setStaff] = useState([]);
  const [loading, setLoading] = useState(true);

  // Staff modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_STAFF);
  const [saving, setSaving] = useState(false);

  // Deactivate confirm
  const [confirmTarget, setConfirmTarget] = useState(null);
  const [toggling, setToggling] = useState(false);

  // Activity modal
  const [activityData, setActivityData] = useState(null);
  const [activityLoading, setActivityLoading] = useState(false);

  // Audit logs tab
  const [logs, setLogs] = useState([]);
  const [logsPage, setLogsPage] = useState(1);
  const [logsPagination, setLogsPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [actionFilter, setActionFilter] = useState('');
  const [logsLoading, setLogsLoading] = useState(false);

  const loadStaff = useCallback(async () => {
    setLoading(true);
    try {
      const list = await getStaff();
      setStaff(list);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  const loadLogs = useCallback(async () => {
    setLogsLoading(true);
    try {
      const res = await getAuditLogs({
        page: logsPage,
        limit: 25,
        action: actionFilter || undefined,
      });
      setLogs(res.logs);
      setLogsPagination(res.pagination);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLogsLoading(false);
    }
  }, [logsPage, actionFilter, toast]);

  useEffect(() => {
    loadStaff();
  }, [loadStaff]);

  useEffect(() => {
    if (tab === 'audit') loadLogs();
  }, [tab, loadLogs]);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_STAFF);
    setModalOpen(true);
  };

  const openEdit = (member) => {
    setEditing(member);
    setForm({
      fullName: member.fullName,
      username: member.username,
      email: member.email,
      role: member.role,
      password: '',
      isActive: member.isActive,
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        fullName: form.fullName.trim(),
        username: form.username.trim().toLowerCase(),
        email: form.email.trim().toLowerCase(),
        role: form.role,
      };
      if (editing) {
        payload.isActive = form.isActive;
        if (form.password) payload.password = form.password;
        await updateStaff(editing._id, payload);
        toast.success('Staff account updated.');
      } else {
        payload.password = form.password;
        await createStaff(payload);
        toast.success('Staff account created.');
      }
      setModalOpen(false);
      await loadStaff();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async () => {
    if (!confirmTarget) return;
    setToggling(true);
    try {
      if (confirmTarget.isActive) {
        await deactivateStaff(confirmTarget._id);
        toast.success(`${confirmTarget.fullName} deactivated.`);
      } else {
        await updateStaff(confirmTarget._id, { isActive: true });
        toast.success(`${confirmTarget.fullName} reactivated.`);
      }
      setConfirmTarget(null);
      await loadStaff();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setToggling(false);
    }
  };

  const openActivity = async (member) => {
    setActivityLoading(true);
    setActivityData(null);
    try {
      const res = await getStaffActivity(member._id);
      setActivityData(res);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setActivityLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Staff & Audit Trail</h1>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            Manage cashier and administrator accounts, reset passwords, and review system activity.
          </p>
        </div>
        {tab === 'staff' && (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-amber px-4 text-sm font-semibold text-ink hover:bg-amber-deep hover:text-white"
          >
            <UserPlus size={16} />
            Add Staff Member
          </button>
        )}
      </div>

      {/* Tabs */}
      <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900">
        <button
          type="button"
          onClick={() => setTab('staff')}
          className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
            tab === 'staff' ? 'bg-ink text-white dark:bg-amber dark:text-ink' : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          <Users size={16} />
          Staff Accounts ({staff.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('audit')}
          className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
            tab === 'audit' ? 'bg-ink text-white dark:bg-amber dark:text-ink' : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          <Shield size={16} />
          Audit Logs
        </button>
      </div>

      {tab === 'staff' ? (
        loading ? (
          <div className="flex justify-center py-20">
            <Spinner size={28} className="text-amber" />
          </div>
        ) : (
          <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50/80 text-xs uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-950/50">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Staff Member</th>
                    <th className="px-4 py-3 font-semibold">Role</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 font-semibold">Orders Handled</th>
                    <th className="px-4 py-3 font-semibold">Last Login</th>
                    <th className="px-4 py-3 font-semibold">Created</th>
                    <th className="px-5 py-3 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800">
                  {staff.map((m) => {
                    const isSelf = String(m._id) === String(currentUser?._id);
                    return (
                      <tr key={m._id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        <td className="px-5 py-3.5">
                          <p className="font-semibold">
                            {m.fullName}
                            {isSelf && <span className="ml-1.5 text-xs text-amber-deep dark:text-amber">(You)</span>}
                          </p>
                          <p className="text-xs text-slate-500">
                            @{m.username} · {m.email}
                          </p>
                        </td>
                        <td className="px-4 py-3.5">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                              m.role === 'ADMIN'
                                ? 'bg-amber/15 text-amber-deep dark:text-amber'
                                : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                            }`}
                          >
                            {m.role}
                          </span>
                        </td>
                        <td className="px-4 py-3.5">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                              m.isActive
                                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                                : 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300'
                            }`}
                          >
                            {m.isActive ? 'Active' : 'Deactivated'}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-xs">
                          <span className="font-semibold">{m.activity?.salesCount || 0}</span> orders ·{' '}
                          {formatMoney(m.activity?.netSales || 0, currency)}
                        </td>
                        <td className="px-4 py-3.5 text-xs text-slate-500">{formatDateTime(m.lastLoginAt)}</td>
                        <td className="px-4 py-3.5 text-xs text-slate-500">{formatDate(m.createdAt)}</td>
                        <td className="px-5 py-3.5 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openActivity(m)}
                              title="View cashier activity"
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-ink dark:hover:bg-slate-800 dark:hover:text-white"
                            >
                              <Activity size={15} />
                            </button>
                            <button
                              type="button"
                              onClick={() => openEdit(m)}
                              title="Edit or reset password"
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-ink dark:hover:bg-slate-800 dark:hover:text-white"
                            >
                              <Pencil size={15} />
                            </button>
                            {!isSelf && (
                              <button
                                type="button"
                                onClick={() => setConfirmTarget(m)}
                                title={m.isActive ? 'Deactivate account' : 'Reactivate account'}
                                className={`rounded-lg p-1.5 ${
                                  m.isActive
                                    ? 'text-slate-500 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950'
                                    : 'text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950'
                                }`}
                              >
                                {m.isActive ? <UserX size={15} /> : <UserCheck size={15} />}
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <select
              value={actionFilter}
              onChange={(e) => {
                setActionFilter(e.target.value);
                setLogsPage(1);
              }}
              className="h-10 rounded-xl border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
            >
              <option value="">All audit actions</option>
              {[
                'LOGIN',
                'LOGIN_FAILED',
                'LOGOUT',
                'PASSWORD_CHANGED',
                'SALE_CREATED',
                'PAYMENT_RECORDED',
                'REFUND_AUTHORIZED',
                'PRODUCT_CREATED',
                'PRODUCT_UPDATED',
                'PRODUCT_DELETED',
                'CATEGORY_CREATED',
                'STAFF_CREATED',
                'STAFF_UPDATED',
                'STAFF_PASSWORD_RESET',
                'STAFF_DEACTIVATED',
                'SETTINGS_UPDATED',
              ].map((act) => (
                <option key={act} value={act}>
                  {act}
                </option>
              ))}
            </select>
            <p className="text-xs text-slate-500">{logsPagination.total} total audit events</p>
          </div>

          <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
            {logsLoading ? (
              <div className="flex justify-center py-16">
                <Spinner size={24} className="text-amber" />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50/80 text-xs uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-950/50">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Timestamp</th>
                      <th className="px-4 py-3 font-semibold">User</th>
                      <th className="px-4 py-3 font-semibold">Action</th>
                      <th className="px-4 py-3 font-semibold">Description</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800">
                    {logs.map((log) => (
                      <tr key={log._id}>
                        <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-500">
                          {formatDateTime(log.timestamp)}
                        </td>
                        <td className="px-4 py-3 text-xs font-semibold">
                          {log.user?.fullName || log.username || 'System'}
                        </td>
                        <td className="px-4 py-3">
                          <span className="inline-flex rounded-lg bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-semibold dark:bg-slate-800">
                            {log.action}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">{log.description}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {logsPagination.pages > 1 && (
              <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-xs dark:border-slate-800">
                <span>
                  Page {logsPagination.page} of {logsPagination.pages}
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={logsPage <= 1}
                    onClick={() => setLogsPage((p) => p - 1)}
                    className="rounded-lg border border-slate-200 px-3 py-1 disabled:opacity-40 dark:border-slate-700"
                  >
                    Prev
                  </button>
                  <button
                    type="button"
                    disabled={logsPage >= logsPagination.pages}
                    onClick={() => setLogsPage((p) => p + 1)}
                    className="rounded-lg border border-slate-200 px-3 py-1 disabled:opacity-40 dark:border-slate-700"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Create / Edit Staff Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit ${editing.fullName}` : 'Add Staff Account'}
        subtitle={editing ? 'Leave password blank to keep their current password.' : 'Create a cashier or administrator login.'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <FormField
            label="Full name"
            id="staff-name"
            value={form.fullName}
            onChange={(e) => setForm((f) => ({ ...f, fullName: e.target.value }))}
            required
          />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField
              label="Username"
              id="staff-username"
              value={form.username}
              onChange={(e) => setForm((f) => ({ ...f, username: e.target.value }))}
              required
            />
            <FormField
              label="Email"
              id="staff-email"
              type="email"
              value={form.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
              required
            />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField
              label="Role"
              id="staff-role"
              as="select"
              value={form.role}
              onChange={(e) => setForm((f) => ({ ...f, role: e.target.value }))}
            >
              <option value="CASHIER">Cashier</option>
              <option value="ADMIN">Administrator</option>
            </FormField>

            <FormField
              label={editing ? 'Reset password (optional)' : 'Password'}
              id="staff-password"
              type="password"
              hint="Min. 8 chars with letter & number"
              value={form.password}
              onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
              required={!editing}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium dark:border-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-amber px-4 py-2 text-sm font-semibold text-ink hover:bg-amber-deep hover:text-white disabled:opacity-60"
            >
              {saving ? <Spinner size={15} /> : editing && form.password ? <KeyRound size={15} /> : null}
              {editing ? 'Save changes' : 'Create account'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Staff Activity Modal */}
      <Modal
        open={Boolean(activityData) || activityLoading}
        onClose={() => setActivityData(null)}
        title={activityData ? `${activityData.staff.fullName} — Activity` : 'Loading activity…'}
        size="lg"
      >
        {activityLoading || !activityData ? (
          <div className="flex justify-center py-12">
            <Spinner size={24} className="text-amber" />
          </div>
        ) : (
          <div className="space-y-5">
            <div>
              <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">Recent Sales</h4>
              {!activityData.recentSales.length ? (
                <p className="text-sm text-slate-500">No sales recorded yet.</p>
              ) : (
                <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                  {activityData.recentSales.map((s) => (
                    <div key={s._id} className="flex items-center justify-between px-3.5 py-2.5 text-sm">
                      <div>
                        <span className="font-mono text-xs font-semibold">{s.receiptNumber}</span>
                        <span className="ml-2 text-xs text-slate-500">{formatDateTime(s.createdAt)}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <StatusBadge status={s.paymentStatus} />
                        <span className="font-semibold">{formatMoney(s.total, currency)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">Recent Audit Events</h4>
              <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                {activityData.logs.map((l) => (
                  <div key={l._id} className="flex items-start justify-between gap-3 px-3.5 py-2 text-xs">
                    <div>
                      <span className="font-mono font-semibold">{l.action}</span>
                      <p className="text-slate-500">{l.description}</p>
                    </div>
                    <span className="shrink-0 text-slate-400">{formatDateTime(l.timestamp)}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmTarget)}
        onClose={() => setConfirmTarget(null)}
        onConfirm={handleToggleActive}
        loading={toggling}
        danger={Boolean(confirmTarget?.isActive)}
        title={confirmTarget?.isActive ? 'Deactivate Staff Account?' : 'Reactivate Staff Account?'}
        message={
          confirmTarget?.isActive
            ? `${confirmTarget.fullName} (@${confirmTarget.username}) will immediately lose access to the POS. Their historical sales records remain preserved.`
            : `Restore POS access for ${confirmTarget?.fullName} (@${confirmTarget?.username})?`
        }
        confirmLabel={confirmTarget?.isActive ? 'Deactivate' : 'Reactivate'}
      />
    </div>
  );
}
