import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';

const roles = [
  { label: 'Patient', value: 'patient' },
  { label: 'Doctor', value: 'doctor' },
  { label: 'Lab Technician', value: 'labtech' },
  { label: 'Insurance Provider', value: 'insurance' },
];

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
    role: 'patient',
    organisation: '',
  });

  const onChange = (event) => {
    setForm((prev) => ({ ...prev, [event.target.name]: event.target.value }));
  };

  const onSubmit = async (event) => {
    event.preventDefault();

    if (!/^\d{10}$/.test(form.phone)) {
      toast.error('Phone number must be exactly 10 digits.');
      return;
    }

    if (form.password !== form.confirmPassword) {
      toast.error('Passwords do not match.');
      return;
    }

    setSubmitting(true);

    try {
      const payload = {
        name: form.name,
        email: form.email,
        phone: form.phone,
        password: form.password,
        role: form.role,
        ...(form.organisation && { organisation: form.organisation }),
      };

      const data = await register(payload);
      const targetEmail = data?.user?.email || form.email;
      toast.success('OTP sent. Verify your email to continue.');
      navigate('/verify-otp', { state: { email: targetEmail } });
    } catch (error) {
      const message = error.response?.data?.message || 'Registration failed. Please try again.';
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-12">
      <div className="health-card rounded-2xl p-6 md:p-8">
        <h2 className="text-2xl font-bold text-white">Create Account</h2>
        <p className="mt-2 text-sm text-slate-300">Register and get your Digital Health ID.</p>

        <form className="mt-6 grid gap-4 md:grid-cols-2" onSubmit={onSubmit}>
          <input
            className="rounded-xl border border-cyan-900 bg-[#0b152a] px-4 py-3 text-white outline-none placeholder:text-slate-500 focus:border-cyan-500 md:col-span-2"
            name="name"
            placeholder="Full Name"
            value={form.name}
            onChange={onChange}
            required
          />
          <input
            className="rounded-xl border border-cyan-900 bg-[#0b152a] px-4 py-3 text-white outline-none placeholder:text-slate-500 focus:border-cyan-500"
            type="email"
            name="email"
            placeholder="Email"
            value={form.email}
            onChange={onChange}
            required
          />
          <input
            className="rounded-xl border border-cyan-900 bg-[#0b152a] px-4 py-3 text-white outline-none placeholder:text-slate-500 focus:border-cyan-500"
            type="tel"
            name="phone"
            placeholder="Phone (10 digits)"
            value={form.phone}
            onChange={(event) => {
              const digitsOnly = event.target.value.replace(/\D/g, '').slice(0, 10);
              setForm((prev) => ({ ...prev, phone: digitsOnly }));
            }}
            required
          />
          <select
            className="rounded-xl border border-cyan-900 bg-[#0b152a] px-4 py-3 text-white outline-none focus:border-cyan-500"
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
          {(form.role === 'labtech' || form.role === 'insurance') && (
            <input
              className="rounded-xl border border-cyan-900 bg-[#0b152a] px-4 py-3 text-white outline-none placeholder:text-slate-500 focus:border-cyan-500 md:col-span-2"
              name="organisation"
              placeholder={form.role === 'insurance' ? 'Insurance Company Name' : 'Lab / Hospital Name'}
              value={form.organisation}
              onChange={onChange}
              required
            />
          )}
          <input
            className="rounded-xl border border-cyan-900 bg-[#0b152a] px-4 py-3 text-white outline-none placeholder:text-slate-500 focus:border-cyan-500"
            type="password"
            name="password"
            placeholder="Password"
            value={form.password}
            onChange={onChange}
            minLength={6}
            required
          />
          <input
            className="rounded-xl border border-cyan-900 bg-[#0b152a] px-4 py-3 text-white outline-none placeholder:text-slate-500 focus:border-cyan-500 md:col-span-2"
            type="password"
            name="confirmPassword"
            placeholder="Confirm Password"
            value={form.confirmPassword}
            onChange={onChange}
            minLength={6}
            required
          />
          <button
            className="rounded-xl bg-cyan-500 px-4 py-3 font-semibold text-slate-950 transition hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-60 md:col-span-2"
            type="submit"
            disabled={submitting}
          >
            {submitting ? 'Creating Account...' : 'Register & Send OTP'}
          </button>

          <p className="md:col-span-2 text-center text-sm text-slate-300">
            Already registered?{' '}
            <Link to="/login" className="font-semibold text-cyan-300 hover:text-cyan-200">
              Login
            </Link>
          </p>
        </form>
      </div>
    </div>
  );
}
