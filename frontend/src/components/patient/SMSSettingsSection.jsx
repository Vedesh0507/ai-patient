import { useState, useEffect } from 'react';
import {
  MessageSquare,
  Phone,
  Bell,
  BellOff,
  Shield,
  FileText,
  Calendar,
  Building2,
  CheckCircle,
  XCircle,
  RefreshCw,
  Send,
  AlertCircle,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../../context/AuthContext';
import api from '../../utils/api';

export default function SMSSettingsSection() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [phone, setPhone] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState('');
  const [smsPreferences, setSmsPreferences] = useState({
    smsEnabled: true,
    phoneVerified: false,
    criticalAlerts: true,
    reportUpload: true,
    followUpReminders: true,
    insuranceUpdates: true,
  });

  useEffect(() => {
    fetchSmsPreferences();
  }, []);

  const fetchSmsPreferences = async () => {
    try {
      const { data } = await api.get('/patient/sms-preferences');
      setPhone(data.phone || '');
      setSmsPreferences(data.smsPreferences);
    } catch (err) {
      toast.error('Failed to load SMS preferences.');
    } finally {
      setLoading(false);
    }
  };

  const handleToggle = async (key) => {
    const newValue = !smsPreferences[key];
    const updatedPrefs = { ...smsPreferences, [key]: newValue };
    setSmsPreferences(updatedPrefs);

    try {
      await api.put('/patient/sms-preferences', { [key]: newValue });
      toast.success('Preference updated');
    } catch (err) {
      // Revert on error
      setSmsPreferences(smsPreferences);
      toast.error('Failed to update preference');
    }
  };

  const sendVerificationOTP = async () => {
    if (!phone || !/^[6-9]\d{9}$/.test(phone)) {
      toast.error('Please enter a valid 10-digit Indian mobile number');
      return;
    }

    setVerifying(true);
    try {
      await api.post('/patient/verify-phone', { phone });
      setOtpSent(true);
      toast.success('OTP sent to your phone!');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to send OTP');
    } finally {
      setVerifying(false);
    }
  };

  const verifyOTP = async () => {
    if (!otp || otp.length !== 6) {
      toast.error('Please enter a valid 6-digit OTP');
      return;
    }

    setVerifying(true);
    try {
      await api.post('/patient/verify-phone-otp', { otp });
      setSmsPreferences((prev) => ({ ...prev, phoneVerified: true }));
      setOtpSent(false);
      setOtp('');
      toast.success('Phone number verified successfully!');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Invalid OTP');
    } finally {
      setVerifying(false);
    }
  };

  const NOTIFICATION_SETTINGS = [
    {
      key: 'criticalAlerts',
      label: 'Critical Values Alert',
      description: 'Get notified immediately when your lab report shows critical values',
      icon: AlertCircle,
      iconColor: 'text-red-400',
      defaultOn: true,
    },
    {
      key: 'reportUpload',
      label: 'Report Upload Notification',
      description: 'Receive SMS when a new lab report is uploaded to your account',
      icon: FileText,
      iconColor: 'text-cyan-400',
      defaultOn: true,
    },
    {
      key: 'followUpReminders',
      label: 'Follow-up Reminders',
      description: 'Get reminders for scheduled follow-ups and consultations',
      icon: Calendar,
      iconColor: 'text-amber-400',
      defaultOn: true,
    },
    {
      key: 'insuranceUpdates',
      label: 'Insurance Claim Updates',
      description: 'Receive updates on your insurance claim status',
      icon: Building2,
      iconColor: 'text-green-400',
      defaultOn: true,
    },
  ];

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <RefreshCw className="h-8 w-8 animate-spin text-cyan-400" />
      </div>
    );
  }

  return (
    <div className="max-w-2xl space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-xl font-bold text-white">SMS Notifications</h2>
        <p className="mt-1 text-sm text-slate-400">
          Manage your SMS alert preferences and phone verification
        </p>
      </div>

      {/* Master Toggle */}
      <div className="rounded-xl border border-slate-700/40 bg-[#0a1326] p-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="rounded-lg border border-cyan-500/40 bg-cyan-500/10 p-2">
              <MessageSquare className="h-5 w-5 text-cyan-400" />
            </div>
            <div>
              <h3 className="font-semibold text-white">SMS Alerts</h3>
              <p className="text-sm text-slate-400">
                {smsPreferences.smsEnabled
                  ? 'Receiving SMS notifications'
                  : 'SMS notifications disabled'}
              </p>
            </div>
          </div>
          <button
            onClick={() => handleToggle('smsEnabled')}
            className={`relative h-7 w-12 rounded-full transition-colors ${
              smsPreferences.smsEnabled ? 'bg-cyan-500' : 'bg-slate-600'
            }`}
          >
            <span
              className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow-lg transition-all ${
                smsPreferences.smsEnabled ? 'left-5' : 'left-0.5'
              }`}
            />
          </button>
        </div>
      </div>

      {/* Phone Verification */}
      <div className="rounded-xl border border-slate-700/40 bg-[#0a1326] p-5">
        <div className="mb-4 flex items-center gap-2">
          <Phone className="h-4 w-4 text-cyan-400" />
          <h3 className="font-semibold text-white">Phone Number</h3>
          {smsPreferences.phoneVerified ? (
            <span className="ml-auto flex items-center gap-1 rounded-full border border-green-700/40 bg-green-500/10 px-2 py-0.5 text-xs text-green-400">
              <CheckCircle className="h-3 w-3" />
              Verified
            </span>
          ) : (
            <span className="ml-auto flex items-center gap-1 rounded-full border border-amber-700/40 bg-amber-500/10 px-2 py-0.5 text-xs text-amber-400">
              <XCircle className="h-3 w-3" />
              Not Verified
            </span>
          )}
        </div>

        {!otpSent ? (
          <div className="space-y-3">
            <div className="flex gap-3">
              <div className="relative flex-1">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-slate-500">
                  +91
                </span>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                  placeholder="Enter 10-digit number"
                  className="w-full rounded-lg border border-slate-600 bg-[#0f172a] py-2.5 pl-12 pr-4 text-sm text-white focus:border-cyan-500 focus:outline-none"
                />
              </div>
              <button
                onClick={sendVerificationOTP}
                disabled={verifying || !phone || phone.length !== 10}
                className="flex items-center gap-2 rounded-lg bg-cyan-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {verifying ? (
                  <RefreshCw className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                {smsPreferences.phoneVerified ? 'Re-verify' : 'Verify'}
              </button>
            </div>
            <p className="text-xs text-slate-500">
              We&apos;ll send a verification OTP to this number
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex gap-3">
              <input
                type="text"
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="Enter 6-digit OTP"
                maxLength={6}
                className="flex-1 rounded-lg border border-slate-600 bg-[#0f172a] px-4 py-2.5 text-center text-lg tracking-widest text-white focus:border-cyan-500 focus:outline-none"
              />
              <button
                onClick={verifyOTP}
                disabled={verifying || otp.length !== 6}
                className="flex items-center gap-2 rounded-lg bg-cyan-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-cyan-400 disabled:opacity-60"
              >
                {verifying ? (
                  <RefreshCw className="h-4 w-4 animate-spin" />
                ) : (
                  <CheckCircle className="h-4 w-4" />
                )}
                Verify OTP
              </button>
            </div>
            <div className="flex items-center justify-between">
              <p className="text-xs text-slate-500">OTP sent to +91{phone}</p>
              <button
                onClick={() => {
                  setOtpSent(false);
                  setOtp('');
                }}
                className="text-xs text-cyan-400 hover:underline"
              >
                Change number
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Notification Preferences */}
      <div className="rounded-xl border border-slate-700/40 bg-[#0a1326] p-5">
        <div className="mb-4 flex items-center gap-2">
          <Bell className="h-4 w-4 text-cyan-400" />
          <h3 className="font-semibold text-white">Alert Preferences</h3>
        </div>

        <div className="space-y-4">
          {NOTIFICATION_SETTINGS.map(({ key, label, description, icon: Icon, iconColor }) => (
            <div
              key={key}
              className={`flex items-center justify-between rounded-lg border p-4 transition-all ${
                smsPreferences.smsEnabled
                  ? 'border-slate-700/40 bg-[#0f172a]'
                  : 'border-slate-700/20 bg-[#0f172a]/50 opacity-50'
              }`}
            >
              <div className="flex items-center gap-3">
                <div className="rounded-lg bg-slate-800/60 p-2">
                  <Icon className={`h-4 w-4 ${iconColor}`} />
                </div>
                <div>
                  <h4 className="text-sm font-medium text-white">{label}</h4>
                  <p className="text-xs text-slate-500">{description}</p>
                </div>
              </div>
              <button
                onClick={() => handleToggle(key)}
                disabled={!smsPreferences.smsEnabled}
                className={`relative h-6 w-10 rounded-full transition-colors disabled:cursor-not-allowed ${
                  smsPreferences[key] && smsPreferences.smsEnabled
                    ? 'bg-cyan-500'
                    : 'bg-slate-600'
                }`}
              >
                <span
                  className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow-lg transition-all ${
                    smsPreferences[key] ? 'left-4' : 'left-0.5'
                  }`}
                />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Info Box */}
      <div className="rounded-xl border border-slate-700/40 bg-slate-800/30 p-4">
        <div className="flex gap-3">
          <Shield className="h-5 w-5 flex-shrink-0 text-cyan-400" />
          <div>
            <p className="text-sm font-medium text-slate-300">Your Privacy Matters</p>
            <p className="mt-1 text-xs text-slate-500">
              SMS alerts are sent securely via Twilio. We never share your phone number with
              third parties. You can disable SMS alerts at any time using the master toggle
              above.
            </p>
          </div>
        </div>
      </div>

      {/* Status Info */}
      {!smsPreferences.smsEnabled && (
        <div className="rounded-xl border border-amber-700/30 bg-amber-500/5 p-4">
          <div className="flex gap-3">
            <BellOff className="h-5 w-5 flex-shrink-0 text-amber-400" />
            <div>
              <p className="text-sm font-medium text-amber-300">SMS Alerts Disabled</p>
              <p className="mt-1 text-xs text-slate-500">
                You won&apos;t receive any SMS notifications for lab reports, critical alerts,
                or other updates. Enable SMS alerts above to stay informed about your health.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
