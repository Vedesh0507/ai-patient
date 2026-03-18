import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  Apple,
  BedDouble,
  Brain,
  Calendar,
  CheckCircle,
  ChevronDown,
  ChevronUp,
  Clock,
  Droplets,
  Dumbbell,
  Heart,
  Loader2,
  RefreshCw,
  Smile,
  TrendingDown,
  TrendingUp,
  Utensils,
  XCircle,
  Zap,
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
import toast from 'react-hot-toast';

// ── Helpers ──────────────────────────────────────────────────────────────────

function scoreColor(s) {
  if (s == null) return '#475569';
  if (s <= 40) return '#22c55e';
  if (s <= 70) return '#eab308';
  return '#ef4444';
}

function scoreLabel(s) {
  if (s == null) return 'N/A';
  if (s <= 40) return 'Excellent';
  if (s <= 70) return 'Moderate Risk';
  return 'High Risk';
}

function riskBadgeCls(val) {
  if (!val) return 'border-slate-600/40 bg-slate-700/20 text-slate-400';
  const l = val.toLowerCase();
  if (l.includes('low')) return 'border-green-600/40 bg-green-500/10 text-green-400';
  if (l.includes('moderate')) return 'border-yellow-600/40 bg-yellow-500/10 text-yellow-400';
  return 'border-red-600/40 bg-red-500/10 text-red-400';
}

function riskBarColor(pct) {
  if (pct <= 30) return '#22c55e';
  if (pct <= 60) return '#eab308';
  return '#ef4444';
}

function fmtDate(d) {
  return new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}
function fmtDateTime(d) {
  return new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

const DISEASE_ICONS = {
  diabetes: <Droplets className="h-5 w-5 text-purple-400" />,
  anemia: <Heart className="h-5 w-5 text-rose-400" />,
  hypertension: <Activity className="h-5 w-5 text-orange-400" />,
  kidneyDisease: <Zap className="h-5 w-5 text-amber-400" />,
  thyroid: <Brain className="h-5 w-5 text-cyan-400" />,
};

const DISEASE_LABELS = {
  diabetes: 'Diabetes Risk',
  anemia: 'Anemia Risk',
  hypertension: 'Hypertension Risk',
  kidneyDisease: 'Kidney Disease Risk',
  thyroid: 'Thyroid Risk',
};

// ── Small components ─────────────────────────────────────────────────────────

function SkeletonPage() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="h-8 w-56 rounded bg-slate-700/50" />
      <div className="h-52 rounded-xl bg-slate-700/30" />
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="h-40 rounded-xl bg-slate-700/30" />
        <div className="h-40 rounded-xl bg-slate-700/30" />
      </div>
    </div>
  );
}

function AnalyzingOverlay() {
  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/70 backdrop-blur-sm">
      <div className="relative mb-6 h-24 w-24">
        <div className="absolute inset-0 animate-ping rounded-full bg-cyan-500/20" />
        <div className="absolute inset-2 animate-spin rounded-full border-4 border-cyan-500 border-t-transparent" />
        <Brain className="absolute inset-0 m-auto h-10 w-10 text-cyan-400 animate-pulse" />
      </div>
      <p className="text-xl font-bold text-white animate-pulse">AI is analyzing your report…</p>
      <p className="mt-2 text-sm text-slate-400">This may take a few seconds.</p>
    </div>
  );
}

function TimelineTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  return (
    <div className="rounded-lg border border-slate-600/60 bg-[#0f172a] px-3 py-2 text-xs shadow-lg">
      <p className="font-semibold text-white">{d.reportType}</p>
      <p className="text-slate-400">{d.dateStr}</p>
      <p style={{ color: scoreColor(d.score) }} className="mt-1 font-bold">Risk Score: {d.score}</p>
    </div>
  );
}

// ── Animated ring SVG ────────────────────────────────────────────────────────

