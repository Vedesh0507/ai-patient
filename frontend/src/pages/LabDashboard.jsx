import {
  Bell,
  Check,
  ChevronRight,
  ClipboardList,
  FileText,
  HeartPulse,
  Home,
  Loader2,
  LogOut,
  Menu,
  Pencil,
  Search,
  Upload,
  User,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../utils/api';

const NAV = [
  { id: 'home', label: 'Dashboard', icon: Home },
  { id: 'upload', label: 'Upload Report', icon: Upload },
  { id: 'uploads', label: 'My Uploads', icon: ClipboardList },
  { id: 'search', label: 'Search Patient', icon: Search },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'profile', label: 'Profile', icon: User },
];

const REPORT_TYPES = [
  'Blood Test',
  'Urine Test',
  'Lipid Panel',
  'Thyroid Test',
  'Liver Function',
  'Kidney Function',
];

const FIELD_DEFS = {
  'Blood Test': [
    { name: 'Hemoglobin', unit: 'g/dL', normalMin: 12, normalMax: 17.5, hint: 'Normal: 13.5–17.5 (male), 12–15.5 (female) g/dL' },
    { name: 'WBC Count', unit: 'cells/mcL', normalMin: 4500, normalMax: 11000, hint: 'Normal: 4,500–11,000 cells/mcL' },
    { name: 'RBC Count', unit: 'million/mcL', normalMin: 4.5, normalMax: 5.5, hint: 'Normal: 4.5–5.5 million/mcL' },
    { name: 'Platelets', unit: '/mcL', normalMin: 150000, normalMax: 400000, hint: 'Normal: 150,000–400,000/mcL' },
    { name: 'Blood Sugar Fasting', unit: 'mg/dL', normalMin: 70, normalMax: 100, hint: 'Normal: 70–100 mg/dL' },
    { name: 'HbA1c', unit: '%', normalMin: 3.5, normalMax: 5.7, hint: 'Normal: below 5.7%' },
    { name: 'Blood Pressure Systolic', unit: 'mmHg', normalMin: 90, normalMax: 120, hint: 'Normal: below 120 mmHg' },
    { name: 'Blood Pressure Diastolic', unit: 'mmHg', normalMin: 60, normalMax: 80, hint: 'Normal: below 80 mmHg' },
    { name: 'Creatinine', unit: 'mg/dL', normalMin: 0.6, normalMax: 1.2, hint: 'Normal: 0.6–1.2 mg/dL' },
    { name: 'Hemoglobin A1C', unit: '%', normalMin: 3.5, normalMax: 5.7, hint: 'Normal: below 5.7%' },
  ],
  'Urine Test': [
    { name: 'pH', unit: '', normalMin: 4.5, normalMax: 8, hint: 'Normal: 4.5–8' },
    { name: 'Specific Gravity', unit: '', normalMin: 1.005, normalMax: 1.03, hint: 'Normal: 1.005–1.030' },
    { name: 'Glucose (Urine)', unit: 'mg/dL', normalMin: 0, normalMax: 15, hint: 'Normal: 0–15 mg/dL' },
    { name: 'Protein (Urine)', unit: 'mg/dL', normalMin: 0, normalMax: 8, hint: 'Normal: 0–8 mg/dL' },
    { name: 'RBC (Urine)', unit: '/hpf', normalMin: 0, normalMax: 3, hint: 'Normal: 0–3/hpf' },
    { name: 'WBC (Urine)', unit: '/hpf', normalMin: 0, normalMax: 5, hint: 'Normal: 0–5/hpf' },
  ],
  'Lipid Panel': [
    { name: 'Total Cholesterol', unit: 'mg/dL', normalMin: 100, normalMax: 200, hint: 'Normal: below 200 mg/dL' },
    { name: 'LDL', unit: 'mg/dL', normalMin: 0, normalMax: 100, hint: 'Normal: below 100 mg/dL' },
    { name: 'HDL', unit: 'mg/dL', normalMin: 40, normalMax: 80, hint: 'Normal: 40–80 mg/dL' },
    { name: 'Triglycerides', unit: 'mg/dL', normalMin: 0, normalMax: 150, hint: 'Normal: below 150 mg/dL' },
    { name: 'VLDL', unit: 'mg/dL', normalMin: 2, normalMax: 30, hint: 'Normal: 2–30 mg/dL' },
  ],
  'Thyroid Test': [
    { name: 'TSH', unit: 'mIU/L', normalMin: 0.4, normalMax: 4, hint: 'Normal: 0.4–4.0 mIU/L' },
    { name: 'T3 (Triiodothyronine)', unit: 'ng/dL', normalMin: 80, normalMax: 200, hint: 'Normal: 80–200 ng/dL' },
    { name: 'T4 (Thyroxine)', unit: 'μg/dL', normalMin: 5.1, normalMax: 14.1, hint: 'Normal: 5.1–14.1 μg/dL' },
    { name: 'Free T3', unit: 'pg/mL', normalMin: 2.3, normalMax: 4.2, hint: 'Normal: 2.3–4.2 pg/mL' },
    { name: 'Free T4', unit: 'ng/dL', normalMin: 0.89, normalMax: 1.76, hint: 'Normal: 0.89–1.76 ng/dL' },
  ],
  'Liver Function': [
    { name: 'ALT (SGPT)', unit: 'U/L', normalMin: 7, normalMax: 56, hint: 'Normal: 7–56 U/L' },
    { name: 'AST (SGOT)', unit: 'U/L', normalMin: 10, normalMax: 40, hint: 'Normal: 10–40 U/L' },
    { name: 'Bilirubin Total', unit: 'mg/dL', normalMin: 0.1, normalMax: 1.2, hint: 'Normal: 0.1–1.2 mg/dL' },
    { name: 'Alkaline Phosphatase', unit: 'U/L', normalMin: 44, normalMax: 147, hint: 'Normal: 44–147 U/L' },
    { name: 'Albumin', unit: 'g/dL', normalMin: 3.4, normalMax: 5.4, hint: 'Normal: 3.4–5.4 g/dL' },
    { name: 'GGT', unit: 'U/L', normalMin: 9, normalMax: 48, hint: 'Normal: 9–48 U/L' },
  ],
  'Kidney Function': [
    { name: 'Creatinine', unit: 'mg/dL', normalMin: 0.6, normalMax: 1.2, hint: 'Normal: 0.6–1.2 mg/dL' },
    { name: 'BUN', unit: 'mg/dL', normalMin: 7, normalMax: 20, hint: 'Normal: 7–20 mg/dL' },
    { name: 'eGFR', unit: 'mL/min', normalMin: 60, normalMax: 120, hint: 'Normal: 60–120 mL/min' },
    { name: 'Uric Acid', unit: 'mg/dL', normalMin: 2.4, normalMax: 6, hint: 'Normal: 2.4–6.0 mg/dL' },
    { name: 'Sodium', unit: 'mEq/L', normalMin: 135, normalMax: 145, hint: 'Normal: 135–145 mEq/L' },
    { name: 'Potassium', unit: 'mEq/L', normalMin: 3.5, normalMax: 5, hint: 'Normal: 3.5–5.0 mEq/L' },
  ],
};

