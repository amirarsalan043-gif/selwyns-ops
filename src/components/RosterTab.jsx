import { useState, useEffect } from 'react';
import {
  Truck,
  Plus,
  Trash2,
  Copy,
  Check,
  Users,
  MessageSquare,
  Lock,
  Clock,
  MapPin,
  ExternalLink,
  ArrowRight,
  Leaf,
  UserCheck,
  X,
  Send,
  Search,
  Save,
  Edit3,
  Unlock,
  RotateCcw,
  Pin,
  PinOff,
  Download,
} from 'lucide-react';
import {
  WAVE_TIMES,
  WEEK_DAYS,
  isWorkableAvailability,
  getEffectiveAvailability,
  getDayKeyFromIso,
  formatWhatsAppMention,
  formatWhatsAppDigits,
  generateRunId,
} from '../data/initialData';
import SearchableSelect from './SearchableSelect';

const EMPTY_ECO = { wave: '6:00AM', employeeIds: [], truckIds: [], notes: '' };

export default function RosterTab({
  dateIso,
  dateLabel,
  runs,
  setRuns,
  ecoPlan = EMPTY_ECO,
  setEcoPlan,
  standbyIds = [],
  setStandbyIds,
  rosterMeta = { locked: false, savedBy: '', savedAt: '' },
  rosterEditing = false,
  rosterDirty = false,
  savingRoster = false,
  onSaveRoster,
  onStartEditRoster,
  onCancelEditRoster,
  pinnedRosters = {},
  pinningDay = false,
  onPinRoster,
  onLoadPinnedRoster,
  onUnpinRoster,
  employees,
  trucks,
  standby,
  timeOffRequests = [],
  onGoToStaff,
  showToast,
}) {
  const isLocked = Boolean(rosterMeta?.locked) && !rosterEditing;
  const savedTimeText = rosterMeta?.savedAt
    ? new Date(rosterMeta.savedAt).toLocaleString('en-AU', {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '';

  const [mentionFormat, setMentionFormat] = useState('intl'); // 'intl' (@614...) | 'local' (@04...)
  const [chatTab, setChatTab] = useState('main'); // 'main' | 'eco' | 'standby'
  const [selectedStandbyId, setSelectedStandbyId] = useState('');
  const [standbySearch, setStandbySearch] = useState('');
  const [standbyDmNote, setStandbyDmNote] = useState(
    'Please keep your phone handy from 6:00AM in case we need cover today.'
  );
  const [copiedKey, setCopiedKey] = useState('');

  const empById = Object.fromEntries(employees.map((e) => [e.id, e]));
  const truckById = Object.fromEntries(trucks.map((t) => [t.id, t]));

  const ecoEmpIds = Array.isArray(ecoPlan?.employeeIds) ? ecoPlan.employeeIds : [];
  const ecoTruckIds = Array.isArray(ecoPlan?.truckIds) ? ecoPlan.truckIds : [];
  const cleanStandbyIds = Array.isArray(standbyIds) ? standbyIds : [];
  const selectedStandbySet = new Set(cleanStandbyIds);

  const ecoMembers = ecoEmpIds.map((id) => empById[id]).filter(Boolean);
  const ecoTrucks = ecoTruckIds.map((id) => truckById[id]).filter(Boolean);

  // Main Runs & Eco Team assignment sets
  const usedTruckIds = new Set(
    [...runs.map((r) => r.truckId), ...ecoTruckIds].filter(Boolean)
  );
  const rosteredMainAndEcoIds = new Set(
    [
      ...runs.flatMap((r) => [r.driverId, r.offsiderId]),
      ...ecoEmpIds,
    ].filter(Boolean)
  );
  const usedPersonIds = new Set(
    [...rosteredMainAndEcoIds, ...cleanStandbyIds].filter(Boolean)
  );

  const availableTrucksPool = trucks.filter((t) => t.status === 'Available');
  const ecoTrucksPool = trucks.filter((t) => t.status !== 'In Workshop');

  const unassignedTrucksCount = availableTrucksPool.filter(
    (t) => !usedTruckIds.has(t.id)
  ).length;

  const dayKey = getDayKeyFromIso(dateIso);

  // Excludes anyone marked Sick/Leave/RDO, scheduled Requested Off, OR toggled OFF for this weekday!
  const workableStaffPool = employees.filter(
    (e) =>
      e.active &&
      isWorkableAvailability(getEffectiveAvailability(e, dateIso, timeOffRequests))
  );
  const freeStaffPool = workableStaffPool.filter((e) => !usedPersonIds.has(e.id));

  // All available employees not on Main Runs or Eco Team (shown in Standby card so admin can click to select)
  const allAvailableForStandby = workableStaffPool
    .filter((e) => !rosteredMainAndEcoIds.has(e.id))
    .sort((a, b) => {
      const aStandby = getEffectiveAvailability(a, dateIso, timeOffRequests) === 'Standby' ? 0 : 1;
      const bStandby = getEffectiveAvailability(b, dateIso, timeOffRequests) === 'Standby' ? 0 : 1;
      if (aStandby !== bStandby) return aStandby - bStandby;
      const aAdmin = a.role === 'Admin' ? 1 : 0;
      const bAdmin = b.role === 'Admin' ? 1 : 0;
      if (aAdmin !== bAdmin) return aAdmin - bAdmin;
      return a.name.localeCompare(b.name);
    });

  // ONLY explicitly selected Standby employees (shown in Standby DM, Main Group STANDBY/IN, and EOD Report!)
  const standbyMembers = cleanStandbyIds
    .map((id) => empById[id])
    .filter(
      (e) =>
        e &&
        e.active &&
        !rosteredMainAndEcoIds.has(e.id) &&
        isWorkableAvailability(getEffectiveAvailability(e, dateIso, timeOffRequests))
    );

  const unselectedAvailableForStandby = allAvailableForStandby.filter(
    (e) => !selectedStandbySet.has(e.id)
  );
  const filteredAvailableForStandby = unselectedAvailableForStandby.filter((e) => {
    const q = standbySearch.trim().toLowerCase();
    if (!q) return true;
    return e.name.toLowerCase().includes(q) || e.role.toLowerCase().includes(q);
  });

  // Keep selectedStandbyId pointing at a valid selected standby person
  useEffect(() => {
    if (standbyMembers.length === 0) {
      if (selectedStandbyId) setSelectedStandbyId('');
      return;
    }
    if (!standbyMembers.some((m) => m.id === selectedStandbyId)) {
      setSelectedStandbyId(standbyMembers[0].id);
    }
  }, [standbyMembers, selectedStandbyId]);

  const freeEcoTrucksPool = ecoTrucksPool.filter((t) => !usedTruckIds.has(t.id));

  const getTruckOptionsForRun = (currentTruckId) => {
    const cur = truckById[currentTruckId];
    const list = availableTrucksPool.filter(
      (t) => t.id === currentTruckId || !usedTruckIds.has(t.id)
    );
    if (cur && !list.some((t) => t.id === cur.id)) return [cur, ...list];
    return list;
  };

  const getStaffOptionsForSlot = (currentPersonId) => {
    const cur = empById[currentPersonId];
    const list = workableStaffPool.filter(
      (e) => e.id === currentPersonId || !usedPersonIds.has(e.id)
    );
    if (cur && !list.some((e) => e.id === cur.id)) return [cur, ...list];
    return list;
  };

  // --- Main Runs Handlers ---
  const updateRun = (runId, field, value) => {
    setRuns((prev) =>
      prev.map((r) => (r.id === runId ? { ...r, [field]: value } : r))
    );
  };

  const addNewRun = () => {
    const nextTruck = availableTrucksPool.find((t) => !usedTruckIds.has(t.id));
    if (!nextTruck) {
      showToast('No available trucks left. Add trucks in Staff & Fleet first.');
      return;
    }
    const newRunId = generateRunId(dateIso);
    setRuns((prev) => [
      ...prev,
      {
        id: newRunId,
        wave: '6:00AM',
        truckId: nextTruck.id,
        driverId: '',
        offsiderId: '',
        loginOverride: '',
        area: '',
        volPct: 0,
        stops: 0,
        adhoc: false,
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
        lastEditedBy: '',
      },
    ]);
    showToast(`Added ${newRunId} with Truck ${nextTruck.rego}.`);
  };

  const removeRun = (runId) => {
    const run = runs.find((r) => r.id === runId);
    const rego = truckById[run?.truckId]?.rego || 'Run';
    setRuns((prev) => prev.filter((r) => r.id !== runId));
    showToast(`Removed ${rego} — truck and crew returned to available list.`);
  };

  // --- Eco Team Handlers (flexible N members + M trucks) ---
  const updateEcoField = (field, value) => {
    setEcoPlan((prev) => ({
      ...EMPTY_ECO,
      ...(prev || {}),
      [field]: value,
    }));
  };

  const addEcoMember = (empId) => {
    if (!empId || ecoEmpIds.includes(empId)) return;
    setEcoPlan((prev) => ({
      ...EMPTY_ECO,
      ...(prev || {}),
      employeeIds: [...(prev?.employeeIds || []), empId],
    }));
    const emp = empById[empId];
    if (emp) showToast(`Added ${emp.name} to Eco Team.`);
  };

  const removeEcoMember = (empId) => {
    setEcoPlan((prev) => ({
      ...EMPTY_ECO,
      ...(prev || {}),
      employeeIds: (prev?.employeeIds || []).filter((id) => id !== empId),
    }));
  };

  const addEcoTruck = (truckId) => {
    if (!truckId || ecoTruckIds.includes(truckId)) return;
    setEcoPlan((prev) => ({
      ...EMPTY_ECO,
      ...(prev || {}),
      truckIds: [...(prev?.truckIds || []), truckId],
    }));
    const trk = truckById[truckId];
    if (trk) showToast(`Assigned ${trk.rego} to Eco Team.`);
  };

  const removeEcoTruck = (truckId) => {
    setEcoPlan((prev) => ({
      ...EMPTY_ECO,
      ...(prev || {}),
      truckIds: (prev?.truckIds || []).filter((id) => id !== truckId),
    }));
  };

  // --- Standby Selection Handlers ---
  const selectStandbyMember = (empId) => {
    if (!empId) return;
    setStandbyIds((prev) => (prev?.includes(empId) ? prev : [...(prev || []), empId]));
    setSelectedStandbyId(empId);
    setChatTab('standby');
    const emp = empById[empId];
    if (emp) showToast(`Added ${emp.name} to Standby.`);
  };

  const removeStandbyMember = (empId) => {
    setStandbyIds((prev) => (prev || []).filter((id) => id !== empId));
  };

  // --- WhatsApp Message Builders ---
  const buildMainGroupMessage = () => {
    if (runs.length === 0) {
      return `🚛 *SELWYNS DAILY ROSTER*\n📅 *${dateLabel.toUpperCase()}*\n━━━━━━━━━━━━━━━━━━━━\nAdd truck runs on the left to generate your WhatsApp Group message with @mentions.`;
    }
    const lines = [
      `🚛 *SELWYNS DAILY ROSTER*`,
      `📅 *${dateLabel.toUpperCase()}*`,
      `━━━━━━━━━━━━━━━━━━━━`,
    ];
    runs.forEach((r) => {
      const trk = truckById[r.truckId];
      const drv = empById[r.driverId];
      const off = empById[r.offsiderId];
      const drvTag = drv
        ? `${drv.name}${drv.phone ? ` ${formatWhatsAppMention(drv.phone, mentionFormat)}` : ''}`
        : 'TBD';
      const offTag = off
        ? `${off.name}${off.phone ? ` ${formatWhatsAppMention(off.phone, mentionFormat)}` : ''}`
        : 'TBD';
      const loginTag = r.loginOverride ? ` _(Login: ${r.loginOverride})_` : '';
      const stopTag = r.adhoc
        ? 'ADHOC'
        : r.stops > 0 || r.volPct > 0
        ? `${r.volPct}% · ${r.stops} stops`
        : '';

      lines.push(`⏰ *${r.wave}* | Truck *${trk?.rego || 'TBD'}* (${trk?.type || '10T'})`);
      lines.push(`👷 Driver: ${drvTag}${loginTag}`);
      lines.push(`👷 Offsider: ${offTag}`);
      if (r.area || stopTag) {
        lines.push(`📍 ${r.area || 'TBD'}${stopTag ? ` (${stopTag})` : ''}`);
      }
      lines.push('');
    });
    if (standby.in.length > 0) {
      lines.push(`✅ *STANDBY / IN:* ${standby.in.join(', ')}`);
    }
    if (standby.out.length > 0) {
      lines.push(`❌ *OUT:* ${standby.out.join(', ')}`);
    }
    lines.push(`━━━━━━━━━━━━━━━━━━━━`);
    lines.push(`Please confirm your shift in the chat.`);
    return lines.join('\n');
  };

  const buildEcoChatMessage = () => {
    if (ecoMembers.length === 0 && ecoTrucks.length === 0) {
      return `🌿 *SELWYNS ECO TEAM ROSTER*\n📅 *${dateLabel.toUpperCase()}*\n━━━━━━━━━━━━━━━━━━━━\nAdd Eco Team members and trucks in the Eco Team section on the left to generate the Eco chat message.`;
    }
    const lines = [
      `🌿 *SELWYNS ECO TEAM ROSTER*`,
      `📅 *${dateLabel.toUpperCase()}*`,
      `⏰ *Start:* ${ecoPlan?.wave || '6:00AM'}`,
      `━━━━━━━━━━━━━━━━━━━━`,
    ];

    lines.push(`👷 *Eco Team (${ecoMembers.length}):*`);
    if (ecoMembers.length === 0) {
      lines.push(`• TBD`);
    } else {
      ecoMembers.forEach((m) => {
        const tag = m.phone ? ` ${formatWhatsAppMention(m.phone, mentionFormat)}` : '';
        lines.push(`• ${m.name}${tag}`);
      });
    }

    lines.push('');
    lines.push(`🚛 *Assigned Trucks (${ecoTrucks.length}):*`);
    if (ecoTrucks.length === 0) {
      lines.push(`• None assigned yet`);
    } else {
      ecoTrucks.forEach((t) => {
        lines.push(`• *${t.rego}* (${t.type})`);
      });
    }

    if (ecoPlan?.notes?.trim()) {
      lines.push('');
      lines.push(`📝 *Notes:* ${ecoPlan.notes.trim()}`);
    }

    lines.push(`━━━━━━━━━━━━━━━━━━━━`);
    lines.push(`Please confirm your shift in the Eco chat.`);
    return lines.join('\n');
  };

  const activeStandbyEmp =
    standbyMembers.find((m) => m.id === selectedStandbyId) || standbyMembers[0] || null;

  const buildStandbyDmMessage = (emp) => {
    if (!emp) {
      return `Add staff to the Standby section on the left to generate individual Standby DM messages.`;
    }
    const firstName = emp.name.trim().split(/\s+/)[0] || emp.name;
    const lines = [
      `Hi ${firstName} 👋`,
      '',
      `You are on *STANDBY* for *Selwyns Transport* on *${dateLabel}*.`,
    ];
    if (standbyDmNote.trim()) {
      lines.push('', standbyDmNote.trim());
    }
    lines.push('', `Please reply to confirm you received this message. Thanks! 🚛`);
    return lines.join('\n');
  };

  const copyMessage = async (text, key, successMsg) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      showToast(successMsg);
      setTimeout(() => setCopiedKey(''), 2600);
    } catch {
      showToast('Could not auto-copy — select the preview text and press Cmd/Ctrl+C.');
    }
  };

  const assignedCrewCount =
    runs.reduce((cnt, r) => cnt + (r.driverId ? 1 : 0) + (r.offsiderId ? 1 : 0), 0) +
    ecoMembers.length;

  const activeStandbyDigits = activeStandbyEmp?.phone
    ? formatWhatsAppDigits(activeStandbyEmp.phone)
    : '';
  const activeStandbyDmText = buildStandbyDmMessage(activeStandbyEmp);
  const standbyWaUrl = activeStandbyDigits
    ? `https://wa.me/${activeStandbyDigits}?text=${encodeURIComponent(activeStandbyDmText)}`
    : '';

  return (
    <div className="space-y-6">
      {/* Stat Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200/70 shadow-card p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500">
              Active Runs
            </span>
            <span className="w-9 h-9 rounded-xl bg-blue-50 text-blue-700 ring-1 ring-inset ring-blue-100 flex items-center justify-center">
              <Truck className="w-4 h-4" />
            </span>
          </div>
          <div className="text-[28px] leading-none font-bold tracking-tight text-slate-900 mt-3 tabular-nums">
            {runs.length}
          </div>
          <div className="text-xs text-slate-500 mt-0.5">
            {assignedCrewCount} crew · {ecoTrucks.length} eco trucks
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/70 shadow-card p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500">
              Trucks Free
            </span>
            <span className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 ring-1 ring-inset ring-emerald-100 flex items-center justify-center">
              <Lock className="w-4 h-4" />
            </span>
          </div>
          <div className="text-[28px] leading-none font-bold tracking-tight text-emerald-600 mt-3 tabular-nums">
            {unassignedTrucksCount}
          </div>
          <div className="text-xs text-slate-500 mt-0.5">
            of {availableTrucksPool.length} available
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/70 shadow-card p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500">
              Staff Free
            </span>
            <span className="w-9 h-9 rounded-xl bg-blue-50 text-blue-700 ring-1 ring-inset ring-blue-100 flex items-center justify-center">
              <Users className="w-4 h-4" />
            </span>
          </div>
          <div className="text-[28px] leading-none font-bold tracking-tight text-blue-700 mt-3 tabular-nums">
            {freeStaffPool.length}
          </div>
          <div className="text-xs text-slate-500 mt-0.5">
            {standbyMembers.length} standby · {dayKey} avail
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/70 shadow-card p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500">
              WhatsApp Mode
            </span>
            <span className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 ring-1 ring-inset ring-emerald-100 flex items-center justify-center">
              <MessageSquare className="w-4 h-4" />
            </span>
          </div>
          <div className="text-[28px] leading-none font-bold tracking-tight text-slate-900 mt-3">$0 / mo</div>
          <div className="text-xs text-slate-500 mt-0.5">
            Main · Eco Chat · Standby DM
          </div>
        </div>
      </div>

      {/* SAVE & LOCK / EDIT ROSTER BAR */}
      <div
        className={`rounded-2xl border px-4 py-3.5 shadow-card flex flex-wrap items-center justify-between gap-3 transition ${
          isLocked
            ? 'bg-emerald-50/70 border-emerald-200/90'
            : rosterDirty
            ? 'bg-blue-50/70 border-blue-200/90'
            : 'bg-white border-slate-200/70'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <span
            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ring-1 ring-inset ${
              isLocked
                ? 'bg-emerald-100 text-emerald-700 ring-emerald-200'
                : 'bg-blue-50 text-blue-700 ring-blue-200'
            }`}
          >
            {isLocked ? <Lock className="w-4 h-4" /> : <Unlock className="w-4 h-4" />}
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-bold text-slate-900">
                {isLocked
                  ? `Roster Saved & Locked — ${dateLabel}`
                  : rosterEditing
                  ? `Editing Roster — ${dateLabel}`
                  : `Draft Roster — ${dateLabel}`}
              </span>
              {isLocked ? (
                <span className="text-[10.5px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                  Locked
                </span>
              ) : rosterDirty ? (
                <span className="text-[10.5px] font-bold px-2 py-0.5 rounded-full bg-blue-100 text-blue-900">
                  Unsaved changes
                </span>
              ) : (
                <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                  Not saved yet
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              {isLocked
                ? `Saved by ${rosterMeta.savedBy || 'Admin'}${savedTimeText ? ` · ${savedTimeText}` : ''}. Locked against accidental edits — WhatsApp copy & DMs stay ready.`
                : 'Make your Truck, Eco Team & Standby assignments, then click Save & Lock Roster to store for tomorrow.'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {isLocked ? (
            <button
              type="button"
              onClick={onStartEditRoster}
              className="px-4 py-2 rounded-xl bg-navy-800 hover:bg-navy-700 shadow-sm shadow-navy-900/15 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5 text-sky-300" /> Edit Roster
            </button>
          ) : (
            <>
              {rosterMeta?.locked && (
                <button
                  type="button"
                  onClick={onCancelEditRoster}
                  disabled={savingRoster}
                  className="px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Cancel
                </button>
              )}
              <button
                type="button"
                onClick={onSaveRoster}
                disabled={savingRoster}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 shadow-sm shadow-emerald-900/15 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <Save className="w-3.5 h-3.5" />
                {savingRoster ? 'Saving...' : 'Save & Lock Roster'}
              </button>
            </>
          )}
        </div>
      </div>

      {/* WEEKLY PINNED ROSTERS BAR (ALL 7 DAYS: MON-SUN) */}
      <div className="bg-white rounded-2xl border border-slate-200/70 shadow-card px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 min-w-0">
          <div className="flex items-center gap-2 shrink-0">
            <span className="w-8 h-8 rounded-xl bg-blue-50 text-blue-700 ring-1 ring-inset ring-blue-200 flex items-center justify-center">
              <Pin className="w-4 h-4" />
            </span>
            <div>
              <div className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5">
                Pinned Weekly Rosters
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-slate-100 text-slate-600 tabular-nums">
                  {Object.keys(pinnedRosters).length} / 7 days
                </span>
              </div>
              <div className="text-[11px] text-slate-500">
                {pinnedRosters[dayKey]
                  ? `${dayKey} pin saved by ${pinnedRosters[dayKey].pinnedBy || 'Admin'} (${pinnedRosters[dayKey].runs?.length || 0} runs) — click any pinned day to load & edit.`
                  : `Pin this roster for ${dayKey} or click any pinned day to reuse it.`}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {WEEK_DAYS.map((day) => {
              const pin = pinnedRosters[day];
              const isCurrentWeekday = day === dayKey;
              return (
                <button
                  key={day}
                  type="button"
                  disabled={!pin}
                  onClick={() => pin && onLoadPinnedRoster?.(day)}
                  title={
                    pin
                      ? `Click to load pinned ${day} roster (${pin.runs?.length || 0} runs)`
                      : `No pinned roster for ${day} yet`
                  }
                  className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold inline-flex items-center gap-1 transition ${
                    pin
                      ? isCurrentWeekday
                        ? 'bg-navy-800 text-white shadow-sm ring-2 ring-sky-400 cursor-pointer'
                        : 'bg-blue-50 hover:bg-blue-100 text-blue-900 border border-blue-200 cursor-pointer'
                      : isCurrentWeekday
                      ? 'bg-slate-100 text-slate-500 ring-2 ring-blue-300/80 cursor-default'
                      : 'bg-slate-50 text-slate-400 border border-slate-200/70 cursor-default'
                  }`}
                >
                  {pin && (
                    <Pin
                      className={`w-3 h-3 ${isCurrentWeekday ? 'text-sky-300' : 'text-blue-600'}`}
                    />
                  )}
                  <span>{day}</span>
                  {pin && (
                    <span
                      className={`text-[9.5px] px-1 rounded tabular-nums ${
                        isCurrentWeekday ? 'bg-white/20 text-sky-200' : 'bg-blue-200/70 text-blue-950'
                      }`}
                    >
                      {pin.runs?.length || 0}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {pinnedRosters[dayKey] && (
            <button
              type="button"
              onClick={() => onLoadPinnedRoster?.(dayKey)}
              className="px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-950 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-blue-700" />
              Use {dayKey} Pin
            </button>
          )}
          <button
            type="button"
            disabled={pinningDay}
            onClick={() => onPinRoster?.(dayKey)}
            className="px-3 py-1.5 rounded-xl bg-navy-800 hover:bg-navy-700 shadow-sm shadow-navy-900/15 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            title={`Save current roster as reusable ${dayKey} template`}
          >
            <Pin className="w-3.5 h-3.5 text-sky-300" />
            {pinningDay
              ? 'Pinning...'
              : pinnedRosters[dayKey]
              ? `Update ${dayKey} Pin`
              : `Pin ${dayKey} Roster`}
          </button>
          {pinnedRosters[dayKey] && (
            <button
              type="button"
              disabled={pinningDay}
              onClick={() => onUnpinRoster?.(dayKey)}
              className="p-1.5 rounded-xl border border-slate-200 text-slate-400 hover:text-red-600 hover:border-red-200 hover:bg-red-50 cursor-pointer disabled:opacity-50"
              title={`Remove pinned ${dayKey} roster`}
            >
              <PinOff className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Main Split */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN: MAIN RUNS + ECO TEAM + STANDBY */}
        <div className="xl:col-span-7 space-y-6">
          {/* 1. MAIN TRUCK RUNS */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-extrabold text-slate-900">
                  Truck &amp; Crew Allocations ({runs.length})
                </h2>
                <p className="text-xs text-slate-500">
                  {isLocked
                    ? 'Roster is locked. Click Edit Roster above to modify trucks or crew.'
                    : 'Once a truck or employee is assigned to a run, Eco Team, or Standby, they disappear from other dropdowns.'}
                </p>
              </div>
              {!isLocked && (
                <button
                  onClick={addNewRun}
                  className="px-3.5 py-2 rounded-xl bg-navy-800 hover:bg-navy-700 shadow-sm shadow-navy-900/15 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4 text-sky-300" /> Add Truck Run
                </button>
              )}
            </div>

            {trucks.length === 0 ? (
              <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-700 mx-auto flex items-center justify-center">
                  <Truck className="w-6 h-6" />
                </div>
                <h3 className="font-extrabold text-slate-900 text-base">
                  Start by Adding Your Fleet &amp; Staff
                </h3>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  All sample data has been cleared. Add your Selwyns trucks and employees (with their mobile numbers) in{' '}
                  <strong>Staff, Fleet &amp; Admins</strong>, then come back here to build your daily roster.
                </p>
                <button
                  onClick={onGoToStaff}
                  className="px-4 py-2.5 rounded-xl bg-navy-800 hover:bg-navy-700 shadow-sm shadow-navy-900/15 text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
                >
                  Go to Staff &amp; Fleet <ArrowRight className="w-4 h-4 text-sky-300" />
                </button>
              </div>
            ) : runs.length === 0 ? (
              <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-8 text-center space-y-3">
                <div className="w-11 h-11 rounded-2xl bg-blue-50 text-blue-700 mx-auto flex items-center justify-center">
                  <Plus className="w-5 h-5" />
                </div>
                <h3 className="font-extrabold text-slate-900 text-sm">
                  No Main Runs Rostered for {dateLabel}
                </h3>
                <p className="text-xs text-slate-500">
                  Click <strong>Add Truck Run</strong> to assign your first truck, driver, and offsider.
                </p>
                {!isLocked && (
                  <button
                    onClick={addNewRun}
                    className="px-4 py-2 rounded-xl bg-navy-800 hover:bg-navy-700 shadow-sm shadow-navy-900/15 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-4 h-4 text-sky-300" /> Add First Truck Run
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                {runs.map((r) => {
                  const truckOpts = getTruckOptionsForRun(r.truckId);
                  const driverOpts = getStaffOptionsForSlot(r.driverId);
                  const offsiderOpts = getStaffOptionsForSlot(r.offsiderId);

                  return (
                    <div
                      key={r.id}
                      className="bg-white rounded-2xl border border-slate-200/70 shadow-card p-4 hover:shadow-card-hover hover:border-slate-300/80 transition"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2.5 pb-3 mb-3 border-b border-slate-100">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className="px-2 py-1 rounded-lg bg-slate-100 text-slate-600 font-mono font-bold text-[10.5px]"
                            title="Unique Run ID"
                          >
                            {r.id}
                          </span>

                          <div className="inline-flex items-center gap-1.5 bg-blue-50 border border-blue-200 rounded-lg px-2.5 py-1">
                            <Clock className="w-3.5 h-3.5 text-blue-700" />
                            <select
                              disabled={isLocked}
                              value={r.wave}
                              onChange={(e) => updateRun(r.id, 'wave', e.target.value)}
                              className="bg-transparent text-xs font-bold text-blue-950 outline-none cursor-pointer disabled:cursor-not-allowed disabled:opacity-75"
                            >
                              {WAVE_TIMES.map((w) => (
                                <option key={w} value={w}>{w}</option>
                              ))}
                            </select>
                          </div>

                          <SearchableSelect
                            dark
                            disabled={isLocked}
                            value={r.truckId}
                            onChange={(val) => updateRun(r.id, 'truckId', val)}
                            placeholder="Select Truck"
                            searchPlaceholder="Search rego..."
                            options={truckOpts.map((t) => ({
                              value: t.id,
                              label: `${t.rego} · ${t.type}`,
                              sublabel: t.status !== 'Available' ? t.status : undefined,
                            }))}
                          />
                        </div>

                        <div className="flex items-center gap-2.5">
                          <label className={`inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 ${isLocked ? 'opacity-70 cursor-not-allowed' : 'cursor-pointer'}`}>
                            <input
                              type="checkbox"
                              disabled={isLocked}
                              checked={r.adhoc}
                              onChange={(e) => updateRun(r.id, 'adhoc', e.target.checked)}
                              className="accent-blue-700 rounded disabled:cursor-not-allowed"
                            />
                            Adhoc
                          </label>
                          {!isLocked && (
                            <button
                              onClick={() => removeRun(r.id)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer transition"
                              title="Remove run"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-12 gap-3 text-xs">
                        <div className="md:col-span-4 space-y-1.5">
                          <label className="block text-[10.5px] font-semibold uppercase tracking-[0.08em] text-slate-500">
                            Driver
                          </label>
                          <SearchableSelect
                            disabled={isLocked}
                            value={r.driverId}
                            onChange={(val) => updateRun(r.id, 'driverId', val)}
                            placeholder="Search driver..."
                            searchPlaceholder="Type driver name..."
                            options={driverOpts.map((e) => ({
                              value: e.id,
                              label: e.name,
                              sublabel: e.role,
                            }))}
                          />
                          <input
                            type="text"
                            disabled={isLocked}
                            value={r.loginOverride}
                            onChange={(e) =>
                              updateRun(r.id, 'loginOverride', e.target.value.toUpperCase())
                            }
                            placeholder="FarEye cover login (optional)"
                            className="w-full px-2.5 py-1 rounded-lg border border-slate-200/80 bg-white text-[11px] text-slate-600 outline-none focus:border-blue-600 disabled:bg-slate-50 disabled:cursor-not-allowed"
                          />
                        </div>

                        <div className="md:col-span-4 space-y-1.5">
                          <label className="block text-[10.5px] font-semibold uppercase tracking-[0.08em] text-slate-500">
                            Offsider
                          </label>
                          <SearchableSelect
                            disabled={isLocked}
                            value={r.offsiderId}
                            onChange={(val) => updateRun(r.id, 'offsiderId', val)}
                            placeholder="Search offsider..."
                            searchPlaceholder="Type offsider name..."
                            options={offsiderOpts.map((e) => ({
                              value: e.id,
                              label: e.name,
                              sublabel: e.role,
                            }))}
                          />
                        </div>

                        <div className="md:col-span-4 space-y-1.5">
                          <label className="block text-[10.5px] font-semibold uppercase tracking-[0.08em] text-slate-500">
                            Area &amp; Stops
                          </label>
                          <div className="relative">
                            <MapPin className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                            <input
                              type="text"
                              disabled={isLocked}
                              value={r.area}
                              placeholder="Suburbs / Area"
                              onChange={(e) =>
                                updateRun(r.id, 'area', e.target.value.toUpperCase())
                              }
                              className={`w-full pl-8 pr-2.5 h-9 rounded-lg border font-bold outline-none focus:border-blue-600 disabled:opacity-80 disabled:cursor-not-allowed ${
                                r.adhoc
                                  ? 'bg-blue-50 border-blue-300 text-blue-950'
                                  : 'bg-white border-slate-200 hover:border-slate-300 text-slate-900 disabled:bg-slate-50'
                              }`}
                            />
                          </div>
                          {!r.adhoc && (
                            <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                              <input
                                type="number"
                                disabled={isLocked}
                                value={r.volPct}
                                onChange={(e) =>
                                  updateRun(r.id, 'volPct', Number(e.target.value))
                                }
                                className="w-14 px-2 py-1 rounded-lg border border-slate-200 text-center font-bold text-slate-800 disabled:bg-slate-50 disabled:cursor-not-allowed"
                              />
                              <span>% ·</span>
                              <input
                                type="number"
                                disabled={isLocked}
                                value={r.stops}
                                onChange={(e) =>
                                  updateRun(r.id, 'stops', Number(e.target.value))
                                }
                                className="w-14 px-2 py-1 rounded-lg border border-slate-200 text-center font-bold text-slate-800 disabled:bg-slate-50 disabled:cursor-not-allowed"
                              />
                              <span>stops</span>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* 2. ECO TEAM SECTION (FLEXIBLE MULTIPLE STAFF + MULTIPLE TRUCKS) */}
          <div className="bg-white rounded-2xl border border-slate-200/70 shadow-card overflow-hidden">
            <div className="px-4 py-3.5 border-b border-slate-100 bg-slate-50/80 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-xl bg-blue-50 border border-blue-200 text-blue-700 flex items-center justify-center">
                  <Leaf className="w-4 h-4" />
                </span>
                <div>
                  <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                    Eco Team
                    <span className="text-[10.5px] font-bold px-2 py-0.5 rounded-full bg-blue-100 text-blue-900">
                      {ecoMembers.length} staff · {ecoTrucks.length} trucks
                    </span>
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    Add as many Eco members &amp; trucks as needed (e.g. 3 members, 6 trucks) — sends to its own Eco Chat.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <div className="inline-flex items-center gap-1.5 bg-blue-50 border border-blue-200 rounded-lg px-2.5 py-1">
                  <Clock className="w-3.5 h-3.5 text-blue-700" />
                  <select
                    disabled={isLocked}
                    value={ecoPlan?.wave || '6:00AM'}
                    onChange={(e) => updateEcoField('wave', e.target.value)}
                    className="bg-transparent text-xs font-bold text-blue-950 outline-none cursor-pointer disabled:cursor-not-allowed disabled:opacity-75"
                  >
                    {WAVE_TIMES.map((w) => (
                      <option key={w} value={w}>
                        {w}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="button"
                  onClick={() => setChatTab('eco')}
                  className="px-2.5 py-1.5 rounded-lg bg-navy-800 hover:bg-navy-700 shadow-sm shadow-navy-900/15 text-white text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer transition"
                >
                  <MessageSquare className="w-3 h-3 text-sky-300" /> Preview Eco Chat
                </button>
              </div>
            </div>

            <div className="p-4 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Eco Members Picker */}
                <div className="space-y-2">
                  <label className="block text-[10.5px] font-semibold uppercase tracking-[0.08em] text-slate-500">
                    Eco Team Members ({ecoMembers.length})
                  </label>
                  {!isLocked && (
                    <SearchableSelect
                      value=""
                      onChange={(val) => addEcoMember(val)}
                      placeholder="Add Eco member..."
                      searchPlaceholder="Search employee name..."
                      options={freeStaffPool.map((e) => ({
                        value: e.id,
                        label: e.name,
                        sublabel: e.role,
                      }))}
                    />
                  )}
                  {ecoMembers.length === 0 ? (
                    <div className="text-[11px] text-slate-400 py-1">
                      No Eco members added yet.
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {ecoMembers.map((m) => (
                        <span
                          key={m.id}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-blue-50 border border-blue-200 text-blue-950 text-xs font-bold"
                        >
                          {m.name}
                          {!isLocked && (
                            <button
                              type="button"
                              onClick={() => removeEcoMember(m.id)}
                              className="text-blue-600 hover:text-red-600 cursor-pointer"
                              title={`Remove ${m.name}`}
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Eco Trucks Picker */}
                <div className="space-y-2">
                  <label className="block text-[10.5px] font-semibold uppercase tracking-[0.08em] text-slate-500">
                    Assigned Eco Trucks ({ecoTrucks.length})
                  </label>
                  {!isLocked && (
                    <SearchableSelect
                      dark
                      value=""
                      onChange={(val) => addEcoTruck(val)}
                      placeholder="Add truck to Eco..."
                      searchPlaceholder="Search truck rego..."
                      options={freeEcoTrucksPool.map((t) => ({
                        value: t.id,
                        label: `${t.rego} · ${t.type}`,
                        sublabel: t.status !== 'Available' ? t.status : undefined,
                      }))}
                    />
                  )}
                  {ecoTrucks.length === 0 ? (
                    <div className="text-[11px] text-slate-400 py-1">
                      No Eco trucks assigned yet.
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {ecoTrucks.map((t) => (
                        <span
                          key={t.id}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[#0D254F] text-white text-xs font-bold"
                        >
                          <span>{t.rego}</span>
                          <span className="text-[10px] text-sky-300 font-semibold">{t.type}</span>
                          {!isLocked && (
                            <button
                              type="button"
                              onClick={() => removeEcoTruck(t.id)}
                              className="text-blue-200 hover:text-red-300 cursor-pointer"
                              title={`Remove ${t.rego}`}
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-[10.5px] font-semibold uppercase tracking-[0.08em] text-slate-500 mb-1">
                  Eco Shift Notes (Optional — shown in Eco Chat)
                </label>
                <input
                  type="text"
                  disabled={isLocked}
                  value={ecoPlan?.notes || ''}
                  onChange={(e) => updateEcoField('notes', e.target.value)}
                  placeholder="e.g. Preload yard trucks, check straps & blankets..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white focus:border-blue-600 text-xs font-semibold text-slate-800 outline-none disabled:opacity-75 disabled:cursor-not-allowed"
                />
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: STANDBY CARD ON TOP + 3-TAB WHATSAPP MESSAGES CARD */}
        <div className="xl:col-span-5 space-y-5">
          {/* STANDBY CREW CARD (SHOWS SELECTED STANDBY + ALL AVAILABLE EMPLOYEES TO PICK) */}
          <div className="bg-white rounded-2xl border border-slate-200/70 shadow-card overflow-hidden">
            <div className="px-4 py-3.5 border-b border-slate-100 bg-slate-50/80 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-xl bg-blue-50 border border-blue-200 text-blue-700 flex items-center justify-center">
                  <UserCheck className="w-4 h-4" />
                </span>
                <div>
                  <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                    Standby Crew
                    <span className="text-[10.5px] font-bold px-2 py-0.5 rounded-full bg-blue-100 text-blue-900">
                      {standbyMembers.length} selected
                    </span>
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    Click available <strong>{dayKey}</strong> staff below to add to Standby &amp; EOD.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setChatTab('standby')}
                className="px-2.5 py-1.5 rounded-lg bg-navy-800 hover:bg-navy-700 shadow-sm shadow-navy-900/15 text-white text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer transition"
              >
                <Send className="w-3 h-3 text-sky-300" /> Standby DMs
              </button>
            </div>

            <div className="p-4 space-y-3.5">
              {/* Selected Standby Chips (shown in EOD Report & Standby DMs) */}
              <div className="space-y-1.5">
                <div className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-slate-500">
                  Selected for Standby ({standbyMembers.length})
                </div>
                {standbyMembers.length === 0 ? (
                  <div className="text-xs text-slate-400">
                    None selected yet — click any available employee below.
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {standbyMembers.map((m) => {
                      const isPreviewing = chatTab === 'standby' && activeStandbyEmp?.id === m.id;
                      return (
                        <div
                          key={m.id}
                          className={`inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-1.5 rounded-xl border text-xs font-bold transition ${
                            isPreviewing
                              ? 'bg-[#0D254F] border-[#0D254F] text-white shadow-xs'
                              : 'bg-blue-50 border-blue-300 text-blue-950 hover:border-blue-400'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedStandbyId(m.id);
                              setChatTab('standby');
                            }}
                            className="inline-flex items-center gap-1.5 cursor-pointer"
                            title="Preview Standby DM"
                          >
                            <Check className={`w-3.5 h-3.5 ${isPreviewing ? 'text-sky-300' : 'text-blue-600'}`} />
                            <span>{m.name}</span>
                          </button>
                          {!isLocked && (
                            <button
                              type="button"
                              onClick={() => removeStandbyMember(m.id)}
                              className={`p-0.5 rounded-md cursor-pointer ${
                                isPreviewing
                                  ? 'text-blue-200 hover:text-red-300'
                                  : 'text-blue-600 hover:text-red-600 hover:bg-red-50'
                              }`}
                              title={`Remove ${m.name} from Standby`}
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* All Available Unrostered Employees (Hidden when Roster is Locked) */}
              {!isLocked && (
                <div className="pt-3 border-t border-slate-100 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-slate-500">
                      Available on {dayKey} ({unselectedAvailableForStandby.length})
                    </span>
                  </div>

                  {unselectedAvailableForStandby.length > 6 && (
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={standbySearch}
                        onChange={(e) => setStandbySearch(e.target.value)}
                        placeholder="Search available employees..."
                        className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white focus:border-blue-600 text-xs text-slate-800 outline-none"
                      />
                    </div>
                  )}

                  {unselectedAvailableForStandby.length === 0 ? (
                    <div className="text-xs text-slate-400">
                      No other unrostered employees available on {dayKey}.
                    </div>
                  ) : filteredAvailableForStandby.length === 0 ? (
                    <div className="text-xs text-slate-400">
                      No available employee matches &ldquo;{standbySearch}&rdquo;.
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto pr-0.5">
                      {filteredAvailableForStandby.map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => selectStandbyMember(m.id)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-slate-50 hover:bg-blue-50 border border-slate-200 hover:border-blue-300 text-slate-700 hover:text-blue-950 text-xs font-semibold cursor-pointer transition"
                          title={`Add ${m.name} to Standby`}
                        >
                          <Plus className="w-3 h-3 text-blue-600" />
                          <span>{m.name}</span>
                          <span className="text-[10px] text-slate-400">{m.role}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* 3-TAB WHATSAPP MESSAGES PANEL (MAIN GROUP | ECO CHAT | STANDBY DM) */}
          <div className="xl:sticky xl:top-24 bg-white rounded-2xl border border-slate-200/70 shadow-card overflow-hidden">
          <div className="p-4 border-b border-slate-100 space-y-3">
            <div>
              <h3 className="font-extrabold text-slate-900 text-sm flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-emerald-600" />
                WhatsApp Messages (Copy &amp; Paste)
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Separate messages for Main Group, Eco Chat, and individual Standby DMs — $0 API cost.
              </p>
            </div>

            {/* 3-Tab Switcher */}
            <div className="grid grid-cols-3 gap-1 bg-slate-100/90 ring-1 ring-slate-200/70 p-1 rounded-xl text-[11.5px] font-semibold">
              <button
                type="button"
                onClick={() => setChatTab('main')}
                className={`py-2 px-2 rounded-lg transition cursor-pointer flex items-center justify-center gap-1 ${
                  chatTab === 'main'
                    ? 'bg-navy-800 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Main Group
                <span
                  className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                    chatTab === 'main' ? 'bg-white/20 text-sky-200' : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {runs.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setChatTab('eco')}
                className={`py-2 px-2 rounded-lg transition cursor-pointer flex items-center justify-center gap-1 ${
                  chatTab === 'eco'
                    ? 'bg-navy-800 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Eco Chat
                <span
                  className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                    chatTab === 'eco' ? 'bg-white/20 text-emerald-300' : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {ecoMembers.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setChatTab('standby')}
                className={`py-2 px-2 rounded-lg transition cursor-pointer flex items-center justify-center gap-1 ${
                  chatTab === 'standby'
                    ? 'bg-navy-800 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Standby DM
                <span
                  className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                    chatTab === 'standby' ? 'bg-white/20 text-sky-200' : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {standbyMembers.length}
                </span>
              </button>
            </div>
          </div>

          <div className="p-4 space-y-3.5">
            {/* @number format switcher for Group & Eco chats */}
            {chatTab !== 'standby' && (
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-slate-500">@Tag Format:</span>
                <div className="inline-flex bg-slate-100 p-0.5 rounded-lg font-bold">
                  <button
                    type="button"
                    onClick={() => setMentionFormat('intl')}
                    className={`px-2.5 py-1 rounded-md text-[11px] cursor-pointer ${
                      mentionFormat === 'intl'
                        ? 'bg-white text-slate-900 shadow-2xs'
                        : 'text-slate-500'
                    }`}
                  >
                    @614... (WhatsApp)
                  </button>
                  <button
                    type="button"
                    onClick={() => setMentionFormat('local')}
                    className={`px-2.5 py-1 rounded-md text-[11px] cursor-pointer ${
                      mentionFormat === 'local'
                        ? 'bg-white text-slate-900 shadow-2xs'
                        : 'text-slate-500'
                    }`}
                  >
                    @04... (Local)
                  </button>
                </div>
              </div>
            )}

            {/* TAB 1: MAIN GROUP CHAT */}
            {chatTab === 'main' && (
              <>
                <div className="rounded-2xl overflow-hidden border border-slate-200 bg-[#efeae2]">
                  <div className="bg-[#075e54] text-white px-4 py-3 flex items-center justify-between">
                    <div>
                      <div className="font-bold text-xs">Selwyns Main Drivers Group 🚛</div>
                      <div className="text-[10.5px] text-emerald-100/80">
                        Ready to copy &amp; paste into WhatsApp
                      </div>
                    </div>
                    <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-white/20 text-white">
                      MAIN GROUP
                    </span>
                  </div>

                  <div className="p-3.5 max-h-[380px] overflow-y-auto">
                    <div className="bg-[#d9fdd3] rounded-xl p-3.5 shadow-2xs font-mono text-[11.5px] text-slate-900 whitespace-pre-wrap leading-relaxed select-all">
                      {buildMainGroupMessage()}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() =>
                      copyMessage(
                        buildMainGroupMessage(),
                        'main',
                        'Copied Main Group roster with @numbers!'
                      )
                    }
                    className="py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-xs cursor-pointer transition"
                  >
                    {copiedKey === 'main' ? (
                      <>
                        <Check className="w-4 h-4" /> Copied! Paste in Group
                      </>
                    ) : (
                      <>
                        <Copy className="w-4 h-4" /> Copy Main Group
                      </>
                    )}
                  </button>

                  <a
                    href="https://web.whatsapp.com"
                    target="_blank"
                    rel="noreferrer"
                    className="py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs flex items-center justify-center gap-1.5 transition"
                  >
                    Open WhatsApp Web <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </>
            )}

            {/* TAB 2: ECO TEAM CHAT */}
            {chatTab === 'eco' && (
              <>
                <div className="rounded-2xl overflow-hidden border border-slate-200 bg-[#efeae2]">
                  <div className="bg-[#075e54] text-white px-4 py-3 flex items-center justify-between">
                    <div>
                      <div className="font-bold text-xs">Selwyns Eco Team Chat 🌿</div>
                      <div className="text-[10.5px] text-emerald-100/80">
                        Separate chat for Eco members &amp; trucks
                      </div>
                    </div>
                    <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-white/20 text-white">
                      ECO CHAT
                    </span>
                  </div>

                  <div className="p-3.5 max-h-[380px] overflow-y-auto">
                    <div className="bg-[#d9fdd3] rounded-xl p-3.5 shadow-2xs font-mono text-[11.5px] text-slate-900 whitespace-pre-wrap leading-relaxed select-all">
                      {buildEcoChatMessage()}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() =>
                      copyMessage(
                        buildEcoChatMessage(),
                        'eco',
                        'Copied Eco Team roster! Paste into your Eco WhatsApp chat.'
                      )
                    }
                    className="py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-xs cursor-pointer transition"
                  >
                    {copiedKey === 'eco' ? (
                      <>
                        <Check className="w-4 h-4" /> Copied! Paste in Eco Chat
                      </>
                    ) : (
                      <>
                        <Copy className="w-4 h-4" /> Copy for Eco Chat
                      </>
                    )}
                  </button>

                  <a
                    href="https://web.whatsapp.com"
                    target="_blank"
                    rel="noreferrer"
                    className="py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs flex items-center justify-center gap-1.5 transition"
                  >
                    Open WhatsApp Web <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </>
            )}

            {/* TAB 3: STANDBY PRIVATE DMs */}
            {chatTab === 'standby' && (
              <div className="space-y-3">
                {standbyMembers.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-slate-300 p-6 text-center space-y-2">
                    <UserCheck className="w-7 h-7 text-blue-600 mx-auto" />
                    <div className="text-xs font-extrabold text-slate-800">
                      No Standby Crew Added Yet
                    </div>
                    <p className="text-[11px] text-slate-500">
                      Add one or more employees in the <strong>Standby Crew</strong> section on the left to generate their individual DM messages.
                    </p>
                  </div>
                ) : (
                  <>
                    {/* Editable Standby Message Note */}
                    <div>
                      <label className="block text-[10.5px] font-semibold uppercase tracking-[0.08em] text-slate-500 mb-1">
                        Standby Instruction Note
                      </label>
                      <input
                        type="text"
                        value={standbyDmNote}
                        onChange={(e) => setStandbyDmNote(e.target.value)}
                        className="w-full px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white focus:border-blue-600 text-xs text-slate-800 outline-none"
                      />
                    </div>

                    {/* WhatsApp DM Preview */}
                    <div className="rounded-2xl overflow-hidden border border-slate-200 bg-[#efeae2]">
                      <div className="bg-[#075e54] text-white px-4 py-3 flex items-center justify-between">
                        <div>
                          <div className="font-bold text-xs">
                            DM · {activeStandbyEmp?.name}
                          </div>
                          <div className="text-[10.5px] text-emerald-100/80">
                            {activeStandbyEmp?.phone || 'No mobile number saved'}
                          </div>
                        </div>
                        <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-white/20 text-white">
                          PRIVATE DM
                        </span>
                      </div>

                      <div className="p-3.5 max-h-[300px] overflow-y-auto">
                        <div className="bg-[#d9fdd3] rounded-xl p-3.5 shadow-2xs font-mono text-[11.5px] text-slate-900 whitespace-pre-wrap leading-relaxed select-all">
                          {activeStandbyDmText}
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() =>
                          copyMessage(
                            activeStandbyDmText,
                            `dm-${activeStandbyEmp?.id}`,
                            `Copied Standby DM for ${activeStandbyEmp?.name}!`
                          )
                        }
                        className="py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-xs cursor-pointer transition"
                      >
                        {copiedKey === `dm-${activeStandbyEmp?.id}` ? (
                          <>
                            <Check className="w-4 h-4" /> Copied DM!
                          </>
                        ) : (
                          <>
                            <Copy className="w-4 h-4" /> Copy DM
                          </>
                        )}
                      </button>

                      {standbyWaUrl ? (
                        <a
                          href={standbyWaUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="py-3 rounded-xl bg-navy-800 hover:bg-navy-700 shadow-sm shadow-navy-900/15 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition"
                        >
                          <Send className="w-3.5 h-3.5 text-sky-300" />
                          Open WhatsApp DM
                        </a>
                      ) : (
                        <button
                          type="button"
                          disabled
                          title="Add mobile number in Staff & Fleet to open direct WhatsApp chat"
                          className="py-3 rounded-xl bg-slate-100 text-slate-400 font-bold text-xs flex items-center justify-center gap-1.5 cursor-not-allowed"
                        >
                          No Mobile Number
                        </button>
                      )}
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
        </div>
      </div>
    </div>
  );
}
