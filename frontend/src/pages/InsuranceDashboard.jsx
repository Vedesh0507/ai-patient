import {
  AlertTriangle,
  Bell,
  Check,
  ChevronRight,
  ClipboardList,
  DollarSign,
  FileSearch,
  HeartPulse,
  Home,
  Loader2,
  LogOut,
  Menu,
  Search,
  ShieldCheck,
  User,
  Users,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../utils/api';

const NAV = [
  { id: 'home', label: 'Dashboard', icon: Home },
  { id: 'claims', label: 'Claims', icon: ClipboardList },
  { id: 'verify', label: 'Verify Report', icon: FileSearch },
  { id: 'fraud', label: 'Fraud Detection', icon: ShieldCheck },
  { id: 'patients', label: 'Patient Records', icon: Users },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'profile', label: 'Profile', icon: User },
];

const STATUS_COLORS = {
  pending: { bg: '#f59e0b22', color: '#f59e0b', label: 'Pending' },
  approved: { bg: '#10b98122', color: '#10b981', label: 'Approved' },
  rejected: { bg: '#ef444422', color: '#ef4444', label: 'Rejected' },
  under_review: { bg: '#06b6d422', color: '#06b6d4', label: 'Under Review' },
};

const FRAUD_COLORS = {
  not_verified: { color: '#64748b', label: 'Not Verified' },
  clean: { color: '#10b981', label: 'Clean' },
  suspicious: { color: '#f59e0b', label: 'Suspicious' },
  fraud: { color: '#ef4444', label: 'Fraud' },
};

const CLAIM_TYPES = [
  'Hospitalization',
  'Outpatient',
  'Diagnostic',
  'Medication',
  'Surgery',
  'Emergency',
  'Preventive Care',
  'Other',
];

function formatDate(d) {
  if (!d) return '—';
  return new Date(d).toLocaleDateString('en-IN', {
    day: 'numeric', month: 'short', year: 'numeric',
  });
}

function formatCurrency(n) {
  return `₹${Number(n).toLocaleString('en-IN')}`;
}

function StatusBadge({ status }) {
  const s = STATUS_COLORS[status] || STATUS_COLORS.pending;
  return (
    <span className="rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap" style={{ background: s.bg, color: s.color }}>
      {s.label}
    </span>
  );
}

function FraudBadge({ status }) {
  const s = FRAUD_COLORS[status] || FRAUD_COLORS.not_verified;
  return (
    <span className="rounded-full px-2 py-0.5 text-xs font-medium" style={{ background: `${s.color}22`, color: s.color }}>
      {s.label}
    </span>
  );
}

function StatCard({ title, value, color, icon: Icon }) {
  return (
    <div className="rounded-xl border border-slate-700/40 bg-[#0a1326] p-4">
      <div className="mb-2 flex items-center justify-between">
        <p className="text-xs uppercase tracking-wide text-slate-400">{title}</p>
        <Icon className="h-4 w-4" style={{ color }} />
      </div>
      <p className="text-2xl font-bold text-white">{value}</p>
    </div>
  );
}

function ScoreRing({ score, size = 80 }) {
  const radius = (size - 10) / 2;
  const circ = 2 * Math.PI * radius;
  const val = score ?? 0;
  const fill = circ * (val / 100);
  const color = val >= 80 ? '#10b981' : val >= 50 ? '#f59e0b' : '#ef4444';
  return (
    <svg width={size} height={size} className="shrink-0">
      <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="#1e293b" strokeWidth={8} />
      <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke={color} strokeWidth={8}
        strokeDasharray={`${fill} ${circ}`} strokeLinecap="round"
        transform={`rotate(-90 ${size / 2} ${size / 2})`} />
      <text x="50%" y="50%" textAnchor="middle" dominantBaseline="middle" fill={color}
        fontSize={size * 0.2} fontWeight="bold">{score ?? '—'}</text>
    </svg>
  );
}