const STEPS = ['Find Patient', 'Report Details', 'Lab Values', 'Upload PDF', 'Review & Submit'];

const RISK_COLORS = { low: '#10b981', moderate: '#f59e0b', high: '#ef4444', critical: '#dc2626', unknown: '#64748b' };

function formatDate(d) {
  return new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

function isAbnormal(value, normalMin, normalMax) {
  const v = Number(value);
  if (isNaN(v) || normalMin == null || normalMax == null) return false;
  return v < normalMin || v > normalMax;
}

function StatusBadge({ status }) {
  const map = {
    pending: { color: '#94a3b8', label: 'Pending' },
    processing: { color: '#06b6d4', label: 'Analyzing…' },
    completed: { color: '#10b981', label: 'Analyzed' },
    failed: { color: '#ef4444', label: 'Failed' },
  };
  const s = map[status] || map.pending;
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

function StepIndicator({ step, total }) {
  return (
    <div className="mb-6 flex items-center gap-0">
      {STEPS.map((label, i) => {
        const done = i < step;
        const active = i === step;
        return (
          <div key={label} className="flex flex-1 flex-col items-center">
            <div className="flex w-full items-center">
              {i > 0 && <div className={`h-0.5 flex-1 rounded-full ${done ? 'bg-cyan-500' : 'bg-slate-700'}`} />}
              <div
                className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ${
                  done ? 'bg-cyan-500 text-slate-950' : active ? 'border-2 border-cyan-500 text-cyan-300' : 'border border-slate-600 text-slate-500'
                }`}
              >
                {done ? <Check className="h-3.5 w-3.5" /> : i + 1}
              </div>
              {i < total - 1 && <div className={`h-0.5 flex-1 rounded-full ${done ? 'bg-cyan-500' : 'bg-slate-700'}`} />}
            </div>
            <p className={`mt-1 hidden text-center text-[10px] sm:block ${active ? 'text-cyan-300' : done ? 'text-slate-400' : 'text-slate-600'}`}>
              {label}
            </p>
          </div>
        );
      })}
    </div>
  );
}

export default function LabDashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [activeSection, setActiveSection] = useState('home');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  const [uploadStep, setUploadStep] = useState(0);
  const [searchId, setSearchId] = useState('');
  const [searchResult, setSearchResult] = useState(null);
  const [searchBusy, setSearchBusy] = useState(false);
  const [confirmedPatient, setConfirmedPatient] = useState(null);

  const [reportType, setReportType] = useState(REPORT_TYPES[0]);
  const [collectionDate, setCollectionDate] = useState(new Date().toISOString().split('T')[0]);
  const [labName, setLabName] = useState('');

  const [fieldValues, setFieldValues] = useState({});
  const [pdfFile, setPdfFile] = useState(null);
  const [uploading, setUploading] = useState(false);

  const fileInputRef = useRef(null);

  const [filterFrom, setFilterFrom] = useState('');
  const [filterTo, setFilterTo] = useState('');
  const [filterType, setFilterType] = useState('');
  const [filterRisk, setFilterRisk] = useState('');

  const [reports, setReports] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [editingReport, setEditingReport] = useState(null);

  const [labSearchId, setLabSearchId] = useState('');
  const [labSearchResult, setLabSearchResult] = useState(null);
  const [labSearchBusy, setLabSearchBusy] = useState(false);

  const loadData = useCallback(async () => {
    if (!user?._id) return;
    try {
      setLoading(true);
      const [rRes, nRes] = await Promise.all([
        api.get(`/reports/labtech/${user._id}`),
        api.get(`/reports/labtech/${user._id}/notifications`),
      ]);
      setReports(rRes.data.reports || []);
      setNotifications(nRes.data.notifications || []);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load data.');
    } finally {
      setLoading(false);
    }
  }, [user?._id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (!user?._id) return;
    const t = setInterval(async () => {
      try {
        const { data } = await api.get(`/reports/labtech/${user._id}/notifications`);
        setNotifications(data.notifications || []);
      } catch { /* silent */ }
    }, 30000);
    return () => clearInterval(t);
  }, [user?._id]);

  const stats = useMemo(() => {
    const today = new Date().toDateString();
    const todayCount = reports.filter((r) => new Date(r.createdAt).toDateString() === today).length;
    const thisMonth = new Date();
    const monthCount = reports.filter((r) => {
      const d = new Date(r.createdAt);
      return d.getMonth() === thisMonth.getMonth() && d.getFullYear() === thisMonth.getFullYear();
    }).length;
    const pending = reports.filter((r) => r.analysisStatus === 'pending' || r.analysisStatus === 'processing').length;
    const critical = reports.filter((r) => r.aiAnalysis?.riskLevel === 'critical' || r.values?.some((v) => v.status === 'critical')).length;
    return { todayCount, monthCount, pending, critical };
  }, [reports]);

  const filteredReports = useMemo(() => {
    return reports.filter((r) => {
      if (filterType && r.reportType !== filterType) return false;
      if (filterRisk && r.aiAnalysis?.riskLevel !== filterRisk) return false;
      if (filterFrom && new Date(r.createdAt) < new Date(filterFrom)) return false;
      if (filterTo) {
        const d = new Date(filterTo);
        d.setHours(23, 59, 59, 999);
        if (new Date(r.createdAt) > d) return false;
      }
      return true;
    });
  }, [reports, filterType, filterRisk, filterFrom, filterTo]);

  const resetUpload = () => {
    setUploadStep(0);
    setSearchId('');
    setSearchResult(null);
    setConfirmedPatient(null);
    setReportType(REPORT_TYPES[0]);
    setCollectionDate(new Date().toISOString().split('T')[0]);
    setLabName('');
    setFieldValues({});
    setPdfFile(null);
  };

  const handlePatientSearch = async () => {
    if (!searchId.trim()) return;
    try {
      setSearchBusy(true);
      const { data } = await api.get(`/reports/search-patient/${encodeURIComponent(searchId.trim())}`);
      setSearchResult(data.patient);
    } catch (err) {
      setSearchResult(null);
      toast.error(err.response?.data?.message || 'Patient not found.');
    } finally {
      setSearchBusy(false);
    }
  };

  const handleConfirmPatient = (yes) => {
    if (!yes) {
      setSearchResult(null);
      setSearchId('');
      return;
    }
    setConfirmedPatient(searchResult);
    setUploadStep(1);
  };

  const currentFields = FIELD_DEFS[reportType] || FIELD_DEFS['Blood Test'];

  const handleValueChange = (name, value) => {
    setFieldValues((prev) => ({ ...prev, [name]: value }));
  };

  const handleFileDrop = (e) => {
    e.preventDefault();
    const file = e.dataTransfer?.files?.[0];
    if (file?.type === 'application/pdf') setPdfFile(file);
    else toast.error('Only PDF files are accepted.');
  };

  const buildValues = () =>
    currentFields
      .filter((f) => fieldValues[f.name] !== '' && fieldValues[f.name] != null)
      .map((f) => ({
        parameter: f.name,
        value: Number(fieldValues[f.name]),
        unit: f.unit,
        normalMin: f.normalMin,
        normalMax: f.normalMax,
      }));

  const handleSubmitReport = async () => {
    const values = buildValues();
    if (values.length === 0) {
      toast.error('Please enter at least one lab value.');
      return;
    }
    try {
      setUploading(true);
      await api.post('/reports/upload', {
        patientHealthId: confirmedPatient.healthId,
        reportType,
        collectionDate,
        labName: labName || user?.organisation || user?.name || 'Lab',
        values,
        pdfFileName: pdfFile?.name || '',
      });
      toast.success('Report uploaded! AI analysis started...');
      resetUpload();
      setActiveSection('uploads');
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleMarkRead = async (notificationId) => {
    try {
      await api.post(`/reports/labtech/notifications/${notificationId}/read`);
      setNotifications((prev) => prev.map((n) => (n._id === notificationId ? { ...n, isRead: true } : n)));
    } catch {
      toast.error('Failed to mark as read.');
    }
  };

  const handleLabSearch = async () => {
    if (!labSearchId.trim()) return;
    try {
      setLabSearchBusy(true);
      const [patRes, rpRes] = await Promise.all([
        api.get(`/reports/search-patient/${encodeURIComponent(labSearchId.trim())}`),
        api.get(`/reports/patient/${encodeURIComponent(labSearchId.trim())}`).catch(() => ({ data: { reports: [] } })),
      ]);
      const pData = patRes.data.patient || patRes.data;
      const rData = rpRes?.data?.reports || [];
      setLabSearchResult({ patient: pData, reports: rData });
    } catch (err) {
      setLabSearchResult(null);
      toast.error(err.response?.data?.message || 'Patient not found.');
    } finally {
      setLabSearchBusy(false);
    }
  };

  const canEdit = (r) => Date.now() - new Date(r.createdAt).getTime() < 60 * 60 * 1000;

  const handleLogout = () => { logout(); navigate('/'); };

  const renderHome = () => (
    <div className="space-y-4">
      <div className="flex items-center justify-between rounded-2xl border border-slate-700/40 bg-gradient-to-br from-[#0a1326] to-[#0f172a] p-5">
        <div>
          <h2 className="text-2xl font-bold text-white">Welcome, {user?.name}</h2>
          <p className="mt-1 text-sm text-slate-400">Upload lab reports and track AI analysis across your patients.</p>
        </div>
        <button onClick={() => { resetUpload(); setActiveSection('upload'); }} className="rounded-xl bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950">
          + Upload Report
        </button>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard title="Reports Uploaded Today" value={stats.todayCount} color="#06b6d4" icon={Upload} />
        <StatCard title="Total This Month" value={stats.monthCount} color="#10b981" icon={FileText} />
        <StatCard title="Pending AI Analysis" value={stats.pending} color="#f59e0b" icon={Loader2} />
        <StatCard title="Critical Reports Found" value={stats.critical} color="#ef4444" icon={HeartPulse} />
      </div>

      <div className="rounded-xl border border-slate-700/40 bg-[#0a1326] p-4">
        <p className="mb-3 text-sm font-semibold text-slate-200">Recent Uploads</p>
        <div className="space-y-2">
          {reports.slice(0, 10).map((r) => (
            <div key={r._id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-700/30 bg-[#0f172a] px-3 py-2.5 text-sm">
              <div>
                <p className="font-medium text-slate-200">{r.patientId?.name || 'Patient'}</p>
                <p className="text-xs text-slate-500">{r.reportType} · {formatDate(r.createdAt)}</p>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge status={r.analysisStatus} />
                {r.aiAnalysis?.healthRiskScore != null && (
                  <span className="text-xs font-semibold" style={{ color: RISK_COLORS[r.aiAnalysis?.riskLevel || 'low'] }}>
                    Risk: {r.aiAnalysis.healthRiskScore}
                  </span>
                )}
              </div>
            </div>
          ))}
          {reports.length === 0 && <p className="text-sm text-slate-500">No reports uploaded yet.</p>}
        </div>
      </div>
    </div>
  );

  const renderUpload = () => (
    <div className="mx-auto max-w-2xl space-y-4">
      <h2 className="text-xl font-bold text-white">Upload Lab Report</h2>
      <StepIndicator step={uploadStep} total={STEPS.length} />

      {uploadStep === 0 && (
        <div className="rounded-xl border border-slate-700/40 bg-[#0a1326] p-5 space-y-4">
          <p className="text-sm font-semibold text-slate-200">Step 1 — Find Patient</p>
          <div className="flex gap-2">
            <input
              value={searchId}
              onChange={(e) => setSearchId(e.target.value.toUpperCase())}
              placeholder="Enter Patient Health ID (SCET-2026-XXXXX)"
              className="flex-1 rounded-lg border border-slate-600 bg-[#0f172a] px-3 py-2 text-sm text-white"
            />
            <button onClick={handlePatientSearch} className="rounded-lg bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950">
              {searchBusy ? '...' : 'Search'}
            </button>
          </div>

          {searchResult && (
            <div className="rounded-lg border border-cyan-700/30 bg-cyan-500/5 p-4">
              <p className="font-semibold text-slate-200">{searchResult.name}</p>
              <p className="text-sm text-slate-400">Health ID: <span className="font-mono text-cyan-300">{searchResult.healthId}</span></p>
              <p className="mt-3 text-sm text-slate-300">Is this the correct patient?</p>
              <div className="mt-2 flex gap-2">
                <button onClick={() => handleConfirmPatient(true)} className="rounded-lg bg-emerald-500 px-4 py-1.5 text-sm font-semibold text-white">Yes</button>
                <button onClick={() => handleConfirmPatient(false)} className="rounded-lg bg-slate-600 px-4 py-1.5 text-sm text-slate-200">No</button>
              </div>
            </div>
          )}
        </div>
      )}

      {uploadStep === 1 && (
        <div className="rounded-xl border border-slate-700/40 bg-[#0a1326] p-5 space-y-4">
          <p className="text-sm font-semibold text-slate-200">Step 2 — Report Details</p>
          <p className="text-sm text-slate-400">Patient: <span className="text-cyan-300 font-medium">{confirmedPatient?.name}</span> ({confirmedPatient?.healthId})</p>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs text-slate-400">Report Type</label>
              <select value={reportType} onChange={(e) => setReportType(e.target.value)} className="w-full rounded-lg border border-slate-600 bg-[#0f172a] px-3 py-2 text-sm text-white">
                {REPORT_TYPES.map((t) => <option key={t}>{t}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-400">Collection Date</label>
              <input type="date" value={collectionDate} onChange={(e) => setCollectionDate(e.target.value)} className="w-full rounded-lg border border-slate-600 bg-[#0f172a] px-3 py-2 text-sm text-white" />
            </div>
            <div className="md:col-span-2">
              <label className="mb-1 block text-xs text-slate-400">Lab Name</label>
              <input value={labName} onChange={(e) => setLabName(e.target.value)} placeholder={user?.organisation || 'Lab name'} className="w-full rounded-lg border border-slate-600 bg-[#0f172a] px-3 py-2 text-sm text-white" />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button onClick={() => setUploadStep(0)} className="rounded-lg border border-slate-600 px-4 py-2 text-sm text-slate-300">Back</button>
            <button onClick={() => setUploadStep(2)} className="rounded-lg bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950">Next <ChevronRight className="inline h-4 w-4" /></button>
          </div>
        </div>
      )}

      {uploadStep === 2 && (
        <div className="rounded-xl border border-slate-700/40 bg-[#0a1326] p-5 space-y-4">
          <p className="text-sm font-semibold text-slate-200">Step 3 — Enter Lab Values <span className="text-xs text-slate-400">({reportType})</span></p>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {currentFields.map((f) => {
              const val = fieldValues[f.name] ?? '';
              const abnormal = val !== '' && isAbnormal(val, f.normalMin, f.normalMax);
              return (
                <div key={f.name}>
                  <label className="mb-1 block text-xs text-slate-400">{f.name}</label>
                  <input
                    type="number"
                    step="any"
                    placeholder={`Value (${f.unit})`}
                    value={val}
                    onChange={(e) => handleValueChange(f.name, e.target.value)}
                    className={`w-full rounded-lg border px-3 py-2 text-sm text-white ${abnormal ? 'border-red-500 bg-red-950/20' : 'border-slate-600 bg-[#0f172a]'}`}
                  />
                  <p className={`mt-0.5 text-[10px] ${abnormal ? 'text-red-400' : 'text-slate-500'}`}>{f.hint}</p>
                </div>
              );
            })}
          </div>
          <div className="flex justify-end gap-2">
            <button onClick={() => setUploadStep(1)} className="rounded-lg border border-slate-600 px-4 py-2 text-sm text-slate-300">Back</button>
            <button onClick={() => setUploadStep(3)} className="rounded-lg bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950">Next <ChevronRight className="inline h-4 w-4" /></button>
          </div>
        </div>
      )}

      {uploadStep === 3 && (
        <div className="rounded-xl border border-slate-700/40 bg-[#0a1326] p-5 space-y-4">
          <p className="text-sm font-semibold text-slate-200">Step 4 — Upload PDF (Optional)</p>
          <div
            onDrop={handleFileDrop}
            onDragOver={(e) => e.preventDefault()}
            onClick={() => fileInputRef.current?.click()}
            className="cursor-pointer rounded-xl border-2 border-dashed border-slate-600 bg-[#0f172a] p-8 text-center hover:border-cyan-500/60"
          >
            <Upload className="mx-auto h-8 w-8 text-slate-500" />
            <p className="mt-2 text-sm text-slate-400">Drag and drop a PDF here, or click to browse</p>
            {pdfFile && <p className="mt-2 text-sm font-medium text-cyan-300">{pdfFile.name}</p>}
          </div>
          <input ref={fileInputRef} type="file" accept=".pdf" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) setPdfFile(f); }} />
          <div className="flex justify-end gap-2">
            <button onClick={() => setUploadStep(2)} className="rounded-lg border border-slate-600 px-4 py-2 text-sm text-slate-300">Back</button>
            <button onClick={() => setUploadStep(4)} className="rounded-lg bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950">Review <ChevronRight className="inline h-4 w-4" /></button>
          </div>
        </div>
      )}

      {uploadStep === 4 && (
        <div className="rounded-xl border border-slate-700/40 bg-[#0a1326] p-5 space-y-4">
          <p className="text-sm font-semibold text-slate-200">Step 5 — Review & Submit</p>
          <div className="rounded-lg border border-slate-700/40 bg-[#0f172a] p-4 text-sm">
            <p className="mb-2 text-slate-400">Patient: <span className="font-medium text-slate-200">{confirmedPatient?.name}</span></p>
            <p className="mb-2 text-slate-400">Health ID: <span className="font-mono text-cyan-300">{confirmedPatient?.healthId}</span></p>
            <p className="mb-2 text-slate-400">Report Type: <span className="text-slate-200">{reportType}</span></p>
            <p className="mb-3 text-slate-400">Collection Date: <span className="text-slate-200">{collectionDate}</span></p>
            <div className="grid grid-cols-1 gap-1.5 md:grid-cols-2">
              {buildValues().map((v) => {
                const ab = isAbnormal(v.value, v.normalMin, v.normalMax);
                return (
                  <div key={v.parameter} className={`rounded-lg p-2 ${ab ? 'bg-red-950/30 text-red-300' : 'bg-slate-800/40 text-slate-300'}`}>
                    <span className="text-xs">{v.parameter}: </span>
                    <span className="font-medium">{v.value} {v.unit}</span>
                    {ab && <span className="ml-1 text-[10px] text-red-400">⚠ Abnormal</span>}
                  </div>
                );
              })}
            </div>
            {pdfFile && <p className="mt-2 text-xs text-slate-400">PDF: {pdfFile.name}</p>}
          </div>
          <div className="flex justify-end gap-2">
            <button onClick={() => setUploadStep(3)} className="rounded-lg border border-slate-600 px-4 py-2 text-sm text-slate-300">Back</button>
            <button onClick={handleSubmitReport} disabled={uploading} className="rounded-lg bg-cyan-500 px-5 py-2 text-sm font-semibold text-slate-950 disabled:opacity-50">
              {uploading ? 'Uploading...' : 'Submit Report'}
            </button>
          </div>
        </div>
      )}
    </div>
  );

  const renderUploads = () => (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <label className="mb-1 block text-xs text-slate-400">From</label>
          <input type="date" value={filterFrom} onChange={(e) => setFilterFrom(e.target.value)} className="rounded-lg border border-slate-600 bg-[#0a1326] px-3 py-1.5 text-sm text-white" />
        </div>
        <div>
          <label className="mb-1 block text-xs text-slate-400">To</label>
          <input type="date" value={filterTo} onChange={(e) => setFilterTo(e.target.value)} className="rounded-lg border border-slate-600 bg-[#0a1326] px-3 py-1.5 text-sm text-white" />
        </div>
        <div>
          <label className="mb-1 block text-xs text-slate-400">Report Type</label>
          <select value={filterType} onChange={(e) => setFilterType(e.target.value)} className="rounded-lg border border-slate-600 bg-[#0a1326] px-3 py-1.5 text-sm text-white">
            <option value="">All Types</option>
            {REPORT_TYPES.map((t) => <option key={t}>{t}</option>)}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-xs text-slate-400">Risk Level</label>
          <select value={filterRisk} onChange={(e) => setFilterRisk(e.target.value)} className="rounded-lg border border-slate-600 bg-[#0a1326] px-3 py-1.5 text-sm text-white">
            <option value="">All Risk</option>
            <option value="low">Low</option>
            <option value="moderate">Moderate</option>
            <option value="high">High</option>
            <option value="critical">Critical</option>
          </select>
        </div>
        <button onClick={() => { setFilterFrom(''); setFilterTo(''); setFilterType(''); setFilterRisk(''); }} className="rounded-lg border border-slate-600 px-3 py-1.5 text-sm text-slate-300">Clear</button>
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-700/40 bg-[#0a1326]">
        <table className="w-full text-sm">
          <thead className="border-b border-slate-700/40 text-xs text-slate-400">
            <tr>
              <th className="px-4 py-3 text-left">Patient</th>
              <th className="px-4 py-3 text-left">Health ID</th>
              <th className="px-4 py-3 text-left">Report Type</th>
              <th className="px-4 py-3 text-left">Date</th>
              <th className="px-4 py-3 text-left">AI Status</th>
              <th className="px-4 py-3 text-left">Risk Score</th>
              <th className="px-4 py-3 text-left">Actions</th>
            </tr>
          </thead>
          <tbody>
            {filteredReports.map((r) => (
              <tr key={r._id} className="border-t border-slate-700/30 hover:bg-slate-800/30">
                <td className="px-4 py-3 text-slate-200">{r.patientId?.name || '—'}</td>
                <td className="px-4 py-3 font-mono text-cyan-300 text-xs">{r.patientId?.healthId || '—'}</td>
                <td className="px-4 py-3 text-slate-300">{r.reportType}</td>
                <td className="px-4 py-3 text-slate-400 text-xs">{formatDate(r.createdAt)}</td>
                <td className="px-4 py-3"><StatusBadge status={r.analysisStatus} /></td>
                <td className="px-4 py-3">
                  {r.aiAnalysis?.healthRiskScore != null ? (
                    <span style={{ color: RISK_COLORS[r.aiAnalysis.riskLevel || 'low'] }} className="font-semibold">{r.aiAnalysis.healthRiskScore}</span>
                  ) : '—'}
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <button onClick={() => setEditingReport(editingReport?._id === r._id ? null : r)} className="text-xs text-cyan-400">View</button>
                    {canEdit(r) && (
                      <button onClick={() => { setEditingReport(r); setActiveSection('edit'); }} className="rounded border border-slate-600 px-2 py-0.5 text-xs text-slate-300">
                        <Pencil className="inline h-3 w-3 mr-1" />Edit
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {filteredReports.length === 0 && <p className="p-5 text-center text-sm text-slate-500">No reports found.</p>}
      </div>

      {editingReport && (
        <div className="rounded-xl border border-slate-700/40 bg-[#0a1326] p-5">
          <div className="mb-3 flex items-center justify-between">
            <p className="font-semibold text-slate-200">{editingReport.patientId?.name} — {editingReport.reportType}</p>
            <button onClick={() => setEditingReport(null)} className="text-slate-400"><X className="h-4 w-4" /></button>
          </div>
          <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
            {(editingReport.values || []).map((v, i) => (
              <div key={`${v.parameter}-${i}`} className={`rounded-lg border p-2 text-sm ${v.status === 'critical' || v.status === 'high' ? 'border-red-700/40 bg-red-950/20 text-red-200' : 'border-slate-700/30 bg-[#0f172a] text-slate-300'}`}>
                <span>{v.parameter}: </span>
                <span className="font-medium">{v.value} {v.unit}</span>
                <span className="ml-2 text-xs text-slate-500">Range: {v.normalMin ?? '?'}–{v.normalMax ?? '?'}</span>
              </div>
            ))}
          </div>
          {editingReport.aiAnalysis?.summary && (
            <div className="mt-3 rounded-lg border border-cyan-700/30 bg-cyan-500/5 p-3 text-sm text-slate-300">
              <p className="font-semibold text-cyan-300">AI Summary</p>
              <p className="mt-1">{editingReport.aiAnalysis.summary}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );

  const renderSearch = () => (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-700/40 bg-[#0a1326] p-5">
        <p className="mb-3 text-sm font-semibold text-slate-200">Search Patient by Health ID</p>
        <div className="flex gap-2">
          <input
            value={labSearchId}
            onChange={(e) => setLabSearchId(e.target.value.toUpperCase())}
            placeholder="SCET-2026-XXXXX"
            className="flex-1 rounded-lg border border-slate-600 bg-[#0f172a] px-3 py-2 text-sm text-white"
          />
          <button onClick={handleLabSearch} className="rounded-lg bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950">
            {labSearchBusy ? '...' : 'Search'}
          </button>
        </div>
      </div>

      {labSearchResult && (
        <>
          <div className="rounded-xl border border-slate-700/40 bg-[#0a1326] p-4">
            <p className="font-semibold text-slate-200">{labSearchResult.patient?.name}</p>
            <p className="text-sm text-slate-400">Health ID: <span className="font-mono text-cyan-300">{labSearchResult.patient?.healthId}</span></p>
          </div>
          <div className="rounded-xl border border-slate-700/40 bg-[#0a1326] p-4">
            <p className="mb-3 text-sm font-semibold text-slate-200">Patient Lab Reports (Read Only)</p>
            <div className="space-y-2">
              {labSearchResult.reports.map((r) => (
                <div key={r._id} className="rounded-lg border border-slate-700/30 bg-[#0f172a] p-3 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-medium text-slate-200">{r.reportType}</p>
                    <StatusBadge status={r.analysisStatus} />
                  </div>
                  <p className="text-xs text-slate-500">{formatDate(r.createdAt)}</p>
                </div>
              ))}
              {labSearchResult.reports.length === 0 && <p className="text-sm text-slate-500">No reports found for this patient.</p>}
            </div>
          </div>
        </>
      )}
    </div>
  );

  const renderNotifications = () => (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-400">Notifications auto-refresh every 30 seconds</p>
      </div>
      {notifications.map((n) => (
        <div key={n._id} className={`rounded-xl border bg-[#0a1326] p-4 ${n.isRead ? 'border-slate-700/40' : 'border-cyan-700/40'}`}>
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className={`font-semibold ${n.isRead ? 'text-slate-300' : 'text-white'}`}>{n.title}</p>
              <p className="text-sm text-slate-400">{n.message}</p>
              <p className="mt-1 text-xs text-slate-500">{formatDate(n.createdAt)}</p>
            </div>
            {!n.isRead && (
              <button onClick={() => handleMarkRead(n._id)} className="rounded-lg border border-cyan-700/40 bg-cyan-500/10 px-2 py-1 text-xs text-cyan-300">
                Mark read
              </button>
            )}
          </div>
        </div>
      ))}
      {notifications.length === 0 && <p className="text-sm text-slate-500 p-4">No notifications yet.</p>}
    </div>
  );

  const renderProfile = () => (
    <div className="max-w-xl rounded-xl border border-slate-700/40 bg-[#0a1326] p-5">
      <p className="text-lg font-semibold text-white">Lab Technician Profile</p>
      <div className="mt-4 space-y-2 text-sm text-slate-300">
        <p>Name: {user?.name}</p>
        <p>Email: {user?.email}</p>
        <p>Organisation: {user?.organisation || 'N/A'}</p>
        <p>Phone: {user?.phone || 'N/A'}</p>
      </div>
    </div>
  );

  const renderActive = () => {
    if (loading) {
      return (
        <div className="flex h-40 items-center justify-center text-slate-300">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Loading dashboard...
        </div>
      );
    }
    switch (activeSection) {
      case 'home': return renderHome();
      case 'upload': return renderUpload();
      case 'uploads': return renderUploads();
      case 'search': return renderSearch();
      case 'notifications': return renderNotifications();
      case 'profile': return renderProfile();
      default: return renderHome();
    }
  };

  const unreadCount = notifications.filter((n) => !n.isRead).length;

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
            <p className="text-sm font-semibold text-white">Lab Portal</p>
            <p className="truncate text-xs text-slate-400">{user?.name}</p>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-2 py-3">
          {NAV.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => { setActiveSection(id === 'upload' ? (resetUpload(), 'upload') : id); setSidebarOpen(false); }}
              className={[
                'mb-1 flex w-full items-center justify-between rounded-lg border px-3 py-2.5 text-sm',
                activeSection === id
                  ? 'border-cyan-500/30 bg-cyan-500/15 text-cyan-300'
                  : 'border-transparent text-slate-400 hover:bg-slate-700/30 hover:text-slate-200',
              ].join(' ')}
            >
              <span className="flex items-center gap-3">
                <Icon className="h-4 w-4" />
                {label}
              </span>
              {id === 'notifications' && unreadCount > 0 && (
                <span className="rounded-full bg-cyan-500 px-1.5 py-0.5 text-[10px] font-bold text-slate-950">{unreadCount}</span>
              )}
            </button>
          ))}
        </nav>

        <div className="space-y-2 border-t border-slate-700/50 p-3">
          <button onClick={loadData} className="flex w-full items-center gap-2 rounded-lg border border-slate-700/40 bg-[#0f172a] px-3 py-2 text-sm text-slate-300">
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
    </div>
  );
}
