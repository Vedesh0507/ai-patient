import {
  AlertTriangle,
  Brain,
  Building2,
  Database,
  FileSearch,
  Fingerprint,
  HeartPulse,
  Landmark,
  QrCode,
  Route,
  ScanLine,
  ShieldCheck,
  Smartphone,
  UserCheck,
  WifiOff,
} from 'lucide-react';
import { Link } from 'react-router-dom';

const problemCards = [
  {
    title: 'Fragmented Records',
    text: 'Patient history is split across hospitals, labs, and insurers, causing incomplete decisions at critical moments.',
    icon: Database,
  },
  {
    title: 'Drug Errors',
    text: 'Without unified context, dangerous medication interactions and delayed diagnosis become more likely.',
    icon: AlertTriangle,
  },
  {
    title: 'Poor Rural Access',
    text: 'Many families cannot get timely digital care when internet is unstable or unavailable in remote areas.',
    icon: WifiOff,
  },
];

const solutionCards = [
  {
    title: 'Digital Health ID',
    text: 'A unique QR-based identity that links all records under patient control.',
    icon: QrCode,
  },
  {
    title: 'AI Lab Analysis',
    text: 'Automated abnormality detection, health risk score, and preventive recommendations.',
    icon: Brain,
  },
  {
    title: 'Insurance Integration',
    text: 'Consent-based report sharing with faster and more trusted claim processing.',
    icon: Landmark,
  },
  {
    title: 'Rural Mode',
    text: 'Offline QR card + SMS alerts so essential care remains accessible beyond internet zones.',
    icon: Smartphone,
  },
];

