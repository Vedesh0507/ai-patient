import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  Download,
  Eye,
  FileText,
  Filter,
  RefreshCw,
  Search,
  TrendingUp,
  X,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAuth } from '../../context/AuthContext';
import api from '../../utils/api';
import ReportDetailModal from './ReportDetailModal';

// ── Helpers ──────────────────────────────────────────────────────────────────
function riskColor(score) {
  if (score == null) return '#475569';
  if (score <= 40) return '#22c55e';
  if (score <= 70) return '#eab308';
  return '#ef4444';
}

function riskBadgeCls(level) {
  const MAP = {
    low: 'border-green-700/40 bg-green-500/10 text-green-400',
    moderate: 'border-yellow-700/40 bg-yellow-500/10 text-yellow-400',
    high: 'border-orange-700/40 bg-orange-500/10 text-orange-400',
    critical: 'border-red-700/40 bg-red-500/10 text-red-400',
  };
  return MAP[level] ?? 'border-slate-600/40 bg-slate-700/20 text-slate-400';
}

function fmtDate(d) {
  return new Date(d).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

const REPORT_TYPES = [
  'Complete Blood Count (CBC)',
  'Blood Sugar Test',
  'Lipid Profile',
  'Liver Function Test (LFT)',
  'Kidney Function Test (KFT)',
  'Thyroid Function Test',
  'Urine Analysis',
  'HbA1c',
  'Blood Pressure Record',
  'Other',
];

const RISK_LEVELS = ['low', 'moderate', 'high', 'critical'];

const SORT_OPTIONS = [
  { value: 'newest', label: 'Newest First' },
  { value: 'oldest', label: 'Oldest First' },
  { value: 'risk-desc', label: 'Highest Risk' },
];

// ── Skeleton loader ─────────────────────────────────────────────────────────
function SkeletonCards() {
  return (
    <div className="space-y-3">
      {[1, 2, 3, 4].map((k) => (
        <div key={k} className="animate-pulse rounded-xl border border-slate-700/30 bg-[#0f172a] p-5">
          <div className="flex items-center gap-4">
            <div className="h-10 w-10 rounded-lg bg-slate-700/50" />
            <div className="flex-1 space-y-2">
              <div className="h-4 w-48 rounded bg-slate-700/50" />
              <div className="h-3 w-64 rounded bg-slate-700/30" />
            </div>
            <div className="h-6 w-20 rounded-full bg-slate-700/40" />
          </div>
        </div>
      ))}
    </div>
  );
}

// ── Custom tooltip for the timeline ─────────────────────────────────────────
function TimelineTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  return (
    <div className="rounded-lg border border-slate-600/60 bg-[#0f172a] px-3 py-2 text-xs shadow-lg">
      <p className="font-semibold text-white">{d.reportType}</p>
      <p className="text-slate-400">{d.dateStr}</p>
      <p style={{ color: riskColor(d.score) }} className="mt-1 font-bold">
        Risk Score: {d.score ?? '—'}
      </p>
    </div>
  );
}

