import { useState, useEffect, useRef, useCallback } from 'react';
import {
  ClipboardList,
  UserCheck,
  FileSpreadsheet,
  Users,
  CalendarCheck,
  CalendarOff,
  Wrench,
  LogOut,
  Calendar,
  Menu,
  X,
  CheckCircle2,
  ShieldCheck,
  Database,
  Cloud,
  RefreshCw,
} from 'lucide-react';
import {
  INITIAL_EMPLOYEES,
  INITIAL_TRUCKS,
  INITIAL_RUNS,
  INITIAL_ISSUES,
  INITIAL_SERVICE_BOOKINGS,
  isWorkableAvailability,
  getEffectiveAvailability,
  getInitials,
  getTodayIso,
  getTomorrowIso,
  formatIsoDateLong,
} from './data/initialData';
import {
  checkAuthSession,
  apiLogout,
  loadWorkspace,
  saveWorkspace,
} from './lib/db';
import LoginScreen from './components/LoginScreen';
import RosterTab from './components/RosterTab';
import YardKioskTab from './components/YardKioskTab';
import EodReportTab from './components/EodReportTab';
import EmployeeAvailabilityTab from './components/EmployeeAvailabilityTab';
import RequestedOffTab from './components/RequestedOffTab';
import TruckServiceTab from './components/TruckServiceTab';
import StaffFleetTab from './components/StaffFleetTab';

const PAGE_META = {
  roster: {
    title: 'Daily Roster & WhatsApp Copy-Paste',
    subtitle: 'Search & assign trucks and crews, then copy the @number roster for WhatsApp Group.',
  },
  kiosk: {
    title: 'Sign-In & Sign-Off',
    subtitle: 'Mark Drivers & Offsiders "Here" individually in the morning; sign off trucks together at EOD.',
  },
  eod: {
    title: 'End of Day Report & Issues',
    subtitle: 'Live-synced EOD sheet, Admin issue tracking, and local PDF & Payroll CSV downloads.',
  },
  availability: {
    title: 'Employee Availability',
    subtitle: 'Weekly workdays, Standby pool, and Leave / Sick / RDO synced live with Roster & EOD.',
  },
  requestedOff: {
    title: 'Requested Off & Time Off',
    subtitle: 'Schedule specific dates off — automatically blocks employees from being rostered on those dates.',
  },
  service: {
    title: 'Truck Service & Mechanic Schedules',
    subtitle: 'Service intervals, Rego & COI dates, and workshop bookings synced with fleet status.',
  },
  staff: {
    title: 'Staff, Fleet & Admins',
    subtitle: 'Manage employees, mobile numbers, 6T/8T/10T trucks, and Admin passwords.',
  },
};

const DEFAULT_ECO_PLAN = { wave: '6:00AM', employeeIds: [], truckIds: [], notes: '' };

