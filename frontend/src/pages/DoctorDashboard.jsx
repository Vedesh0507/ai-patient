import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bell,
  Brain,
  Check,
  ClipboardList,
  FilePlus2,
  FileText,
  HeartPulse,
  Home,
  Loader2,
  LogOut,
  Menu,
  Pill,
  QrCode,
  Search,
  ShieldAlert,
  Stethoscope,
  User,
  Users,
  X,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import QRCode from 'qrcode';
import toast from 'react-hot-toast';
import api from '../utils/api';
import { useAuth } from '../context/AuthContext';

const NAV_ITEMS = [
  { id: 'home', label: 'Dashboard', icon: Home },
  { id: 'search', label: 'Search Patient', icon: Search },
  { id: 'history', label: 'Patient History', icon: ClipboardList },
  { id: 'prescriptions', label: 'Prescriptions', icon: FilePlus2 },
  { id: 'drug-checker', label: 'Drug Interaction Checker', icon: Pill },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'profile', label: 'Profile', icon: User },
];

const FREQUENCIES = ['Once daily', 'Twice daily', 'Thrice daily'];
const INSTRUCTIONS = ['Before food', 'After food', 'With food'];

function riskColor(score) {
  if (score == null) return '#64748b';
  if (score <= 40) return '#10b981';
  if (score <= 70) return '#f59e0b';
  return '#ef4444';
}

function riskLabel(score) {
  if (score == null) return 'Unknown';
  if (score <= 40) return 'Excellent';
  if (score <= 70) return 'Moderate Risk';
  return 'High Risk';
}