// ── Report card ──────────────────────────────────────────────────────────────
function ReportCard({ report, onViewDetails }) {
  const score = report.aiAnalysis?.healthRiskScore;
  const level = report.aiAnalysis?.riskLevel;
  const analyzed = report.analysisStatus === 'completed';

  return (
    <div className="rounded-xl border border-slate-700/40 bg-[#0f172a] transition-colors hover:border-slate-600/60">
      <div className="flex flex-wrap items-center gap-4 px-5 py-4">
        {/* Icon */}
        <div className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-lg border border-cyan-700/30 bg-cyan-500/10">
          <FileText className="h-5 w-5 text-cyan-400" />
        </div>

        {/* Info */}
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-slate-200">{report.reportType}</p>
          <p className="text-xs text-slate-500">
            <span className="inline-flex items-center gap-1">
              <Calendar className="inline h-3 w-3" />
              {fmtDate(report.createdAt)}
            </span>
            {' · '}
            {report.labTechId?.name || 'Lab Technician'}
            {report.labTechId?.organisation ? ` · ${report.labTechId.organisation}` : ''}
          </p>
        </div>

        {/* Score */}
        <div className="flex flex-col items-center">
          {score != null ? (
            <>
              <span className="text-lg font-bold" style={{ color: riskColor(score) }}>
                {score}
              </span>
              <span className="text-[10px] uppercase text-slate-500">Risk</span>
            </>
          ) : (
            <span className="text-xs text-slate-500">—</span>
          )}
        </div>

        {/* Badges */}
        <div className="flex flex-col items-end gap-1.5">
          <span
            className={`rounded-full border px-2 py-0.5 text-xs font-medium ${
              analyzed ? riskBadgeCls(level) : 'border-slate-600/40 bg-slate-700/20 text-slate-400'
            }`}
          >
            {analyzed ? (level ? level.charAt(0).toUpperCase() + level.slice(1) : 'Analyzed') : 'Pending'}
          </span>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => onViewDetails(report._id)}
            className="flex items-center gap-1.5 rounded-lg border border-cyan-700/40 bg-cyan-500/10 px-3 py-2 text-xs font-medium text-cyan-300 transition-colors hover:bg-cyan-500/20"
          >
            <Eye className="h-3.5 w-3.5" />
            View Details
          </button>
          {report.pdfUrl && !report.pdfUrl.startsWith('uploaded://') ? (
            <a
              href={report.pdfUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 rounded-lg border border-slate-600/40 bg-slate-800/40 px-3 py-2 text-xs text-slate-300 transition-colors hover:bg-slate-700/50"
            >
              <Download className="h-3.5 w-3.5" />
              PDF
            </a>
          ) : report.pdfUrl ? (
            <span className="flex items-center gap-1.5 rounded-lg border border-slate-700/40 bg-slate-800/20 px-3 py-2 text-xs text-slate-500">
              <Download className="h-3.5 w-3.5" />
              PDF Not Available
            </span>
          ) : null}
        </div>
      </div>
    </div>
  );
}

