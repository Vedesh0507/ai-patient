import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Apple,
  CheckCircle,
  Droplets,
  Heart,
  Share2,
  ShieldCheck,
  Stethoscope,
  X,
  XCircle,
} from 'lucide-react';
import api from '../../utils/api';
import toast from 'react-hot-toast';

// ── Helpers ──────────────────────────────────────────────────────────────────

function fmtDate(d) {
  return new Date(d).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function statusStyle(status) {
  const MAP = {
    normal: 'bg-green-500/10 border-green-600/30 text-green-400',
    low: 'bg-blue-500/10 border-blue-600/30 text-blue-400',
    high: 'bg-yellow-500/10 border-yellow-600/30 text-yellow-400',
    critical: 'bg-red-500/10 border-red-600/30 text-red-400 animate-pulse',
  };
  return MAP[status] ?? 'bg-slate-700/20 border-slate-600/30 text-slate-400';
}

function riskScoreColor(score) {
  if (score == null) return '#475569';
  if (score <= 40) return '#22c55e';
  if (score <= 70) return '#eab308';
  return '#ef4444';
}

function riskLabel(level) {
  return level ? level.charAt(0).toUpperCase() + level.slice(1) + ' Risk' : '—';
}

// ── Component ────────────────────────────────────────────────────────────────

export default function ReportDetailModal({ reportId, onClose }) {
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Doctor sharing
  const [approvedDoctors, setApprovedDoctors] = useState([]);
  const [selectedDoctorId, setSelectedDoctorId] = useState('');
  const [sharing, setSharing] = useState(false);

  // ── Fetch report ──────────────────────────────────────────────────────────
  const fetchReport = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const { data } = await api.get(`/reports/${reportId}`);
      setReport(data.report);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load report details.');
    } finally {
      setLoading(false);
    }
  }, [reportId]);

  const fetchDoctors = useCallback(async () => {
    try {
      const { data } = await api.get('/reports/doctors/approved');
      setApprovedDoctors(data.doctors);
    } catch {
      /* non-critical */
    }
  }, []);

  useEffect(() => {
    fetchReport();
    fetchDoctors();
  }, [fetchReport, fetchDoctors]);

  // ── Share with doctor ─────────────────────────────────────────────────────
  const handleShareDoctor = async () => {
    if (!selectedDoctorId) return;
    try {
      setSharing(true);
      await api.post('/reports/share/doctor', { reportId, doctorId: selectedDoctorId });
      toast.success('Report shared with doctor!');
      setSelectedDoctorId('');
      fetchReport();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to share.');
    } finally {
      setSharing(false);
    }
  };

  // ── Share with insurance ──────────────────────────────────────────────────
  const handleShareInsurance = async () => {
    try {
      setSharing(true);
      await api.post('/reports/share/insurance', { reportId });
      toast.success('Report shared with insurance.');
      fetchReport();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to share.');
    } finally {
      setSharing(false);
    }
  };

  // ── Close on Escape ──────────────────────────────────────────────────────
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  // ── Render ────────────────────────────────────────────────────────────────
  const ai = report?.aiAnalysis;
  const score = ai?.healthRiskScore;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/60 backdrop-blur-sm p-4 sm:p-8">
      <div className="relative w-full max-w-3xl rounded-2xl border border-slate-700/50 bg-[#0a1326] shadow-2xl">
        {/* Close button */}
        <button
          onClick={onClose}
          className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-400 hover:bg-slate-700/40 hover:text-white"
        >
          <X className="h-5 w-5" />
        </button>

        {loading ? (
          <div className="flex h-64 items-center justify-center">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-cyan-500 border-t-transparent" />
          </div>
        ) : error ? (
          <div className="p-10 text-center text-rose-400">{error}</div>
        ) : !report ? (
          <div className="p-10 text-center text-slate-400">Report not found.</div>
        ) : (
          <div className="divide-y divide-slate-700/40">
            {/* ── Header ──────────────────────────────────────────────── */}
            <div className="p-6 pb-5">
              <h2 className="text-lg font-bold text-white">{report.reportType}</h2>
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-400">
                <span>Patient: <strong className="text-slate-200">{report.patientId?.name || '—'}</strong></span>
                <span>Health ID: <strong className="text-cyan-400">{report.patientId?.healthId || '—'}</strong></span>
                <span>Date: {fmtDate(report.createdAt)}</span>
                <span>Lab Tech: {report.labTechId?.name || '—'}</span>
              </div>
            </div>

            {/* ── Lab Values Table ─────────────────────────────────── */}
            {report.values?.length > 0 && (
              <div className="p-6">
                <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-300">
                  <Activity className="h-4 w-4 text-cyan-400" />
                  Lab Values
                </h3>
                <div className="overflow-x-auto rounded-lg border border-slate-700/30">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="bg-slate-800/30 text-xs uppercase tracking-wide text-slate-500">
                        <th className="px-4 py-2.5 text-left">Parameter</th>
                        <th className="px-4 py-2.5 text-right">Patient Value</th>
                        <th className="px-4 py-2.5 text-right">Normal Range</th>
                        <th className="px-4 py-2.5 text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-700/20">
                      {report.values.map((v, i) => (
                        <tr key={i} className="hover:bg-slate-800/20">
                          <td className="px-4 py-2.5 text-slate-300">{v.parameter}</td>
                          <td className="px-4 py-2.5 text-right font-semibold text-white">
                            {v.value} <span className="text-xs text-slate-500">{v.unit || ''}</span>
                          </td>
                          <td className="px-4 py-2.5 text-right text-xs text-slate-500">
                            {v.normalMin != null && v.normalMax != null
                              ? `${v.normalMin}–${v.normalMax}`
                              : '—'}
                          </td>
                          <td className="px-4 py-2.5 text-right">
                            <span
                              className={`inline-block rounded-full border px-2 py-0.5 text-xs font-medium ${statusStyle(v.status)}`}
                            >
                              {v.status ? v.status.charAt(0).toUpperCase() + v.status.slice(1) : '—'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* ── AI Analysis ──────────────────────────────────────── */}
            {ai && (
              <div className="space-y-5 p-6">
                <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-300">
                  <Stethoscope className="h-4 w-4 text-cyan-400" />
                  AI Analysis
                </h3>

                {/* Risk Score */}
                <div className="flex items-center gap-5 rounded-xl border border-slate-700/30 bg-[#0f172a] p-5">
                  <div className="flex flex-col items-center">
                    <span className="text-4xl font-extrabold" style={{ color: riskScoreColor(score) }}>
                      {score ?? '—'}
                    </span>
                    <span className="mt-1 text-xs text-slate-400">{riskLabel(ai.riskLevel)}</span>
                  </div>
                  {ai.summary && <p className="flex-1 text-sm leading-relaxed text-slate-400">{ai.summary}</p>}
                </div>

                {/* Urgent Alerts */}
                {ai.urgentAlerts?.length > 0 && (
                  <div className="space-y-2 rounded-xl border border-red-700/30 bg-red-950/20 p-4">
                    <p className="flex items-center gap-2 text-xs font-semibold uppercase text-red-400">
                      <AlertTriangle className="h-3.5 w-3.5" /> Urgent Alerts
                    </p>
                    {ai.urgentAlerts.map((a, i) => (
                      <div key={i} className="flex items-start gap-2 text-sm text-red-300">
                        <XCircle className="mt-0.5 h-3.5 w-3.5 flex-shrink-0" />
                        {a}
                      </div>
                    ))}
                  </div>
                )}

                {/* Abnormalities */}
                {ai.abnormalities?.length > 0 && (
                  <InfoCard title="Abnormalities" icon={<AlertTriangle className="h-4 w-4 text-yellow-400" />}>
                    <ul className="list-inside list-disc space-y-1 text-sm text-slate-300">
                      {ai.abnormalities.map((a, i) => <li key={i}>{a}</li>)}
                    </ul>
                  </InfoCard>
                )}

                {/* Disease Predictions */}
                {ai.predictions && (
                  <InfoCard title="Disease Risk Predictions" icon={<Heart className="h-4 w-4 text-rose-400" />}>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                      {Object.entries(ai.predictions).map(([key, val]) =>
                        val ? (
                          <div key={key} className="rounded-lg border border-slate-700/30 bg-slate-800/30 px-3 py-2 text-center">
                            <p className="text-xs text-slate-400 capitalize">{key}</p>
                            <p className="mt-0.5 text-sm font-semibold text-slate-200">{val}</p>
                          </div>
                        ) : null
                      )}
                    </div>
                  </InfoCard>
                )}

                {/* Diet */}
                {ai.dietRecommendations?.length > 0 && (
                  <InfoCard title="Diet Recommendations" icon={<Apple className="h-4 w-4 text-green-400" />}>
                    <ul className="list-inside list-disc space-y-1 text-sm text-slate-300">
                      {ai.dietRecommendations.map((d, i) => <li key={i}>{d}</li>)}
                    </ul>
                  </InfoCard>
                )}

                {/* Hydration */}
                {ai.hydrationAdvice && (
                  <InfoCard title="Hydration Advice" icon={<Droplets className="h-4 w-4 text-blue-400" />}>
                    <p className="text-sm text-slate-300">{ai.hydrationAdvice}</p>
                  </InfoCard>
                )}

                {/* Lifestyle */}
                {ai.lifestyleSuggestions?.length > 0 && (
                  <InfoCard title="Lifestyle Suggestions" icon={<CheckCircle className="h-4 w-4 text-emerald-400" />}>
                    <ul className="list-inside list-disc space-y-1 text-sm text-slate-300">
                      {ai.lifestyleSuggestions.map((s, i) => <li key={i}>{s}</li>)}
                    </ul>
                  </InfoCard>
                )}
              </div>
            )}

            {/* ── Sharing ──────────────────────────────────────────── */}
            <div className="flex flex-wrap items-center gap-3 p-6">
              <Share2 className="h-4 w-4 text-slate-500" />
              <span className="text-xs font-semibold uppercase text-slate-500">Share</span>

              {/* Share with Doctor */}
              <div className="flex items-center gap-2">
                <select
                  value={selectedDoctorId}
                  onChange={(e) => setSelectedDoctorId(e.target.value)}
                  className="rounded-lg border border-slate-600 bg-[#0f172a] px-3 py-2 text-sm text-slate-300 focus:border-cyan-500 focus:outline-none"
                >
                  <option value="">Select Doctor…</option>
                  {approvedDoctors.map((d) => (
                    <option key={d._id} value={d._id}>{d.name} — {d.email}</option>
                  ))}
                </select>
                <button
                  onClick={handleShareDoctor}
                  disabled={!selectedDoctorId || sharing}
                  className="flex items-center gap-1.5 rounded-lg border border-cyan-700/40 bg-cyan-500/10 px-3 py-2 text-xs font-medium text-cyan-300 disabled:opacity-40 hover:bg-cyan-500/20"
                >
                  <Stethoscope className="h-3.5 w-3.5" />
                  Share with Doctor
                </button>
              </div>

              {/* Share with Insurance */}
              <button
                onClick={handleShareInsurance}
                disabled={report?.sharedWithInsurance || sharing}
                className="flex items-center gap-1.5 rounded-lg border border-emerald-700/40 bg-emerald-500/10 px-3 py-2 text-xs font-medium text-emerald-300 disabled:opacity-40 hover:bg-emerald-500/20"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                {report?.sharedWithInsurance ? 'Shared with Insurance' : 'Share with Insurance'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ── Reusable card wrapper for AI sections ────────────────────────────────────

function InfoCard({ title, icon, children }) {
  return (
    <div className="rounded-xl border border-slate-700/30 bg-[#0f172a] p-4">
      <p className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
        {icon}
        {title}
      </p>
      {children}
    </div>
  );
}
