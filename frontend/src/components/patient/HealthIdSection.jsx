import { useEffect, useRef, useState } from 'react';
import { Download, Info, Wifi, WifiOff, QrCode } from 'lucide-react';
import QRCode from 'qrcode';
import { useAuth } from '../../context/AuthContext';

export default function HealthIdSection() {
  const { user } = useAuth();
  const canvasRef = useRef(null);
  const [qrReady, setQrReady] = useState(false);

  useEffect(() => {
    if (!user?.healthId || !canvasRef.current) return;

    QRCode.toCanvas(
      canvasRef.current,
      user.healthId,
      {
        width: 224,
        margin: 2,
        color: {
          dark: '#e2e8f0',   // light dots
          light: '#0f172a',  // dark background — matches app theme
        },
      },
      (err) => {
        if (!err) setQrReady(true);
      }
    );
  }, [user?.healthId]);

  const handleDownload = () => {
    if (!canvasRef.current || !qrReady) return;
    const link = document.createElement('a');
    link.download = `health-id-${user?.healthId || 'qrcode'}.png`;
    link.href = canvasRef.current.toDataURL('image/png');
    link.click();
  };

  const INSTRUCTIONS = [
    'Show this QR code to your doctor or lab technician for instant identification.',
    'Your doctor can scan it to request access to your medical records.',
    'All access requests require your explicit approval before records are shared.',
    'You can revoke any access at any time from the Doctor Access section.',
  ];

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {/* Section header */}
      <div>
        <h2 className="text-xl font-bold text-white">My Health ID & QR Code</h2>
        <p className="mt-1 text-sm text-slate-400">
          Your unique digital health identity for secure, consent-based medical
          access.
        </p>
      </div>

      {/* ── Main card ─────────────────────────────────────────────── */}
      <div className="rounded-2xl border border-cyan-800/40 bg-gradient-to-br from-[#0a1326] to-[#0d1f45] p-6 md:p-8">
        <div className="flex flex-col items-center gap-8 md:flex-row md:items-start">
          {/* QR canvas + download */}
          <div className="flex flex-col items-center gap-4 flex-shrink-0">
            <div className="rounded-xl border border-slate-700/50 bg-[#0f172a] p-4">
              {/* Canvas is always in the DOM; hidden placeholder shown before ready */}
              <canvas
                ref={canvasRef}
                className={qrReady ? 'block' : 'hidden'}
              />
              {!qrReady && (
                <div className="flex h-56 w-56 flex-col items-center justify-center gap-3">
                  <QrCode className="h-16 w-16 text-slate-700" />
                  <p className="text-xs text-slate-500">Generating QR…</p>
                </div>
              )}
            </div>

            <button
              onClick={handleDownload}
              disabled={!qrReady}
              className="flex items-center gap-2 rounded-lg bg-cyan-500 px-5 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Download className="h-4 w-4" />
              Download QR Code
            </button>
          </div>

          {/* Health ID + instructions */}
          <div className="flex-1 space-y-5">
            {/* Health ID display */}
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-slate-400">
                Your Unique Health ID
              </p>
              <div className="rounded-xl border border-cyan-700/50 bg-cyan-500/10 px-6 py-5 text-center">
                <p className="font-mono text-3xl font-bold tracking-widest text-cyan-300">
                  {user?.healthId || 'Not Assigned'}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Issued by Patient AI — Vision-X 2026
                </p>
              </div>
            </div>

            {/* Instructions */}
            <div className="rounded-xl border border-slate-700/40 bg-[#0f172a] p-5">
              <div className="mb-3 flex items-center gap-2">
                <Info className="h-4 w-4 text-cyan-400" />
                <p className="text-sm font-semibold text-slate-300">
                  How to use your Health ID
                </p>
              </div>
              <ol className="space-y-2">
                {INSTRUCTIONS.map((text, i) => (
                  <li key={i} className="flex items-start gap-3 text-sm text-slate-400">
                    <span className="flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full bg-cyan-500/20 text-xs font-bold text-cyan-400">
                      {i + 1}
                    </span>
                    {text}
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </div>
      </div>

      {/* ── Online vs Offline cards ─────────────────────────────── */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-slate-700/40 bg-[#0a1326] p-5">
          <div className="mb-3 flex items-center gap-2">
            <Wifi className="h-4 w-4 text-green-400" />
            <h3 className="text-sm font-semibold text-slate-300">
              Online Access
            </h3>
          </div>
          <p className="text-sm text-slate-400">
            Doctors can verify your Health ID in real-time through the Patient AI
            system. Your records are fetched securely only after you grant
            consent.
          </p>
        </div>

        <div className="rounded-xl border border-slate-700/40 bg-[#0a1326] p-5">
          <div className="mb-3 flex items-center gap-2">
            <WifiOff className="h-4 w-4 text-yellow-400" />
            <h3 className="text-sm font-semibold text-slate-300">
              Offline / Rural Mode
            </h3>
          </div>
          <p className="text-sm text-slate-400">
            Print your QR code and carry it as a physical health card. Emergency
            responders can scan it to access your critical medical information
            even without internet.
          </p>
        </div>
      </div>

      {/* ── Offline card info ───────────────────────────────────── */}
      <div className="rounded-xl border border-slate-700/40 bg-[#0a1326] p-5">
        <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-slate-400">
          What to include on your printed health card
        </p>
        <div className="grid grid-cols-2 gap-3 text-sm md:grid-cols-4">
          {[
            { label: 'Health ID', value: user?.healthId || '—' },
            { label: 'Full Name', value: user?.name || '—' },
            { label: 'Blood Group', value: 'See records' },
            { label: 'Emergency Contact', value: user?.phone || '—' },
          ].map(({ label, value }) => (
            <div
              key={label}
              className="rounded-lg border border-slate-700/30 bg-[#0f172a] p-3"
            >
              <p className="text-xs text-slate-500">{label}</p>
              <p className="mt-1 font-medium text-slate-200 break-all">{value}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
