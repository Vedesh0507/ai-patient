import { useState } from 'react';
import {
  Search,
  QrCode,
  Heart,
  Phone,
  AlertTriangle,
  Droplet,
  Activity,
  ShieldCheck,
  RefreshCw,
  User,
  Calendar,
  Stethoscope,
  Info,
} from 'lucide-react';
import toast from 'react-hot-toast';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

export default function RuralAccessPage() {
  const [healthId, setHealthId] = useState('');
  const [loading, setLoading] = useState(false);
  const [patient, setPatient] = useState(null);
  const [error, setError] = useState('');

  const handleSearch = async (e) => {
    e.preventDefault();
    if (!healthId.trim()) {
      toast.error('Please enter a Health ID');
      return;
    }

    setLoading(true);
    setError('');
    setPatient(null);

    try {
      const response = await fetch(`${API_URL}/api/rural/lookup/${healthId.toUpperCase()}`);
      const data = await response.json();

      if (!response.ok) {
        setError(data.message || 'Patient not found');
        return;
      }

      setPatient(data.patient);
    } catch (err) {
      setError('Unable to connect. Please check your connection.');
    } finally {
      setLoading(false);
    }
  };

  const handleQRScan = async () => {
    // For simplicity, we'll use a prompt. In production, integrate a QR scanner library
    const qrData = prompt('Paste QR code data here (JSON format):');
    if (!qrData) return;

    setLoading(true);
    setError('');
    setPatient(null);

    try {
      const response = await fetch(`${API_URL}/api/rural/scan`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ qrData }),
      });
      const data = await response.json();

      if (!response.ok) {
        setError(data.message || 'Invalid QR code');
        return;
      }

      setPatient(data.patient);
      toast.success('QR code verified successfully!');
    } catch (err) {
      setError('Failed to process QR code.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0f172a]">
      {/* Header */}
      <header className="border-b border-slate-700/50 bg-[#0a1326]">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-4">
          <div className="flex items-center gap-3">
            <div className="rounded-lg border border-cyan-500/40 bg-cyan-500/10 p-2">
              <Stethoscope className="h-6 w-6 text-cyan-400" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-white">Rural PHC Access</h1>
              <p className="text-xs text-slate-400">Patient AI Emergency Portal</p>
            </div>
          </div>
          <span className="rounded-full border border-green-700/40 bg-green-500/10 px-3 py-1 text-xs text-green-400">
            No Login Required
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-8">
        {/* Search Section */}
        <div className="mb-8 rounded-2xl border border-slate-700/40 bg-[#0a1326] p-6">
          <div className="mb-6 text-center">
            <h2 className="text-xl font-bold text-white">Patient Lookup</h2>
            <p className="mt-2 text-sm text-slate-400">
              Enter Health ID or scan QR code to view basic emergency information
            </p>
          </div>

          <form onSubmit={handleSearch} className="space-y-4">
            <div className="relative">
              <Search className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                placeholder="Enter Health ID (e.g., SCET-2026-XXXXX)"
                value={healthId}
                onChange={(e) => setHealthId(e.target.value.toUpperCase())}
                className="w-full rounded-xl border border-slate-600 bg-[#0f172a] py-4 pl-12 pr-4 text-lg text-white placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
              />
            </div>

            <div className="flex gap-3">
              <button
                type="submit"
                disabled={loading}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-cyan-500 py-3 text-sm font-semibold text-slate-950 transition-colors hover:bg-cyan-400 disabled:opacity-60"
              >
                {loading ? (
                  <>
                    <RefreshCw className="h-4 w-4 animate-spin" />
                    Searching...
                  </>
                ) : (
                  <>
                    <Search className="h-4 w-4" />
                    Search Patient
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={handleQRScan}
                className="flex items-center gap-2 rounded-xl border border-slate-600/50 bg-slate-800/60 px-6 py-3 text-sm text-slate-300 transition-colors hover:bg-slate-700/60"
              >
                <QrCode className="h-4 w-4" />
                Scan QR
              </button>
            </div>
          </form>

          {error && (
            <div className="mt-4 flex items-center gap-2 rounded-lg border border-red-700/40 bg-red-500/10 p-4">
              <AlertTriangle className="h-5 w-5 text-red-400" />
              <p className="text-sm text-red-300">{error}</p>
            </div>
          )}
        </div>

        {/* Patient Info */}
        {patient && (
          <div className="space-y-4">
            {/* Header */}
            <div className="rounded-xl border border-cyan-700/40 bg-gradient-to-r from-cyan-500/10 to-transparent p-6">
              <div className="flex items-center gap-4">
                <div className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-cyan-500/40 bg-cyan-500/10">
                  <span className="text-2xl font-bold text-cyan-400">
                    {patient.name?.charAt(0)?.toUpperCase()}
                  </span>
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-xl font-bold text-white">{patient.name}</h3>
                    <ShieldCheck className="h-5 w-5 text-green-400" />
                  </div>
                  <p className="mt-1 font-mono text-sm text-cyan-400">{patient.healthId}</p>
                </div>
              </div>
            </div>

            {/* Info Grid */}
            <div className="grid gap-4 sm:grid-cols-2">
              {/* Blood Group */}
              <div className="rounded-xl border border-slate-700/40 bg-[#0a1326] p-5">
                <div className="flex items-center gap-2 text-slate-400">
                  <Droplet className="h-4 w-4 text-red-400" />
                  <span className="text-xs uppercase tracking-wider">Blood Group</span>
                </div>
                <p className="mt-2 text-2xl font-bold text-red-400">
                  {patient.bloodGroup || 'Not specified'}
                </p>
              </div>

              {/* Emergency Contact */}
              <div className="rounded-xl border border-slate-700/40 bg-[#0a1326] p-5">
                <div className="flex items-center gap-2 text-slate-400">
                  <Phone className="h-4 w-4 text-cyan-400" />
                  <span className="text-xs uppercase tracking-wider">Emergency Contact</span>
                </div>
                {patient.emergencyContact?.name ? (
                  <div className="mt-2">
                    <p className="font-semibold text-cyan-300">
                      {patient.emergencyContact.name}
                      {patient.emergencyContact.relation && (
                        <span className="ml-2 text-sm text-slate-400">
                          ({patient.emergencyContact.relation})
                        </span>
                      )}
                    </p>
                    <p className="text-sm text-slate-300">{patient.emergencyContact.phone}</p>
                  </div>
                ) : (
                  <p className="mt-2 text-slate-500">Not specified</p>
                )}
              </div>
            </div>

            {/* Allergies */}
            <div className="rounded-xl border border-red-700/30 bg-[#0a1326] p-5">
              <div className="flex items-center gap-2 text-red-400">
                <AlertTriangle className="h-4 w-4" />
                <span className="text-xs font-semibold uppercase tracking-wider">
                  Critical Allergies
                </span>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {patient.allergies?.length > 0 ? (
                  patient.allergies.map((allergy, i) => (
                    <span
                      key={i}
                      className="rounded-lg border border-red-700/40 bg-red-500/10 px-3 py-1.5 text-sm font-medium text-red-300"
                    >
                      {allergy}
                    </span>
                  ))
                ) : (
                  <span className="text-slate-500">No known allergies</span>
                )}
              </div>
            </div>

            {/* Chronic Conditions */}
            <div className="rounded-xl border border-amber-700/30 bg-[#0a1326] p-5">
              <div className="flex items-center gap-2 text-amber-400">
                <Activity className="h-4 w-4" />
                <span className="text-xs font-semibold uppercase tracking-wider">
                  Chronic Conditions
                </span>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {patient.chronicConditions?.length > 0 ? (
                  patient.chronicConditions.map((condition, i) => (
                    <span
                      key={i}
                      className="rounded-lg border border-amber-700/40 bg-amber-500/10 px-3 py-1.5 text-sm font-medium text-amber-300"
                    >
                      {condition}
                    </span>
                  ))
                ) : (
                  <span className="text-slate-500">No chronic conditions recorded</span>
                )}
              </div>
            </div>

            {/* Last Updated */}
            <div className="flex items-center justify-between rounded-xl border border-slate-700/40 bg-[#0a1326] p-4">
              <div className="flex items-center gap-2 text-slate-400">
                <Calendar className="h-4 w-4" />
                <span className="text-sm">Last Updated</span>
              </div>
              <span className="text-sm text-slate-300">
                {patient.lastUpdated
                  ? new Date(patient.lastUpdated).toLocaleDateString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    })
                  : 'Unknown'}
              </span>
            </div>

            {/* Disclaimer */}
            <div className="rounded-xl border border-slate-700/40 bg-slate-800/30 p-4">
              <div className="flex gap-3">
                <Info className="h-5 w-5 flex-shrink-0 text-slate-400" />
                <div>
                  <p className="text-sm font-medium text-slate-300">Privacy Notice</p>
                  <p className="mt-1 text-xs text-slate-500">
                    This is basic emergency information only. Full medical records, lab reports,
                    and detailed history require patient consent. Contact the patient or their
                    emergency contact for additional information.
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Instructions when no patient */}
        {!patient && !error && (
          <div className="text-center">
            <div className="mx-auto mb-6 flex h-24 w-24 items-center justify-center rounded-full border border-slate-700/40 bg-slate-800/30">
              <QrCode className="h-12 w-12 text-slate-600" />
            </div>
            <h3 className="text-lg font-semibold text-slate-300">
              Quick Access for Emergency Care
            </h3>
            <p className="mx-auto mt-2 max-w-md text-sm text-slate-500">
              This portal allows healthcare providers at PHCs and hospitals to quickly access
              essential patient information in emergencies, even without internet connectivity
              (via QR code on health card).
            </p>

            <div className="mx-auto mt-8 max-w-md space-y-3">
              <div className="flex items-center gap-3 rounded-lg border border-slate-700/40 bg-[#0a1326] p-4 text-left">
                <div className="rounded-lg bg-cyan-500/10 p-2">
                  <span className="text-lg">1</span>
                </div>
                <p className="text-sm text-slate-400">
                  Enter patient&apos;s Health ID (found on their health card)
                </p>
              </div>
              <div className="flex items-center gap-3 rounded-lg border border-slate-700/40 bg-[#0a1326] p-4 text-left">
                <div className="rounded-lg bg-cyan-500/10 p-2">
                  <span className="text-lg">2</span>
                </div>
                <p className="text-sm text-slate-400">
                  Or scan the QR code on their physical health card
                </p>
              </div>
              <div className="flex items-center gap-3 rounded-lg border border-slate-700/40 bg-[#0a1326] p-4 text-left">
                <div className="rounded-lg bg-cyan-500/10 p-2">
                  <span className="text-lg">3</span>
                </div>
                <p className="text-sm text-slate-400">
                  View basic info: blood group, allergies, emergency contacts
                </p>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-700/50 bg-[#0a1326] py-6">
        <div className="mx-auto max-w-4xl px-4 text-center">
          <p className="text-xs text-slate-500">
            Patient AI Medical Identity System &copy; 2026
            <br />
            Designed for rural healthcare accessibility
          </p>
        </div>
      </footer>
    </div>
  );
}
