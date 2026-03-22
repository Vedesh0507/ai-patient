import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  QrCode,
  FileText,
  Brain,
  UserCheck,
  Shield,
  User,
  Menu,
  X,
  HeartPulse,
  LogOut,
  CreditCard,
  MessageSquare,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import DashboardHome from '../components/patient/DashboardHome';
import HealthIdSection from '../components/patient/HealthIdSection';
import LabReportsSection from '../components/patient/LabReportsSection';
import AIAnalysisSection from '../components/patient/AIAnalysisSection';
import DoctorAccessSection from '../components/patient/DoctorAccessSection';
import InsuranceSharingSection from '../components/patient/InsuranceSharingSection';
import ProfileSection from '../components/patient/ProfileSection';
import HealthCardSection from '../components/patient/HealthCardSection';
import SMSSettingsSection from '../components/patient/SMSSettingsSection';

const NAV_ITEMS = [
  { id: 'home', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'health-id', label: 'My Health ID & QR', icon: QrCode },
  { id: 'health-card', label: 'Rural Health Card', icon: CreditCard },
  { id: 'reports', label: 'Lab Reports', icon: FileText },
  { id: 'ai-analysis', label: 'AI Health Analysis', icon: Brain },
  { id: 'doctor-access', label: 'Doctor Access', icon: UserCheck },
  { id: 'insurance', label: 'Insurance Sharing', icon: Shield },
  { id: 'sms-settings', label: 'SMS Notifications', icon: MessageSquare },
  { id: 'profile', label: 'Profile', icon: User },
];

const SECTION_MAP = {
  home: DashboardHome,
  'health-id': HealthIdSection,
  'health-card': HealthCardSection,
  reports: LabReportsSection,
  'ai-analysis': AIAnalysisSection,
  'doctor-access': DoctorAccessSection,
  insurance: InsuranceSharingSection,
  'sms-settings': SMSSettingsSection,
  profile: ProfileSection,
};

export default function PatientDashboard() {
  const [activeSection, setActiveSection] = useState('home');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const ActiveComponent = SECTION_MAP[activeSection] || DashboardHome;

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const handleNavClick = (id) => {
    setActiveSection(id);
    setSidebarOpen(false);
  };

  return (
    <div
      className="flex bg-[#0f172a]"
      style={{ minHeight: 'calc(100vh - 61px)' }}
    >
      {/* ── Mobile overlay ───────────────────────────────────────────── */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-20 bg-black/60 md:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* ── Sidebar ──────────────────────────────────────────────────── */}
      <aside
        className={[
          'fixed md:sticky top-[61px] z-30 flex flex-col',
          'w-64 border-r border-slate-700/50 bg-[#0a1326]',
          'transition-transform duration-300',
          sidebarOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0',
        ].join(' ')}
        style={{ height: 'calc(100vh - 61px)' }}
      >
        {/* Branding strip */}
        <div className="flex items-center gap-3 border-b border-slate-700/50 px-4 py-4">
          <div className="rounded-lg border border-cyan-500/40 bg-cyan-500/10 p-2">
            <HeartPulse className="h-5 w-5 text-cyan-400" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-white">Patient Portal</p>
            <p className="truncate text-xs text-slate-400">{user?.name}</p>
          </div>
        </div>

        {/* Nav items */}
        <nav className="flex-1 overflow-y-auto px-2 py-3">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => handleNavClick(id)}
              className={[
                'mb-1 flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm',
                'border transition-all duration-150',
                activeSection === id
                  ? 'border-cyan-500/30 bg-cyan-500/15 text-cyan-300'
                  : 'border-transparent text-slate-400 hover:bg-slate-700/30 hover:text-slate-200',
              ].join(' ')}
            >
              <Icon className="h-4 w-4 flex-shrink-0" />
              {label}
            </button>
          ))}
        </nav>

        {/* Footer: Health ID + logout */}
        <div className="space-y-2 border-t border-slate-700/50 p-3">
          {user?.healthId && (
            <div className="rounded-lg bg-[#0f172a] px-3 py-2 text-center">
              <p className="text-xs text-slate-400">Health ID</p>
              <p className="font-mono text-xs font-semibold text-cyan-400">
                {user.healthId}
              </p>
            </div>
          )}
          <button
            onClick={handleLogout}
            className="flex w-full items-center gap-2 rounded-lg border border-rose-800/50 bg-rose-950/30 px-3 py-2 text-sm text-rose-300 hover:bg-rose-900/30"
          >
            <LogOut className="h-4 w-4" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* ── Main content ─────────────────────────────────────────────── */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile topbar */}
        <div className="flex items-center gap-3 border-b border-slate-700/50 bg-[#0a1326] px-4 py-3 md:hidden">
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="text-slate-400 hover:text-white"
          >
            {sidebarOpen ? (
              <X className="h-5 w-5" />
            ) : (
              <Menu className="h-5 w-5" />
            )}
          </button>
          <span className="text-sm font-semibold text-white">
            {NAV_ITEMS.find((n) => n.id === activeSection)?.label}
          </span>
        </div>

        <main className="flex-1 overflow-y-auto p-4 md:p-6">
          <ActiveComponent />
        </main>
      </div>
    </div>
  );
}