export default function InsuranceDashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [activeSection, setActiveSection] = useState('home');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  const [claims, setClaims] = useState([]);
  const [stats, setStats] = useState({ pendingCount: 0, approvedToday: 0, fraudAlerts: 0, monthTotal: 0 });
  const [fraudData, setFraudData] = useState({ alerts: [], monthlyData: [], stats: {} });
  const [notifications, setNotifications] = useState([]);
  const [patients, setPatients] = useState([]);

  // Claims filters
  const [filterStatus, setFilterStatus] = useState('');
  const [filterFrom, setFilterFrom] = useState('');
  const [filterTo, setFilterTo] = useState('');
  const [filterMin, setFilterMin] = useState('');
  const [filterMax, setFilterMax] = useState('');
  const [selectedClaim, setSelectedClaim] = useState(null);
  const [claimNote, setClaimNote] = useState('');
  const [claimActionBusy, setClaimActionBusy] = useState(false);

  // New claim modal
  const [showNewClaim, setShowNewClaim] = useState(false);
  const [newClaim, setNewClaim] = useState({ patientHealthId: '', claimType: CLAIM_TYPES[0], amount: '', notes: '' });
  const [newClaimBusy, setNewClaimBusy] = useState(false);

  // Verify report
  const [verifyId, setVerifyId] = useState('');
  const [verifyBusy, setVerifyBusy] = useState(false);
  const [verifyResult, setVerifyResult] = useState(null);

  // Patient records
  const [patientSearch, setPatientSearch] = useState('');
  const [patientsBusy, setPatientsBusy] = useState(false);
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [patientReports, setPatientReports] = useState([]);

  const loadAll = useCallback(async () => {
    if (!user?._id) return;
    try {
      setLoading(true);
      const [claimRes, fraudRes, notifRes] = await Promise.all([
        api.get('/insurance/claims'),
        api.get('/insurance/fraud-alerts'),
        api.get('/insurance/notifications'),
      ]);
      setClaims(claimRes.data.claims || []);
      setStats(claimRes.data.stats || {});
      setFraudData(fraudRes.data || { alerts: [], monthlyData: [], stats: {} });
      setNotifications(notifRes.data.notifications || []);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load dashboard data.');
    } finally {
      setLoading(false);
    }
  }, [user?._id]);

  useEffect(() => { loadAll(); }, [loadAll]);

  useEffect(() => {
    if (!user?._id) return;
    const t = setInterval(async () => {
      try {
        const { data } = await api.get('/insurance/notifications');
        setNotifications(data.notifications || []);
      } catch { /* silent */ }
    }, 30000);
    return () => clearInterval(t);
  }, [user?._id]);

  const filteredClaims = useMemo(() => claims.filter((c) => {
    if (filterStatus && c.status !== filterStatus) return false;
    if (filterFrom && new Date(c.submittedAt) < new Date(filterFrom)) return false;
    if (filterTo) { const d = new Date(filterTo); d.setHours(23, 59, 59, 999); if (new Date(c.submittedAt) > d) return false; }
    if (filterMin && c.amount < Number(filterMin)) return false;
    if (filterMax && c.amount > Number(filterMax)) return false;
    return true;
  }), [claims, filterStatus, filterFrom, filterTo, filterMin, filterMax]);

  const handleClaimAction = async (action) => {
    if (!selectedClaim) return;
    try {
      setClaimActionBusy(true);
      await api.post(`/insurance/claims/${selectedClaim._id}/${action}`, { notes: claimNote });
      toast.success(`Claim ${action === 'approve' ? 'approved' : action === 'reject' ? 'rejected' : 'marked as under review'}.`);
      setSelectedClaim(null);
      setClaimNote('');
      loadAll();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Action failed.');
    } finally {
      setClaimActionBusy(false);
    }
  };

  const handleCreateClaim = async () => {
    if (!newClaim.patientHealthId || !newClaim.amount) {
      toast.error('Patient Health ID and amount are required.');
      return;
    }
    try {
      setNewClaimBusy(true);
      await api.post('/insurance/claims', newClaim);
      toast.success('Claim created successfully.');
      setShowNewClaim(false);
      setNewClaim({ patientHealthId: '', claimType: CLAIM_TYPES[0], amount: '', notes: '' });
      loadAll();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to create claim.');
    } finally {
      setNewClaimBusy(false);
    }
  };

  const handleVerify = async () => {
    if (!verifyId.trim()) return;
    try {
      setVerifyBusy(true);
      setVerifyResult(null);
      const { data } = await api.post('/insurance/verify-report', { patientHealthId: verifyId.trim().toUpperCase() });
      setVerifyResult(data);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Verification failed.');
    } finally {
      setVerifyBusy(false);
    }
  };

  const handleFraudReview = async (claimId, outcome) => {
    try {
      await api.post(`/insurance/fraud-alerts/${claimId}/reviewed`, { outcome });
      toast.success('Fraud alert updated.');
      loadAll();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update.');
    }
  };

  const loadPatients = useCallback(async (search = '') => {
    try {
      setPatientsBusy(true);
      const { data } = await api.get(`/insurance/patients?search=${encodeURIComponent(search)}`);
      setPatients(data.patients || []);
    } catch { /* silent */ } finally {
      setPatientsBusy(false);
    }
  }, []);

  useEffect(() => {
    if (activeSection === 'patients') loadPatients();
  }, [activeSection, loadPatients]);

  const handleViewPatient = async (p) => {
    setSelectedPatient(p);
    try {
      const { data } = await api.get(`/insurance/patients/${p.healthId}/reports`);
      setPatientReports(data.reports || []);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load reports.');
    }
  };

  const handleMarkRead = async (id) => {
    try {
      await api.post(`/insurance/notifications/${id}/read`);
      setNotifications((prev) => prev.map((n) => n._id === id ? { ...n, isRead: true } : n));
    } catch { toast.error('Failed to mark read.'); }
  };

  const handleLogout = () => { logout(); navigate('/'); };
  const unreadCount = notifications.filter((n) => !n.isRead).length;

  // ─── New Claim Modal ────────────────────────────────────────────────────────
  const NewClaimModal = () => (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-700/40 bg-[#0a1326] p-6">
        <div className="mb-4 flex items-center justify-between">
          <p className="font-semibold text-white">Create New Claim</p>
          <button onClick={() => setShowNewClaim(false)} className="text-slate-400"><X className="h-4 w-4" /></button>
        </div>
        <div className="space-y-3">
          <div>
            <label className="mb-1 block text-xs text-slate-400">Patient Health ID</label>
            <input value={newClaim.patientHealthId} onChange={(e) => setNewClaim((p) => ({ ...p, patientHealthId: e.target.value.toUpperCase() }))} placeholder="SCET-2026-XXXXX" className="w-full rounded-lg border border-slate-600 bg-[#0f172a] px-3 py-2 text-sm text-white" />
          </div>
          <div>
            <label className="mb-1 block text-xs text-slate-400">Claim Type</label>
            <select value={newClaim.claimType} onChange={(e) => setNewClaim((p) => ({ ...p, claimType: e.target.value }))} className="w-full rounded-lg border border-slate-600 bg-[#0f172a] px-3 py-2 text-sm text-white">
              {CLAIM_TYPES.map((t) => <option key={t}>{t}</option>)}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs text-slate-400">Amount (₹)</label>
            <input type="number" value={newClaim.amount} onChange={(e) => setNewClaim((p) => ({ ...p, amount: e.target.value }))} placeholder="e.g. 25000" className="w-full rounded-lg border border-slate-600 bg-[#0f172a] px-3 py-2 text-sm text-white" />
          </div>
          <div>
            <label className="mb-1 block text-xs text-slate-400">Notes</label>
            <textarea value={newClaim.notes} onChange={(e) => setNewClaim((p) => ({ ...p, notes: e.target.value }))} rows={2} className="w-full rounded-lg border border-slate-600 bg-[#0f172a] px-3 py-2 text-sm text-white" />
          </div>
        </div>
        <div className="mt-4 flex justify-end gap-2">
          <button onClick={() => setShowNewClaim(false)} className="rounded-lg border border-slate-600 px-4 py-2 text-sm text-slate-300">Cancel</button>
          <button onClick={handleCreateClaim} disabled={newClaimBusy} className="rounded-lg bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 disabled:opacity-50">
            {newClaimBusy ? 'Creating…' : 'Create Claim'}
          </button>
        </div>
      </div>
    </div>
  );

  // ─── Section: Home ──────────────────────────────────────────────────────────
  const renderHome = () => (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-700/40 bg-gradient-to-br from-[#0a1326] to-[#0f172a] p-5">
        <div>
          <h2 className="text-2xl font-bold text-white">Welcome, {user?.name}</h2>
          <p className="mt-1 text-sm text-slate-400">{user?.organisation || 'Insurance Provider'} · Manage claims and verify patient reports.</p>
        </div>
        <button onClick={() => setShowNewClaim(true)} className="rounded-xl bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950">+ New Claim</button>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard title="Pending Claims" value={stats.pendingCount ?? 0} color="#f59e0b" icon={ClipboardList} />
        <StatCard title="Approved Today" value={stats.approvedToday ?? 0} color="#10b981" icon={Check} />
        <StatCard title="Fraud Alerts" value={stats.fraudAlerts ?? 0} color="#ef4444" icon={AlertTriangle} />
        <StatCard title="Total This Month" value={stats.monthTotal ?? 0} color="#06b6d4" icon={DollarSign} />
      </div>

      <div className="rounded-xl border border-slate-700/40 bg-[#0a1326] p-4">
        <p className="mb-3 text-sm font-semibold text-slate-200">Recent Claims</p>
        <div className="space-y-2">
          {claims.slice(0, 8).map((c) => (
            <button key={c._id} onClick={() => { setSelectedClaim(c); setClaimNote(c.notes || ''); setActiveSection('claims'); }}
              className="flex w-full flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-700/30 bg-[#0f172a] px-3 py-2.5 text-left text-sm hover:bg-slate-800/40">
              <div>
                <p className="font-medium text-slate-200">{c.patientId?.name || 'Patient'}</p>
                <p className="text-xs text-slate-500">{c.claimType} · {formatDate(c.submittedAt)}</p>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-semibold text-cyan-300">{formatCurrency(c.amount)}</span>
                <StatusBadge status={c.status} />
              </div>
            </button>
          ))}
          {claims.length === 0 && <p className="text-sm text-slate-500">No claims yet.</p>}
        </div>
      </div>

      {fraudData.alerts?.length > 0 && (
        <div className="rounded-xl border border-red-800/40 bg-red-950/10 p-4">
          <div className="mb-3 flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-red-400" />
            <p className="text-sm font-semibold text-red-300">Active Fraud Alerts ({fraudData.alerts.length})</p>
          </div>
          <div className="space-y-2">
            {fraudData.alerts.slice(0, 5).map((a) => (
              <div key={a._id} className="rounded-lg border border-red-800/30 bg-[#0f172a] px-3 py-2.5 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-slate-200">{a.patientId?.name || '—'} · <span className="font-mono text-xs text-cyan-300">{a.patientId?.healthId}</span></p>
                  <FraudBadge status={a.aiVerificationStatus} />
                </div>
                <p className="mt-1 text-xs text-slate-500">{a.fraudFlags?.[0] || 'Suspicious activity detected'}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );

  // ─── Section: Claims ────────────────────────────────────────────────────────
  const renderClaims = () => (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <label className="mb-1 block text-xs text-slate-400">Status</label>
          <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)} className="rounded-lg border border-slate-600 bg-[#0a1326] px-3 py-1.5 text-sm text-white">
            <option value="">All Status</option>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
            <option value="under_review">Under Review</option>
          </select>
        </div>
        <div>
          <label className="mb-1 block text-xs text-slate-400">From</label>
          <input type="date" value={filterFrom} onChange={(e) => setFilterFrom(e.target.value)} className="rounded-lg border border-slate-600 bg-[#0a1326] px-3 py-1.5 text-sm text-white" />
        </div>
        <div>
          <label className="mb-1 block text-xs text-slate-400">To</label>
          <input type="date" value={filterTo} onChange={(e) => setFilterTo(e.target.value)} className="rounded-lg border border-slate-600 bg-[#0a1326] px-3 py-1.5 text-sm text-white" />
        </div>
        <div>
          <label className="mb-1 block text-xs text-slate-400">Min ₹</label>
          <input type="number" value={filterMin} onChange={(e) => setFilterMin(e.target.value)} placeholder="0" className="w-24 rounded-lg border border-slate-600 bg-[#0a1326] px-3 py-1.5 text-sm text-white" />
        </div>
        <div>
          <label className="mb-1 block text-xs text-slate-400">Max ₹</label>
          <input type="number" value={filterMax} onChange={(e) => setFilterMax(e.target.value)} placeholder="∞" className="w-24 rounded-lg border border-slate-600 bg-[#0a1326] px-3 py-1.5 text-sm text-white" />
        </div>
        <button onClick={() => { setFilterStatus(''); setFilterFrom(''); setFilterTo(''); setFilterMin(''); setFilterMax(''); }} className="rounded-lg border border-slate-600 px-3 py-1.5 text-sm text-slate-300">Clear</button>
        <button onClick={() => setShowNewClaim(true)} className="ml-auto rounded-lg bg-cyan-500 px-4 py-1.5 text-sm font-semibold text-slate-950">+ New Claim</button>
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-700/40 bg-[#0a1326]">
        <table className="w-full text-sm">
          <thead className="border-b border-slate-700/40 text-xs text-slate-400">
            <tr>
              <th className="px-4 py-3 text-left">Patient</th>
              <th className="px-4 py-3 text-left">Health ID</th>
              <th className="px-4 py-3 text-left">Type</th>
              <th className="px-4 py-3 text-left">Amount</th>
              <th className="px-4 py-3 text-left">Date</th>
              <th className="px-4 py-3 text-left">AI Check</th>
              <th className="px-4 py-3 text-left">Status</th>
              <th className="px-4 py-3 text-left">Action</th>
            </tr>
          </thead>
          <tbody>
            {filteredClaims.map((c) => (
              <tr key={c._id} className={`border-t border-slate-700/30 hover:bg-slate-800/30 ${selectedClaim?._id === c._id ? 'bg-cyan-500/5' : ''}`}>
                <td className="px-4 py-3 text-slate-200">{c.patientId?.name || '—'}</td>
                <td className="px-4 py-3 font-mono text-xs text-cyan-300">{c.patientId?.healthId || '—'}</td>
                <td className="px-4 py-3 text-slate-300">{c.claimType}</td>
                <td className="px-4 py-3 font-semibold text-slate-200">{formatCurrency(c.amount)}</td>
                <td className="px-4 py-3 text-xs text-slate-400">{formatDate(c.submittedAt)}</td>
                <td className="px-4 py-3"><FraudBadge status={c.aiVerificationStatus} /></td>
                <td className="px-4 py-3"><StatusBadge status={c.status} /></td>
                <td className="px-4 py-3">
                  <button onClick={() => { setSelectedClaim(c); setClaimNote(c.notes || ''); }} className="text-xs text-cyan-400 hover:underline">View</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {filteredClaims.length === 0 && <p className="p-5 text-center text-sm text-slate-500">No claims found.</p>}
      </div>

      {selectedClaim && (
        <div className="rounded-xl border border-cyan-700/30 bg-[#0a1326] p-5">
          <div className="mb-4 flex items-center justify-between">
            <p className="font-semibold text-white">Claim Detail — #{selectedClaim._id?.toString().slice(-6)}</p>
            <button onClick={() => setSelectedClaim(null)} className="text-slate-400"><X className="h-4 w-4" /></button>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="space-y-1 text-sm">
              <p className="font-semibold text-slate-200">Patient Information</p>
              <p className="text-slate-400">Name: <span className="text-slate-200">{selectedClaim.patientId?.name}</span></p>
              <p className="text-slate-400">Health ID: <span className="font-mono text-cyan-300">{selectedClaim.patientId?.healthId}</span></p>
              <p className="text-slate-400">Phone: <span className="text-slate-200">{selectedClaim.patientId?.phone || 'N/A'}</span></p>
              <p className="text-slate-400">Email: <span className="text-slate-200">{selectedClaim.patientId?.email || 'N/A'}</span></p>
            </div>
            <div className="space-y-1 text-sm">
              <p className="font-semibold text-slate-200">Claim Information</p>
              <p className="text-slate-400">Type: <span className="text-slate-200">{selectedClaim.claimType}</span></p>
              <p className="text-slate-400">Amount: <span className="font-semibold text-cyan-300">{formatCurrency(selectedClaim.amount)}</span></p>
              <p className="text-slate-400">Submitted: <span className="text-slate-200">{formatDate(selectedClaim.submittedAt)}</span></p>
              <p className="text-slate-400 flex items-center gap-2">Status: <StatusBadge status={selectedClaim.status} /></p>
            </div>
          </div>

          {selectedClaim.aiVerificationScore != null && (
            <div className="mt-4 flex items-center gap-4 rounded-lg border border-slate-700/40 bg-[#0f172a] p-3">
              <ScoreRing score={selectedClaim.aiVerificationScore} size={70} />
              <div>
                <p className="text-sm font-semibold text-slate-200">AI Fraud Score <span className="text-xs text-slate-400 font-normal">(higher = more suspicious)</span></p>
                <div className="mt-1"><FraudBadge status={selectedClaim.aiVerificationStatus} /></div>
                {selectedClaim.fraudFlags?.length > 0 && (
                  <ul className="mt-2 space-y-0.5">
                    {selectedClaim.fraudFlags.map((f, i) => <li key={i} className="text-xs text-amber-300">⚠ {f}</li>)}
                  </ul>
                )}
              </div>
            </div>
          )}

          {selectedClaim.reportId && (
            <div className="mt-3 rounded-lg border border-slate-700/40 bg-[#0f172a] p-3 text-sm">
              <p className="font-semibold text-slate-200 mb-1">Linked Lab Report</p>
              <p className="text-slate-400">Type: <span className="text-slate-200">{selectedClaim.reportId.reportType}</span></p>
              <p className="text-slate-400">Date: <span className="text-slate-200">{formatDate(selectedClaim.reportId.createdAt)}</span></p>
              <p className="text-slate-400">AI Risk Score: <span className="text-slate-200">{selectedClaim.reportId.aiAnalysis?.healthRiskScore ?? 'Not analyzed'}</span></p>
            </div>
          )}

          <div className="mt-4">
            <label className="mb-1 block text-xs text-slate-400">Notes / Remarks</label>
            <textarea value={claimNote} onChange={(e) => setClaimNote(e.target.value)} rows={3} className="w-full rounded-lg border border-slate-600 bg-[#0f172a] px-3 py-2 text-sm text-white" placeholder="Add notes..." />
          </div>

          {(selectedClaim.status === 'pending' || selectedClaim.status === 'under_review') ? (
            <div className="mt-3 flex flex-wrap gap-2">
              <button onClick={() => handleClaimAction('approve')} disabled={claimActionBusy} className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">Approve</button>
              <button onClick={() => handleClaimAction('reject')} disabled={claimActionBusy} className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">Reject</button>
              <button onClick={() => handleClaimAction('review')} disabled={claimActionBusy} className="rounded-lg border border-cyan-600 px-4 py-2 text-sm text-cyan-300 disabled:opacity-50">Request More Info</button>
            </div>
          ) : (
            <p className="mt-3 text-sm text-slate-400">Resolved on {formatDate(selectedClaim.resolvedAt)} by {selectedClaim.resolvedBy?.name || 'provider'}.</p>
          )}
        </div>
      )}
    </div>
  );

  // ─── Section: Verify Report ─────────────────────────────────────────────────
  const renderVerify = () => (
    <div className="mx-auto max-w-2xl space-y-4">
      <h2 className="text-xl font-bold text-white">Verify Lab Report</h2>

      <div className="rounded-xl border border-slate-700/40 bg-[#0a1326] p-5">
        <p className="mb-1 text-sm text-slate-300">Enter the patient's Health ID to run an AI fraud check on their latest lab report.</p>
        <p className="mb-4 text-xs text-slate-500">The patient must have an existing claim with your organisation for consent.</p>
        <div className="flex gap-2">
          <input value={verifyId} onChange={(e) => setVerifyId(e.target.value.toUpperCase())} placeholder="SCET-2026-XXXXX"
            className="flex-1 rounded-lg border border-slate-600 bg-[#0f172a] px-3 py-2 text-sm text-white"
            onKeyDown={(e) => e.key === 'Enter' && handleVerify()} />
          <button onClick={handleVerify} disabled={verifyBusy} className="rounded-lg bg-cyan-500 px-5 py-2 text-sm font-semibold text-slate-950 disabled:opacity-50 flex items-center gap-2">
            {verifyBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />} Verify
          </button>
        </div>
      </div>

      {verifyResult && (
        <div className="space-y-4">
          <div className="rounded-xl border border-slate-700/40 bg-[#0a1326] p-4">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div>
                <p className="font-semibold text-white">{verifyResult.patient?.name}</p>
                <p className="text-sm font-mono text-slate-400">{verifyResult.patient?.healthId}</p>
              </div>
              <div className="flex items-center gap-3">
                <ScoreRing score={verifyResult.verification?.authenticityScore} size={80} />
                <div>
                  <p className="text-sm font-semibold text-slate-200">Authenticity Score</p>
                  <p className="text-xs text-slate-400">Higher = more genuine</p>
                  <p className="mt-1 text-sm font-bold" style={{ color: verifyResult.verification?.isSuspicious ? '#ef4444' : '#10b981' }}>
                    {verifyResult.verification?.isSuspicious ? '⚠ Suspicious patterns detected' : '✓ Report appears genuine'}
                  </p>
                </div>
              </div>
            </div>

            <div className="mb-3">
              <span className="rounded-full px-3 py-1 text-sm font-semibold" style={{
                background: verifyResult.verification?.recommendation === 'approve' ? '#10b98122' : verifyResult.verification?.recommendation === 'reject' ? '#ef444422' : '#f59e0b22',
                color: verifyResult.verification?.recommendation === 'approve' ? '#10b981' : verifyResult.verification?.recommendation === 'reject' ? '#ef4444' : '#f59e0b',
              }}>
                Recommendation: {verifyResult.verification?.recommendation?.toUpperCase() || '—'}
              </span>
            </div>

            <div className="rounded-lg border border-slate-700/40 bg-[#0f172a] p-3 text-sm text-slate-300">
              <p className="font-semibold text-slate-200 mb-1">AI Reasoning</p>
              <p>{verifyResult.verification?.reasoning || 'No reasoning provided.'}</p>
            </div>
          </div>

          {verifyResult.verification?.flags?.length > 0 && (
            <div className="rounded-xl border border-amber-800/40 bg-amber-950/10 p-4">
              <p className="mb-2 text-sm font-semibold text-amber-300">⚠ Detected Flags</p>
              <ul className="space-y-1">
                {verifyResult.verification.flags.map((f, i) => (
                  <li key={i} className="rounded-lg bg-amber-900/20 px-3 py-1.5 text-sm text-amber-200">{f}</li>
                ))}
              </ul>
            </div>
          )}

          {verifyResult.verification?.valueInconsistencies?.length > 0 && (
            <div className="rounded-xl border border-red-800/40 bg-red-950/10 p-4">
              <p className="mb-2 text-sm font-semibold text-red-300">Value Inconsistencies</p>
              <ul className="space-y-1">
                {verifyResult.verification.valueInconsistencies.map((v, i) => (
                  <li key={i} className="text-sm text-red-200">• {v}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="rounded-xl border border-slate-700/40 bg-[#0a1326] p-4">
            <p className="mb-3 text-sm font-semibold text-slate-200">
              Lab Values — {verifyResult.report?.reportType} ({formatDate(verifyResult.report?.createdAt)})
            </p>
            <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
              {(verifyResult.report?.values || []).map((v, i) => (
                <div key={`${v.parameter}-${i}`} className={`rounded-lg border p-2 text-sm ${
                  v.status === 'critical' || v.status === 'high' ? 'border-red-700/40 bg-red-950/20 text-red-200' :
                  v.status === 'low' ? 'border-amber-700/40 bg-amber-950/20 text-amber-200' :
                  'border-slate-700/30 bg-[#0f172a] text-slate-300'}`}>
                  <span>{v.parameter}: </span>
                  <span className="font-medium">{v.value} {v.unit}</span>
                  <span className="ml-2 text-xs text-slate-500">({v.normalMin ?? '?'}–{v.normalMax ?? '?'})</span>
                  {v.status !== 'normal' && (
                    <span className="ml-1 text-xs capitalize" style={{ color: v.status === 'critical' ? '#ef4444' : v.status === 'high' ? '#f97316' : '#f59e0b' }}>{v.status}</span>
                  )}
                </div>
              ))}
              {(!verifyResult.report?.values || verifyResult.report.values.length === 0) && (
                <p className="text-sm text-slate-500">No values recorded.</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );

  // ─── Section: Fraud Detection ───────────────────────────────────────────────
  const renderFraud = () => (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard title="Total Flagged" value={fraudData.stats?.total ?? 0} color="#ef4444" icon={AlertTriangle} />
        <StatCard title="Confirmed Fraud" value={fraudData.stats?.confirmedFraud ?? 0} color="#dc2626" icon={ShieldCheck} />
        <StatCard title="Under Investigation" value={fraudData.stats?.suspicious ?? 0} color="#f59e0b" icon={Search} />
      </div>

      <div className="rounded-xl border border-slate-700/40 bg-[#0a1326] p-4">
        <p className="mb-4 text-sm font-semibold text-slate-200">Fraud Attempts — Last 6 Months</p>
        <ResponsiveContainer width="100%" height={200}>
          <BarChart data={fraudData.monthlyData || []} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
            <XAxis dataKey="month" tick={{ fill: '#94a3b8', fontSize: 11 }} />
            <YAxis allowDecimals={false} tick={{ fill: '#94a3b8', fontSize: 11 }} />
            <Tooltip contentStyle={{ background: '#0f172a', border: '1px solid #334155', borderRadius: 8, color: '#e2e8f0' }} cursor={{ fill: '#06b6d410' }} />
            <Bar dataKey="count" fill="#ef4444" radius={[4, 4, 0, 0]} name="Fraud Alerts" />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="rounded-xl border border-slate-700/40 bg-[#0a1326] p-4">
        <p className="mb-3 text-sm font-semibold text-slate-200">Flagged Reports</p>
        <div className="space-y-3">
          {fraudData.alerts?.map((a) => (
            <div key={a._id} className="rounded-xl border border-slate-700/30 bg-[#0f172a] p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-semibold text-slate-200">{a.patientId?.name || 'Unknown'}</p>
                  <p className="text-xs font-mono text-cyan-300">{a.patientId?.healthId}</p>
                  <div className="mt-1"><FraudBadge status={a.aiVerificationStatus} /></div>
                  {a.fraudFlags?.length > 0 && (
                    <ul className="mt-2 space-y-0.5">
                      {a.fraudFlags.map((f, i) => <li key={i} className="text-xs text-amber-300">⚠ {f}</li>)}
                    </ul>
                  )}
                </div>
                <div className="flex flex-col gap-2">
                  <button onClick={() => handleFraudReview(a._id, 'fraud')} className="rounded border border-red-700/40 bg-red-950/30 px-2 py-0.5 text-xs text-red-300 hover:bg-red-900/40">Confirm Fraud</button>
                  <button onClick={() => handleFraudReview(a._id, 'clear')} className="rounded border border-emerald-700/40 bg-emerald-950/30 px-2 py-0.5 text-xs text-emerald-300 hover:bg-emerald-900/40">Mark Clear</button>
                </div>
              </div>
            </div>
          ))}
          {(!fraudData.alerts || fraudData.alerts.length === 0) && (
            <p className="py-6 text-center text-sm text-slate-500">No fraud alerts detected. All clear!</p>
          )}
        </div>
      </div>
    </div>
  );

  // ─── Section: Patient Records ───────────────────────────────────────────────
  const renderPatients = () => (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-700/40 bg-[#0a1326] p-4">
        <p className="mb-1 text-sm font-semibold text-slate-200">Consented Patients</p>
        <p className="mb-3 text-xs text-slate-500">Only patients with existing claims linked to your organisation.</p>
        <div className="flex gap-2">
          <input value={patientSearch} onChange={(e) => setPatientSearch(e.target.value)} placeholder="Search by name or Health ID"
            className="flex-1 rounded-lg border border-slate-600 bg-[#0f172a] px-3 py-2 text-sm text-white"
            onKeyDown={(e) => e.key === 'Enter' && loadPatients(patientSearch)} />
          <button onClick={() => loadPatients(patientSearch)} disabled={patientsBusy} className="rounded-lg bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 disabled:opacity-50">
            {patientsBusy ? '...' : 'Search'}
          </button>
        </div>
      </div>

      <div className="space-y-2">
        {patients.map((p) => (
          <button key={p._id} onClick={() => handleViewPatient(p)}
            className={`flex w-full flex-wrap items-center justify-between gap-2 rounded-xl border bg-[#0a1326] px-4 py-3 text-left text-sm hover:bg-slate-800/30 ${selectedPatient?._id === p._id ? 'border-cyan-700/40' : 'border-slate-700/40'}`}>
            <div>
              <p className="font-medium text-slate-200">{p.name}</p>
              <p className="text-xs font-mono text-cyan-300">{p.healthId}</p>
            </div>
            <div className="text-right text-xs text-slate-400">
              <p>{p.reportCount} reports · {p.claimCount} claims</p>
              <p>Since {formatDate(p.createdAt)}</p>
            </div>
            <ChevronRight className="h-4 w-4 text-slate-500" />
          </button>
        ))}
        {patients.length === 0 && <p className="text-sm text-slate-500 p-2">No consented patients found.</p>}
      </div>

      {selectedPatient && (
        <div className="rounded-xl border border-cyan-700/30 bg-[#0a1326] p-5">
          <div className="mb-3 flex items-center justify-between">
            <p className="font-semibold text-white">{selectedPatient.name} — Shared Reports</p>
            <button onClick={() => setSelectedPatient(null)} className="text-slate-400"><X className="h-4 w-4" /></button>
          </div>
          <p className="mb-3 text-xs text-slate-500">View-only. Full medical history is not accessible.</p>
          <div className="space-y-2">
            {patientReports.map((r) => (
              <div key={r._id} className="rounded-lg border border-slate-700/30 bg-[#0f172a] p-3 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-medium text-slate-200">{r.reportType}</p>
                  {r.aiAnalysis?.healthRiskScore != null && (
                    <span className="text-xs font-semibold" style={{ color: r.aiAnalysis?.riskLevel === 'critical' ? '#ef4444' : r.aiAnalysis?.riskLevel === 'high' ? '#f97316' : '#10b981' }}>
                      Risk: {r.aiAnalysis.healthRiskScore}
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500 mt-1">{formatDate(r.createdAt)}</p>
                {r.aiAnalysis?.summary && <p className="mt-2 text-xs text-slate-400">{r.aiAnalysis.summary}</p>}
              </div>
            ))}
            {patientReports.length === 0 && <p className="text-sm text-slate-500">No reports found.</p>}
          </div>
        </div>
      )}
    </div>
  );

  // ─── Section: Notifications ─────────────────────────────────────────────────
  const renderNotifications = () => (
    <div className="space-y-3">
      <p className="text-xs text-slate-500">Auto-refreshes every 30 seconds.</p>
      {notifications.map((n) => {
        const iconColor = n.type === 'fraud-flagged' ? '#ef4444' : n.type === 'claim-submitted' ? '#06b6d4' : n.type === 'claim-updated' ? '#10b981' : '#f59e0b';
        return (
          <div key={n._id} className={`rounded-xl border bg-[#0a1326] p-4 ${n.isRead ? 'border-slate-700/40' : 'border-cyan-700/40'}`}>
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="mt-0.5 rounded-lg p-1.5" style={{ background: `${iconColor}22` }}>
                  {n.type === 'fraud-flagged' ? <AlertTriangle className="h-4 w-4" style={{ color: iconColor }} /> :
                   n.type === 'claim-submitted' ? <ClipboardList className="h-4 w-4" style={{ color: iconColor }} /> :
                   n.type === 'report-shared' ? <FileSearch className="h-4 w-4" style={{ color: iconColor }} /> :
                   <Bell className="h-4 w-4" style={{ color: iconColor }} />}
                </div>
                <div>
                  <p className={`text-sm font-semibold ${n.isRead ? 'text-slate-300' : 'text-white'}`}>{n.title}</p>
                  <p className="text-sm text-slate-400">{n.message}</p>
                  <p className="mt-1 text-xs text-slate-500">{formatDate(n.createdAt)}</p>
                </div>
              </div>
              {!n.isRead && (
                <button onClick={() => handleMarkRead(n._id)} className="shrink-0 rounded-lg border border-cyan-700/40 bg-cyan-500/10 px-2 py-1 text-xs text-cyan-300">Mark read</button>
              )}
            </div>
          </div>
        );
      })}
      {notifications.length === 0 && <p className="text-sm text-slate-500 p-3">No notifications yet.</p>}
    </div>
  );

  // ─── Section: Profile ────────────────────────────────────────────────────────
  const renderProfile = () => (
    <div className="max-w-xl rounded-xl border border-slate-700/40 bg-[#0a1326] p-5">
      <p className="mb-4 text-lg font-semibold text-white">Insurance Provider Profile</p>
      <div className="space-y-2 text-sm text-slate-300">
        <p>Name: <span className="text-white">{user?.name}</span></p>
        <p>Email: <span className="text-white">{user?.email}</span></p>
        <p>Organisation: <span className="text-white">{user?.organisation || 'N/A'}</span></p>
        <p>Phone: <span className="text-white">{user?.phone || 'N/A'}</span></p>
        <p>Role: <span className="font-semibold text-cyan-300">Insurance Provider</span></p>
      </div>
    </div>
  );

  const renderActive = () => {
    if (loading) return (
      <div className="flex h-56 items-center justify-center text-slate-300">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Loading dashboard…
      </div>
    );
    switch (activeSection) {
      case 'home': return renderHome();
      case 'claims': return renderClaims();
      case 'verify': return renderVerify();
      case 'fraud': return renderFraud();
      case 'patients': return renderPatients();
      case 'notifications': return renderNotifications();
      case 'profile': return renderProfile();
      default: return renderHome();
    }
  };

  return (
    <div className="flex bg-[#0f172a]" style={{ minHeight: 'calc(100vh - 61px)' }}>
      {sidebarOpen && <div className="fixed inset-0 z-20 bg-black/60 md:hidden" onClick={() => setSidebarOpen(false)} />}

      <aside
        className={['fixed md:sticky top-[61px] z-30 flex w-64 flex-col border-r border-slate-700/50 bg-[#0a1326] transition-transform duration-300', sidebarOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'].join(' ')}
        style={{ height: 'calc(100vh - 61px)' }}
      >
        <div className="flex items-center gap-3 border-b border-slate-700/50 px-4 py-4">
          <div className="rounded-lg border border-cyan-500/40 bg-cyan-500/10 p-2">
            <ShieldCheck className="h-5 w-5 text-cyan-400" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-white">Insurance Portal</p>
            <p className="truncate text-xs text-slate-400">{user?.organisation || user?.name}</p>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-2 py-3">
          {NAV.map(({ id, label, icon: Icon }) => (
            <button key={id} onClick={() => { setActiveSection(id); setSidebarOpen(false); }}
              className={['mb-1 flex w-full items-center justify-between rounded-lg border px-3 py-2.5 text-sm',
                activeSection === id ? 'border-cyan-500/30 bg-cyan-500/15 text-cyan-300' : 'border-transparent text-slate-400 hover:bg-slate-700/30 hover:text-slate-200'].join(' ')}>
              <span className="flex items-center gap-3"><Icon className="h-4 w-4" />{label}</span>
              {id === 'notifications' && unreadCount > 0 && (
                <span className="rounded-full bg-cyan-500 px-1.5 py-0.5 text-[10px] font-bold text-slate-950">{unreadCount}</span>
              )}
              {id === 'fraud' && (fraudData.stats?.total ?? 0) > 0 && (
                <span className="rounded-full bg-red-500 px-1.5 py-0.5 text-[10px] font-bold text-white">{fraudData.stats.total}</span>
              )}
            </button>
          ))}
        </nav>

        <div className="space-y-2 border-t border-slate-700/50 p-3">
          <button onClick={loadAll} className="flex w-full items-center gap-2 rounded-lg border border-slate-700/40 bg-[#0f172a] px-3 py-2 text-sm text-slate-300">
            <Check className="h-4 w-4" /> Refresh Data
          </button>
          <button onClick={handleLogout} className="flex w-full items-center gap-2 rounded-lg border border-rose-800/50 bg-rose-950/30 px-3 py-2 text-sm text-rose-300">
            <LogOut className="h-4 w-4" /> Sign Out
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-center gap-3 border-b border-slate-700/50 bg-[#0a1326] px-4 py-3 md:hidden">
          <button onClick={() => setSidebarOpen((v) => !v)} className="text-slate-400 hover:text-white">
            {sidebarOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
          <span className="text-sm font-semibold text-white">{NAV.find((n) => n.id === activeSection)?.label}</span>
        </div>
        <main className="flex-1 overflow-y-auto p-4 md:p-6">{renderActive()}</main>
      </div>

      {showNewClaim && <NewClaimModal />}
    </div>
  );
}
