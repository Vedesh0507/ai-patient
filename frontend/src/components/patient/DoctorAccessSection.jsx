import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle,
  Clock,
  History,
  UserCheck,
  UserX,
  XCircle,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../utils/api';

// ── Approved doctor card ────────────────────────────────────────────────────
function ApprovedDoctorCard({ access, onRevoke }) {
  const [busy, setBusy] = useState(false);
  const doc = access.doctorId;

  const handleRevoke = async () => {
    if (
      !window.confirm(
        `Revoke access for Dr. ${doc?.name}? They will no longer be able to view your records.`
      )
    )
      return;

    setBusy(true);
    try {
      await api.delete(`/patient/doctor-access/${access._id}`);
      toast.success(`Access revoked for Dr. ${doc?.name}`);
      onRevoke(access._id);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to revoke access.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-wrap items-start justify-between gap-4 rounded-xl border border-slate-700/40 bg-[#0f172a] p-5">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full border border-cyan-700/40 bg-cyan-500/10">
          <span className="text-sm font-bold text-cyan-400">
            {doc?.name?.charAt(0)?.toUpperCase() || 'D'}
          </span>
        </div>
        <div>
          <p className="text-sm font-semibold text-slate-200">
            Dr. {doc?.name || 'Unknown'}
          </p>
          {doc?.specialization && (
            <p className="text-xs text-cyan-400">{doc.specialization}</p>
          )}
          {doc?.organisation && (
            <p className="text-xs text-slate-500">{doc.organisation}</p>
          )}
          <p className="mt-1 text-xs text-slate-500">
            Access granted:{' '}
            {access.grantedAt
              ? new Date(access.grantedAt).toLocaleDateString('en-IN', {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                })
              : 'Unknown'}
          </p>
        </div>
      </div>
      <button
        onClick={handleRevoke}
        disabled={busy}
        className="flex items-center gap-2 rounded-lg border border-rose-700/50 bg-rose-950/30 px-3 py-2 text-xs text-rose-300 transition-colors hover:bg-rose-900/40 disabled:opacity-50"
      >
        <UserX className="h-3.5 w-3.5" />
        {busy ? 'Revoking…' : 'Revoke Access'}
      </button>
    </div>
  );
}

// ── Pending request card ───────────────────────────────────────────────────
function PendingRequestCard({ access, onAction }) {
  const [busy, setBusy] = useState(null); // 'approve' | 'reject' | null
  const doc = access.doctorId;

  const handle = async (action) => {
    setBusy(action);
    try {
      await api.put(`/patient/doctor-access/${access._id}/${action}`);
      toast.success(
        action === 'approve'
          ? `Access approved for Dr. ${doc?.name}`
          : 'Access request rejected.'
      );
      onAction(access._id, action);
    } catch (err) {
      toast.error(err.response?.data?.message || `Failed to ${action} request.`);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="flex flex-wrap items-start justify-between gap-4 rounded-xl border border-yellow-700/40 bg-yellow-500/5 p-5">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full border border-yellow-700/40 bg-yellow-500/10">
          <span className="text-sm font-bold text-yellow-400">
            {doc?.name?.charAt(0)?.toUpperCase() || 'D'}
          </span>
        </div>
        <div>
          <p className="text-sm font-semibold text-slate-200">
            Dr. {doc?.name || 'Unknown'}
          </p>
          {doc?.specialization && (
            <p className="text-xs text-cyan-400">{doc.specialization}</p>
          )}
          {doc?.organisation && (
            <p className="text-xs text-slate-500">{doc.organisation}</p>
          )}
          {access.requestMessage && (
            <p className="mt-1 text-xs italic text-slate-400">
              "{access.requestMessage}"
            </p>
          )}
          <p className="mt-1 text-xs text-slate-500">
            Requested:{' '}
            {new Date(access.requestedAt).toLocaleDateString('en-IN', {
              day: 'numeric',
              month: 'short',
              year: 'numeric',
            })}
          </p>
        </div>
      </div>

      <div className="flex gap-2">
        <button
          onClick={() => handle('approve')}
          disabled={busy !== null}
          className="flex items-center gap-1.5 rounded-lg border border-green-700/50 bg-green-900/30 px-3 py-2 text-xs text-green-300 transition-colors hover:bg-green-800/40 disabled:opacity-50"
        >
          <CheckCircle className="h-3.5 w-3.5" />
          {busy === 'approve' ? 'Approving…' : 'Approve'}
        </button>
        <button
          onClick={() => handle('reject')}
          disabled={busy !== null}
          className="flex items-center gap-1.5 rounded-lg border border-rose-700/50 bg-rose-900/30 px-3 py-2 text-xs text-rose-300 transition-colors hover:bg-rose-800/40 disabled:opacity-50"
        >
          <XCircle className="h-3.5 w-3.5" />
          {busy === 'reject' ? 'Rejecting…' : 'Reject'}
        </button>
      </div>
    </div>
  );
}

// ── Main component ─────────────────────────────────────────────────────────
export default function DoctorAccessSection() {
  const [data, setData] = useState({
    approvedAccess: [],
    pendingRequests: [],
    accessHistory: [],
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const { data: res } = await api.get('/patient/doctor-access');
      setData(res);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load doctor access data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Optimistic UI: remove approved card, add to history
  const handleRevoke = (accessId) => {
    const entry = data.approvedAccess.find((a) => a._id === accessId);
    setData((prev) => ({
      ...prev,
      approvedAccess: prev.approvedAccess.filter((a) => a._id !== accessId),
      accessHistory: entry
        ? [{ ...entry, status: 'revoked', revokedAt: new Date() }, ...prev.accessHistory]
        : prev.accessHistory,
    }));
  };

  // Optimistic UI: remove from pending, maybe add to approved / history
  const handlePendingAction = (accessId, action) => {
    const entry = data.pendingRequests.find((r) => r._id === accessId);
    setData((prev) => ({
      ...prev,
      pendingRequests: prev.pendingRequests.filter((r) => r._id !== accessId),
      approvedAccess:
        action === 'approve' && entry
          ? [{ ...entry, status: 'approved', grantedAt: new Date() }, ...prev.approvedAccess]
          : prev.approvedAccess,
      accessHistory:
        action === 'reject' && entry
          ? [{ ...entry, status: 'rejected' }, ...prev.accessHistory]
          : prev.accessHistory,
    }));
  };

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-cyan-500 border-t-transparent" />
      </div>
    );
  }

  const SUMMARY = [
    {
      label: 'Active Access',
      value: data.approvedAccess.length,
      color: 'text-green-400',
      border: 'border-green-700/40 bg-green-500/5',
      Icon: UserCheck,
    },
    {
      label: 'Pending Requests',
      value: data.pendingRequests.length,
      color: 'text-yellow-400',
      border: 'border-yellow-700/40 bg-yellow-500/5',
      Icon: Clock,
    },
    {
      label: 'History',
      value: data.accessHistory.length,
      color: 'text-slate-400',
      border: 'border-slate-700/40 bg-slate-800/20',
      Icon: History,
    },
  ];

  return (
    <div className="max-w-4xl space-y-8">
      {/* Header */}
      <div>
        <h2 className="text-xl font-bold text-white">Doctor Access Control</h2>
        <p className="mt-1 text-sm text-slate-400">
          Manage which doctors can view your medical records. You are always in
          control.
        </p>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-700/40 bg-rose-950/30 p-4 text-sm text-rose-300">
          <AlertCircle className="h-4 w-4 flex-shrink-0" />
          {error}
        </div>
      )}

      {/* Summary tiles */}
      <div className="grid grid-cols-3 gap-4">
        {SUMMARY.map(({ label, value, color, border, Icon }) => (
          <div
            key={label}
            className={`rounded-xl border ${border} p-4 text-center`}
          >
            <Icon className={`mx-auto mb-2 h-6 w-6 ${color}`} />
            <p className={`text-2xl font-bold ${color}`}>{value}</p>
            <p className="mt-1 text-xs text-slate-400">{label}</p>
          </div>
        ))}
      </div>

      {/* ── Pending requests ────────────────────────────────────── */}
      {data.pendingRequests.length > 0 && (
        <section>
          <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-yellow-300">
            <Clock className="h-4 w-4" />
            Pending Access Requests ({data.pendingRequests.length})
          </h3>
          <div className="space-y-3">
            {data.pendingRequests.map((access) => (
              <PendingRequestCard
                key={access._id}
                access={access}
                onAction={handlePendingAction}
              />
            ))}
          </div>
        </section>
      )}

      {/* ── Active doctors ───────────────────────────────────────── */}
      <section>
        <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-green-300">
          <UserCheck className="h-4 w-4" />
          Doctors with Active Access ({data.approvedAccess.length})
        </h3>
        {data.approvedAccess.length === 0 ? (
          <div className="rounded-xl border border-slate-700/40 bg-[#0a1326] p-10 text-center">
            <UserCheck className="mx-auto mb-3 h-10 w-10 text-slate-600" />
            <p className="text-slate-400">
              No doctors currently have access to your records.
            </p>
            <p className="mt-1 text-xs text-slate-500">
              When a doctor requests access, it will appear in the Pending
              Requests section above.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {data.approvedAccess.map((access) => (
              <ApprovedDoctorCard
                key={access._id}
                access={access}
                onRevoke={handleRevoke}
              />
            ))}
          </div>
        )}
      </section>

      {/* ── Access history ───────────────────────────────────────── */}
      {data.accessHistory.length > 0 && (
        <section>
          <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-400">
            <History className="h-4 w-4" />
            Access History
          </h3>
          <div className="overflow-hidden rounded-xl border border-slate-700/40 bg-[#0a1326]">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-700/40">
                  <th className="px-4 py-3 text-left text-xs font-medium uppercase text-slate-400">
                    Doctor
                  </th>
                  <th className="hidden px-4 py-3 text-left text-xs font-medium uppercase text-slate-400 md:table-cell">
                    Specialization
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium uppercase text-slate-400">
                    Status
                  </th>
                  <th className="hidden px-4 py-3 text-left text-xs font-medium uppercase text-slate-400 sm:table-cell">
                    Date
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-700/20">
                {data.accessHistory.map((access) => {
                  const statusCls =
                    access.status === 'revoked'
                      ? 'border-rose-700/40 bg-rose-900/20 text-rose-300'
                      : 'border-slate-600/40 bg-slate-700/20 text-slate-400';
                  const dateVal =
                    access.revokedAt || access.updatedAt
                      ? new Date(
                          access.revokedAt || access.updatedAt
                        ).toLocaleDateString('en-IN')
                      : '—';
                  return (
                    <tr key={access._id} className="hover:bg-slate-800/20">
                      <td className="px-4 py-3 text-slate-300">
                        Dr. {access.doctorId?.name || '—'}
                      </td>
                      <td className="hidden px-4 py-3 text-xs text-slate-400 md:table-cell">
                        {access.doctorId?.specialization || '—'}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-full border px-2 py-0.5 text-xs font-medium ${statusCls}`}
                        >
                          {access.status.charAt(0).toUpperCase() +
                            access.status.slice(1)}
                        </span>
                      </td>
                      <td className="hidden px-4 py-3 text-xs text-slate-500 sm:table-cell">
                        {dateVal}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
