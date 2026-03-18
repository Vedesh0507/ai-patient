import { AlertCircle, Eye, EyeOff, Lock, Shield } from 'lucide-react';

export default function InsuranceSharingSection() {
  const PREVIEW_PROVIDERS = [
    'Star Health Insurance',
    'HDFC ERGO Health',
    'Bajaj Allianz General',
  ];

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h2 className="text-xl font-bold text-white">Insurance Sharing</h2>
        <p className="mt-1 text-sm text-slate-400">
          Control which insurance providers can access your medical records.
        </p>
      </div>

      {/* Principle cards */}
      <div className="rounded-xl border border-cyan-800/30 bg-[#0a1326] p-6">
        <div className="mb-5 flex items-center gap-3">
          <Shield className="h-6 w-6 text-cyan-400" />
          <div>
            <p className="text-sm font-semibold text-white">
              Your Data Sharing Controls
            </p>
            <p className="text-xs text-slate-400">
              Built-in privacy protections — you decide what insurers can see.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {[
            {
              Icon: Lock,
              label: 'Consent-Based Sharing',
              desc: 'Insurance providers can only view reports you explicitly share with them.',
              color: 'text-green-400',
            },
            {
              Icon: Eye,
              label: 'View-Only Access',
              desc: 'Insurers can read your reports but cannot modify or delete any data.',
              color: 'text-cyan-400',
            },
            {
              Icon: EyeOff,
              label: 'Revocable Anytime',
              desc: 'Remove insurance access at any time — changes take effect immediately.',
              color: 'text-purple-400',
            },
          ].map(({ Icon, label, desc, color }) => (
            <div
              key={label}
              className="rounded-xl border border-slate-700/40 bg-[#0f172a] p-4"
            >
              <Icon className={`mb-2 h-5 w-5 ${color}`} />
              <p className="text-sm font-semibold text-slate-200">{label}</p>
              <p className="mt-1 text-xs text-slate-400">{desc}</p>
            </div>
          ))}
        </div>

        <div className="mt-5 flex items-center gap-2 rounded-lg border border-yellow-700/30 bg-yellow-500/5 p-3">
          <AlertCircle className="h-4 w-4 flex-shrink-0 text-yellow-400" />
          <p className="text-sm text-yellow-300">
            Insurance provider integration is coming in Phase 2. The consent
            management interface will be available in the next update.
          </p>
        </div>
      </div>

      {/* Preview skeleton (non-interactive) */}
      <div className="pointer-events-none rounded-xl border border-slate-700/30 bg-[#0a1326] p-6 opacity-40">
        <p className="mb-4 text-xs font-semibold uppercase tracking-widest text-slate-400">
          Preview: Insurance Provider Access (Coming Soon)
        </p>
        <div className="space-y-3">
          {PREVIEW_PROVIDERS.map((name) => (
            <div
              key={name}
              className="flex items-center justify-between rounded-xl border border-slate-700/30 bg-[#0f172a] px-5 py-4"
            >
              <div>
                <p className="text-sm font-semibold text-slate-200">{name}</p>
                <p className="text-xs text-slate-500">Policy: ██████████</p>
              </div>
              <div className="flex items-center gap-3">
                <span className="rounded-full border border-green-700/40 bg-green-500/10 px-2 py-0.5 text-xs text-green-400">
                  Active
                </span>
                <span className="text-xs text-rose-400">Revoke</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
