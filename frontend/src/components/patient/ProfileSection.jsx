import { useState } from 'react';
import { Edit2, Mail, Phone, Save, Shield, User, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../../context/AuthContext';
import api from '../../utils/api';

const ROLE_LABELS = {
  patient: 'Patient',
  doctor: 'Doctor',
  labtech: 'Lab Technician',
  insurance: 'Insurance Provider',
};

export default function ProfileSection() {
  const { user, login, token } = useAuth();
  const [editing, setEditing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    name: user?.name || '',
    phone: user?.phone || '',
  });

  const handleCancel = () => {
    setForm({ name: user?.name || '', phone: user?.phone || '' });
    setEditing(false);
  };

  const handleSave = async () => {
    if (!form.name.trim()) {
      toast.error('Name cannot be empty.');
      return;
    }
    if (form.phone && !/^[6-9]\d{9}$/.test(form.phone)) {
      toast.error('Please enter a valid 10-digit Indian mobile number.');
      return;
    }

    setLoading(true);
    try {
      const { data } = await api.put('/auth/profile', form);
      login(token, data.user);
      toast.success('Profile updated successfully.');
      setEditing(false);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update profile.');
    } finally {
      setLoading(false);
    }
  };

  const roleLabel = ROLE_LABELS[user?.role] ?? user?.role;

  return (
    <div className="max-w-2xl space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-white">Profile</h2>
          <p className="mt-1 text-sm text-slate-400">
            Manage your account information.
          </p>
        </div>
        {!editing ? (
          <button
            onClick={() => setEditing(true)}
            className="flex items-center gap-2 rounded-lg border border-slate-600/50 bg-slate-800/60 px-3 py-2 text-sm text-slate-300 hover:bg-slate-700/60"
          >
            <Edit2 className="h-4 w-4" />
            Edit Profile
          </button>
        ) : (
          <button
            onClick={handleCancel}
            className="flex items-center gap-2 rounded-lg border border-slate-600/50 bg-slate-800/60 px-3 py-2 text-sm text-slate-400 hover:bg-slate-700/60"
          >
            <X className="h-4 w-4" />
            Cancel
          </button>
        )}
      </div>

      {/* Profile card */}
      <div className="rounded-xl border border-slate-700/40 bg-[#0a1326] p-6">
        {/* Avatar row */}
        <div className="mb-6 flex items-center gap-4">
          <div className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-cyan-500/40 bg-cyan-500/10">
            <span className="text-2xl font-bold text-cyan-400">
              {user?.name?.charAt(0)?.toUpperCase()}
            </span>
          </div>
          <div>
            <p className="text-lg font-bold text-white">{user?.name}</p>
            <span className="rounded-full border border-cyan-700/50 bg-cyan-500/10 px-2 py-0.5 text-xs text-cyan-300">
              {roleLabel}
            </span>
          </div>
        </div>

        <div className="space-y-4">
          {/* Full Name */}
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-400">
              Full Name
            </label>
            {editing ? (
              <input
                type="text"
                value={form.name}
                onChange={(e) =>
                  setForm((f) => ({ ...f, name: e.target.value }))
                }
                className="w-full rounded-lg border border-slate-600 bg-[#0f172a] px-4 py-2.5 text-sm text-white focus:border-cyan-500 focus:outline-none"
              />
            ) : (
              <div className="flex items-center gap-3 rounded-lg border border-slate-700/40 bg-[#0f172a] px-4 py-2.5">
                <User className="h-4 w-4 text-slate-500" />
                <span className="text-sm text-slate-200">{user?.name}</span>
              </div>
            )}
          </div>

          {/* Email (read-only — cannot be changed) */}
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-400">
              Email Address
            </label>
            <div className="flex items-center gap-3 rounded-lg border border-slate-700/40 bg-[#0f172a] px-4 py-2.5">
              <Mail className="h-4 w-4 text-slate-500" />
              <span className="text-sm text-slate-400">{user?.email}</span>
              <span className="ml-auto rounded-full border border-green-700/40 bg-green-500/10 px-2 py-0.5 text-xs text-green-400">
                Verified
              </span>
            </div>
          </div>

          {/* Phone */}
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-400">
              Phone Number
            </label>
            {editing ? (
              <div className="relative">
                <Phone className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <input
                  type="tel"
                  value={form.phone}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      phone: e.target.value.replace(/\D/g, '').slice(0, 10),
                    }))
                  }
                  placeholder="10-digit mobile number"
                  className="w-full rounded-lg border border-slate-600 bg-[#0f172a] py-2.5 pl-10 pr-4 text-sm text-white focus:border-cyan-500 focus:outline-none"
                />
              </div>
            ) : (
              <div className="flex items-center gap-3 rounded-lg border border-slate-700/40 bg-[#0f172a] px-4 py-2.5">
                <Phone className="h-4 w-4 text-slate-500" />
                <span className="text-sm text-slate-200">
                  {user?.phone || 'Not set'}
                </span>
              </div>
            )}
          </div>

          {/* Health ID (patients only, always read-only) */}
          {user?.healthId && (
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-400">
                Health ID
              </label>
              <div className="flex items-center gap-3 rounded-lg border border-cyan-700/40 bg-cyan-500/10 px-4 py-2.5">
                <Shield className="h-4 w-4 text-cyan-400" />
                <span className="font-mono text-sm font-semibold text-cyan-300">
                  {user.healthId}
                </span>
                <span className="ml-auto text-xs text-slate-500">
                  Auto-assigned
                </span>
              </div>
            </div>
          )}

          {editing && (
            <button
              onClick={handleSave}
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-cyan-500 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              {loading ? 'Saving…' : 'Save Changes'}
            </button>
          )}
        </div>
      </div>

      {/* Account metadata */}
      <div className="rounded-xl border border-slate-700/40 bg-[#0a1326] p-5">
        <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-slate-400">
          Account Details
        </p>
        <div className="space-y-3 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-slate-400">Member since</span>
            <span className="text-slate-200">
              {user?.createdAt
                ? new Date(user.createdAt).toLocaleDateString('en-IN', {
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric',
                  })
                : '—'}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-400">Account Status</span>
            <span className="text-green-400">Verified &amp; Active</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-400">Role</span>
            <span className="text-slate-200">{roleLabel}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
