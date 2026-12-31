import { useState } from 'react';
import {
  Lock,
  User,
  Eye,
  EyeOff,
  ShieldCheck,
  Truck,
  ArrowRight,
  KeyRound,
  AlertCircle,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { isAdminRole } from '../data/initialData';

export default function LoginScreen({ employees, onLoginSuccess }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState('');
  const [showHints, setShowHints] = useState(true);

  const adminAccounts = employees.filter((e) => e.active && isAdminRole(e.role));

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');
    const cleanUser = username.trim().toLowerCase();
    const matched = employees.find(
      (emp) =>
        emp.active &&
        (emp.username?.toLowerCase() === cleanUser ||
          emp.name.toLowerCase() === cleanUser)
    );

    if (!matched || !isAdminRole(matched.role)) {
      setError(
        'Admin access only. Drivers & offsiders receive rosters via WhatsApp and do not log in here.'
      );
      return;
    }
    if (matched.password !== password) {
      setError('Incorrect password. Please enter your Admin password.');
      return;
    }
    onLoginSuccess(matched);
  };

  const quickFill = (u, p) => {
    setUsername(u);
    setPassword(p);
    setError('');
  };

  return (
    <div className="min-h-screen bg-[#07142B] flex items-center justify-center p-4 sm:p-8 relative overflow-hidden">
      <div className="pointer-events-none absolute -top-32 -left-32 w-96 h-96 rounded-full bg-blue-500/20 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-32 -right-32 w-[28rem] h-[28rem] rounded-full bg-sky-500/15 blur-3xl" />

      <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 rounded-3xl overflow-hidden shadow-2xl border border-blue-900/60 bg-white relative z-10">
        {/* LEFT BRAND PANEL — SELWYNS DARK BLUE */}
        <div className="lg:col-span-6 bg-gradient-to-br from-[#081A38] via-[#0D254F] to-[#13356E] text-white p-8 sm:p-10 flex flex-col justify-between relative overflow-hidden">
          <div
            className="pointer-events-none absolute inset-0 opacity-[0.06]"
            style={{
              backgroundImage: 'radial-gradient(#ffffff 1px, transparent 1px)',
              backgroundSize: '24px 24px',
            }}
          />

          <div className="relative z-10">
            <div className="inline-flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-blue-500 to-blue-700 border border-blue-400/40 text-white font-black text-xl flex items-center justify-center shadow-lg shadow-blue-950/40">
                S
              </div>
              <div>
                <div className="font-black text-lg tracking-wider">SELWYNS TRANSPORT</div>
                <div className="text-xs text-blue-200/80">Operations &amp; Fleet Admin Suite</div>
              </div>
            </div>

            <div className="mt-10 space-y-4">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest bg-blue-400/15 text-blue-200 border border-blue-400/30 px-3 py-1 rounded-full">
                <ShieldCheck className="w-3.5 h-3.5" /> Admin Portal
              </span>
              <h1 className="text-3xl sm:text-4xl font-black leading-tight tracking-tight">
                Rosters, Fleet Service &amp; EOD —{' '}
                <span className="text-sky-300">All in One Place.</span>
              </h1>
              <p className="text-sm text-blue-100/80 leading-relaxed max-w-md">
                Built exclusively for Selwyns Transport Admins. Manage daily trucks, staff availability, mechanic schedules, and automated WhatsApp roster dispatch.
              </p>
            </div>
          </div>

          <div className="relative z-10 mt-10 grid grid-cols-3 gap-3 pt-6 border-t border-white/10">
            <div className="bg-white/5 border border-white/10 rounded-xl p-3">
              <div className="text-base font-black text-white">Admins Only</div>
              <div className="text-[11px] text-blue-200/75 mt-0.5">Individual passwords</div>
            </div>
            <div className="bg-white/5 border border-white/10 rounded-xl p-3">
              <div className="text-base font-black text-sky-300">WhatsApp</div>
              <div className="text-[11px] text-blue-200/75 mt-0.5">Group + Private DMs</div>
            </div>
            <div className="bg-white/5 border border-white/10 rounded-xl p-3">
              <div className="text-base font-black text-emerald-300">Auto EOD</div>
              <div className="text-[11px] text-blue-200/75 mt-0.5">PDF &amp; Payroll CSV</div>
            </div>
          </div>
        </div>

        {/* RIGHT LOGIN FORM */}
        <div className="lg:col-span-6 p-8 sm:p-10 flex flex-col justify-center bg-white">
          <div className="max-w-sm w-full mx-auto">
            <div className="flex items-center gap-2 text-xs font-bold text-blue-800 uppercase tracking-wider mb-1">
              <Truck className="w-4 h-4 text-blue-700" /> Admin Sign In
            </div>
            <h2 className="text-2xl font-black text-slate-900 tracking-tight">
              Welcome back
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Sign in with your Selwyns Admin username and password.
            </p>

            {error && (
              <div className="mt-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Admin Username
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="tasha, tala, or jorge"
                    className="w-full pl-10 pr-3.5 py-2.5 text-sm font-medium border border-slate-200 rounded-xl bg-slate-50/70 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/25 focus:border-blue-700 transition"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPw ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full pl-10 pr-10 py-2.5 text-sm font-medium border border-slate-200 rounded-xl bg-slate-50/70 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/25 focus:border-blue-700 transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-[#0D254F] hover:bg-[#13356E] text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-blue-950/20 transition cursor-pointer"
              >
                Sign In <ArrowRight className="w-4 h-4 text-sky-300" />
              </button>
            </form>

            {/* Demo Admin Accounts */}
            <div className="mt-6 rounded-2xl border border-slate-200 bg-slate-50/80 overflow-hidden">
              <button
                type="button"
                onClick={() => setShowHints((v) => !v)}
                className="w-full px-3.5 py-2.5 flex items-center justify-between text-xs font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <span className="inline-flex items-center gap-1.5">
                  <KeyRound className="w-3.5 h-3.5 text-blue-700" />
                  Demo Admin Accounts (Click to prefill)
                </span>
                {showHints ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>

              {showHints && (
                <div className="px-3.5 pb-3 pt-1 space-y-1.5 border-t border-slate-200/80">
                  {adminAccounts.map((acc) => (
                    <button
                      key={acc.id}
                      type="button"
                      onClick={() => quickFill(acc.username, acc.password)}
                      className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-white hover:bg-blue-50 border border-slate-200/90 text-left text-xs transition cursor-pointer"
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-extrabold text-slate-900">{acc.name}</span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-100 text-blue-900">
                          Admin
                        </span>
                      </div>
                      <span className="font-mono text-[11px] text-slate-500">
                        {acc.username} / <strong className="text-slate-800">{acc.password}</strong>
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
