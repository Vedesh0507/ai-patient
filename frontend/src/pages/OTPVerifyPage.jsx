import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';

export default function OTPVerifyPage() {
  const { verifyOtp, resendOtp } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const emailFromState = location.state?.email || '';

  const [email, setEmail] = useState(emailFromState);
  const [otpDigits, setOtpDigits] = useState(['', '', '', '', '', '']);
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(60);
  const inputRefs = useRef([]);

  useEffect(() => {
    if (cooldown <= 0) return;

    const timer = setInterval(() => {
      setCooldown((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [cooldown]);

  const handleOtpChange = (index, value) => {
    const digit = value.replace(/\D/g, '').slice(-1);
    setOtpDigits((prev) => {
      const next = [...prev];
      next[index] = digit;
      return next;
    });

    if (digit && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (index, event) => {
    if (event.key === 'Backspace' && !otpDigits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handleOtpPaste = (event) => {
    event.preventDefault();
    const pasted = event.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!pasted) return;

    const next = ['', '', '', '', '', ''];
    for (let i = 0; i < pasted.length; i++) {
      next[i] = pasted[i];
    }
    setOtpDigits(next);

    const focusIndex = Math.min(pasted.length, 5);
    inputRefs.current[focusIndex]?.focus();
  };

  const onSubmit = async (event) => {
    event.preventDefault();
    const otp = otpDigits.join('');
    if (otp.length !== 6) {
      toast.error('Please enter the full 6-digit OTP.');
      return;
    }

    setSubmitting(true);

    try {
      await verifyOtp(email, otp);
      toast.success('OTP verified successfully. Please login.');
      navigate('/login', { state: { email } });
    } catch (error) {
      const message = error.response?.data?.message || 'OTP verification failed.';
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  const onResendOtp = async () => {
    if (cooldown > 0) return;

    setResending(true);
    try {
      await resendOtp(email);
      toast.success('A new OTP has been sent to your email.');
      setCooldown(60);
      setOtpDigits(['', '', '', '', '', '']);
      inputRefs.current[0]?.focus();
    } catch (error) {
      const message = error.response?.data?.message || 'Could not resend OTP.';
      toast.error(message);
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <div className="health-card rounded-2xl p-6 md:p-8">
        <h2 className="text-2xl font-bold text-white">Verify OTP</h2>
        <p className="mt-2 text-sm text-slate-300">Enter the 6-digit OTP sent to your email</p>

        <form className="mt-6 space-y-4" onSubmit={onSubmit}>
          <input
            className="w-full rounded-xl border border-cyan-900 bg-[#0b152a] px-4 py-3 text-white outline-none placeholder:text-slate-500 focus:border-cyan-500"
            type="email"
            placeholder="Email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />

          <div className="flex items-center justify-between gap-2" onPaste={handleOtpPaste}>
            {otpDigits.map((digit, index) => (
              <input
                key={`otp-${index}`}
                ref={(el) => {
                  inputRefs.current[index] = el;
                }}
                className="h-12 w-11 rounded-xl border border-cyan-800 bg-[#0b152a] text-center text-lg font-semibold text-white outline-none transition focus:border-cyan-500 md:h-14 md:w-12"
                type="text"
                inputMode="numeric"
                maxLength={1}
                value={digit}
                onChange={(event) => handleOtpChange(index, event.target.value)}
                onKeyDown={(event) => handleOtpKeyDown(index, event)}
                required
              />
            ))}
          </div>

          <button
            className="w-full rounded-xl bg-cyan-500 px-4 py-3 font-semibold text-slate-950 transition hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-60"
            type="submit"
            disabled={submitting}
          >
            {submitting ? 'Verifying...' : 'Verify OTP'}
          </button>

          <button
            type="button"
            onClick={onResendOtp}
            disabled={resending || cooldown > 0}
            className="w-full rounded-xl border border-cyan-700/70 px-4 py-3 font-semibold text-cyan-200 transition hover:bg-cyan-900/20 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {resending ? 'Sending...' : cooldown > 0 ? `Resend OTP in ${cooldown}s` : 'Resend OTP'}
          </button>
        </form>
      </div>
    </div>
  );
}
