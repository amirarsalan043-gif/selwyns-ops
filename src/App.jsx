import { useState } from 'react';
import {
  ClipboardList,
  CreditCard,
  FileSpreadsheet,
  Users,
  CalendarCheck,
  Wrench,
  RotateCcw,
  LogOut,
  Calendar,
  Menu,
  X,
  CheckCircle2,
  ShieldCheck,
} from 'lucide-react';
import {
  INITIAL_EMPLOYEES,
  INITIAL_TRUCKS,
  INITIAL_RUNS,
  INITIAL_ISSUES,
  INITIAL_ECO_TEAM,
  INITIAL_SERVICE_BOOKINGS,
  isAdminRole,
  isWorkableAvailability,
  getInitials,
} from './data/initialData';
import LoginScreen from './components/LoginScreen';
import RosterTab from './components/RosterTab';
import YardKioskTab from './components/YardKioskTab';
import EodReportTab from './components/EodReportTab';
import EmployeeAvailabilityTab from './components/EmployeeAvailabilityTab';
import TruckServiceTab from './components/TruckServiceTab';
import StaffFleetTab from './components/StaffFleetTab';

const PAGE_META = {
  roster: {
    title: 'Daily Roster & WhatsApp Dispatch',
    subtitle: 'Assign available trucks and crews, then publish to Main Group & Private DMs.',
  },
  kiosk: {
    title: 'Yard Sign-In & Sign-Off Desk',
    subtitle: 'Capture automated start and end times via NFC Card Tap or Rotating Yard QR.',
  },
  eod: {
    title: 'End of Day Report & Issue Log',
    subtitle: 'Live-synced report with flexible overrides, Admin issue tracking, and PDF/CSV export.',
  },
  availability: {
    title: 'Employee Availability',
    subtitle: 'Weekly workdays, Standby pool, and Leave / Sick / RDO synced live with Roster & EOD.',
  },
  service: {
    title: 'Truck Service & Mechanic Schedules',
    subtitle: 'Service intervals, Rego & COI dates, and workshop bookings synced with fleet status.',
  },
  staff: {
    title: 'Staff, Fleet & Admins',
    subtitle: 'Manage employees, trucks, roles, and Admin login passwords.',
  },
};