function ScoreRing({ score, size = 160 }) {
  const radius = (size - 16) / 2;
  const circumference = 2 * Math.PI * radius;
  const pct = Math.min(100, Math.max(0, score ?? 0));
  const offset = circumference - (pct / 100) * circumference;
  const color = scoreColor(score);

  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        {/* Background ring */}
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="#1e293b" strokeWidth="10" />
        {/* Animated colored ring */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 1.2s ease-out, stroke 0.6s ease' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-4xl font-extrabold" style={{ color }}>{score ?? '—'}</span>
        <span className="text-xs font-medium text-slate-400">{scoreLabel(score)}</span>
      </div>
    </div>
  );
}

// ── Water glass animation ────────────────────────────────────────────────────

function WaterGlass({ glasses, target }) {
  const pct = Math.min(100, Math.round(((glasses || 0) / (target || 8)) * 100));
  return (
    <div className="flex flex-col items-center gap-2">
      <div className="relative h-32 w-20 overflow-hidden rounded-b-2xl rounded-t-lg border-2 border-blue-500/30 bg-slate-800/50">
        <div
          className="absolute bottom-0 w-full rounded-b-xl bg-gradient-to-t from-blue-500/60 to-cyan-400/40"
          style={{ height: `${pct}%`, transition: 'height 1.5s ease-out' }}
        />
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="text-lg font-bold text-white drop-shadow">{target || 8}</span>
        </div>
      </div>
      <p className="text-xs text-slate-400">glasses / day</p>
    </div>
  );
}

// ── Disease Risk Card (expandable) ───────────────────────────────────────────

