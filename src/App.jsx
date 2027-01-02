import { useState, useEffect, useRef, useCallback } from 'react';
import {
  ClipboardList,
  UserCheck,
  FileSpreadsheet,
  ShieldAlert,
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
  Crown,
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
  isSupervisorRole,
  getTodayIso,
  getTomorrowIso,
  formatIsoDateLong,
  generateRunId,
} from './data/initialData';
import {
  checkAuthSession,
  apiLogout,
  loadWorkspace,
  saveWorkspace,
  savePinnedRoster,
  deletePinnedRoster,
} from './lib/db';
import LoginScreen from './components/LoginScreen';
import RosterTab from './components/RosterTab';
import YardKioskTab from './components/YardKioskTab';
import EodReportTab from './components/EodReportTab';
import IssuesTab from './components/IssuesTab';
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
    title: 'End of Day Report',
    subtitle: 'Live-synced EOD sheet, Admin issue tracking, and local PDF & Payroll CSV downloads.',
  },
  issues: {
    title: 'Issues & Resolution Tracker',
    subtitle: 'Log daily issues — open issues stay active across days until marked Resolved by the Supervisor.',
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
    title: 'Staff, Fleet & Permissions',
    subtitle: 'Manage Active & Left employees, mobile numbers, 6T/8T/10T trucks, and Supervisor/Admin access.',
  },
};