const steps = [
  {
    title: 'Register & Verify',
    text: 'Create your account and verify ownership through OTP email authentication.',
    icon: Fingerprint,
  },
  {
    title: 'Generate Health ID',
    text: 'Receive a secure Digital Health ID with QR for quick consent-based access.',
    icon: ScanLine,
  },
  {
    title: 'Upload & Analyze',
    text: 'Labs and doctors add data while AI evaluates risk and flags critical abnormalities.',
    icon: FileSearch,
  },
  {
    title: 'Share with Control',
    text: 'Approve data access for doctors, labs, and insurers only when you choose.',
    icon: UserCheck,
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-[calc(100vh-72px)] bg-transparent">
      <div className="mx-auto max-w-6xl px-4 pb-8 pt-10 md:px-6 md:pt-14">
        <section className="relative overflow-hidden rounded-3xl border border-cyan-800/40 bg-gradient-to-br from-[#0f1f3f]/95 via-[#0e1a34] to-[#091428] p-7 shadow-[0_0_50px_rgba(6,182,212,0.08)] md:p-10">
          <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-cyan-500/15 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-16 -left-16 h-56 w-56 rounded-full bg-sky-700/20 blur-3xl" />

          <div className="relative z-10 grid items-center gap-8 lg:grid-cols-[1.15fr_0.85fr]">
            <div>
              <p className="inline-flex items-center gap-2 rounded-full border border-cyan-700/70 bg-cyan-900/25 px-4 py-1.5 text-xs tracking-wide text-cyan-300">
                <HeartPulse className="h-3.5 w-3.5" />
                Built for Vision-X 2026 | SCET Andhra Pradesh
              </p>
              <h1 className="mt-5 text-4xl font-black leading-tight text-white md:text-6xl">
                Your Health. Your Data. Your Control.
              </h1>
              <p className="mt-5 max-w-2xl text-base leading-relaxed text-slate-300 md:text-lg">
                Patient-Controlled AI Medical Identity System unifies healthcare records, lab reports, and insurance workflows
                into one secure consent-first ecosystem designed for both urban hospitals and rural health centers.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link
                  to="/register"
                  className="rounded-xl bg-cyan-500 px-6 py-3 font-semibold text-slate-950 transition duration-300 hover:translate-y-[-2px] hover:bg-cyan-400"
                >
                  Register Now
                </Link>
                <Link
                  to="/login"
                  className="rounded-xl border border-cyan-700/80 px-6 py-3 font-semibold text-cyan-200 transition duration-300 hover:translate-y-[-2px] hover:bg-cyan-900/25"
                >
                  Login
                </Link>
              </div>
            </div>

            <div className="grid gap-4">
              <article className="health-card rounded-2xl p-5 transition duration-300 hover:-translate-y-1 hover:border-cyan-500/40">
                <ShieldCheck className="mb-2 h-6 w-6 text-cyan-400" />
                <h3 className="text-lg font-semibold text-white">Consent-Led Security</h3>
                <p className="mt-1 text-sm text-slate-300">Patients approve every access request, creating transparent and trusted care collaboration.</p>
              </article>
              <article className="health-card rounded-2xl p-5 transition duration-300 hover:-translate-y-1 hover:border-cyan-500/40">
                <Route className="mb-2 h-6 w-6 text-cyan-400" />
                <h3 className="text-lg font-semibold text-white">Unified Care Journey</h3>
                <p className="mt-1 text-sm text-slate-300">Doctors, labs, and insurers work from one patient-authorized timeline of health events.</p>
              </article>
            </div>
          </div>
        </section>

        <section className="mt-14">
          <h2 className="text-2xl font-bold text-white md:text-3xl">The Problem We Solve</h2>
          <p className="mt-2 text-slate-300">Critical healthcare decisions fail when systems remain disconnected.</p>
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {problemCards.map((item) => (
              <article
                key={item.title}
                className="group rounded-2xl border border-cyan-900/70 bg-[#0b152a] p-5 transition duration-300 hover:-translate-y-1 hover:border-cyan-500/50 hover:shadow-[0_12px_30px_rgba(6,182,212,0.12)]"
              >
                <div className="mb-3 inline-flex rounded-lg border border-cyan-700/50 bg-cyan-900/20 p-2">
                  <item.icon className="h-5 w-5 text-cyan-300" />
                </div>
                <h3 className="text-lg font-semibold text-white">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-300">{item.text}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="mt-14">
          <h2 className="text-2xl font-bold text-white md:text-3xl">Our Solution</h2>
          <p className="mt-2 text-slate-300">One intelligent healthcare identity layer connecting the entire ecosystem.</p>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {solutionCards.map((item) => (
              <article
                key={item.title}
                className="group rounded-2xl border border-cyan-900/70 bg-[#0b152a] p-5 transition duration-300 hover:-translate-y-1 hover:border-cyan-500/50 hover:shadow-[0_10px_30px_rgba(6,182,212,0.15)]"
              >
                <item.icon className="mb-3 h-6 w-6 text-cyan-300 transition duration-300 group-hover:text-cyan-200" />
                <h3 className="text-lg font-semibold text-white">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-300">{item.text}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="mt-14">
          <h2 className="text-2xl font-bold text-white md:text-3xl">How It Works</h2>
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            {steps.map((step, index) => (
              <article
                key={step.title}
                className="rounded-2xl border border-cyan-900/70 bg-[#0b152a] p-5 transition duration-300 hover:-translate-y-1 hover:border-cyan-500/50"
              >
                <div className="flex items-start gap-4">
                  <div className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-cyan-500 font-bold text-slate-950">
                    {index + 1}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <step.icon className="h-5 w-5 text-cyan-300" />
                      <h3 className="text-lg font-semibold text-white">{step.title}</h3>
                    </div>
                    <p className="mt-2 text-sm leading-relaxed text-slate-300">{step.text}</p>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>

        <footer className="mt-16 rounded-2xl border border-cyan-900/70 bg-[#0b152a] px-6 py-6 text-center">
          <div className="flex flex-col items-center justify-center gap-2 text-sm text-slate-300 md:flex-row md:gap-3">
            <span className="inline-flex items-center gap-2 font-semibold text-white">
              <Building2 className="h-4 w-4 text-cyan-300" />
              Patient-Controlled AI Medical Identity System
            </span>
            <span className="hidden text-cyan-600 md:block">|</span>
            <span>Built for Vision-X 2026, SCET</span>
          </div>
        </footer>
      </div>
    </div>
  );
}