export default function App() {
  const [dateLabel] = useState('Saturday, 26 December 2026');
  const [employees, setEmployees] = useState(INITIAL_EMPLOYEES);
  const [trucks, setTrucks] = useState(INITIAL_TRUCKS);
  const [runs, setRuns] = useState(INITIAL_RUNS);
  const [issues, setIssues] = useState(INITIAL_ISSUES);
  const [serviceBookings, setServiceBookings] = useState(INITIAL_SERVICE_BOOKINGS);
  const [ecoTeam] = useState(INITIAL_ECO_TEAM);

  const [loggedInUserId, setLoggedInUserId] = useState(null);
  const [activeTab, setActiveTab] = useState('roster');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [waPublishedAt, setWaPublishedAt] = useState('');
  const [toast, setToast] = useState('');

  const currentUser =
    employees.find((e) => e.id === loggedInUserId && isAdminRole(e.role)) || null;

  const standby = {
    in: employees
      .filter((e) => e.active && e.todayAvailability === 'Standby')
      .map((e) => e.name),
    out: employees
      .filter((e) => e.active && !isWorkableAvailability(e.todayAvailability))
      .map((e) => e.name),
  };

  const showToast = (msg) => {
    setToast(msg);
    clearTimeout(window.__selwynsToast);
    window.__selwynsToast = setTimeout(() => setToast(''), 3600);
  };

  const handleLoginSuccess = (emp) => {
    setLoggedInUserId(emp.id);
    setActiveTab('roster');
    showToast(`Signed in as ${emp.name}.`);
  };

  const handleLogout = () => {
    const prevName = currentUser?.name;
    setLoggedInUserId(null);
    setMobileMenuOpen(false);
    if (prevName) showToast(`Signed out ${prevName}.`);
  };

  const handlePublishWhatsApp = (dmCount) => {
    const now = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
    setWaPublishedAt(now);
    showToast(`Published to Main Group Chat + ${dmCount} Private DMs at ${now}.`);
  };

  const addIssue = (newIssue) => {
    const now = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
    setIssues((prev) => [
      { id: `iss-${Date.now()}`, timestamp: now, ...newIssue },
      ...prev,
    ]);
  };

  const toggleIssueStatus = (issueId) => {
    if (!currentUser) return;
    setIssues((prev) =>
      prev.map((i) =>
        i.id === issueId
          ? {
              ...i,
              status: i.status === 'Open' ? 'Resolved' : 'Open',
              handledBy: currentUser.name,
              handlerRole: currentUser.role,
            }
          : i
      )
    );
  };

  const resetDemo = () => {
    setEmployees(INITIAL_EMPLOYEES);
    setTrucks(INITIAL_TRUCKS);
    setRuns(INITIAL_RUNS);
    setIssues(INITIAL_ISSUES);
    setServiceBookings(INITIAL_SERVICE_BOOKINGS);
    setWaPublishedAt('');
    showToast('Demo data reset to Saturday 26 Dec.');
  };

  if (!currentUser) {
    return (
      <>
        <LoginScreen employees={employees} onLoginSuccess={handleLoginSuccess} />
        {toast && (
          <div className="fixed bottom-5 right-5 z-50 bg-[#0B1F3A] text-white text-xs font-semibold px-4 py-3 rounded-xl shadow-2xl border border-blue-800/70 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-sky-400 shrink-0" />
            {toast}
          </div>
        )}
      </>
    );
  }

  const pendingSignOffs = runs.filter((r) => !r.signedOff).length;
  const openIssuesCount = issues.filter((i) => i.status === 'Open').length;
  const outStaffCount = standby.out.length;
  const workshopCount = trucks.filter((t) => t.status === 'In Workshop').length;

  const navGroups = [
    {
      label: 'DAILY OPERATIONS',
      items: [
        { id: 'roster', label: 'Roster & WhatsApp', icon: ClipboardList },
        {
          id: 'kiosk',
          label: 'Yard Sign-In / Off',
          icon: CreditCard,
          badge: pendingSignOffs > 0 ? `${pendingSignOffs}` : '✓',
          badgeStyle:
            pendingSignOffs > 0
              ? 'bg-red-500/20 text-red-200 border border-red-400/30'
              : 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/30',
        },
        {
          id: 'eod',
          label: 'EOD Report & Issues',
          icon: FileSpreadsheet,
          badge: openIssuesCount > 0 ? `${openIssuesCount}` : null,
          badgeStyle: 'bg-sky-400/20 text-sky-200 border border-sky-400/30',
        },
      ],
    },
    {
      label: 'TEAM & FLEET',
      items: [
        {
          id: 'availability',
          label: 'Employee Availability',
          icon: CalendarCheck,
          badge: outStaffCount > 0 ? `${outStaffCount} out` : null,
          badgeStyle: 'bg-red-500/20 text-red-200 border border-red-400/30',
        },
        {
          id: 'service',
          label: 'Truck Service & Mechanic',
          icon: Wrench,
          badge: workshopCount > 0 ? `${workshopCount} in` : null,
          badgeStyle: 'bg-sky-400/20 text-sky-200 border border-sky-400/30',
        },
        { id: 'staff', label: 'Staff, Fleet & Admins', icon: Users },
      ],
    },
  ];

  const meta = PAGE_META[activeTab] || PAGE_META.roster;

  return (
    <div className="min-h-screen bg-[#F4F7FB] flex">
      {/* LEFT SIDEBAR — SELWYNS DARK BLUE */}
      <aside className="no-print hidden lg:flex lg:w-64 xl:w-68 bg-[#0A1D3B] text-blue-100/80 flex-col shrink-0 border-r border-blue-950 sticky top-0 h-screen">
        <div className="h-16 px-5 flex items-center gap-3 border-b border-white/10">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-500 to-blue-700 border border-blue-400/40 text-white font-black text-base flex items-center justify-center shadow-md">
            S
          </div>
          <div>
            <div className="text-white font-black text-sm tracking-wider">SELWYNS</div>
            <div className="text-[10.5px] text-blue-200/70">Transport Admin</div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-5 space-y-6">
          {navGroups.map((group) => (
            <div key={group.label}>
              <div className="px-3 mb-2 text-[10px] font-bold tracking-widest text-blue-300/50 uppercase">
                {group.label}
              </div>
              <div className="space-y-1">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => setActiveTab(item.id)}
                      className={`w-full px-3 py-2.5 rounded-xl text-[13px] font-semibold flex items-center justify-between transition cursor-pointer ${
                        active
                          ? 'bg-blue-600 text-white font-bold shadow-md shadow-blue-950/40'
                          : 'text-blue-100/75 hover:bg-white/6 hover:text-white'
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon className="w-4 h-4 shrink-0" />
                        {item.label}
                      </span>
                      {item.badge && (
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            active ? 'bg-white/20 text-white' : item.badgeStyle
                          }`}
                        >
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {/* Admin Profile + Sign Out */}
        <div className="p-3.5 border-t border-white/10 space-y-2.5">
          <div className="bg-white/5 border border-white/10 rounded-xl p-2.5 flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-blue-600 text-white font-black text-xs flex items-center justify-center shrink-0">
              {getInitials(currentUser.name)}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-extrabold text-white truncate">
                {currentUser.name}
              </div>
              <div className="text-[10.5px] text-sky-300 font-semibold flex items-center gap-1">
                <ShieldCheck className="w-3 h-3" /> Admin
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={resetDemo}
              className="py-2 rounded-lg bg-white/5 hover:bg-white/10 text-blue-100/80 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset
            </button>
            <button
              onClick={handleLogout}
              className="py-2 rounded-lg bg-red-500/15 hover:bg-red-500/25 text-red-200 border border-red-400/25 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition"
            >
              <LogOut className="w-3.5 h-3.5" /> Sign Out
            </button>
          </div>
        </div>
      </aside>

      {/* MOBILE DRAWER */}
      {mobileMenuOpen && (
        <div className="no-print fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] bg-[#0A1D3B] text-blue-100 flex flex-col h-full z-10 p-4">
            <div className="flex items-center justify-between pb-4 border-b border-white/10">
              <span className="font-black text-white tracking-wider">SELWYNS TRANSPORT</span>
              <button
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 rounded-lg bg-white/10 text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 py-4 space-y-1">
              {navGroups.flatMap((g) => g.items).map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full px-3 py-2.5 rounded-xl text-sm font-semibold flex items-center gap-2.5 ${
                      active ? 'bg-blue-600 text-white font-bold' : 'text-blue-100/80'
                    }`}
                  >
                    <Icon className="w-4 h-4" /> {item.label}
                  </button>
                );
              })}
            </div>
            <button
              onClick={handleLogout}
              className="w-full py-2.5 rounded-xl bg-red-500/20 text-red-200 font-bold text-xs flex items-center justify-center gap-2"
            >
              <LogOut className="w-4 h-4" /> Sign Out ({currentUser.name})
            </button>
          </div>
        </div>
      )}

      {/* MAIN CONTENT SHELL */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="no-print bg-white/95 backdrop-blur-md border-b border-slate-200/80 sticky top-0 z-30">
          <div className="px-5 sm:px-8 h-16 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden p-2 rounded-xl border border-slate-200 bg-white text-slate-700"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div className="min-w-0">
                <h1 className="text-base font-extrabold text-slate-900 tracking-tight truncate">
                  {meta.title}
                </h1>
                <p className="text-xs text-slate-500 truncate hidden sm:block">
                  {meta.subtitle}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <span className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-100 text-xs font-semibold text-slate-700">
                <Calendar className="w-3.5 h-3.5 text-blue-700" />
                {dateLabel}
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-blue-50 border border-blue-200 text-xs font-bold text-blue-900">
                <span className="w-2 h-2 rounded-full bg-blue-600" />
                {currentUser.name}
              </span>
            </div>
          </div>
        </header>

        <main className="p-5 sm:p-8 max-w-[1440px] w-full mx-auto flex-1">
          {activeTab === 'roster' && (
            <RosterTab
              dateLabel={dateLabel}
              runs={runs}
              setRuns={setRuns}
              employees={employees}
              trucks={trucks}
              standby={standby}
              waPublishedAt={waPublishedAt}
              onPublishWhatsApp={handlePublishWhatsApp}
              showToast={showToast}
            />
          )}
          {activeTab === 'kiosk' && (
            <YardKioskTab
              runs={runs}
              setRuns={setRuns}
              employees={employees}
              trucks={trucks}
              addIssue={addIssue}
              currentUser={currentUser}
              showToast={showToast}
            />
          )}
          {activeTab === 'eod' && (
            <EodReportTab
              dateLabel={dateLabel}
              runs={runs}
              setRuns={setRuns}
              employees={employees}
              trucks={trucks}
              issues={issues}
              addIssue={addIssue}
              toggleIssueStatus={toggleIssueStatus}
              ecoTeam={ecoTeam}
              standby={standby}
              currentUser={currentUser}
              showToast={showToast}
            />
          )}
          {activeTab === 'availability' && (
            <EmployeeAvailabilityTab
              dateLabel={dateLabel}
              employees={employees}
              setEmployees={setEmployees}
              runs={runs}
              showToast={showToast}
            />
          )}
          {activeTab === 'service' && (
            <TruckServiceTab
              trucks={trucks}
              setTrucks={setTrucks}
              serviceBookings={serviceBookings}
              setServiceBookings={setServiceBookings}
              currentUser={currentUser}
              showToast={showToast}
            />
          )}
          {activeTab === 'staff' && (
            <StaffFleetTab
              employees={employees}
              setEmployees={setEmployees}
              trucks={trucks}
              setTrucks={setTrucks}
              runs={runs}
              currentUser={currentUser}
              showToast={showToast}
            />
          )}
        </main>
      </div>

      {toast && (
        <div className="no-print fixed bottom-6 right-6 z-50 bg-[#0A1D3B] text-white text-xs font-semibold px-4 py-3.5 rounded-2xl shadow-2xl border border-blue-800 flex items-center gap-2.5 max-w-sm">
          <CheckCircle2 className="w-4 h-4 text-sky-400 shrink-0" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