const DEFAULT_ECO_PLAN = { wave: '6:00AM', employeeIds: [], truckIds: [], notes: '' };
const DEFAULT_ROSTER_META = { locked: false, savedBy: '', savedAt: '', coveredIds: [] };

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
  const [standbyIds, setStandbyIds] = useState([]);
  const [rosterMeta, setRosterMeta] = useState(DEFAULT_ROSTER_META);
  const [rosterEditing, setRosterEditing] = useState(false);
  const [rosterDirty, setRosterDirty] = useState(false);
  const [savingRoster, setSavingRoster] = useState(false);
  const [pinnedRosters, setPinnedRosters] = useState({});
  const [pinningDay, setPinningDay] = useState(false);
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
      standbyIds,
      rosterMeta,
      issues,
      serviceBookings,
      timeOffRequests,
    });
    if (!error && savedVersionRef.current < versionToSave) {
      savedVersionRef.current = versionToSave;
    }
    setStorageSource(source);
    setDbError(error || '');
  }, [hydrated, currentUser, dateIso, employees, trucks, runs, ecoPlan, standbyIds, rosterMeta, issues, serviceBookings, timeOffRequests]);

  const setActiveDateIso = useCallback(
    async (nextIso) => {
      if (!nextIso || nextIso === dateIso) return;
      if (rosterDirty) {
        const proceed = window.confirm(
          'You have unsaved Roster changes. Click OK to discard them, or Cancel to stay and click Save & Lock Roster.'
        );
        if (!proceed) return;
        setRosterDirty(false);
        setRosterEditing(false);
      }
      await flushPendingSave();
      if (dateContext === 'roster') {
        setRosterDateIso(nextIso);
      } else {
        setOpsDateIso(nextIso);
      }
    },
    [dateIso, dateContext, flushPendingSave, rosterDirty]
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
        if (rosterDirty) {
          const proceed = window.confirm(
            'You have unsaved Roster changes. Click OK to discard them, or Cancel to stay and click Save & Lock Roster.'
          );
          if (!proceed) return;
          setRosterDirty(false);
          setRosterEditing(false);
        }
        await flushPendingSave();
      }
      setDateContext(nextContext);
      setActiveTab(tabId);
    },
    [dateContext, rosterDateIso, opsDateIso, dateIso, flushPendingSave, rosterDirty]
  );

  // Roster-specific setters: hold edits in draft until user explicitly clicks "Save & Lock Roster"
  const updateRosterRuns = useCallback((updater) => {
    setRosterDirty(true);
    setRuns(updater);
  }, []);
  const updateRosterEcoPlan = useCallback((updater) => {
    setRosterDirty(true);
    setEcoPlan(updater);
  }, []);
  const updateRosterStandbyIds = useCallback((updater) => {
    setRosterDirty(true);
    setStandbyIds(updater);
  }, []);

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
  const updateStandbyIds = useCallback((updater) => {
    dirtyVersionRef.current += 1;
    setStandbyIds(updater);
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
          setStandbyIds(Array.isArray(data.standbyIds) ? data.standbyIds : []);
          setRosterMeta(
            data.rosterMeta && typeof data.rosterMeta === 'object'
              ? { ...DEFAULT_ROSTER_META, ...data.rosterMeta }
              : DEFAULT_ROSTER_META
          );
          if (data.pinnedRosters && typeof data.pinnedRosters === 'object') {
            setPinnedRosters(data.pinnedRosters);
          }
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
    setRosterEditing(false);
    setRosterDirty(false);
    refreshFromServer(dateIso, { quiet: true });
  }, [currentUser, dateIso, refreshFromServer]);

  // Refresh quietly every 5 seconds & on tab focus so 2+ Admins see live check-ins / sign-offs!
  useEffect(() => {
    if (!currentUser) return;
    const pollIfSafe = () => {
      if (document.visibilityState !== 'visible') return;
      if (isDirty() || rosterDirty || rosterEditing) return; // Never clobber an unsaved local edit in progress
      const activeTag = document.activeElement?.tagName;
      if (activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT') return;
      refreshFromServer(dateIso, { quiet: true });
    };
    const interval = setInterval(pollIfSafe, 5000);
    const onVisible = () => {
      if (document.visibilityState === 'visible' && !isDirty() && !rosterDirty && !rosterEditing) {
        refreshFromServer(dateIso, { quiet: true });
      }
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [currentUser, dateIso, refreshFromServer, rosterDirty, rosterEditing]);

  // Explicit Save & Lock handler for the Roster page
  const handleSaveRoster = async () => {
    if (!currentUser) return;
    setSavingRoster(true);
    try {
      clearTimeout(saveTimerRef.current);
      const nextMeta = {
        locked: true,
        savedBy: currentUser.name,
        savedAt: new Date().toISOString(),
      };
      const versionToSave = dirtyVersionRef.current;
      const { source, error } = await saveWorkspace({
        dateIso,
        employees,
        trucks,
        runs,
        ecoPlan,
        standbyIds,
        rosterMeta: nextMeta,
        issues,
        serviceBookings,
        timeOffRequests,
      });
      setStorageSource(source);
      setDbError(error || '');
      if (error) {
        showToast(`Could not save roster: ${error}`);
        return;
      }
      if (savedVersionRef.current < versionToSave) {
        savedVersionRef.current = versionToSave;
      }
      setRosterMeta(nextMeta);
      setRosterEditing(false);
      setRosterDirty(false);
      showToast(`Roster saved & locked for ${formatIsoDateLong(dateIso)}!`);
    } finally {
      setSavingRoster(false);
    }
  };

  const handleStartEditRoster = () => {
    setRosterEditing(true);
  };

  const handleCancelEditRoster = () => {
    setRosterEditing(false);
    setRosterDirty(false);
    refreshFromServer(dateIso, { quiet: true });
    showToast('Reverted to last saved roster.');
  };

  // Pin current roster as a reusable weekday template (all 7 days: Mon-Sun)
  const handlePinRoster = async (dayKey) => {
    if (!currentUser || !dayKey) return;
    const hasAnything =
      runs.length > 0 ||
      (ecoPlan?.employeeIds?.length || 0) > 0 ||
      (ecoPlan?.truckIds?.length || 0) > 0 ||
      standbyIds.length > 0;
    if (!hasAnything) {
      showToast('Add at least one truck run, Eco Team, or Standby member before pinning.');
      return;
    }
    setPinningDay(true);
    try {
      const res = await savePinnedRoster(dayKey, {
        runs,
        ecoPlan,
        standbyIds,
        pinnedBy: currentUser.name,
      });
      if (!res.ok) {
        showToast(res.error || `Could not pin ${dayKey} roster.`);
        return;
      }
      setPinnedRosters((prev) => ({ ...prev, [dayKey]: res.pin }));
      showToast(`Pinned current roster as the ${dayKey} template (${res.pin.runs.length} runs).`);
    } finally {
      setPinningDay(false);
    }
  };

  // Load any of the 7 pinned weekday templates into the selected roster date (filtering unavailable staff & workshop trucks!)
  const handleLoadPinnedRoster = (sourceDayKey) => {
    const pin = pinnedRosters?.[sourceDayKey];
    if (!pin) {
      showToast(`No pinned roster saved for ${sourceDayKey} yet.`);
      return;
    }
    const hasCurrentData =
      runs.length > 0 ||
      (ecoPlan?.employeeIds?.length || 0) > 0 ||
      standbyIds.length > 0;
    if (hasCurrentData) {
      const ok = window.confirm(
        `Load the pinned ${sourceDayKey} roster into ${formatIsoDateLong(dateIso)}? You can edit it before clicking Save & Lock.`
      );
      if (!ok) return;
    }

    const empMap = Object.fromEntries(employees.map((e) => [e.id, e]));
    const trkMap = Object.fromEntries(trucks.map((t) => [t.id, t]));
    let skippedStaff = 0;
    let skippedTrucks = 0;

    const isEmpUsable = (id) => {
      if (!id) return false;
      const e = empMap[id];
      if (!e || !e.active) return false;
      return isWorkableAvailability(getEffectiveAvailability(e, dateIso, timeOffRequests));
    };

    const usedEmpIds = new Set();
    const usedTrkIds = new Set();

    const loadedRuns = (pin.runs || []).map((r) => {
      let truckId = '';
      const trk = trkMap[r.truckId];
      if (trk && trk.status === 'Available' && !usedTrkIds.has(trk.id)) {
        truckId = trk.id;
        usedTrkIds.add(trk.id);
      } else if (r.truckId) {
        skippedTrucks += 1;
      }

      let driverId = '';
      if (isEmpUsable(r.driverId) && !usedEmpIds.has(r.driverId)) {
        driverId = r.driverId;
        usedEmpIds.add(r.driverId);
      } else if (r.driverId) {
        skippedStaff += 1;
      }

      let offsiderId = '';
      if (isEmpUsable(r.offsiderId) && !usedEmpIds.has(r.offsiderId)) {
        offsiderId = r.offsiderId;
        usedEmpIds.add(r.offsiderId);
      } else if (r.offsiderId) {
        skippedStaff += 1;
      }

      return {
        id: generateRunId(dateIso),
        wave: r.wave || '6:00AM',
        truckId,
        driverId,
        offsiderId,
        loginOverride: r.loginOverride || '',
        area: r.area || '',
        volPct: Number(r.volPct) || 0,
        stops: Number(r.stops) || 0,
        adhoc: Boolean(r.adhoc),
        signIn: '',
        driverSignIn: '',
        driverSignedInBy: '',
        offsiderSignIn: '',
        offsiderSignedInBy: '',
        signInSource: '',
        depart: '',
        roadEnd: '',
        roadSuburb: '',
        endTrip: '',
        endTripSource: '',
        signedOffBy: '',
        returns: [],
        redelStatus: 'CLEAN',
        redelText: 'CLEAN SHEET',
        gearCheck: 'ON BOARD',
        damage: 'N',
        signedOff: false,
        lastEditedBy: currentUser?.name || '',
      };
    });

    const loadedEcoEmps = (pin.ecoPlan?.employeeIds || []).filter((id) => {
      if (isEmpUsable(id) && !usedEmpIds.has(id)) {
        usedEmpIds.add(id);
        return true;
      }
      skippedStaff += 1;
      return false;
    });

    const loadedEcoTrucks = (pin.ecoPlan?.truckIds || []).filter((id) => {
      const trk = trkMap[id];
      if (trk && trk.status !== 'In Workshop' && !usedTrkIds.has(id)) {
        usedTrkIds.add(id);
        return true;
      }
      skippedTrucks += 1;
      return false;
    });

    const loadedStandby = (pin.standbyIds || []).filter((id) => {
      if (isEmpUsable(id) && !usedEmpIds.has(id)) {
        usedEmpIds.add(id);
        return true;
      }
      skippedStaff += 1;
      return false;
    });

    setRuns(loadedRuns);
    setEcoPlan({
      wave: pin.ecoPlan?.wave || '6:00AM',
      employeeIds: loadedEcoEmps,
      truckIds: loadedEcoTrucks,
      notes: pin.ecoPlan?.notes || '',
    });
    setStandbyIds(loadedStandby);
    setRosterEditing(true);
    setRosterDirty(true);

    const notes = [];
    if (skippedStaff > 0) notes.push(`${skippedStaff} off/unavailable staff skipped`);
    if (skippedTrucks > 0) notes.push(`${skippedTrucks} workshop/missing truck skipped`);
    showToast(
      `Loaded pinned ${sourceDayKey} roster (${loadedRuns.length} runs)${
        notes.length ? ` — ${notes.join(', ')}` : ''
      }. Edit if needed, then click Save & Lock.`
    );
  };

  const handleUnpinRoster = async (dayKey) => {
    if (!pinnedRosters?.[dayKey]) return;
    if (!window.confirm(`Remove the pinned ${dayKey} roster template?`)) return;
    setPinningDay(true);
    try {
      const res = await deletePinnedRoster(dayKey);
      if (!res.ok) {
        showToast(res.error || `Could not remove ${dayKey} pin.`);
        return;
      }
      setPinnedRosters((prev) => {
        const next = { ...prev };
        delete next[dayKey];
        return next;
      });
      showToast(`Removed pinned ${dayKey} roster template.`);
    } finally {
      setPinningDay(false);
    }
  };

  // Morning Sign-In crew replacement ("pulled the pin"):
  // Swaps employee on the run (so only cover gets paid in Payroll CSV), clears slot sign-in,
  // removes cover from Eco/Standby pools, records cover in EOD STANDBY/COVERED (IN),
  // optionally logs a 1-day Sick/Off record for pulled-pin person (EOD OUT), and logs Daily Issue.
  const handleReplaceCrew = async ({
    runId,
    slot,
    oldEmpId,
    newEmpId,
    sourceLabel,
    markPulledPinOut = true,
    useOldLoginCover = false,
  }) => {
    if (!currentUser || !runId || !newEmpId) return;
    const targetRun = runs.find((r) => r.id === runId);
    if (!targetRun) return;

    const oldEmp = employees.find((e) => e.id === oldEmpId);
    const newEmp = employees.find((e) => e.id === newEmpId);
    const trk = trucks.find((t) => t.id === targetRun.truckId);
    if (!newEmp) return;

    const nextRuns = runs.map((r) => {
      if (r.id !== runId) return r;
      if (slot === 'driver') {
        return {
          ...r,
          driverId: newEmpId,
          driverSignIn: '',
          driverSignedInBy: '',
          signIn: r.offsiderSignIn || '',
          loginOverride: useOldLoginCover && oldEmp ? oldEmp.name : r.loginOverride,
          lastEditedBy: currentUser.name,
        };
      }
      return {
        ...r,
        offsiderId: newEmpId,
        offsiderSignIn: '',
        offsiderSignedInBy: '',
        lastEditedBy: currentUser.name,
      };
    });

    // Remove covering employee from Eco Crew and free Standby so they aren't double-booked
    const nextEcoPlan = {
      ...DEFAULT_ECO_PLAN,
      ...(ecoPlan || {}),
      employeeIds: (ecoPlan?.employeeIds || []).filter((id) => id !== newEmpId),
    };
    const nextStandbyIds = (standbyIds || []).filter((id) => id !== newEmpId);

    // Track covering employee in rosterMeta.coveredIds so EOD shows them in STANDBY / COVERED (IN)
    const nextRosterMeta = {
      ...DEFAULT_ROSTER_META,
      ...(rosterMeta || {}),
      coveredIds: [...new Set([...(rosterMeta?.coveredIds || []), newEmpId])],
    };

    // Optionally mark pulled-pin employee as Sick / Off for THIS date only (shows in EOD OUT, not tomorrow!)
    let nextTimeOff = timeOffRequests;
    if (markPulledPinOut && oldEmp) {
      const alreadyLogged = timeOffRequests.some(
        (req) =>
          req.employeeId === oldEmp.id &&
          req.startDate <= dateIso &&
          (req.endDate || req.startDate) >= dateIso
      );
      if (!alreadyLogged) {
        nextTimeOff = [
          {
            id: `off-${Date.now()}`,
            employeeId: oldEmp.id,
            employeeName: oldEmp.name,
            startDate: dateIso,
            endDate: dateIso,
            reason: 'Sick / Medical',
            notes: `Pulled the pin on ${trk?.rego || 'run'} — covered by ${newEmp.name}`,
            addedBy: currentUser.name,
          },
          ...timeOffRequests,
        ];
      }
    }

    // Log Daily Issue so EOD Admin Ownership tracks who handled the replacement
    const nowTime = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
    const roleLabel = slot === 'driver' ? 'Driver' : 'Offsider';
    const nextIssues = [
      {
        id: `iss-${Date.now()}`,
        issueDate: dateIso,
        timestamp: nowTime,
        truckRego: trk?.rego || 'GENERAL',
        category: 'Mid-Day Crew Swap',
        summary: `${oldEmp?.name || 'Crew'} pulled the pin (${roleLabel}) — covered by ${newEmp.name}`,
        handledBy: currentUser.name,
        handlerRole: currentUser.role,
        status: 'Open',
        resolvedBy: '',
        resolvedAt: '',
        notes: `Source: ${sourceLabel}${useOldLoginCover && oldEmp ? ` · Login cover: ${oldEmp.name}` : ''}`,
      },
      ...issues,
    ];

    // Optimistic state update
    setRuns(nextRuns);
    setEcoPlan(nextEcoPlan);
    setStandbyIds(nextStandbyIds);
    setRosterMeta(nextRosterMeta);
    setTimeOffRequests(nextTimeOff);
    setIssues(nextIssues);

    // Flush immediately to Cloudflare D1 so all Admins see the swap right away
    dirtyVersionRef.current += 1;
    const versionToSave = dirtyVersionRef.current;
    clearTimeout(saveTimerRef.current);
    const { source, error } = await saveWorkspace({
      dateIso,
      employees,
      trucks,
      runs: nextRuns,
      ecoPlan: nextEcoPlan,
      standbyIds: nextStandbyIds,
      rosterMeta: nextRosterMeta,
      issues: nextIssues,
      serviceBookings,
      timeOffRequests: nextTimeOff,
    });
    if (!error && savedVersionRef.current < versionToSave) {
      savedVersionRef.current = versionToSave;
    }
    setStorageSource(source);
    setDbError(error || '');
    showToast(
      `Replaced ${oldEmp?.name || roleLabel} with ${newEmp.name} on ${trk?.rego || 'run'} — Payroll & EOD updated.`
    );
  };

  // Auto-save ONLY when non-Roster local edits occurred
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
        standbyIds,
        rosterMeta,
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
  }, [hydrated, currentUser, dateIso, employees, trucks, runs, ecoPlan, standbyIds, rosterMeta, issues, serviceBookings, timeOffRequests]);

  const dateLabel = formatIsoDateLong(dateIso);

  const empById = Object.fromEntries(employees.map((e) => [e.id, e]));
  const truckById = Object.fromEntries(trucks.map((t) => [t.id, t]));

  const rosteredMainAndEcoIds = new Set(
    [
      ...runs.flatMap((r) => [r.driverId, r.offsiderId]),
      ...(ecoPlan?.employeeIds || []),
    ].filter(Boolean)
  );

  // Explicitly selected Standby employees + anyone who covered a pulled-pin shift today
  const selectedStandbyNames = (standbyIds || [])
    .map((id) => empById[id])
    .filter(
      (e) =>
        e &&
        e.active &&
        !rosteredMainAndEcoIds.has(e.id) &&
        isWorkableAvailability(getEffectiveAvailability(e, dateIso, timeOffRequests))
    )
    .map((e) => e.name);

  const coveredNames = (rosterMeta?.coveredIds || [])
    .map((id) => empById[id]?.name)
    .filter(Boolean);

  const standby = {
    in: [...new Set([...selectedStandbyNames, ...coveredNames])],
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
      {
        id: `iss-${Date.now()}`,
        issueDate: newIssue.issueDate || dateIso,
        timestamp: now,
        ...newIssue,
        status: 'Open',
        resolvedBy: '',
        resolvedAt: '',
      },
      ...prev,
    ]);
  };

  const handleResolveIssue = (issueId) => {
    if (!currentUser) return;
    if (!isSupervisorRole(currentUser.role)) {
      showToast('Only the Supervisor can mark issues as Resolved.');
      return;
    }
    const nowIso = new Date().toISOString();
    updateIssues((prev) =>
      prev.map((i) =>
        i.id === issueId
          ? {
              ...i,
              status: 'Resolved',
              resolvedBy: currentUser.name,
              resolvedAt: nowIso,
            }
          : i
      )
    );
    showToast(`Issue marked Resolved by ${currentUser.name} — moved to Resolved Issues.`);
  };

  const handleReopenIssue = (issueId) => {
    if (!currentUser) return;
    if (!isSupervisorRole(currentUser.role)) {
      showToast('Only the Supervisor can reopen issues.');
      return;
    }
    updateIssues((prev) =>
      prev.map((i) =>
        i.id === issueId
          ? {
              ...i,
              status: 'Open',
              resolvedBy: '',
              resolvedAt: '',
            }
          : i
      )
    );
    showToast('Issue reopened and moved back to Open Issues.');
  };

  if (!authChecked) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-navy-950 via-navy-900 to-navy-800 flex flex-col items-center justify-center gap-5">
        <img
          src="/selwyns-icon.png?v=2"
          alt="Selwyns Transport"
          className="w-16 h-16 rounded-2xl ring-1 ring-white/15 shadow-2xl shadow-black/30 animate-pulse"
        />
        <div className="flex items-center gap-2.5 text-blue-100/80 text-[13px] font-medium">
          <RefreshCw className="w-4 h-4 animate-spin text-sky-300" />
          Loading Selwyns Ops…
        </div>
      </div>
    );
  }

  if (!currentUser) {
    return (
      <>
        <LoginScreen onAuthenticated={handleAuthenticated} />
        {toast && (
          <div className="fixed bottom-6 right-6 z-50 bg-navy-900/95 backdrop-blur text-white text-[12.5px] font-medium pl-3 pr-4 py-3 rounded-xl shadow-pop ring-1 ring-white/10 flex items-center gap-2.5 max-w-sm animate-toast-in">
            <span className="w-6 h-6 rounded-full bg-emerald-400/15 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-4 h-4 text-emerald-300" />
            </span>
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
      label: 'Daily Operations',
      items: [
        { id: 'roster', label: 'Roster & WhatsApp', icon: ClipboardList },
        {
          id: 'kiosk',
          label: 'Sign-In & Sign-Off',
          icon: UserCheck,
          badge: pendingSignOffs > 0 ? `${pendingSignOffs}` : runs.length > 0 ? '✓' : null,
          badgeStyle:
            pendingSignOffs > 0
              ? 'bg-red-500/20 text-red-200'
              : 'bg-emerald-500/20 text-emerald-200',
        },
        {
          id: 'eod',
          label: 'EOD Report',
          icon: FileSpreadsheet,
        },
        {
          id: 'issues',
          label: 'Issues Tracker',
          icon: ShieldAlert,
          badge: openIssuesCount > 0 ? `${openIssuesCount}` : null,
          badgeStyle: 'bg-red-500/20 text-red-200',
        },
      ],
    },
    {
      label: 'Team & Fleet',
      items: [
        {
          id: 'availability',
          label: 'Employee Availability',
          icon: CalendarCheck,
          badge: outStaffCount > 0 ? `${outStaffCount} out` : null,
          badgeStyle: 'bg-red-500/20 text-red-200',
        },
        {
          id: 'requestedOff',
          label: 'Requested Off',
          icon: CalendarOff,
          badge: offOnSelectedDateCount > 0 ? `${offOnSelectedDateCount}` : null,
          badgeStyle: 'bg-red-500/20 text-red-200',
        },
        {
          id: 'service',
          label: 'Truck Service & Mechanic',
          icon: Wrench,
          badge: workshopCount > 0 ? `${workshopCount} in` : null,
          badgeStyle: 'bg-sky-400/20 text-sky-200',
        },
        { id: 'staff', label: 'Staff, Fleet & Admins', icon: Users },
      ],
    },
  ];

  const meta = PAGE_META[activeTab] || PAGE_META.roster;

  const initials = getInitials(currentUser.name);
  const syncOk = storageSource === 'cloudflare-d1' && !dbError;

  const renderNavItem = (item, { onNavigate } = {}) => {
    const Icon = item.icon;
    const active = activeTab === item.id;
    return (
      <button
        key={item.id}
        onClick={() => {
          handleSelectTab(item.id);
          onNavigate?.();
        }}
        className={`group relative w-full pl-3 pr-2.5 py-2 rounded-lg text-[13px] flex items-center justify-between gap-2 cursor-pointer ${
          active
            ? 'bg-white/[0.09] text-white font-semibold'
            : 'text-blue-100/65 font-medium hover:bg-white/[0.05] hover:text-white'
        }`}
      >
        {active && (
          <span className="absolute left-0 top-1/2 -translate-y-1/2 h-5 w-[3px] rounded-r-full bg-sky-400" />
        )}
        <span className="flex items-center gap-2.5 min-w-0">
          <span
            className={`w-7 h-7 rounded-md flex items-center justify-center shrink-0 transition ${
              active
                ? 'bg-sky-400/15 text-sky-300'
                : 'text-blue-200/55 group-hover:text-blue-100'
            }`}
          >
            <Icon className="w-[15px] h-[15px]" />
          </span>
          <span className="truncate">{item.label}</span>
        </span>
        {item.badge && (
          <span
            className={`text-[10px] font-semibold tabular-nums px-1.5 min-w-[20px] h-5 inline-flex items-center justify-center rounded-md ${item.badgeStyle}`}
          >
            {item.badge}
          </span>
        )}
      </button>
    );
  };

  return (
    <div className="min-h-screen app-canvas flex">
      {/* LEFT SIDEBAR — SELWYNS DARK BLUE */}
      <aside className="no-print hidden lg:flex lg:w-[264px] bg-gradient-to-b from-navy-950 via-navy-900 to-navy-900 text-blue-100/80 flex-col shrink-0 sticky top-0 h-screen border-r border-white/[0.04]">
        <div className="h-[68px] px-5 flex items-center gap-3">
          <img
            src="/selwyns-icon.png?v=2"
            alt="Selwyns Transport"
            className="w-10 h-10 rounded-xl object-cover shrink-0 ring-1 ring-white/15 shadow-lg shadow-black/20"
          />
          <div className="min-w-0">
            <div className="text-white font-extrabold text-[15px] tracking-tight leading-tight">
              Selwyns
            </div>
            <div className="text-[11px] text-blue-200/55 font-medium leading-tight mt-0.5">
              Transport Operations
            </div>
          </div>
        </div>

        <div className="mx-5 h-px bg-gradient-to-r from-white/0 via-white/10 to-white/0" />

        <nav className="flex-1 overflow-y-auto scroll-dark px-3 py-5 space-y-6">
          {navGroups.map((group) => (
            <div key={group.label}>
              <div className="px-3 mb-1.5 text-[10px] font-semibold tracking-[0.14em] text-blue-300/40 uppercase">
                {group.label}
              </div>
              <div className="space-y-0.5">{group.items.map((item) => renderNavItem(item))}</div>
            </div>
          ))}
        </nav>

        {/* Storage Status + Admin Profile + Sign Out */}
        <div className="p-3 space-y-2">
          <div
            className="px-3 py-2 rounded-lg text-[11px] font-medium flex items-center gap-2 text-blue-200/70"
            title={dbError || undefined}
          >
            {syncOk ? (
              <>
                <span className="relative flex w-2 h-2 shrink-0">
                  <span className="absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-60 animate-ping" />
                  <span className="relative inline-flex w-2 h-2 rounded-full bg-emerald-400" />
                </span>
                <Cloud className="w-3.5 h-3.5 text-blue-200/50 shrink-0" />
                Cloud synced
              </>
            ) : dbError ? (
              <>
                <span className="w-2 h-2 rounded-full bg-red-400 shrink-0" />
                <Database className="w-3.5 h-3.5 text-red-300/70 shrink-0" />
                <span className="truncate text-red-300">Sync error: {dbError}</span>
              </>
            ) : (
              <>
                <span className="w-2 h-2 rounded-full bg-sky-400 shrink-0" />
                <Database className="w-3.5 h-3.5 text-blue-200/50 shrink-0" />
                Local mode
              </>
            )}
          </div>

          <div className="rounded-xl bg-white/[0.05] ring-1 ring-white/[0.07] p-2.5 flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-blue-500 to-blue-700 text-white font-bold text-xs flex items-center justify-center shrink-0 ring-1 ring-white/20">
              {initials}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[12.5px] font-semibold text-white truncate leading-tight">
                {currentUser.name}
              </div>
              <div className="text-[10.5px] text-sky-300/80 font-medium flex items-center gap-1 mt-0.5">
                {isSupervisorRole(currentUser.role) ? (
                  <>
                    <Crown className="w-3 h-3 text-sky-300" /> Supervisor
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-3 h-3" /> Administrator
                  </>
                )}
              </div>
            </div>
            <button
              onClick={handleLogout}
              title="Sign out"
              className="w-8 h-8 rounded-lg text-blue-200/60 hover:text-red-200 hover:bg-red-500/15 flex items-center justify-center cursor-pointer shrink-0"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* MOBILE DRAWER */}
      {mobileMenuOpen && (
        <div className="no-print fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/55 backdrop-blur-sm animate-fade-in"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] bg-gradient-to-b from-navy-950 to-navy-900 text-blue-100 flex flex-col h-full z-10 shadow-2xl animate-fade-in">
            <div className="h-[68px] px-4 flex items-center justify-between border-b border-white/[0.07]">
              <div className="flex items-center gap-2.5">
                <img
                  src="/selwyns-icon.png?v=2"
                  alt="Selwyns Transport"
                  className="w-9 h-9 rounded-xl object-cover shrink-0 ring-1 ring-white/15"
                />
                <div>
                  <div className="font-extrabold text-white text-sm tracking-tight leading-tight">Selwyns</div>
                  <div className="text-[10.5px] text-blue-200/55 leading-tight">Transport Operations</div>
                </div>
              </div>
              <button
                onClick={() => setMobileMenuOpen(false)}
                className="w-8 h-8 rounded-lg bg-white/[0.07] hover:bg-white/[0.12] text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto scroll-dark px-3 py-4 space-y-5">
              {navGroups.map((group) => (
                <div key={group.label}>
                  <div className="px-3 mb-1.5 text-[10px] font-semibold tracking-[0.14em] text-blue-300/40 uppercase">
                    {group.label}
                  </div>
                  <div className="space-y-0.5">
                    {group.items.map((item) =>
                      renderNavItem(item, { onNavigate: () => setMobileMenuOpen(false) })
                    )}
                  </div>
                </div>
              ))}
            </nav>
            <div className="p-3 border-t border-white/[0.07]">
              <button
                onClick={handleLogout}
                className="w-full py-2.5 rounded-lg bg-white/[0.06] hover:bg-red-500/15 text-blue-100 hover:text-red-200 font-semibold text-xs flex items-center justify-center gap-2 cursor-pointer"
              >
                <LogOut className="w-4 h-4" /> Sign out ({currentUser.name})
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MAIN CONTENT SHELL */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="no-print bg-white/80 backdrop-blur-xl border-b border-slate-200/70 sticky top-0 z-30">
          <div className="px-5 sm:px-8 h-[68px] flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden w-9 h-9 rounded-lg border border-slate-200 bg-white text-slate-700 flex items-center justify-center cursor-pointer hover:bg-slate-50"
              >
                <Menu className="w-[18px] h-[18px]" />
              </button>
              <div className="min-w-0">
                <h1 className="text-[17px] font-bold text-slate-900 tracking-tight truncate leading-tight">
                  {meta.title}
                </h1>
                <p className="text-[12.5px] text-slate-500 truncate hidden sm:block mt-0.5">
                  {meta.subtitle}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {/* Date control: Today / Tomorrow + picker */}
              <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100/80 ring-1 ring-slate-200/80">
                <div className="hidden md:inline-flex items-center text-[11.5px] font-semibold">
                  <button
                    type="button"
                    onClick={() => setActiveDateIso(todayIso)}
                    className={`px-2.5 h-7 rounded-lg cursor-pointer ${
                      dateIso === todayIso
                        ? 'bg-white text-navy-800 shadow-sm ring-1 ring-slate-200'
                        : 'text-slate-500 hover:text-slate-900'
                    }`}
                  >
                    Today
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveDateIso(tomorrowIso)}
                    className={`px-2.5 h-7 rounded-lg cursor-pointer ${
                      dateIso === tomorrowIso
                        ? 'bg-white text-navy-800 shadow-sm ring-1 ring-slate-200'
                        : 'text-slate-500 hover:text-slate-900'
                    }`}
                  >
                    Tomorrow
                  </button>
                  <span className="w-px h-4 bg-slate-300/70 mx-1" />
                </div>
                <label className="inline-flex items-center gap-1.5 px-2 h-7 rounded-lg hover:bg-white/70 cursor-pointer">
                  <Calendar className="w-3.5 h-3.5 text-blue-700" />
                  <input
                    type="date"
                    value={dateIso}
                    onChange={(e) => setActiveDateIso(e.target.value)}
                    className="bg-transparent text-[12px] font-semibold text-slate-800 outline-none cursor-pointer focus:shadow-none"
                  />
                </label>
              </div>

              <button
                onClick={() => refreshFromServer(dateIso, { quiet: false })}
                disabled={syncing}
                title="Sync latest changes from Cloudflare D1"
                className="relative h-9 px-3 rounded-xl bg-white hover:bg-slate-50 ring-1 ring-slate-200/90 text-[12px] font-semibold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 shadow-card"
              >
                <RefreshCw className={`w-3.5 h-3.5 text-blue-700 ${syncing ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline">Sync</span>
                <span
                  className={`absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full ring-2 ring-white ${
                    syncOk ? 'bg-emerald-500' : dbError ? 'bg-red-500' : 'bg-sky-500'
                  }`}
                />
              </button>

              <div
                className="hidden sm:flex w-9 h-9 rounded-xl bg-gradient-to-br from-navy-700 to-navy-900 text-white font-bold text-[11px] items-center justify-center ring-1 ring-navy-900/10 shadow-card"
                title={currentUser.name}
              >
                {initials}
              </div>
            </div>
          </div>
        </header>

        <main key={activeTab} className="px-5 py-6 sm:px-8 sm:py-8 max-w-[1440px] w-full mx-auto flex-1 animate-fade-in">
          {activeTab === 'roster' && (
            <RosterTab
              dateIso={dateIso}
              dateLabel={dateLabel}
              runs={runs}
              setRuns={updateRosterRuns}
              ecoPlan={ecoPlan}
              setEcoPlan={updateRosterEcoPlan}
              standbyIds={standbyIds}
              setStandbyIds={updateRosterStandbyIds}
              rosterMeta={rosterMeta}
              rosterEditing={rosterEditing}
              rosterDirty={rosterDirty}
              savingRoster={savingRoster}
              onSaveRoster={handleSaveRoster}
              onStartEditRoster={handleStartEditRoster}
              onCancelEditRoster={handleCancelEditRoster}
              pinnedRosters={pinnedRosters}
              pinningDay={pinningDay}
              onPinRoster={handlePinRoster}
              onLoadPinnedRoster={handleLoadPinnedRoster}
              onUnpinRoster={handleUnpinRoster}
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
              dateIso={dateIso}
              dateLabel={dateLabel}
              runs={runs}
              setRuns={updateRuns}
              onAtomicRunUpdated={handleAtomicRunUpdated}
              onReplaceCrew={handleReplaceCrew}
              ecoPlan={ecoPlan}
              standbyIds={standbyIds}
              timeOffRequests={timeOffRequests}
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
              onResolveIssue={handleResolveIssue}
              onReopenIssue={handleReopenIssue}
              ecoTeam={ecoTeam}
              standby={standby}
              currentUser={currentUser}
              showToast={showToast}
            />
          )}
          {activeTab === 'issues' && (
            <IssuesTab
              dateIso={dateIso}
              dateLabel={dateLabel}
              trucks={trucks}
              issues={issues}
              addIssue={addIssue}
              onResolveIssue={handleResolveIssue}
              onReopenIssue={handleReopenIssue}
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
        <div className="no-print fixed bottom-6 right-6 z-50 bg-navy-900/95 backdrop-blur text-white text-[12.5px] font-medium pl-3 pr-4 py-3 rounded-xl shadow-pop ring-1 ring-white/10 flex items-center gap-2.5 max-w-sm animate-toast-in">
          <span className="w-6 h-6 rounded-full bg-emerald-400/15 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-4 h-4 text-emerald-300" />
          </span>
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