function formatDate(date) {
  return new Date(date).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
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

function RiskRing({ score = 0 }) {
  const size = 130;
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const safeScore = Math.max(0, Math.min(100, score || 0));
  const offset = circumference - (safeScore / 100) * circumference;

  return (
    <div className="relative h-[130px] w-[130px]">
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={65} cy={65} r={radius} fill="none" stroke="#1e293b" strokeWidth={10} />
        <circle
          cx={65}
          cy={65}
          r={radius}
          fill="none"
          stroke={riskColor(score)}
          strokeWidth={10}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 0.8s ease' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <p className="text-3xl font-bold" style={{ color: riskColor(score) }}>{score ?? '--'}</p>
        <p className="text-[10px] text-slate-400">{riskLabel(score)}</p>
      </div>
    </div>
  );
}

function DrugResultCard({ result }) {
  if (!result) return null;

  const hasSevere = result.interactions?.some((i) => i.severity === 'severe');
  const hasModerate = result.interactions?.some((i) => i.severity === 'moderate');

  const tone = hasSevere
    ? { border: 'border-red-700/40', bg: 'bg-red-950/30', text: 'text-red-300', title: 'SEVERE interaction - Do not prescribe together' }
    : hasModerate
    ? { border: 'border-amber-700/40', bg: 'bg-amber-950/30', text: 'text-amber-300', title: 'Moderate interaction detected' }
    : { border: 'border-emerald-700/40', bg: 'bg-emerald-950/30', text: 'text-emerald-300', title: 'No dangerous interactions found' };

  return (
    <div className={`rounded-xl border ${tone.border} ${tone.bg} p-4`}>
      <p className={`text-sm font-semibold ${tone.text}`}>{tone.title}</p>
      <div className="mt-3 space-y-2">
        {(result.interactions || []).map((it, idx) => (
          <div key={`${it.medicineA}-${it.medicineB}-${idx}`} className="rounded-lg border border-slate-700/40 bg-[#0f172a] p-3 text-sm">
            <p className="font-semibold text-slate-200">{it.medicineA} + {it.medicineB}</p>
            <p className="text-xs text-slate-400">Severity: <span className="capitalize">{it.severity}</span></p>
            <p className="mt-1 text-slate-300">{it.effect}</p>
            {it.alternative ? <p className="mt-1 text-cyan-300">Alternative: {it.alternative}</p> : null}
          </div>
        ))}
      </div>
      {(result.warnings || []).length > 0 && (
        <ul className="mt-3 list-disc pl-5 text-sm text-slate-300">
          {result.warnings.map((w, i) => <li key={i}>{w}</li>)}
        </ul>
      )}
      {(result.recommendations || []).length > 0 && (
        <ul className="mt-3 list-disc pl-5 text-sm text-slate-300">
          {result.recommendations.map((r, i) => <li key={i}>{r}</li>)}
        </ul>
      )}
    </div>
  );
}

function PatientProfileTabs({ patientData, onSubmitPrescription }) {
  const [tab, setTab] = useState('reports');
  const [prescription, setPrescription] = useState({
    medicineName: '',
    dosage: '',
    frequency: FREQUENCIES[0],
    durationDays: 7,
    instructions: INSTRUCTIONS[0],
    doctorNotes: '',
  });
  const [checking, setChecking] = useState(false);
  const [interaction, setInteraction] = useState(null);

  const qrCanvasRef = useRef(null);

  useEffect(() => {
    if (!patientData?.patient?.healthId || !qrCanvasRef.current) return;
    QRCode.toCanvas(qrCanvasRef.current, patientData.patient.healthId, {
      width: 108,
      margin: 1,
      color: { dark: '#e2e8f0', light: '#0f172a' },
    });
  }, [patientData?.patient?.healthId]);

  const latestRisk = patientData?.healthRiskScore;

  const checkSingleInteraction = async (medicineName) => {
    if (!medicineName?.trim()) {
      setInteraction(null);
      return;
    }

    try {
      setChecking(true);
      const existingMeds = (patientData?.prescriptions || [])
        .flatMap((p) => p.medicines || [])
        .map((m) => m.medicineName)
        .filter(Boolean)
        .slice(0, 9);

      const medicines = [...new Set([...existingMeds, medicineName.trim()])];
      if (medicines.length < 2) {
        setInteraction(null);
        return;
      }
      const { data } = await api.post('/ai/drug-interaction', { medicines });
      setInteraction(data);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Drug interaction check failed.');
    } finally {
      setChecking(false);
    }
  };

  const handlePrescriptionSubmit = async (e) => {
    e.preventDefault();
    if (!prescription.medicineName.trim()) {
      toast.error('Medicine name is required.');
      return;
    }

    const severe = interaction?.interactions?.some((i) => i.severity === 'severe');
    const moderate = interaction?.interactions?.some((i) => i.severity === 'moderate');

    if (severe) {
      toast.error('Severe interaction found. Cannot prescribe this medicine combination.');
      return;
    }

    const allowModerateOverride = moderate
      ? window.confirm('Moderate interaction detected. Override and save prescription?')
      : false;

    await onSubmitPrescription(patientData.patient._id, [
      {
        medicineName: prescription.medicineName.trim(),
        dosage: prescription.dosage,
        frequency: prescription.frequency,
        durationDays: Number(prescription.durationDays),
        instructions: prescription.instructions,
      },
    ], prescription.doctorNotes, allowModerateOverride);

    setPrescription({
      medicineName: '',
      dosage: '',
      frequency: FREQUENCIES[0],
      durationDays: 7,
      instructions: INSTRUCTIONS[0],
      doctorNotes: '',
    });
    setInteraction(null);
  };

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-700/40 bg-[#0a1326] p-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-lg font-semibold text-white">{patientData?.patient?.name}</p>
            <p className="text-sm text-slate-400">Health ID: <span className="font-mono text-cyan-300">{patientData?.patient?.healthId}</span></p>
            <p className="text-xs text-slate-500">Age: {patientData?.patient?.age || 'N/A'} | Blood Group: {patientData?.patient?.bloodGroup || 'N/A'}</p>
          </div>
          <div className="flex items-center gap-4">
            <RiskRing score={latestRisk} />
            <canvas ref={qrCanvasRef} className="rounded-lg border border-slate-700/40 bg-[#0f172a] p-2" />
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {[
          ['reports', 'Lab Reports'],
          ['history', 'Medical History'],
          ['insights', 'AI Insights'],
          ['add', 'Add Prescription'],
        ].map(([id, label]) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={[
              'rounded-lg border px-3 py-2 text-sm',
              tab === id
                ? 'border-cyan-500/40 bg-cyan-500/10 text-cyan-300'
                : 'border-slate-700/40 bg-[#0a1326] text-slate-300',
            ].join(' ')}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'reports' && (
        <div className="space-y-3">
          {(patientData.labReports || []).map((r) => (
            <div key={r._id} className="rounded-xl border border-slate-700/40 bg-[#0a1326] p-4">
              <div className="flex items-center justify-between gap-4">
                <p className="font-semibold text-slate-200">{r.reportType}</p>
                <span className="text-xs text-slate-500">{formatDate(r.createdAt)}</span>
              </div>
              {r.values?.length > 0 && (
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-xs text-slate-400">
                        <th className="py-1 text-left">Parameter</th>
                        <th className="py-1 text-right">Value</th>
                        <th className="py-1 text-right">Range</th>
                      </tr>
                    </thead>
                    <tbody>
                      {r.values.map((v, i) => (
                        <tr key={i} className="border-t border-slate-700/30 text-slate-300">
                          <td className="py-1.5">{v.parameter}</td>
                          <td className="py-1.5 text-right">{v.value} {v.unit || ''}</td>
                          <td className="py-1.5 text-right text-xs">{v.normalMin ?? '-'} - {v.normalMax ?? '-'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              {r.aiAnalysis?.summary && (
                <div className="mt-3 rounded-lg border border-cyan-800/30 bg-cyan-500/5 p-3 text-sm text-slate-300">
                  <p className="font-semibold text-cyan-300">AI Summary</p>
                  <p className="mt-1">{r.aiAnalysis.summary}</p>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {tab === 'history' && (
        <div className="space-y-3">
          {(patientData.medicalHistory || []).length === 0 && (
            <div className="rounded-xl border border-slate-700/40 bg-[#0a1326] p-5 text-slate-400">No medical history records found.</div>
          )}
          {(patientData.medicalHistory || []).map((m) => (
            <div key={m._id} className="rounded-xl border border-slate-700/40 bg-[#0a1326] p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="font-semibold text-slate-200">{m.diagnosis}</p>
                <span className="text-xs text-slate-500">{formatDate(m.date)}</span>
              </div>
              {m.notes ? <p className="mt-2 text-sm text-slate-400">{m.notes}</p> : null}
            </div>
          ))}
        </div>
      )}

      {tab === 'insights' && (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {(patientData.labReports || []).slice(0, 4).map((r) => (
            <div key={r._id} className="rounded-xl border border-slate-700/40 bg-[#0a1326] p-4">
              <p className="text-sm font-semibold text-slate-200">{r.reportType}</p>
              <p className="mt-1 text-xs text-slate-500">{formatDate(r.createdAt)}</p>
              <p className="mt-2 text-sm" style={{ color: riskColor(r.aiAnalysis?.healthRiskScore) }}>
                Risk Score: {r.aiAnalysis?.healthRiskScore ?? 'N/A'}
              </p>
              {r.aiAnalysis?.predictions ? (
                <div className="mt-2 space-y-1 text-xs text-slate-400">
                  {Object.entries(r.aiAnalysis.predictions).map(([k, v]) => (
                    <p key={k} className="capitalize">{k}: {v}</p>
                  ))}
                </div>
              ) : null}
            </div>
          ))}
        </div>
      )}

      {tab === 'add' && (
        <div className="space-y-4 rounded-xl border border-slate-700/40 bg-[#0a1326] p-4">
          <form className="grid grid-cols-1 gap-3 md:grid-cols-2" onSubmit={handlePrescriptionSubmit}>
            <input
              value={prescription.medicineName}
              onChange={(e) => {
                const value = e.target.value;
                setPrescription((p) => ({ ...p, medicineName: value }));
                checkSingleInteraction(value);
              }}
              className="rounded-lg border border-slate-600 bg-[#0f172a] px-3 py-2 text-sm text-white"
              placeholder="Medicine Name"
              required
            />
            <input
              value={prescription.dosage}
              onChange={(e) => setPrescription((p) => ({ ...p, dosage: e.target.value }))}
              className="rounded-lg border border-slate-600 bg-[#0f172a] px-3 py-2 text-sm text-white"
              placeholder="Dosage"
              required
            />
            <select
              value={prescription.frequency}
              onChange={(e) => setPrescription((p) => ({ ...p, frequency: e.target.value }))}
              className="rounded-lg border border-slate-600 bg-[#0f172a] px-3 py-2 text-sm text-white"
            >
              {FREQUENCIES.map((f) => <option key={f}>{f}</option>)}
            </select>
            <input
              type="number"
              min={1}
              value={prescription.durationDays}
              onChange={(e) => setPrescription((p) => ({ ...p, durationDays: e.target.value }))}
              className="rounded-lg border border-slate-600 bg-[#0f172a] px-3 py-2 text-sm text-white"
              placeholder="Duration (days)"
              required
            />
            <select
              value={prescription.instructions}
              onChange={(e) => setPrescription((p) => ({ ...p, instructions: e.target.value }))}
              className="rounded-lg border border-slate-600 bg-[#0f172a] px-3 py-2 text-sm text-white"
            >
              {INSTRUCTIONS.map((i) => <option key={i}>{i}</option>)}
            </select>
            <textarea
              value={prescription.doctorNotes}
              onChange={(e) => setPrescription((p) => ({ ...p, doctorNotes: e.target.value }))}
              className="rounded-lg border border-slate-600 bg-[#0f172a] px-3 py-2 text-sm text-white md:col-span-2"
              rows={3}
              placeholder="Doctor Notes"
            />
            <button className="rounded-lg bg-cyan-500 px-4 py-2 font-semibold text-slate-950 md:col-span-2" type="submit">
              Save Prescription
            </button>
          </form>

          {checking ? <p className="text-xs text-slate-400">Checking interaction...</p> : null}
          <DrugResultCard result={interaction} />
        </div>
      )}
    </div>
  );
}

export default function DoctorDashboard() {
  const [activeSection, setActiveSection] = useState('home');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [patients, setPatients] = useState([]);
  const [requests, setRequests] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [searchHealthId, setSearchHealthId] = useState('');
  const [searchedPatient, setSearchedPatient] = useState(null);
  const [searching, setSearching] = useState(false);

  const [drugText, setDrugText] = useState('');
  const [drugList, setDrugList] = useState([]);
  const [drugResult, setDrugResult] = useState(null);
  const [checkingDrug, setCheckingDrug] = useState(false);

  const [historyPatient, setHistoryPatient] = useState(null);

  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const loadCoreData = useCallback(async () => {
    try {
      setLoading(true);
      const [patientsRes, reqRes, notifRes] = await Promise.all([
        api.get('/doctor/patients'),
        api.get('/doctor/access-requests'),
        api.get('/doctor/notifications'),
      ]);
      setPatients(patientsRes.data.patients || []);
      setRequests(reqRes.data.requests || []);
      setNotifications(notifRes.data.notifications || []);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load doctor dashboard data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCoreData();
  }, [loadCoreData]);

  useEffect(() => {
    const t = setInterval(async () => {
      try {
        const { data } = await api.get('/doctor/notifications');
        setNotifications(data.notifications || []);
      } catch {
        // keep silent for polling
      }
    }, 30000);

    return () => clearInterval(t);
  }, []);

  const stats = useMemo(() => {
    const today = new Date().toDateString();
    const seenToday = notifications.filter(
      (n) => n.type === 'new-prescription' && new Date(n.createdAt).toDateString() === today
    ).length;

    const pendingRequests = requests.filter((r) => r.status === 'pending').length;
    const criticalAlerts = patients.filter((p) => (p.latestRiskScore || 0) > 70).length;

    return {
      seenToday,
      pendingRequests,
      criticalAlerts,
      totalPatients: patients.length,
    };
  }, [notifications, patients, requests]);

  const timelineData = useMemo(() => {
    const map = new Map();
    for (const p of patients) {
      if (!p.lastReportAt) continue;
      const key = formatDate(p.lastReportAt);
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(p.latestRiskScore || 0);
    }
    return Array.from(map.entries()).map(([day, scores]) => ({
      day,
      avgRisk: Math.round(scores.reduce((a, b) => a + b, 0) / scores.length),
    }));
  }, [patients]);

  const criticalPatients = useMemo(
    () => patients.filter((p) => (p.latestRiskScore || 0) > 70).slice(0, 8),
    [patients]
  );

  const handleSearchPatient = async () => {
    if (!searchHealthId.trim()) return;
    try {
      setSearching(true);
      const { data } = await api.get(`/doctor/patient/${encodeURIComponent(searchHealthId.trim())}`);
      setSearchedPatient(data);
      if (data.hasConsent) {
        toast.success('Patient record access granted.');
      }
    } catch (err) {
      setSearchedPatient(null);
      toast.error(err.response?.data?.message || 'Patient search failed.');
    } finally {
      setSearching(false);
    }
  };

  const handleRequestAccess = async () => {
    if (!searchedPatient?.patient?._id) return;
    try {
      setBusy(true);
      await api.post('/doctor/request-access', {
        patientId: searchedPatient.patient._id,
        hospital: user?.organisation || 'Independent Practice',
      });
      toast.success('Access request sent. Waiting for patient approval...');
      setSearchedPatient((p) => ({ ...p, accessStatus: 'pending' }));
      loadCoreData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to send request.');
    } finally {
      setBusy(false);
    }
  };

  const handleRespondRequest = async (requestId, action) => {
    try {
      setBusy(true);
      await api.post(`/doctor/request-access/${requestId}/respond`, { action });
      toast.success(`Request ${action}d.`);
      loadCoreData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update request.');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitPrescription = async (patientId, medicines, notes, allowModerateOverride = false) => {
    try {
      setBusy(true);
      const { data } = await api.post('/doctor/prescription', {
        patientId,
        medicines,
        notes,
        diagnosis: 'Prescription by doctor',
        allowModerateOverride,
      });
      toast.success(data.message || 'Prescription saved.');
      loadCoreData();
    } catch (err) {
      const body = err.response?.data;
      if (body?.requiresOverride) {
        const approved = window.confirm('Moderate interaction detected. Save anyway?');
        if (approved) {
          return handleSubmitPrescription(patientId, medicines, notes, true);
        }
      }
      toast.error(body?.message || 'Failed to save prescription.');
    } finally {
      setBusy(false);
    }
  };

  const addMedicineToList = () => {
    const med = drugText.trim();
    if (!med) return;
    if (drugList.length >= 10) {
      toast.error('You can add up to 10 medicines.');
      return;
    }
    if (drugList.includes(med)) {
      toast.error('Medicine already added.');
      return;
    }
    setDrugList((prev) => [...prev, med]);
    setDrugText('');
  };

  const checkInteractions = async () => {
    if (drugList.length < 2) {
      toast.error('Add at least 2 medicines.');
      return;
    }

    try {
      setCheckingDrug(true);
      const { data } = await api.post('/ai/drug-interaction', { medicines: drugList });
      setDrugResult(data);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to check interactions.');
    } finally {
      setCheckingDrug(false);
    }
  };

  const markRead = async (id) => {
    try {
      await api.post(`/doctor/notifications/${id}/read`);
      setNotifications((prev) => prev.map((n) => (n._id === id ? { ...n, isRead: true } : n)));
    } catch {
      toast.error('Failed to mark as read.');
    }
  };

  const markAllRead = async () => {
    try {
      await api.post('/doctor/notifications/read-all');
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    } catch {
      toast.error('Failed to mark all as read.');
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const renderHome = () => (
    <div className="space-y-4">
      <div className="rounded-2xl border border-slate-700/40 bg-gradient-to-br from-[#0a1326] to-[#0f172a] p-5">
        <h2 className="text-2xl font-bold text-white">Welcome, Dr. {user?.name}</h2>
        <p className="mt-1 text-sm text-slate-400">Monitor patient activity, pending consent requests, and critical risk alerts in one place.</p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard title="Patients Seen Today" value={stats.seenToday} color="#06b6d4" icon={Stethoscope} />
        <StatCard title="Pending Access Requests" value={stats.pendingRequests} color="#f59e0b" icon={ShieldAlert} />
        <StatCard title="Critical Alerts" value={stats.criticalAlerts} color="#ef4444" icon={HeartPulse} />
        <StatCard title="Total Patients" value={stats.totalPatients} color="#10b981" icon={Users} />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-700/40 bg-[#0a1326] p-4">
          <p className="mb-3 text-sm font-semibold text-slate-200">Recent Patient Activity</p>
          <div className="space-y-2">
            {notifications.slice(0, 8).map((n) => (
              <div key={n._id} className="rounded-lg border border-slate-700/30 bg-[#0f172a] p-3 text-sm">
                <p className="font-medium text-slate-200">{n.title}</p>
                <p className="text-slate-400">{n.message}</p>
                <p className="mt-1 text-xs text-slate-500">{formatDate(n.createdAt)}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-slate-700/40 bg-[#0a1326] p-4">
          <p className="mb-3 text-sm font-semibold text-slate-200">Pending Access Requests</p>
          <div className="space-y-2">
            {requests.filter((r) => r.status === 'pending').slice(0, 8).map((r) => (
              <div key={r._id} className="rounded-lg border border-slate-700/30 bg-[#0f172a] p-3">
                <p className="text-sm text-slate-200">{r.patientId?.name || 'Unknown patient'} ({r.patientId?.healthId || 'N/A'})</p>
                <div className="mt-2 flex gap-2">
                  <button
                    onClick={() => handleRespondRequest(r._id, 'approve')}
                    className="rounded-lg border border-emerald-700/40 bg-emerald-500/10 px-2.5 py-1 text-xs text-emerald-300"
                  >
                    Approve
                  </button>
                  <button
                    onClick={() => handleRespondRequest(r._id, 'reject')}
                    className="rounded-lg border border-rose-700/40 bg-rose-500/10 px-2.5 py-1 text-xs text-rose-300"
                  >
                    Reject
                  </button>
                </div>
              </div>
            ))}
            {requests.filter((r) => r.status === 'pending').length === 0 && (
              <p className="text-sm text-slate-500">No pending requests.</p>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-700/40 bg-[#0a1326] p-4">
          <p className="mb-3 text-sm font-semibold text-slate-200">Critical Lab Alerts</p>
          <div className="space-y-2">
            {criticalPatients.map((p) => (
              <div key={p._id} className="rounded-lg border border-red-700/30 bg-red-950/20 p-3">
                <p className="text-sm font-semibold text-red-300">{p.name}</p>
                <p className="text-xs text-red-200">Risk Score: {p.latestRiskScore} | {p.lastReportType || 'Lab Report'}</p>
              </div>
            ))}
            {criticalPatients.length === 0 && <p className="text-sm text-slate-500">No critical alerts right now.</p>}
          </div>
        </div>

        <div className="rounded-xl border border-slate-700/40 bg-[#0a1326] p-4">
          <p className="mb-3 text-sm font-semibold text-slate-200">Risk Trend</p>
          <ResponsiveContainer width="100%" height={210}>
            <AreaChart data={timelineData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis dataKey="day" tick={{ fill: '#94a3b8', fontSize: 11 }} />
              <YAxis domain={[0, 100]} tick={{ fill: '#94a3b8', fontSize: 11 }} />
              <Tooltip />
              <Area type="monotone" dataKey="avgRisk" stroke="#06b6d4" fill="#06b6d433" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );

  const renderSearch = () => (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-700/40 bg-[#0a1326] p-5">
        <p className="mb-3 text-sm font-semibold text-slate-200">Enter Patient Health ID or scan QR</p>
        <div className="flex flex-wrap gap-2">
          <input
            value={searchHealthId}
            onChange={(e) => setSearchHealthId(e.target.value.toUpperCase())}
            placeholder="SCET-2026-XXXXX"
            className="min-w-[260px] flex-1 rounded-lg border border-slate-600 bg-[#0f172a] px-3 py-2 text-sm text-white"
          />
          <button onClick={handleSearchPatient} className="rounded-lg bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950">
            {searching ? 'Searching...' : 'Search'}
          </button>
        </div>
      </div>

      {searchedPatient && !searchedPatient.hasConsent && (
        <div className="rounded-xl border border-amber-700/30 bg-amber-950/20 p-4">
          <p className="text-lg font-semibold text-white">{searchedPatient.patient?.name}</p>
          <p className="text-sm text-slate-300">Health ID: {searchedPatient.patient?.healthId}</p>
          {searchedPatient.accessStatus === 'pending' ? (
            <p className="mt-2 text-amber-300">Waiting for patient approval...</p>
          ) : (
            <button
              onClick={handleRequestAccess}
              disabled={busy}
              className="mt-3 rounded-lg border border-cyan-600/40 bg-cyan-500/10 px-3 py-2 text-sm text-cyan-300"
            >
              Request Access
            </button>
          )}
        </div>
      )}

      {searchedPatient?.hasConsent && (
        <PatientProfileTabs patientData={searchedPatient} onSubmitPrescription={handleSubmitPrescription} />
      )}
    </div>
  );

  const renderHistory = () => (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-700/40 bg-[#0a1326] p-4">
        <p className="mb-3 text-sm font-semibold text-slate-200">Patients You Can Access</p>
        <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
          {patients.map((p) => (
            <button
              key={p._id}
              onClick={() => setHistoryPatient(p)}
              className="rounded-lg border border-slate-700/40 bg-[#0f172a] p-3 text-left hover:border-cyan-600/40"
            >
              <p className="font-medium text-slate-200">{p.name}</p>
              <p className="text-xs text-slate-500">{p.healthId}</p>
            </button>
          ))}
        </div>
      </div>

      {historyPatient && (
        <div className="rounded-xl border border-slate-700/40 bg-[#0a1326] p-4">
          <p className="text-sm text-slate-400">Use Search Patient to open full profile for {historyPatient.name}.</p>
        </div>
      )}
    </div>
  );

  const renderPrescriptions = () => (
    <div className="space-y-3">
      <p className="text-sm text-slate-400">Open a patient in Search Patient and use the Add Prescription tab for full interaction-safe prescribing.</p>
      <div className="rounded-xl border border-slate-700/40 bg-[#0a1326] p-4">
        <div className="space-y-2">
          {notifications.filter((n) => n.type === 'new-prescription').slice(0, 20).map((n) => (
            <div key={n._id} className="rounded-lg border border-slate-700/30 bg-[#0f172a] p-3">
              <p className="text-sm font-semibold text-slate-200">{n.title}</p>
              <p className="text-sm text-slate-400">{n.message}</p>
              <p className="text-xs text-slate-500">{formatDate(n.createdAt)}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );

  const renderDrugChecker = () => (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-700/40 bg-[#0a1326] p-5">
        <p className="mb-3 text-sm font-semibold text-slate-200">Drug Interaction Checker</p>
        <div className="flex flex-wrap gap-2">
          <input
            value={drugText}
            onChange={(e) => setDrugText(e.target.value)}
            placeholder="Type medicine name"
            className="min-w-[240px] flex-1 rounded-lg border border-slate-600 bg-[#0f172a] px-3 py-2 text-sm text-white"
          />
          <button onClick={addMedicineToList} className="rounded-lg border border-cyan-700/40 bg-cyan-500/10 px-3 py-2 text-sm text-cyan-300">Add</button>
          <button onClick={checkInteractions} className="rounded-lg bg-cyan-500 px-3 py-2 text-sm font-semibold text-slate-950">Check Interactions</button>
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          {drugList.map((d) => (
            <span key={d} className="rounded-full border border-slate-700/40 bg-[#0f172a] px-3 py-1 text-xs text-slate-300">{d}</span>
          ))}
        </div>
      </div>

      {checkingDrug ? (
        <div className="flex items-center gap-2 rounded-xl border border-cyan-700/30 bg-cyan-500/5 p-4 text-cyan-300">
          <Loader2 className="h-4 w-4 animate-spin" /> Checking interactions...
        </div>
      ) : (
        <DrugResultCard result={drugResult} />
      )}
    </div>
  );

  const renderNotifications = () => (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-400">All doctor notifications (auto-refresh every 30 seconds)</p>
        <button onClick={markAllRead} className="rounded-lg border border-slate-600/50 bg-slate-800/60 px-3 py-2 text-xs text-slate-300">Mark all as read</button>
      </div>

      <div className="space-y-2">
        {notifications.map((n) => (
          <div key={n._id} className="rounded-xl border border-slate-700/40 bg-[#0a1326] p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-semibold text-slate-200">{n.title}</p>
                <p className="text-sm text-slate-400">{n.message}</p>
                <p className="mt-1 text-xs text-slate-500">{formatDate(n.createdAt)}</p>
              </div>
              {!n.isRead && (
                <button onClick={() => markRead(n._id)} className="rounded-lg border border-cyan-700/40 bg-cyan-500/10 px-2 py-1 text-xs text-cyan-300">Mark read</button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  const renderProfile = () => (
    <div className="max-w-xl rounded-xl border border-slate-700/40 bg-[#0a1326] p-5">
      <p className="text-lg font-semibold text-white">Doctor Profile</p>
      <div className="mt-4 space-y-2 text-sm">
        <p className="text-slate-300">Name: {user?.name}</p>
        <p className="text-slate-300">Email: {user?.email}</p>
        <p className="text-slate-300">Specialization: {user?.specialization || 'N/A'}</p>
        <p className="text-slate-300">Organisation: {user?.organisation || 'N/A'}</p>
      </div>
    </div>
  );

  const renderActive = () => {
    if (loading) {
      return (
        <div className="flex h-40 items-center justify-center text-slate-300">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Loading doctor dashboard...
        </div>
      );
    }

    switch (activeSection) {
      case 'home':
        return renderHome();
      case 'search':
        return renderSearch();
      case 'history':
        return renderHistory();
      case 'prescriptions':
        return renderPrescriptions();
      case 'drug-checker':
        return renderDrugChecker();
      case 'notifications':
        return renderNotifications();
      case 'profile':
        return renderProfile();
      default:
        return renderHome();
    }
  };

  return (
    <div className="flex bg-[#0f172a]" style={{ minHeight: 'calc(100vh - 61px)' }}>
      {sidebarOpen && <div className="fixed inset-0 z-20 bg-black/60 md:hidden" onClick={() => setSidebarOpen(false)} />}

      <aside
        className={[
          'fixed md:sticky top-[61px] z-30 flex w-64 flex-col border-r border-slate-700/50 bg-[#0a1326] transition-transform duration-300',
          sidebarOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0',
        ].join(' ')}
        style={{ height: 'calc(100vh - 61px)' }}
      >
        <div className="flex items-center gap-3 border-b border-slate-700/50 px-4 py-4">
          <div className="rounded-lg border border-cyan-500/40 bg-cyan-500/10 p-2">
            <HeartPulse className="h-5 w-5 text-cyan-400" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-white">Doctor Portal</p>
            <p className="truncate text-xs text-slate-400">Dr. {user?.name}</p>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-2 py-3">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => {
                setActiveSection(id);
                setSidebarOpen(false);
              }}
              className={[
                'mb-1 flex w-full items-center gap-3 rounded-lg border px-3 py-2.5 text-sm',
                activeSection === id
                  ? 'border-cyan-500/30 bg-cyan-500/15 text-cyan-300'
                  : 'border-transparent text-slate-400 hover:bg-slate-700/30 hover:text-slate-200',
              ].join(' ')}
            >
              <Icon className="h-4 w-4" />
              {label}
            </button>
          ))}
        </nav>

        <div className="space-y-2 border-t border-slate-700/50 p-3">
          <button onClick={loadCoreData} className="flex w-full items-center gap-2 rounded-lg border border-slate-700/40 bg-[#0f172a] px-3 py-2 text-sm text-slate-300">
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
          <span className="text-sm font-semibold text-white">{NAV_ITEMS.find((n) => n.id === activeSection)?.label}</span>
        </div>

        <main className="flex-1 overflow-y-auto p-4 md:p-6">
          {busy && (
            <div className="mb-4 rounded-lg border border-cyan-700/30 bg-cyan-500/5 p-3 text-xs text-cyan-300">
              Processing request...
            </div>
          )}
          {renderActive()}
        </main>
      </div>
    </div>
  );
}
