import { useState } from 'react';
import {
  Lock,
  User,
  Eye,
  EyeOff,
  ShieldCheck,
  ArrowRight,
  AlertCircle,
  ClipboardList,
  FileSpreadsheet,
  Truck,
} from 'lucide-react';
import { apiLogin } from '../lib/db';

export default function LoginScreen({ onAuthenticated }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const res = await apiLogin({
        username: username.trim().toLowerCase(),
        password,
      });
      if (!res.ok) {
        setError(res.error || 'Invalid username or password.');
        return;
      }
      onAuthenticated(res.user, res.mode);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-navy-950 flex items-center justify-center p-4 sm:p-8 relative overflow-hidden">
      <div className="pointer-events-none absolute -top-40 -left-40 w-[32rem] h-[32rem] rounded-full bg-blue-600/25 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-40 -right-40 w-[34rem] h-[34rem] rounded-full bg-sky-500/15 blur-3xl" />
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.035]"
        style={{
          backgroundImage:
            'linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)',
          backgroundSize: '48px 48px',
        }}
      />

      <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 rounded-[28px] overflow-hidden shadow-2xl shadow-black/40 ring-1 ring-white/10 bg-white relative z-10 animate-fade-in">
        {/* LEFT BRAND PANEL */}
        <div className="lg:col-span-6 bg-gradient-to-br from-navy-900 via-navy-800 to-navy-700 text-white p-8 sm:p-11 flex flex-col justify-between relative overflow-hidden">
          <div
            className="pointer-events-none absolute inset-0 opacity-[0.06]"
            style={{
              backgroundImage: 'radial-gradient(#ffffff 1px, transparent 1px)',
              backgroundSize: '22px 22px',
            }}
          />
          <div className="pointer-events-none absolute -right-24 -bottom-24 w-72 h-72 rounded-full bg-sky-400/10 blur-2xl" />

          <div className="relative z-10">
            <div className="inline-flex items-center gap-3.5">
              <img
                src="/selwyns-icon.png?v=2"
                alt="Selwyns Transport"
                className="w-12 h-12 rounded-2xl ring-1 ring-white/20 shadow-lg shadow-black/25 object-cover shrink-0"
              />
              <div>
                <div className="font-extrabold text-[17px] tracking-tight leading-tight">Selwyns Transport</div>
                <div className="text-[12px] text-blue-200/70 mt-0.5">Operations &amp; Fleet Admin Suite</div>
              </div>
            </div>

            <div className="mt-12 space-y-5">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] bg-white/[0.08] text-sky-200 ring-1 ring-white/15 px-3 py-1 rounded-full">
                <ShieldCheck className="w-3.5 h-3.5" /> Admin Portal
              </span>
              <h1 className="text-[34px] sm:text-[40px] font-extrabold leading-[1.08] tracking-tight">
                Rosters, fleet &amp; EOD —{' '}
                <span className="bg-gradient-to-r from-sky-300 to-blue-300 bg-clip-text text-transparent">
                  all in one place.
                </span>
              </h1>
              <p className="text-[13.5px] text-blue-100/70 leading-relaxed max-w-sm">
                Plan tomorrow’s runs, sign crews in and out, and export the End of Day report in a couple of clicks.
              </p>
            </div>

            <div className="mt-8 grid grid-cols-3 gap-2.5 max-w-md">
              {[
                { icon: ClipboardList, label: 'Daily Roster' },
                { icon: Truck, label: 'Fleet & Service' },
                { icon: FileSpreadsheet, label: 'EOD Reports' },
              ].map(({ icon: Icon, label }) => (
                <div
                  key={label}
                  className="rounded-xl bg-white/[0.06] ring-1 ring-white/10 px-3 py-3 backdrop-blur-sm"
                >
                  <Icon className="w-4 h-4 text-sky-300" />
                  <div className="text-[11.5px] font-semibold text-white/90 mt-2 leading-tight">{label}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="relative z-10 mt-10 pt-5 border-t border-white/10 text-[11.5px] text-blue-200/60 flex items-center justify-between">
            <span>Selwyns Transport · Internal Operations</span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" /> Secure
            </span>
          </div>
        </div>

        {/* RIGHT FORM — ADMIN SIGN IN ONLY (NO PUBLIC SIGN UP) */}
        <div className="lg:col-span-6 p-8 sm:p-12 flex flex-col justify-center bg-white">
          <div className="max-w-sm w-full mx-auto">
            <h2 className="text-[26px] font-bold text-slate-900 tracking-tight">
              Welcome back
            </h2>
            <p className="text-[13px] text-slate-500 mt-1.5">
              Sign in with your Selwyns Admin username and password.
            </p>

            {error && (
              <div className="mt-5 p-3 rounded-xl bg-red-50 ring-1 ring-red-200 text-red-700 text-[12.5px] font-medium flex items-start gap-2 animate-fade-in">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-7 space-y-4">
              <div>
                <label className="block text-[12.5px] font-semibold text-slate-700 mb-1.5">
                  Username
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Enter username"
                    className="w-full pl-10 pr-3.5 h-11 text-sm font-medium border border-slate-200 rounded-xl bg-slate-50/60 hover:border-slate-300 focus:bg-white focus:outline-none focus:border-blue-600"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[12.5px] font-semibold text-slate-700 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPw ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password"
                    className="w-full pl-10 pr-10 h-11 text-sm font-medium border border-slate-200 rounded-xl bg-slate-50/60 hover:border-slate-300 focus:bg-white focus:outline-none focus:border-blue-600"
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
                disabled={loading}
                className="w-full h-11 rounded-xl bg-gradient-to-b from-navy-700 to-navy-800 hover:from-navy-600 hover:to-navy-700 text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-lg shadow-navy-900/25 ring-1 ring-navy-900/20 cursor-pointer mt-3 disabled:opacity-60"
              >
                {loading ? 'Signing in...' : 'Sign In'}{' '}
                <ArrowRight className="w-4 h-4 text-sky-300" />
              </button>
            </form>

            <p className="mt-8 text-[11.5px] text-slate-400 text-center leading-relaxed">
              Accounts are created and managed internally by the Selwyns Admin team.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
