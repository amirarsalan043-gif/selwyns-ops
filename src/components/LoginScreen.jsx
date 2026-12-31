import { useState } from 'react';
import {
  Lock,
  User,
  Eye,
  EyeOff,
  ShieldCheck,
  ArrowRight,
  AlertCircle,
  Phone,
} from 'lucide-react';
import { isAdminRole } from '../data/initialData';

export default function LoginScreen({
  employees,
  onLoginSuccess,
  onSignUpAdmin,
}) {
  const adminAccounts = employees.filter((e) => e.active && isAdminRole(e.role));
  const [tab, setTab] = useState(adminAccounts.length === 0 ? 'signup' : 'signin');

  const [firstName, setFirstName] = useState('');
  const [surname, setSurname] = useState('');
  const [phone, setPhone] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');

    if (tab === 'signup') {
      const cleanFirst = firstName.trim();
      const cleanSurname = surname.trim();
      const cleanUser = username.trim().toLowerCase();
      if (!cleanFirst || !cleanUser) {
        setError('Please enter your Name and Username.');
        return;
      }
      if (password.trim().length < 4) {
        setError('Password must be at least 4 characters.');
        return;
      }
      if (
        employees.some(
          (emp) => emp.username?.toLowerCase() === cleanUser
        )
      ) {
        setError('That username is already taken. Try another or switch to Sign In.');
        return;
      }
      onSignUpAdmin({
        firstName: cleanFirst,
        surname: cleanSurname,
        phone: phone.trim(),
        username: cleanUser,
        password: password.trim(),
      });
      return;
    }

    // Sign In
    const cleanUser = username.trim().toLowerCase();
    const matched = employees.find(
      (emp) =>
        emp.active &&
        (emp.username?.toLowerCase() === cleanUser ||
          emp.name.toLowerCase() === cleanUser)
    );

    if (!matched || !isAdminRole(matched.role)) {
      setError('Admin account not found. Click Sign Up to create an Admin account.');
      return;
    }
    if (matched.password !== password) {
      setError('Incorrect password.');
      return;
    }
    onLoginSuccess(matched);
  };

  return (
    <div className="min-h-screen bg-[#07142B] flex items-center justify-center p-4 sm:p-8 relative overflow-hidden">
      <div className="pointer-events-none absolute -top-32 -left-32 w-96 h-96 rounded-full bg-blue-500/20 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-32 -right-32 w-[28rem] h-[28rem] rounded-full bg-sky-500/15 blur-3xl" />

      <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 rounded-3xl overflow-hidden shadow-2xl border border-blue-900/60 bg-white relative z-10">
        {/* LEFT BRAND PANEL */}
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
            </div>
          </div>

          <div className="relative z-10 mt-10 pt-6 border-t border-white/10 text-xs text-blue-200/70">
            Selwyns Transport Internal Operations
          </div>
        </div>

        {/* RIGHT FORM — CLEAN SIGN IN / SIGN UP */}
        <div className="lg:col-span-6 p-8 sm:p-10 flex flex-col justify-center bg-white">
          <div className="max-w-sm w-full mx-auto">
            {/* Sign In / Sign Up Switcher */}
            <div className="grid grid-cols-2 bg-slate-100 p-1 rounded-xl text-xs font-bold mb-6">
              <button
                type="button"
                onClick={() => {
                  setTab('signin');
                  setError('');
                }}
                className={`py-2.5 rounded-lg transition cursor-pointer ${
                  tab === 'signin'
                    ? 'bg-[#0D254F] text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab('signup');
                  setError('');
                }}
                className={`py-2.5 rounded-lg transition cursor-pointer ${
                  tab === 'signup'
                    ? 'bg-[#0D254F] text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Sign Up
              </button>
            </div>

            <h2 className="text-2xl font-black text-slate-900 tracking-tight">
              {tab === 'signin' ? 'Sign In' : 'Create Admin Account'}
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              {tab === 'signin'
                ? 'Enter your Admin username and password.'
                : 'Register a new Selwyns Admin account.'}
            </p>

            {error && (
              <div className="mt-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
              {tab === 'signup' && (
                <>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Name
                      </label>
                      <input
                        type="text"
                        required
                        value={firstName}
                        onChange={(e) => setFirstName(e.target.value)}
                        placeholder="First name"
                        className="w-full px-3 py-2.5 text-sm font-medium border border-slate-200 rounded-xl bg-slate-50/70 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/25 focus:border-blue-700"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Surname <span className="font-normal text-slate-400">(optional)</span>
                      </label>
                      <input
                        type="text"
                        value={surname}
                        onChange={(e) => setSurname(e.target.value)}
                        placeholder="Last name"
                        className="w-full px-3 py-2.5 text-sm font-medium border border-slate-200 rounded-xl bg-slate-50/70 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/25 focus:border-blue-700"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Mobile Number
                    </label>
                    <div className="relative">
                      <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="04xx xxx xxx"
                        className="w-full pl-10 pr-3.5 py-2.5 text-sm font-medium border border-slate-200 rounded-xl bg-slate-50/70 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/25 focus:border-blue-700"
                      />
                    </div>
                  </div>
                </>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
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
                    className="w-full pl-10 pr-3.5 py-2.5 text-sm font-medium border border-slate-200 rounded-xl bg-slate-50/70 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/25 focus:border-blue-700"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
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
                    className="w-full pl-10 pr-10 py-2.5 text-sm font-medium border border-slate-200 rounded-xl bg-slate-50/70 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/25 focus:border-blue-700"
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
                className="w-full py-3 rounded-xl bg-[#0D254F] hover:bg-[#13356E] text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-blue-950/20 transition cursor-pointer mt-2"
              >
                {tab === 'signin' ? 'Sign In' : 'Sign Up & Enter'}{' '}
                <ArrowRight className="w-4 h-4 text-sky-300" />
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
