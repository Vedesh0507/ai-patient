import { useEffect, useState } from 'react';
import { FileText, UserCheck, AlertCircle, Activity, RefreshCw } from 'lucide-react';
import { PieChart, Pie, Cell } from 'recharts';
import { useAuth } from '../../context/AuthContext';
import api from '../../utils/api';

function getRiskColor(score) {
  if (score == null) return '#475569';
  if (score <= 40) return '#22c55e';
  if (score <= 70) return '#eab308';
  return '#ef4444';
}

function getRiskLabel(score) {
  if (score == null) return 'No Data';
  if (score <= 40) return 'Low Risk';
  if (score <= 70) return 'Moderate';
  return 'High Risk';
}

export default function DashboardHome() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchDashboard = async () => {
    try {
      setLoading(true);
      setError(null);
      const { data: res } = await api.get('/patient/dashboard');
      setData(res);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load dashboard data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboard();
  }, []);

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-cyan-500 border-t-transparent" />
      </div>
    );
  }

  const score = data?.healthRiskScore ?? null;
  const scoreColor = getRiskColor(score);
  const scoreLabel = getRiskLabel(score);
  const pieData =
    score != null
      ? [{ value: score }, { value: 100 - score }]
      : [{ value: 0 }, { value: 100 }];

  const STAT_CARDS = [
    {
      label: 'Total Reports',
      value: data?.stats?.totalReports ?? 0,
      icon: FileText,
      cls: 'text-cyan-400',
      border: 'border-cyan-700/40',
      bg: 'bg-cyan-500/10',
    },
    {
      label: 'Doctor Accesses',
      value: data?.stats?.activeDoctorAccesses ?? 0,
      icon: UserCheck,
      cls: 'text-green-400',
      border: 'border-green-700/40',
      bg: 'bg-green-500/10',
    },
    {
      label: 'Pending Alerts',
      value: data?.stats?.pendingAlerts ?? 0,
      icon: AlertCircle,
      cls: 'text-yellow-400',
      border: 'border-yellow-700/40',
      bg: 'bg-yellow-500/10',
    },
    {
      label: 'Last Report',
      value: data?.stats?.lastReportDate
        ? new Date(data.stats.lastReportDate).toLocaleDateString('en-IN', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
          })
        : 'No reports yet',
      icon: Activity,
      cls: 'text-purple-400',
      border: 'border-purple-700/40',
      bg: 'bg-purple-500/10',
    },
  ];

  return (
    <div className="space-y-6">
      {/* ── Welcome banner ─────────────────────────────────────────── */}
      <div className="rounded-xl border border-cyan-800/40 bg-gradient-to-r from-[#0a1326] to-[#0d1f45] p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-white">
              Welcome back,{' '}
              <span className="text-cyan-400">{user?.name}</span>
            </h1>
            <p className="mt-1 text-sm text-slate-400">
              Here's an overview of your health data.
            </p>
            {user?.healthId && (
              <span className="mt-2 inline-block rounded-full border border-cyan-700/60 bg-cyan-500/10 px-3 py-1 font-mono text-sm text-cyan-300">
                {user.healthId}
              </span>
            )}
          </div>
          <button
            onClick={fetchDashboard}
            className="flex items-center gap-2 rounded-lg border border-slate-600/50 bg-slate-800/60 px-3 py-2 text-sm text-slate-300 hover:bg-slate-700/60"
          >
            <RefreshCw className="h-4 w-4" />
            Refresh
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-700/40 bg-rose-950/30 p-4 text-sm text-rose-300">
          {error}
        </div>
      )}

      {/* ── Health Risk Score + Quick Stats ───────────────────────── */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {/* Circular health risk score */}
        <div className="flex flex-col items-center rounded-xl border border-slate-700/50 bg-[#0a1326] p-6 lg:row-span-2">
          <p className="mb-4 text-xs font-semibold uppercase tracking-widest text-slate-400">
            Health Risk Score
          </p>
          <div className="relative">
            <PieChart width={180} height={180} margin={{ top: 0, right: 0, bottom: 0, left: 0 }}>
              <Pie
                data={pieData}
                cx={90}
                cy={90}
                innerRadius={62}
                outerRadius={80}
                startAngle={90}
                endAngle={-270}
                dataKey="value"
                strokeWidth={0}
                isAnimationActive
              >
                <Cell fill={scoreColor} />
                <Cell fill="#1e293b" />
              </Pie>
            </PieChart>
            {/* Centered label */}
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-4xl font-bold text-white">
                {score != null ? score : '--'}
              </span>
              <span className="text-xs font-semibold" style={{ color: scoreColor }}>
                {scoreLabel}
              </span>
            </div>
          </div>

          {/* Legend */}
          <div className="mt-4 flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs text-slate-500">
            <span className="flex items-center gap-1">
              <span className="inline-block h-2 w-2 rounded-full bg-green-500" />
              0–40 Low
            </span>
            <span className="flex items-center gap-1">
              <span className="inline-block h-2 w-2 rounded-full bg-yellow-500" />
              41–70 Moderate
            </span>
            <span className="flex items-center gap-1">
              <span className="inline-block h-2 w-2 rounded-full bg-red-500" />
              71–100 High
            </span>
          </div>
          <p className="mt-2 text-center text-xs text-slate-600">
            Based on latest AI lab analysis
          </p>
        </div>

        {/* 4 quick stat cards */}
        {STAT_CARDS.map(({ label, value, icon: Icon, cls, border, bg }) => (
          <div
            key={label}
            className={`flex items-center gap-4 rounded-xl border ${border} bg-[#0a1326] p-5`}
          >
            <div className={`rounded-lg ${bg} p-3`}>
              <Icon className={`h-6 w-6 ${cls}`} />
            </div>
            <div>
              <p className="text-xs uppercase tracking-wide text-slate-400">
                {label}
              </p>
              <p className="mt-0.5 text-xl font-bold text-white">{value}</p>
            </div>
          </div>
        ))}
      </div>

      {/* ── Recent Reports + AI Recommendations ───────────────────── */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Recent lab reports */}
        <div className="rounded-xl border border-slate-700/50 bg-[#0a1326] p-5">
          <h3 className="mb-4 flex items-center gap-2 text-sm font-semibold text-slate-300">
            <FileText className="h-4 w-4 text-cyan-400" />
            Recent Lab Reports
          </h3>
          {!data?.recentReports?.length ? (
            <p className="text-sm text-slate-500">No lab reports yet.</p>
          ) : (
            <ul className="space-y-2">
              {data.recentReports.map((r) => {
                const risk = r.aiAnalysis?.riskLevel;
                const badgeCls =
                  risk === 'low'
                    ? 'border-green-700/40 bg-green-500/10 text-green-400'
                    : risk === 'moderate'
                    ? 'border-yellow-700/40 bg-yellow-500/10 text-yellow-400'
                    : risk === 'high' || risk === 'critical'
                    ? 'border-red-700/40 bg-red-500/10 text-red-400'
                    : 'border-slate-600/40 bg-slate-700/20 text-slate-400';
                return (
                  <li
                    key={r._id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-slate-700/30 bg-[#0f172a] px-4 py-3"
                  >
                    <div>
                      <p className="text-sm font-medium text-slate-200">
                        {r.reportType}
                      </p>
                      <p className="text-xs text-slate-500">
                        {new Date(r.createdAt).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </p>
                    </div>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-xs font-medium ${badgeCls}`}
                    >
                      {risk
                        ? risk.charAt(0).toUpperCase() + risk.slice(1)
                        : 'Pending'}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* AI recommendations */}
        <div className="rounded-xl border border-slate-700/50 bg-[#0a1326] p-5">
          <h3 className="mb-4 flex items-center gap-2 text-sm font-semibold text-slate-300">
            <Activity className="h-4 w-4 text-cyan-400" />
            Recent AI Recommendations
          </h3>
          {!data?.recentRecommendations?.length ? (
            <p className="text-sm text-slate-500">
              No AI analysis yet. Upload a lab report to receive personalised
              health recommendations.
            </p>
          ) : (
            <ul className="space-y-2">
              {data.recentRecommendations.map((rec, i) => (
                <li key={i} className="flex items-start gap-2 text-sm text-slate-300">
                  <span className="mt-1.5 h-1.5 w-1.5 flex-shrink-0 rounded-full bg-cyan-400" />
                  {rec}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