export default function App() {
  const todayIso = getTodayIso();
  const tomorrowIso = getTomorrowIso();
  // Roster defaults to Tomorrow (built the afternoon before); Sign-In & EOD default to Today
  const [rosterDateIso, setRosterDateIso] = useState(tomorrowIso);
  const [opsDateIso, setOpsDateIso] = useState(todayIso);
  const [dateContext, setDateContext] = useState('roster'); // 'roster' | 'ops'
  const dateIso = dateContext === 'roster' ? rosterDateIso : opsDateIso;

  const [employees, setEmployees] = useState(INITIAL_EMPLOYEES);
  const [trucks, setTrucks] = useState(INITIAL_TRUCKS);
  const [runs, setRuns] = useState(INITIAL_RUNS);
  const [ecoPlan, setEcoPlan] = useState(DEFAULT_ECO_PLAN);
  const [standbyExcludedIds, setStandbyExcludedIds] = useState([]);
  const [issues, setIssues] = useState(INITIAL_ISSUES);
  const [serviceBookings, setServiceBookings] = useState(INITIAL_SERVICE_BOOKINGS);
  const [timeOffRequests, setTimeOffRequests] = useState([]);

  const [authChecked, setAuthChecked] = useState(false);
  const [currentUser, setCurrentUser] = useState(null);

  const [hydrated, setHydrated] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [storageSource, setStorageSource] = useState('local');
  const [dbError, setDbError] = useState('');

  const [activeTab, setActiveTab] = useState('roster');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [toast, setToast] = useState('');

  const saveTimerRef = useRef(null);
  const dirtyVersionRef = useRef(0);
  const savedVersionRef = useRef(0);
  const isDirty = () => dirtyVersionRef.current > savedVersionRef.current;

  const flushPendingSave = useCallback(async () => {
    if (!hydrated || !currentUser || !isDirty()) return;
    clearTimeout(saveTimerRef.current);
    const versionToSave = dirtyVersionRef.current;
    const { source, error } = await saveWorkspace({
      dateIso,
      employees,
      trucks,
      runs,
      ecoPlan,
      standbyIds: { excludedIds: standbyExcludedIds },
      issues,
      serviceBookings,
      timeOffRequests,
    });
    if (!error && savedVersionRef.current < versionToSave) {
      savedVersionRef.current = versionToSave;
    }
    setStorageSource(source);
    setDbError(error || '');
  }, [hydrated, currentUser, dateIso, employees, trucks, runs, ecoPlan, standbyExcludedIds, issues, serviceBookings, timeOffRequests]);

  const setActiveDateIso = useCallback(
    async (nextIso) => {
      if (!nextIso || nextIso === dateIso) return;
      await flushPendingSave();
      if (dateContext === 'roster') {
        setRosterDateIso(nextIso);
      } else {
        setOpsDateIso(nextIso);
      }
    },
    [dateIso, dateContext, flushPendingSave]
  );

  const handleSelectTab = useCallback(
    async (tabId) => {
      const nextContext =
        tabId === 'roster'
          ? 'roster'
          : tabId === 'kiosk' || tabId === 'eod'
          ? 'ops'
          : dateContext;
      const nextDate = nextContext === 'roster' ? rosterDateIso : opsDateIso;
      if (nextDate !== dateIso) {
        await flushPendingSave();
      }
      setDateContext(nextContext);
      setActiveTab(tabId);
    },
    [dateContext, rosterDateIso, opsDateIso, dateIso, flushPendingSave]
  );

  // Wrapped setters so ONLY genuine local edits mark workspace dirty (never background server syncs!)
  const updateEmployees = useCallback((updater) => {
    dirtyVersionRef.current += 1;
    setEmployees(updater);
  }, []);
  const updateTrucks = useCallback((updater) => {
    dirtyVersionRef.current += 1;
    setTrucks(updater);
  }, []);
  const updateRuns = useCallback((updater) => {
    dirtyVersionRef.current += 1;
    setRuns(updater);
  }, []);
  const updateEcoPlan = useCallback((updater) => {
    dirtyVersionRef.current += 1;
    setEcoPlan(updater);
  }, []);
  const updateStandbyExcludedIds = useCallback((updater) => {
    dirtyVersionRef.current += 1;
    setStandbyExcludedIds(updater);
  }, []);
  const updateIssues = useCallback((updater) => {
    dirtyVersionRef.current += 1;
    setIssues(updater);
  }, []);
  const updateServiceBookings = useCallback((updater) => {
    dirtyVersionRef.current += 1;
    setServiceBookings(updater);
  }, []);
  const updateTimeOffRequests = useCallback((updater) => {
    dirtyVersionRef.current += 1;
    setTimeOffRequests(updater);
  }, []);

  // Atomic run update returned directly from PATCH /api/runs/:id/* — does NOT trigger full workspace PUT!
  const handleAtomicRunUpdated = useCallback((updatedRun) => {
    setRuns((prev) => prev.map((r) => (r.id === updatedRun.id ? updatedRun : r)));
  }, []);

  const showToast = (msg) => {
    setToast(msg);
    clearTimeout(window.__selwynsToast);
    window.__selwynsToast = setTimeout(() => setToast(''), 3600);
  };

  // 1. Check secure HttpOnly session cookie on startup
  useEffect(() => {
    let mounted = true;
    checkAuthSession().then((res) => {
      if (!mounted) return;
      setStorageSource(res.mode);
      if (res.authenticated && res.user) {
        setCurrentUser(res.user);
      }
      setAuthChecked(true);
    });
    return () => {
      mounted = false;
    };
  }, []);

  // 2. Fetch workspace data from Cloudflare D1 (or local dev)
  const refreshFromServer = useCallback(
    async (targetDate, { quiet = true } = {}) => {
      setSyncing(true);
      try {
        const { source, data, error } = await loadWorkspace(targetDate);
        if (error === 'UNAUTHENTICATED') {
          setCurrentUser(null);
          return;
        }
        if (data) {
          if (Array.isArray(data.employees)) setEmployees(data.employees);
          if (Array.isArray(data.trucks)) setTrucks(data.trucks);
          if (Array.isArray(data.runs)) setRuns(data.runs);
          setEcoPlan(
            data.ecoPlan && typeof data.ecoPlan === 'object'
              ? { ...DEFAULT_ECO_PLAN, ...data.ecoPlan }
              : DEFAULT_ECO_PLAN
          );
          setStandbyExcludedIds(
            data.standbyIds &&
              !Array.isArray(data.standbyIds) &&
              Array.isArray(data.standbyIds.excludedIds)
              ? data.standbyIds.excludedIds
              : []
          );
          if (Array.isArray(data.issues)) setIssues(data.issues);
          if (Array.isArray(data.serviceBookings)) setServiceBookings(data.serviceBookings);
          if (Array.isArray(data.timeOffRequests)) setTimeOffRequests(data.timeOffRequests);
        }
        setStorageSource(source);
        setDbError(error || '');
        setHydrated(true);
        if (!quiet) {
          showToast(
            source === 'cloudflare-d1'
              ? 'Synced latest data from Cloudflare D1.'
              : 'Refreshed local data.'
          );
        }
      } finally {
        setSyncing(false);
      }
    },
    []
  );

  // Load whenever authenticated user or selected date changes
  useEffect(() => {
    if (!currentUser) return;
    setHydrated(false);
    refreshFromServer(dateIso, { quiet: true });
  }, [currentUser, dateIso, refreshFromServer]);

  // Refresh quietly every 5 seconds & on tab focus so 2+ Admins see live check-ins / sign-offs!
  useEffect(() => {
    if (!currentUser) return;
    const pollIfSafe = () => {
      if (document.visibilityState !== 'visible') return;
      if (isDirty()) return; // Never clobber an unsaved local edit in progress
      const activeTag = document.activeElement?.tagName;
      if (activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT') return;
      refreshFromServer(dateIso, { quiet: true });
    };
    const interval = setInterval(pollIfSafe, 5000);
    const onVisible = () => {
      if (document.visibilityState === 'visible' && !isDirty()) {
        refreshFromServer(dateIso, { quiet: true });
      }
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [currentUser, dateIso, refreshFromServer]);

  // Auto-save ONLY when local edits occurred
  useEffect(() => {
    if (!hydrated || !currentUser || !isDirty()) return;
    const versionToSave = dirtyVersionRef.current;
    clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => {
      saveWorkspace({
        dateIso,
        employees,
        trucks,
        runs,
        ecoPlan,
        standbyIds: { excludedIds: standbyExcludedIds },
        issues,
        serviceBookings,
        timeOffRequests,
      }).then(({ source, error }) => {
        if (!error && savedVersionRef.current < versionToSave) {
          savedVersionRef.current = versionToSave;
        }
        setStorageSource(source);
        setDbError(error || '');
        if (!error && employees.some((e) => e.newPassword)) {
          setEmployees((prev) =>
            prev.map((e) => (e.newPassword ? { ...e, newPassword: '' } : e))
          );
        }
      });
    }, 350);
    return () => clearTimeout(saveTimerRef.current);
  }, [hydrated, currentUser, dateIso, employees, trucks, runs, ecoPlan, standbyExcludedIds, issues, serviceBookings, timeOffRequests]);

  const dateLabel = formatIsoDateLong(dateIso);

  const empById = Object.fromEntries(employees.map((e) => [e.id, e]));
  const truckById = Object.fromEntries(trucks.map((t) => [t.id, t]));

  const rosteredMainAndEcoIds = new Set(
    [
      ...runs.flatMap((r) => [r.driverId, r.offsiderId]),
      ...(ecoPlan?.employeeIds || []),
    ].filter(Boolean)
  );
  const standbyExcludedSet = new Set(standbyExcludedIds || []);

  // All available unrostered employees for dateIso (automatically shown in Standby Crew)
  const autoStandbyEmployees = employees
    .filter(
      (e) =>
        e.active &&
        isWorkableAvailability(getEffectiveAvailability(e, dateIso, timeOffRequests)) &&
        !rosteredMainAndEcoIds.has(e.id) &&
        !standbyExcludedSet.has(e.id)
    )
    .sort((a, b) => {
      const aStandby = getEffectiveAvailability(a, dateIso, timeOffRequests) === 'Standby' ? 0 : 1;
      const bStandby = getEffectiveAvailability(b, dateIso, timeOffRequests) === 'Standby' ? 0 : 1;
      if (aStandby !== bStandby) return aStandby - bStandby;
      const aAdmin = a.role === 'Admin' ? 1 : 0;
      const bAdmin = b.role === 'Admin' ? 1 : 0;
      if (aAdmin !== bAdmin) return aAdmin - bAdmin;
      return a.name.localeCompare(b.name);
    });

  const standby = {
    in: autoStandbyEmployees.map((e) => e.name),
    out: employees
      .filter((e) => {
        if (!e.active) return false;
        const eff = getEffectiveAvailability(e, dateIso, timeOffRequests);
        // Only explicit leave/sick/RDO/requested-off go into EOD OUT (not regular weekday off)
        return !isWorkableAvailability(eff) && eff !== 'Day Off';
      })
      .map((e) => e.name),
  };

  const ecoMemberNames = (ecoPlan?.employeeIds || [])
    .map((id) => empById[id]?.name)
    .filter(Boolean);
  const ecoTruckRegos = (ecoPlan?.truckIds || [])
    .map((id) => truckById[id]?.rego)
    .filter(Boolean);

  const ecoTeam =
    ecoMemberNames.length > 0 || ecoTruckRegos.length > 0
      ? [
          {
            lead: ecoMemberNames.join(', ') || 'ECO TEAM',
            trucks: ecoTruckRegos.join(', ') || 'None',
          },
        ]
      : [];

  const handleAuthenticated = (user, mode) => {
    setStorageSource(mode);
    setCurrentUser(user);
    setActiveTab('roster');
    showToast(`Signed in as ${user.name}.`);
  };

  const handleLogout = async () => {
    const prevName = currentUser?.name;
    await apiLogout();
    setCurrentUser(null);
    setHydrated(false);
    setMobileMenuOpen(false);
    if (prevName) showToast(`Signed out ${prevName}.`);
  };

  const addIssue = (newIssue) => {
    const now = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
    updateIssues((prev) => [
      { id: `iss-${Date.now()}`, timestamp: now, ...newIssue },
      ...prev,
    ]);
  };

  const toggleIssueStatus = (issueId) => {
    if (!currentUser) return;
    updateIssues((prev) =>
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

  if (!authChecked) {
    return (
      <div className="min-h-screen bg-[#07142B] flex items-center justify-center text-white text-sm font-bold">
        Loading Selwyns Ops...
      </div>
    );
  }

  if (!currentUser) {
    return (
      <>
        <LoginScreen onAuthenticated={handleAuthenticated} />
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
  const offOnSelectedDateCount = timeOffRequests.filter(
    (r) => r.startDate <= dateIso && (r.endDate || r.startDate) >= dateIso
  ).length;
  const workshopCount = trucks.filter((t) => t.status === 'In Workshop').length;

  const navGroups = [
    {
      label: 'DAILY OPERATIONS',
      items: [
        { id: 'roster', label: 'Roster & WhatsApp', icon: ClipboardList },
        {
          id: 'kiosk',
          label: 'Sign-In & Sign-Off',
          icon: UserCheck,
          badge: pendingSignOffs > 0 ? `${pendingSignOffs}` : runs.length > 0 ? '✓' : null,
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
          id: 'requestedOff',
          label: 'Requested Off',
          icon: CalendarOff,
          badge: offOnSelectedDateCount > 0 ? `${offOnSelectedDateCount}` : null,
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
                      onClick={() => handleSelectTab(item.id)}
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

        {/* Storage Status + Admin Profile + Sign Out (No destructive Clear button) */}
        <div className="p-3.5 border-t border-white/10 space-y-2.5">
          <div
            className="px-2.5 py-1.5 rounded-lg bg-white/5 text-[10.5px] font-semibold flex items-center gap-1.5 text-blue-200/80"
            title={dbError || undefined}
          >
            {storageSource === 'cloudflare-d1' && !dbError ? (
              <>
                <Cloud className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                Cloudflare D1 Synced
              </>
            ) : dbError ? (
              <>
                <Database className="w-3.5 h-3.5 text-red-400 shrink-0" />
                <span className="truncate text-red-300">D1: {dbError}</span>
              </>
            ) : (
              <>
                <Database className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                Local Mode
              </>
            )}
          </div>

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

          <button
            onClick={handleLogout}
            className="w-full py-2 rounded-lg bg-red-500/15 hover:bg-red-500/25 text-red-200 border border-red-400/25 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition"
          >
            <LogOut className="w-3.5 h-3.5" /> Sign Out
          </button>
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
                      handleSelectTab(item.id);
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

            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={() => refreshFromServer(dateIso, { quiet: false })}
                disabled={syncing}
                title="Sync latest changes from Cloudflare D1"
                className="px-3 py-1.5 rounded-full bg-white hover:bg-slate-50 border border-slate-200 text-xs font-bold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer transition disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 text-blue-700 ${syncing ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline">Sync</span>
              </button>

              <div className="hidden md:inline-flex items-center bg-slate-100 border border-slate-200 rounded-full p-0.5 text-[11px] font-bold">
                <button
                  type="button"
                  onClick={() => setActiveDateIso(todayIso)}
                  className={`px-2.5 py-1 rounded-full transition cursor-pointer ${
                    dateIso === todayIso
                      ? 'bg-[#0D254F] text-white shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Today
                </button>
                <button
                  type="button"
                  onClick={() => setActiveDateIso(tomorrowIso)}
                  className={`px-2.5 py-1 rounded-full transition cursor-pointer ${
                    dateIso === tomorrowIso
                      ? 'bg-[#0D254F] text-white shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Tomorrow
                </button>
              </div>

              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-700">
                <Calendar className="w-3.5 h-3.5 text-blue-700" />
                <input
                  type="date"
                  value={dateIso}
                  onChange={(e) => setActiveDateIso(e.target.value)}
                  className="bg-transparent text-xs font-bold text-slate-800 outline-none cursor-pointer"
                />
              </div>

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
              dateIso={dateIso}
              dateLabel={dateLabel}
              runs={runs}
              setRuns={updateRuns}
              ecoPlan={ecoPlan}
              setEcoPlan={updateEcoPlan}
              standbyExcludedIds={standbyExcludedIds}
              setStandbyExcludedIds={updateStandbyExcludedIds}
              employees={employees}
              trucks={trucks}
              standby={standby}
              timeOffRequests={timeOffRequests}
              onGoToStaff={() => handleSelectTab('staff')}
              showToast={showToast}
            />
          )}
          {activeTab === 'kiosk' && (
            <YardKioskTab
              dateLabel={dateLabel}
              runs={runs}
              setRuns={updateRuns}
              onAtomicRunUpdated={handleAtomicRunUpdated}
              employees={employees}
              trucks={trucks}
              addIssue={addIssue}
              currentUser={currentUser}
              showToast={showToast}
            />
          )}
          {activeTab === 'eod' && (
            <EodReportTab
              dateIso={dateIso}
              dateLabel={dateLabel}
              runs={runs}
              setRuns={updateRuns}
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
              dateIso={dateIso}
              dateLabel={dateLabel}
              employees={employees}
              setEmployees={updateEmployees}
              runs={runs}
              timeOffRequests={timeOffRequests}
              showToast={showToast}
            />
          )}
          {activeTab === 'requestedOff' && (
            <RequestedOffTab
              dateIso={dateIso}
              dateLabel={dateLabel}
              employees={employees}
              timeOffRequests={timeOffRequests}
              setTimeOffRequests={updateTimeOffRequests}
              currentUser={currentUser}
              showToast={showToast}
            />
          )}
          {activeTab === 'service' && (
            <TruckServiceTab
              trucks={trucks}
              setTrucks={updateTrucks}
              serviceBookings={serviceBookings}
              setServiceBookings={updateServiceBookings}
              currentUser={currentUser}
              showToast={showToast}
            />
          )}
          {activeTab === 'staff' && (
            <StaffFleetTab
              employees={employees}
              setEmployees={updateEmployees}
              trucks={trucks}
              setTrucks={updateTrucks}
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
