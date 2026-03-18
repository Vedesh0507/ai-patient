import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';

const roles = [
  { label: 'Patient', value: 'patient' },
  { label: 'Doctor', value: 'doctor' },
  { label: 'Lab Technician', value: 'labtech' },
  { label: 'Insurance Provider', value: 'insurance' },
];

const roleRedirectMap = {
  patient: '/patient-dashboard',
  doctor: '/doctor-dashboard',
  labtech: '/lab-dashboard',
  insurance: '/insurance-dashboard',
};

export default function LoginPage() {
  const { loginWithCredentials } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const emailFromState = location.state?.email || '';
  const [form, setForm] = useState({ email: emailFromState, password: '', role: 'patient' });
  const [submitting, setSubmitting] = useState(false);

  const onChange = (event) => {
    setForm((prev) => ({ ...prev, [event.target.name]: event.target.value }));
  };

  const onSubmit = async (event) => {
    event.preventDefault();
    setSubmitting(true);

    try {
      const data = await loginWithCredentials(form.email, form.password, form.role);
      if (data.requiresVerification) {
        toast('Verify OTP first. New OTP sent to your email.');
        navigate('/verify-otp', { state: { email: data.email } });
        return;
      }

      const route = roleRedirectMap[data.user?.role] || '/patient-dashboard';
      navigate(route);
    } catch (error) {
      const message = error.response?.data?.message || error.message || 'Login failed. Please try again.';
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <div className="health-card rounded-2xl p-6 md:p-8">
        <h2 className="text-2xl font-bold text-white">Secure Login</h2>
        <p className="mt-2 text-sm text-slate-300">Access your medical identity dashboard.</p>

        <form className="mt-6 space-y-4" onSubmit={onSubmit}>
          <select
            className="w-full rounded-xl border border-cyan-900 bg-[#0b152a] px-4 py-3 text-white outline-none focus:border-cyan-500"
            name="role"
            value={form.role}
            onChange={onChange}
          >
            {roles.map((role) => (
              <option key={role.value} value={role.value}>
                {role.label}
              </option>
            ))}
          </select>
          <input
            className="w-full rounded-xl border border-cyan-900 bg-[#0b152a] px-4 py-3 text-white outline-none placeholder:text-slate-500 focus:border-cyan-500"
            type="email"
            name="email"
            placeholder="Email"
            value={form.email}
            onChange={onChange}
            required
          />
          <input
            className="w-full rounded-xl border border-cyan-900 bg-[#0b152a] px-4 py-3 text-white outline-none placeholder:text-slate-500 focus:border-cyan-500"
            type="password"
            name="password"
            placeholder="Password"
            value={form.password}
            onChange={onChange}
            required
          />
          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-cyan-500 px-4 py-3 font-semibold text-slate-950 transition hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? 'Signing in...' : 'Login'}
          </button>

          <p className="text-center text-sm text-slate-300">
            New here?{' '}
            <Link to="/register" className="font-semibold text-cyan-300 hover:text-cyan-200">
              Create an account
            </Link>
          </p>
        </form>
      </div>
    </div>
  );
}
