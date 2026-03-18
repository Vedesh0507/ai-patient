import { HeartPulse, LogOut, ShieldCheck } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Navbar() {
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();

  const onLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <nav className="sticky top-0 z-50 border-b border-cyan-900/60 bg-[#0a1326]/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 md:px-6">
        <Link to="/" className="flex items-center gap-2">
          <div className="rounded-xl border border-cyan-500/40 bg-cyan-500/10 p-2">
            <HeartPulse className="h-5 w-5 text-cyan-400" />
          </div>
          <div>
            <p className="text-sm font-semibold text-white">Patient AI</p>
            <p className="text-xs text-slate-400">Your Health. Your Data. Your Control.</p>
          </div>
        </Link>

        <div className="flex items-center gap-2 md:gap-3">
          {!isAuthenticated && (
            <>
              <Link to="/login" className="rounded-lg border border-cyan-700/70 px-3 py-2 text-sm text-cyan-200 hover:bg-cyan-900/25">
                Login
              </Link>
              <Link to="/register" className="rounded-lg bg-cyan-500 px-3 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-400">
                Register
              </Link>
            </>
          )}

          {isAuthenticated && (
            <>
              <div className="hidden items-center gap-2 rounded-lg border border-cyan-800/80 bg-[#12213e] px-3 py-2 md:flex">
                <ShieldCheck className="h-4 w-4 text-cyan-400" />
                <span className="text-sm text-slate-100">{user?.name} ({user?.role})</span>
              </div>
              <button
                onClick={onLogout}
                className="flex items-center gap-2 rounded-lg border border-rose-800/60 bg-rose-950/30 px-3 py-2 text-sm text-rose-200 hover:bg-rose-900/30"
              >
                <LogOut className="h-4 w-4" />
                Logout
              </button>
            </>
          )}
        </div>
      </div>
    </nav>
  );
}