// ── Main export ──────────────────────────────────────────────────────────────
export default function LabReportsSection() {
  const { user } = useAuth();
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Modal
  const [selectedReportId, setSelectedReportId] = useState(null);

  // Filters
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [riskFilter, setRiskFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sortBy, setSortBy] = useState('newest');
  const [showFilters, setShowFilters] = useState(false);

  // ── Fetch ────────────────────────────────────────────────────────────────
  const fetchReports = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const url = user?._id ? `/reports/patient/${user._id}` : '/patient/reports';
      const { data } = await api.get(url);
      setReports(data.reports);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load lab reports.');
    } finally {
      setLoading(false);
    }
  }, [user?._id]);

  useEffect(() => {
    fetchReports();
  }, [fetchReports]);

  // ── Filtered + sorted list ───────────────────────────────────────────────
  const filtered = useMemo(() => {
    let list = [...reports];

    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(
        (r) =>
          r.reportType?.toLowerCase().includes(q) ||
          r.labTechId?.name?.toLowerCase().includes(q) ||
          fmtDate(r.createdAt).toLowerCase().includes(q)
      );
    }
    if (typeFilter) list = list.filter((r) => r.reportType === typeFilter);
    if (riskFilter) list = list.filter((r) => r.aiAnalysis?.riskLevel === riskFilter);
    if (dateFrom) {
      const from = new Date(dateFrom);
      list = list.filter((r) => new Date(r.createdAt) >= from);
    }
    if (dateTo) {
      const to = new Date(dateTo);
      to.setHours(23, 59, 59, 999);
      list = list.filter((r) => new Date(r.createdAt) <= to);
    }

    if (sortBy === 'newest') list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    else if (sortBy === 'oldest') list.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
    else if (sortBy === 'risk-desc')
      list.sort((a, b) => (b.aiAnalysis?.healthRiskScore ?? -1) - (a.aiAnalysis?.healthRiskScore ?? -1));

    return list;
  }, [reports, search, typeFilter, riskFilter, dateFrom, dateTo, sortBy]);

  // ── Timeline data (oldest → newest) ──────────────────────────────────────
  const timelineData = useMemo(() => {
    return [...reports]
      .filter((r) => r.aiAnalysis?.healthRiskScore != null)
      .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt))
      .map((r) => ({
        dateStr: fmtDate(r.createdAt),
        score: r.aiAnalysis.healthRiskScore,
        reportType: r.reportType,
      }));
  }, [reports]);

  const hasActiveFilters = search || typeFilter || riskFilter || dateFrom || dateTo;

  const clearFilters = () => {
    setSearch('');
    setTypeFilter('');
    setRiskFilter('');
    setDateFrom('');
    setDateTo('');
  };

  return (
    <div className="space-y-6">
      {/* Modal */}
      {selectedReportId && (
        <ReportDetailModal
          reportId={selectedReportId}
          onClose={() => setSelectedReportId(null)}
        />
      )}

      {/* ── Header row ────────────────────────────────────────────────── */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-white">Lab Reports</h2>
          <p className="mt-1 text-sm text-slate-400">
            All your laboratory test results, including AI analysis.
          </p>
        </div>
        <button
          onClick={fetchReports}
          className="flex items-center gap-2 rounded-lg border border-slate-600/50 bg-slate-800/60 px-3 py-2 text-sm text-slate-300 hover:bg-slate-700/60"
        >
          <RefreshCw className="h-4 w-4" />
          Refresh
        </button>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-700/40 bg-rose-950/30 p-4 text-sm text-rose-300">
          <AlertCircle className="h-4 w-4 flex-shrink-0" />
          {error}
        </div>
      )}

      {/* ── Timeline Chart ─────────────────────────────────────────── */}
      {!loading && timelineData.length > 1 && (
        <div className="rounded-xl border border-slate-700/40 bg-[#0a1326] p-5">
          <div className="mb-4 flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-cyan-400" />
            <p className="text-sm font-semibold text-slate-300">
              Health Risk Score — Timeline
            </p>
          </div>
          <ResponsiveContainer width="100%" height={200}>
            <AreaChart data={timelineData} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="riskGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#06b6d4" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
              <XAxis dataKey="dateStr" tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
              <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
              <ReferenceLine y={40} stroke="#22c55e" strokeDasharray="4 4" strokeOpacity={0.4} />
              <ReferenceLine y={70} stroke="#eab308" strokeDasharray="4 4" strokeOpacity={0.4} />
              <Tooltip content={<TimelineTooltip />} />
              <Area
                type="monotone"
                dataKey="score"
                stroke="#06b6d4"
                strokeWidth={2}
                fill="url(#riskGrad)"
                dot={(props) => {
                  const { cx, cy, payload } = props;
                  return (
                    <circle
                      key={`${cx}-${cy}`}
                      cx={cx}
                      cy={cy}
                      r={5}
                      fill={riskColor(payload.score)}
                      stroke="#0f172a"
                      strokeWidth={2}
                    />
                  );
                }}
              />
            </AreaChart>
          </ResponsiveContainer>
          <div className="mt-3 flex flex-wrap justify-center gap-x-5 gap-y-1 text-xs text-slate-500">
            <span className="flex items-center gap-1"><span className="inline-block h-2 w-2 rounded-full bg-green-500" />0–40 Low Risk</span>
            <span className="flex items-center gap-1"><span className="inline-block h-2 w-2 rounded-full bg-yellow-500" />41–70 Moderate</span>
            <span className="flex items-center gap-1"><span className="inline-block h-2 w-2 rounded-full bg-red-500" />71–100 High Risk</span>
          </div>
        </div>
      )}

      {/* ── Filter & Search Bar ───────────────────────────────────────── */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              placeholder="Search by report type, lab tech, or date…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-lg border border-slate-600 bg-[#0a1326] py-2 pl-9 pr-3 text-sm text-white placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
            />
          </div>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="rounded-lg border border-slate-600 bg-[#0a1326] px-3 py-2 text-sm text-slate-300 focus:border-cyan-500 focus:outline-none"
          >
            {SORT_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
          <button
            onClick={() => setShowFilters((v) => !v)}
            className={[
              'flex items-center gap-2 rounded-lg border px-3 py-2 text-sm transition-colors',
              showFilters || hasActiveFilters
                ? 'border-cyan-500/50 bg-cyan-500/10 text-cyan-300'
                : 'border-slate-600/50 bg-slate-800/60 text-slate-300 hover:bg-slate-700/60',
            ].join(' ')}
          >
            <Filter className="h-4 w-4" />
            Filters{hasActiveFilters ? ' ●' : ''}
          </button>
        </div>

        {showFilters && (
          <div className="rounded-xl border border-slate-700/40 bg-[#0a1326] p-4">
            <div className="flex flex-wrap gap-4">
              <div className="min-w-[180px] flex-1">
                <label className="mb-1 block text-xs text-slate-400">Report Type</label>
                <select
                  value={typeFilter}
                  onChange={(e) => setTypeFilter(e.target.value)}
                  className="w-full rounded-lg border border-slate-600 bg-[#0f172a] px-3 py-2 text-sm text-slate-300 focus:border-cyan-500 focus:outline-none"
                >
                  <option value="">All Types</option>
                  {REPORT_TYPES.map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </div>
              <div className="min-w-[140px]">
                <label className="mb-1 block text-xs text-slate-400">Risk Level</label>
                <select
                  value={riskFilter}
                  onChange={(e) => setRiskFilter(e.target.value)}
                  className="w-full rounded-lg border border-slate-600 bg-[#0f172a] px-3 py-2 text-sm text-slate-300 focus:border-cyan-500 focus:outline-none"
                >
                  <option value="">All</option>
                  {RISK_LEVELS.map((l) => (
                    <option key={l} value={l}>{l.charAt(0).toUpperCase() + l.slice(1)}</option>
                  ))}
                </select>
              </div>
              <div className="min-w-[140px]">
                <label className="mb-1 block text-xs text-slate-400">From</label>
                <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="w-full rounded-lg border border-slate-600 bg-[#0f172a] px-3 py-2 text-sm text-slate-300 focus:border-cyan-500 focus:outline-none" />
              </div>
              <div className="min-w-[140px]">
                <label className="mb-1 block text-xs text-slate-400">To</label>
                <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="w-full rounded-lg border border-slate-600 bg-[#0f172a] px-3 py-2 text-sm text-slate-300 focus:border-cyan-500 focus:outline-none" />
              </div>
            </div>
            {hasActiveFilters && (
              <button onClick={clearFilters} className="mt-3 flex items-center gap-1 text-xs text-cyan-400 hover:text-cyan-300">
                <X className="h-3 w-3" /> Clear all filters
              </button>
            )}
          </div>
        )}
      </div>

      {/* ── Reports List ─────────────────────────────────────────────── */}
      {loading ? (
        <SkeletonCards />
      ) : reports.length === 0 ? (
        <div className="rounded-xl border border-slate-700/40 bg-[#0a1326] p-12 text-center">
          <FileText className="mx-auto mb-4 h-14 w-14 text-slate-600" />
          <h3 className="text-lg font-semibold text-slate-300">No Reports Yet</h3>
          <p className="mx-auto mt-2 max-w-md text-sm text-slate-500">
            Your lab technician will upload reports linked to your Health ID.
            They will appear here automatically after upload and analysis.
          </p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-slate-700/40 bg-[#0a1326] p-10 text-center">
          <Search className="mx-auto mb-3 h-10 w-10 text-slate-600" />
          <p className="text-slate-400">No reports match your filters.</p>
          <button onClick={clearFilters} className="mt-2 text-sm text-cyan-400 hover:text-cyan-300">Clear filters</button>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((report) => (
            <ReportCard key={report._id} report={report} onViewDetails={(id) => setSelectedReportId(id)} />
          ))}
        </div>
      )}
    </div>
  );
}