function DiseaseCard({ name, predictionObj }) {
  const [open, setOpen] = useState(false);
  if (!predictionObj) return null;

  const { risk, percentage, detail } = typeof predictionObj === 'object'
    ? predictionObj
    : { risk: predictionObj, percentage: null, detail: null };

  const pct = percentage ?? (risk?.toLowerCase().includes('low') ? 20 : risk?.toLowerCase().includes('moderate') ? 55 : 80);
  const barColor = riskBarColor(pct);

  return (
    <div className="rounded-xl border border-slate-700/40 bg-[#0f172a] transition-all hover:border-slate-600/60">
      <button onClick={() => setOpen((v) => !v)} className="flex w-full items-center gap-3 p-4 text-left">
        {DISEASE_ICONS[name] || <Heart className="h-5 w-5 text-slate-400" />}
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-slate-200">{DISEASE_LABELS[name] || name}</p>
          <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-700/50">
            <div
              className="h-full rounded-full"
              style={{ width: `${pct}%`, backgroundColor: barColor, transition: 'width 1s ease-out' }}
            />
          </div>
        </div>
        <span className={`rounded-full border px-2 py-0.5 text-xs font-medium ${riskBadgeCls(risk)}`}>{risk || '—'}</span>
        {open ? <ChevronUp className="h-4 w-4 text-slate-500" /> : <ChevronDown className="h-4 w-4 text-slate-500" />}
      </button>
      {open && detail && (
        <div className="border-t border-slate-700/30 px-4 py-3 text-sm text-slate-400">{detail}</div>
      )}
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// ══  MAIN COMPONENT  ════════════════════════════════════════════════════════
// ══════════════════════════════════════════════════════════════════════════════

export default function AIAnalysisSection() {
  const { user } = useAuth();
  const [latest, setLatest] = useState(null);        // most recent analyzed report
  const [history, setHistory] = useState([]);         // past analyses
  const [pendingReports, setPendingReports] = useState([]); // reports without analysis
  const [loading, setLoading] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState(null);

  // ── Full Claude response (richer than what's stored in MongoDB) ──
  const [fullAnalysis, setFullAnalysis] = useState(null);

  // ── Fetch data ────────────────────────────────────────────────────────────
  const fetchData = useCallback(async () => {
    if (!user?._id) return;
    try {
      setLoading(true);
      setError(null);
      const [latestRes, historyRes, pendingRes] = await Promise.all([
        api.get(`/ai/latest/${user._id}`),
        api.get(`/ai/history/${user._id}`),
        api.get(`/ai/reports/pending/${user._id}`),
      ]);
      setLatest(latestRes.data.report);
      setHistory(historyRes.data.reports || []);
      setPendingReports(pendingRes.data.reports || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load AI analysis data.');
    } finally {
      setLoading(false);
    }
  }, [user?._id]);

  useEffect(() => { fetchData(); }, [fetchData]);

  // ── Trigger analysis ──────────────────────────────────────────────────────
  const runAnalysis = async (reportId) => {
    try {
      setAnalyzing(true);
      const { data } = await api.post('/ai/analyze-report', { reportId });
      setFullAnalysis(data.analysis);
      toast.success('AI analysis complete!');
      await fetchData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Analysis failed.');
    } finally {
      setAnalyzing(false);
    }
  };

  // ── Derived from latest or fullAnalysis ──────────────────────────────────
  const ai = latest?.aiAnalysis;
  const score = ai?.healthRiskScore;
  const fa = fullAnalysis; // rich Claude response

  // Determine predictions — prefer fullAnalysis (has percentages), fallback to stored
  const predictions = useMemo(() => {
    if (fa?.predictions) return fa.predictions;
    if (!ai?.predictions) return {};
    // Convert stored string values → objects
    return Object.fromEntries(
      Object.entries(ai.predictions).map(([k, v]) => [k, { risk: v, percentage: null, detail: null }])
    );
  }, [fa, ai]);

  // Diet data
  const diet = fa?.dietPlan || null;

  // Water
  const waterLiters = fa?.waterIntakeLiters || null;
  const waterGlasses = fa?.waterIntakeGlasses || (waterLiters ? Math.round(waterLiters / 0.25) : null);

  // Lifestyle
  const lifestyle = fa?.lifestyleTips || null;

  // Abnormalities (rich objects from fullAnalysis, or string array from stored)
  const abnormalities = useMemo(() => {
    if (fa?.abnormalities && typeof fa.abnormalities[0] === 'object') return fa.abnormalities;
    if (ai?.abnormalities?.length) {
      return ai.abnormalities.map((s) => ({ explanation: s }));
    }
    return [];
  }, [fa, ai]);

  // Timeline data for history chart  
  const timelineData = useMemo(() => {
    return [...history]
      .reverse()
      .filter((r) => r.aiAnalysis?.healthRiskScore != null)
      .map((r) => ({
        dateStr: fmtDate(r.createdAt),
        score: r.aiAnalysis.healthRiskScore,
        reportType: r.reportType,
      }));
  }, [history]);

  // Score comparison
  const scoreImprovement = useMemo(() => {
    if (history.length < 2) return null;
    const recent = history[0]?.aiAnalysis?.healthRiskScore;
    const prev = history[1]?.aiAnalysis?.healthRiskScore;
    if (recent == null || prev == null) return null;
    return prev - recent; // positive = improvement
  }, [history]);

  // ── Render ────────────────────────────────────────────────────────────────

  if (loading) return <SkeletonPage />;

  if (analyzing) return <AnalyzingOverlay />;

  return (
    <div className="space-y-8">
      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-700/40 bg-rose-950/30 p-4 text-sm text-rose-300">
          <AlertCircle className="h-4 w-4 flex-shrink-0" /> {error}
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════
           SECTION 1 — Overall Health Score Card
         ═══════════════════════════════════════════════════════════════════ */}
      <div className="rounded-2xl border border-slate-700/40 bg-gradient-to-br from-[#0a1326] to-[#0f172a] p-6 md:p-8">
        <div className="flex flex-col items-center gap-6 md:flex-row md:gap-10">
          {/* Animated ring */}
          <ScoreRing score={score} />

          {/* Info */}
          <div className="flex-1 text-center md:text-left">
            <h2 className="text-2xl font-bold text-white">AI Health Analysis</h2>
            <p className="mt-1 text-sm text-slate-400">
              AI-powered health insights generated from your lab reports using Claude.
            </p>
            {ai?.analyzedAt && (
              <p className="mt-2 flex items-center justify-center gap-1 text-xs text-slate-500 md:justify-start">
                <Clock className="h-3 w-3" /> Last analyzed: {fmtDateTime(ai.analyzedAt)}
              </p>
            )}
            {scoreImprovement != null && (
              <div className={`mt-2 inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium ${
                scoreImprovement > 0
                  ? 'border-green-700/40 bg-green-500/10 text-green-400'
                  : scoreImprovement < 0
                  ? 'border-red-700/40 bg-red-500/10 text-red-400'
                  : 'border-slate-600/40 bg-slate-700/20 text-slate-400'
              }`}>
                {scoreImprovement > 0 ? <TrendingDown className="h-3 w-3" /> : scoreImprovement < 0 ? <TrendingUp className="h-3 w-3" /> : null}
                {scoreImprovement > 0
                  ? `Risk score improved by ${scoreImprovement} points`
                  : scoreImprovement < 0
                  ? `Risk score increased by ${Math.abs(scoreImprovement)} points`
                  : 'No change from previous'}
              </div>
            )}
          </div>

          {/* Action buttons */}
          <div className="flex flex-col gap-2">
            {latest && (
              <button
                onClick={() => runAnalysis(latest._id)}
                className="flex items-center gap-2 rounded-lg border border-cyan-600/50 bg-cyan-500/10 px-4 py-2.5 text-sm font-medium text-cyan-300 transition-colors hover:bg-cyan-500/20"
              >
                <RefreshCw className="h-4 w-4" /> Re-analyze Latest
              </button>
            )}
            <button
              onClick={fetchData}
              className="flex items-center gap-2 rounded-lg border border-slate-600/50 bg-slate-800/60 px-4 py-2.5 text-sm text-slate-300 hover:bg-slate-700/60"
            >
              <RefreshCw className="h-4 w-4" /> Refresh
            </button>
          </div>
        </div>

        {/* Pending reports to analyze */}
        {pendingReports.length > 0 && (
          <div className="mt-6 rounded-xl border border-cyan-700/30 bg-cyan-500/5 p-4">
            <p className="mb-2 text-xs font-semibold uppercase text-cyan-400">Reports Awaiting AI Analysis</p>
            <div className="flex flex-wrap gap-2">
              {pendingReports.map((r) => (
                <button
                  key={r._id}
                  onClick={() => runAnalysis(r._id)}
                  className="flex items-center gap-2 rounded-lg border border-cyan-700/30 bg-[#0f172a] px-3 py-2 text-xs text-cyan-300 transition-colors hover:bg-cyan-500/10"
                >
                  <Brain className="h-3.5 w-3.5" />
                  Analyze {r.reportType} ({fmtDate(r.createdAt)})
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* No analysis state */}
      {!latest && !fullAnalysis && pendingReports.length === 0 && (
        <div className="rounded-xl border border-slate-700/40 bg-[#0a1326] p-12 text-center">
          <Brain className="mx-auto mb-4 h-16 w-16 text-slate-600" />
          <h3 className="text-lg font-semibold text-slate-300">No AI Analysis Available</h3>
          <p className="mx-auto mt-2 max-w-md text-sm text-slate-500">
            AI health analysis will appear here once your lab reports are uploaded and analyzed.
          </p>
        </div>
      )}

      {/* Only render sections below if we have analysis data */}
      {(ai || fullAnalysis) && (
        <>
          {/* ═════════════════════════════════════════════════════════════════
               SECTION 2 — AI Summary
             ═════════════════════════════════════════════════════════════════ */}
          {(ai?.summary || fa?.summary) && (
            <div className="rounded-xl border border-cyan-800/30 bg-cyan-500/5 p-5">
              <div className="mb-3 flex items-center gap-2">
                <Brain className="h-4 w-4 text-cyan-400" />
                <p className="text-sm font-semibold text-cyan-300">AI Analysis Summary</p>
              </div>
              <p className="text-sm leading-relaxed text-slate-300">{fa?.summary || ai?.summary}</p>
            </div>
          )}

          {/* ═════════════════════════════════════════════════════════════════
               SECTION 3 — Abnormality Alerts Panel
             ═════════════════════════════════════════════════════════════════ */}
          {abnormalities.length > 0 && (
            <div className="space-y-3">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-300">
                <AlertTriangle className="h-4 w-4 text-rose-400" />
                Abnormality Alerts
              </h3>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {abnormalities.map((ab, i) => {
                  const isCritical = ab.status === 'critical';
                  const isHigh = ab.status === 'high' || ab.status === 'low';
                  return (
                    <div
                      key={i}
                      className={`rounded-xl border p-4 transition-all ${
                        isCritical
                          ? 'border-red-600/50 bg-red-950/30 animate-pulse'
                          : isHigh
                          ? 'border-orange-600/40 bg-orange-950/20'
                          : 'border-slate-700/40 bg-[#0f172a]'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        {isCritical ? (
                          <XCircle className="mt-0.5 h-5 w-5 flex-shrink-0 text-red-400" />
                        ) : (
                          <AlertTriangle className="mt-0.5 h-5 w-5 flex-shrink-0 text-orange-400" />
                        )}
                        <div className="min-w-0 flex-1">
                          {ab.parameter && (
                            <p className="text-sm font-semibold text-white">
                              {ab.parameter}: {ab.value} {ab.unit || ''}
                              {ab.normalRange && (
                                <span className="ml-2 text-xs text-slate-500">(Normal: {ab.normalRange})</span>
                              )}
                            </p>
                          )}
                          <p className="mt-1 text-sm text-slate-400">{ab.explanation}</p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Urgent alerts */}
          {(ai?.urgentAlerts?.length > 0 || fa?.urgentAlerts?.length > 0) && (
            <div className="rounded-xl border border-red-700/40 bg-red-950/20 p-4">
              <p className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase text-red-400">
                <Zap className="h-3.5 w-3.5" /> Urgent Alerts
              </p>
              {(fa?.urgentAlerts || ai?.urgentAlerts || []).map((a, i) => (
                <div key={i} className="flex items-start gap-2 py-1 text-sm text-red-300">
                  <XCircle className="mt-0.5 h-3.5 w-3.5 flex-shrink-0" /> {a}
                </div>
              ))}
            </div>
          )}

          {/* ═════════════════════════════════════════════════════════════════
               SECTION 4 — Disease Risk Prediction Cards
             ═════════════════════════════════════════════════════════════════ */}
          {Object.keys(predictions).length > 0 && (
            <div className="space-y-3">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-300">
                <Heart className="h-4 w-4 text-rose-400" />
                Disease Risk Predictions
              </h3>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {Object.entries(predictions).map(([key, val]) => (
                  <DiseaseCard key={key} name={key} predictionObj={val} />
                ))}
              </div>
            </div>
          )}

          {/* ═════════════════════════════════════════════════════════════════
               SECTION 5 — Personalized Diet Plan
             ═════════════════════════════════════════════════════════════════ */}
          {(diet || ai?.dietRecommendations?.length > 0) && (
            <div className="space-y-3">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-300">
                <Utensils className="h-4 w-4 text-green-400" />
                Personalized Diet Plan
              </h3>

              {diet ? (
                <div className="space-y-4">
                  {/* Eat More / Avoid */}
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    {diet.eatMore?.length > 0 && (
                      <div className="rounded-xl border border-green-700/30 bg-green-950/20 p-4">
                        <p className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase text-green-400">
                          <CheckCircle className="h-3.5 w-3.5" /> Foods to Eat More
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {diet.eatMore.map((f, i) => (
                            <span key={i} className="rounded-lg border border-green-700/30 bg-green-500/10 px-2.5 py-1 text-xs text-green-300">
                              {f}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                    {diet.avoid?.length > 0 && (
                      <div className="rounded-xl border border-red-700/30 bg-red-950/20 p-4">
                        <p className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase text-red-400">
                          <XCircle className="h-3.5 w-3.5" /> Foods to Avoid
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {diet.avoid.map((f, i) => (
                            <span key={i} className="rounded-lg border border-red-700/30 bg-red-500/10 px-2.5 py-1 text-xs text-red-300">
                              {f}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Daily Meals */}
                  {diet.meals && (
                    <div className="rounded-xl border border-slate-700/40 bg-[#0f172a] p-4">
                      <p className="mb-3 text-xs font-semibold uppercase text-slate-400">Daily Meal Suggestion</p>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                        {Object.entries(diet.meals).map(([meal, desc]) => (
                          <div key={meal} className="rounded-lg border border-slate-700/30 bg-slate-800/30 p-3">
                            <p className="text-xs font-semibold capitalize text-cyan-400">{meal}</p>
                            <p className="mt-1 text-sm text-slate-300">{desc}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Deficient nutrients */}
                  {diet.deficientNutrients?.length > 0 && (
                    <div className="rounded-xl border border-amber-700/30 bg-amber-950/20 p-4">
                      <p className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase text-amber-400">
                        <AlertTriangle className="h-3.5 w-3.5" /> Nutrient Deficiencies
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {diet.deficientNutrients.map((n, i) => (
                          <span key={i} className="rounded-lg border border-amber-700/30 bg-amber-500/10 px-2.5 py-1 text-xs text-amber-300">
                            {n}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                /* Fallback: show stored dietRecommendations strings */
                <div className="rounded-xl border border-green-700/30 bg-green-950/20 p-4">
                  <ul className="space-y-1.5">
                    {ai.dietRecommendations.map((rec, i) => (
                      <li key={i} className="flex items-start gap-2 text-sm text-slate-300">
                        <span className="mt-1.5 h-1.5 w-1.5 flex-shrink-0 rounded-full bg-green-400" />
                        {rec}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {/* ═════════════════════════════════════════════════════════════════
               SECTION 6 — Water & Lifestyle Recommendations
             ═════════════════════════════════════════════════════════════════ */}
          <div className="space-y-3">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-300">
              <Activity className="h-4 w-4 text-blue-400" />
              Water & Lifestyle
            </h3>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {/* Water intake */}
              <div className="flex items-center gap-6 rounded-xl border border-blue-700/30 bg-blue-950/20 p-5">
                <WaterGlass glasses={waterGlasses} target={waterGlasses || 8} />
                <div>
                  <p className="text-sm font-semibold text-blue-300">Daily Water Intake</p>
                  {waterLiters ? (
                    <p className="mt-1 text-2xl font-bold text-white">{waterLiters}L <span className="text-sm font-normal text-slate-400">({waterGlasses} glasses)</span></p>
                  ) : ai?.hydrationAdvice ? (
                    <p className="mt-1 text-sm text-slate-300">{ai.hydrationAdvice}</p>
                  ) : (
                    <p className="mt-1 text-sm text-slate-400">Stay hydrated — aim for 8 glasses daily.</p>
                  )}
                </div>
              </div>

              {/* Lifestyle tips */}
              <div className="space-y-2">
                {(lifestyle || ai?.lifestyleSuggestions) ? (
                  <>
                    {lifestyle?.sleep && (
                      <div className="flex items-start gap-3 rounded-xl border border-slate-700/40 bg-[#0f172a] p-3">
                        <BedDouble className="mt-0.5 h-5 w-5 flex-shrink-0 text-indigo-400" />
                        <div>
                          <p className="text-xs font-semibold text-indigo-400">Sleep</p>
                          <p className="mt-0.5 text-sm text-slate-300">{lifestyle.sleep}</p>
                        </div>
                      </div>
                    )}
                    {lifestyle?.exercise && (
                      <div className="flex items-start gap-3 rounded-xl border border-slate-700/40 bg-[#0f172a] p-3">
                        <Dumbbell className="mt-0.5 h-5 w-5 flex-shrink-0 text-emerald-400" />
                        <div>
                          <p className="text-xs font-semibold text-emerald-400">Exercise</p>
                          <p className="mt-0.5 text-sm text-slate-300">{lifestyle.exercise}</p>
                        </div>
                      </div>
                    )}
                    {lifestyle?.stress && (
                      <div className="flex items-start gap-3 rounded-xl border border-slate-700/40 bg-[#0f172a] p-3">
                        <Smile className="mt-0.5 h-5 w-5 flex-shrink-0 text-yellow-400" />
                        <div>
                          <p className="text-xs font-semibold text-yellow-400">Stress Management</p>
                          <p className="mt-0.5 text-sm text-slate-300">{lifestyle.stress}</p>
                        </div>
                      </div>
                    )}
                    {lifestyle?.followUpDays && (
                      <div className="flex items-start gap-3 rounded-xl border border-cyan-700/30 bg-cyan-500/5 p-3">
                        <Calendar className="mt-0.5 h-5 w-5 flex-shrink-0 text-cyan-400" />
                        <div>
                          <p className="text-xs font-semibold text-cyan-400">Next Follow-up</p>
                          <p className="mt-0.5 text-sm text-slate-300">Schedule a visit in {lifestyle.followUpDays} days</p>
                        </div>
                      </div>
                    )}
                    {!lifestyle && ai?.lifestyleSuggestions?.map((s, i) => (
                      <div key={i} className="flex items-start gap-2 rounded-xl border border-slate-700/40 bg-[#0f172a] p-3 text-sm text-slate-300">
                        <CheckCircle className="mt-0.5 h-4 w-4 flex-shrink-0 text-blue-400" /> {s}
                      </div>
                    ))}
                  </>
                ) : (
                  <div className="rounded-xl border border-slate-700/40 bg-[#0f172a] p-5 text-center text-sm text-slate-500">
                    No lifestyle data available yet. Run an analysis to get personalized tips.
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* ═════════════════════════════════════════════════════════════════
               SECTION 7 — AI Analysis History + Timeline Chart
             ═════════════════════════════════════════════════════════════════ */}
          {history.length > 0 && (
            <div className="space-y-4">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-300">
                <TrendingUp className="h-4 w-4 text-cyan-400" />
                AI Analysis History
              </h3>

              {/* Timeline chart */}
              {timelineData.length > 1 && (
                <div className="rounded-xl border border-slate-700/40 bg-[#0a1326] p-5">
                  <p className="mb-4 text-xs font-semibold uppercase text-slate-400">Risk Score Over Time</p>
                  <ResponsiveContainer width="100%" height={200}>
                    <AreaChart data={timelineData} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
                      <defs>
                        <linearGradient id="aiGrad" x1="0" y1="0" x2="0" y2="1">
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
                        fill="url(#aiGrad)"
                        dot={(props) => {
                          const { cx, cy, payload } = props;
                          return (
                            <circle
                              key={`${cx}-${cy}`}
                              cx={cx} cy={cy} r={5}
                              fill={scoreColor(payload.score)}
                              stroke="#0f172a" strokeWidth={2}
                            />
                          );
                        }}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                  <div className="mt-3 flex flex-wrap justify-center gap-x-5 gap-y-1 text-xs text-slate-500">
                    <span className="flex items-center gap-1"><span className="inline-block h-2 w-2 rounded-full bg-green-500" />0–40 Low</span>
                    <span className="flex items-center gap-1"><span className="inline-block h-2 w-2 rounded-full bg-yellow-500" />41–70 Moderate</span>
                    <span className="flex items-center gap-1"><span className="inline-block h-2 w-2 rounded-full bg-red-500" />71–100 High</span>
                  </div>
                </div>
              )}

              {/* History timeline list */}
              <div className="space-y-2">
                {history.map((r, idx) => {
                  const s = r.aiAnalysis?.healthRiskScore;
                  return (
                    <div key={r._id} className="flex items-center gap-4 rounded-xl border border-slate-700/40 bg-[#0f172a] p-4 transition-colors hover:border-slate-600/60">
                      {/* Timeline connector */}
                      <div className="flex flex-col items-center">
                        <div
                          className="h-3 w-3 rounded-full"
                          style={{ backgroundColor: scoreColor(s) }}
                        />
                        {idx < history.length - 1 && <div className="h-8 w-0.5 bg-slate-700/50" />}
                      </div>
                      {/* Content */}
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-semibold text-slate-200">{r.reportType}</p>
                          <span className="text-xs text-slate-500">{fmtDate(r.createdAt)}</span>
                        </div>
                        {r.aiAnalysis?.summary && (
                          <p className="mt-1 line-clamp-2 text-xs text-slate-400">{r.aiAnalysis.summary}</p>
                        )}
                      </div>
                      {/* Score */}
                      <div className="flex flex-col items-center">
                        <span className="text-lg font-bold" style={{ color: scoreColor(s) }}>{s ?? '—'}</span>
                        <span className="text-[10px] uppercase text-slate-500">Risk</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
