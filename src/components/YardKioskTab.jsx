import { useState, useEffect } from 'react';
import {
  CheckCircle2,
  Clock,
  MapPin,
  ShieldCheck,
  UserCheck,
  Truck,
  Undo2,
  Search,
} from 'lucide-react';
import { formatTime12, formatReturnsList, getInitials } from '../data/initialData';
import { patchRunCheckin, patchRunDepart, patchRunSignoff } from '../lib/db';
import ReturnsBuilder from './ReturnsBuilder';

export default function YardKioskTab({
  dateLabel,
  runs,
  setRuns,
  onAtomicRunUpdated,
  employees,
  trucks,
  addIssue,
  currentUser,
  showToast,
}) {
  const [selectedRunId, setSelectedRunId] = useState(
    runs.find((r) => !r.signedOff)?.id || runs[0]?.id || ''
  );
  const [clock, setClock] = useState(() =>
    new Date().toLocaleTimeString([], { hour12: false })
  );
  const [rollSearch, setRollSearch] = useState('');
  const [activeHereKey, setActiveHereKey] = useState(null);
  const [customHereTime, setCustomHereTime] = useState('');

  const empById = Object.fromEntries(employees.map((e) => [e.id, e]));
  const truckById = Object.fromEntries(trucks.map((t) => [t.id, t]));
  const selectedRun = runs.find((r) => r.id === selectedRunId) || runs[0];

  const [formEndTime, setFormEndTime] = useState('');
  const [formReturns, setFormReturns] = useState([]);
  const [formGearCheck, setFormGearCheck] = useState('ON BOARD');
  const [formDamage, setFormDamage] = useState('N');

  useEffect(() => {
    if (!selectedRun) return;
    const nowHHMM = new Date().toTimeString().slice(0, 5);
    setFormEndTime(selectedRun.endTrip || nowHHMM);
    setFormReturns(Array.isArray(selectedRun.returns) ? selectedRun.returns : []);
    setFormGearCheck(selectedRun.gearCheck || 'ON BOARD');
    setFormDamage(selectedRun.damage || 'N');
  }, [selectedRunId, runs.length]);

  useEffect(() => {
    const id = setInterval(() => {
      setClock(new Date().toLocaleTimeString([], { hour12: false }));
    }, 1000);
    return () => clearInterval(id);
  }, []);

  // Build individual roll-call entries: EVERY rostered Driver & Offsider separately!
  const rollCallPeople = runs.flatMap((r) => {
    const trk = truckById[r.truckId];
    const items = [];
    if (r.driverId && empById[r.driverId]) {
      items.push({
        key: `${r.id}-driver`,
        runId: r.id,
        slot: 'driver',
        roleLabel: 'Driver',
        emp: empById[r.driverId],
        truckRego: trk?.rego || 'TBD',
        wave: r.wave,
        signedInTime: r.driverSignIn || '',
        signedInBy: r.driverSignedInBy || '',
      });
    }
    if (r.offsiderId && empById[r.offsiderId]) {
      items.push({
        key: `${r.id}-offsider`,
        runId: r.id,
        slot: 'offsider',
        roleLabel: 'Offsider',
        emp: empById[r.offsiderId],
        truckRego: trk?.rego || 'TBD',
        wave: r.wave,
        signedInTime: r.offsiderSignIn || '',
        signedInBy: r.offsiderSignedInBy || '',
      });
    }
    return items;
  });

  const hereCount = rollCallPeople.filter((p) => Boolean(p.signedInTime)).length;
  const filteredRollCall = rollCallPeople.filter((p) => {
    const q = rollSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      p.emp.name.toLowerCase().includes(q) ||
      p.truckRego.toLowerCase().includes(q) ||
      p.roleLabel.toLowerCase().includes(q)
    );
  });
  const driverRoll = filteredRollCall.filter((p) => p.slot === 'driver');
  const offsiderRoll = filteredRollCall.filter((p) => p.slot === 'offsider');
  const driversHere = rollCallPeople.filter((p) => p.slot === 'driver' && p.signedInTime).length;
  const driversTotal = rollCallPeople.filter((p) => p.slot === 'driver').length;
  const offsidersHere = rollCallPeople.filter((p) => p.slot === 'offsider' && p.signedInTime).length;
  const offsidersTotal = rollCallPeople.filter((p) => p.slot === 'offsider').length;

  const openHerePrompt = (entry, e) => {
    if (e) e.stopPropagation();
    const nowHHMM = new Date().toTimeString().slice(0, 5);
    setActiveHereKey(entry.key);
    setCustomHereTime(nowHHMM);
  };

  const handleMarkHere = async (entry, chosenTime) => {
    const timeToSave = chosenTime || new Date().toTimeString().slice(0, 5);
    setActiveHereKey(null);
    const res = await patchRunCheckin(entry.runId, {
      slot: entry.slot,
      time: timeToSave,
      undo: false,
    });

    if (res.apiHandled) {
      if (!res.ok) {
        showToast(res.error || 'Could not save sign-in. Try clicking Sync.');
        return;
      }
      if (res.run) onAtomicRunUpdated(res.run);
      if (res.alreadyUpdated) {
        const t = entry.slot === 'driver' ? res.run?.driverSignIn : res.run?.offsiderSignIn;
        showToast(
          `${entry.emp.name} was already marked Here by ${res.updatedBy} at ${formatTime12(t)}.`
        );
      } else {
        showToast(
          `${entry.emp.name} (${entry.roleLabel}) marked Here at ${formatTime12(timeToSave)}.`
        );
      }
      return;
    }

    // Local dev mode fallback
    setRuns((prev) =>
      prev.map((r) => {
        if (r.id !== entry.runId) return r;
        if (entry.slot === 'driver') {
          return {
            ...r,
            driverSignIn: timeToSave,
            driverSignedInBy: currentUser.name,
            signIn: timeToSave,
            signInSource: 'AUTO',
          };
        }
        return {
          ...r,
          offsiderSignIn: timeToSave,
          offsiderSignedInBy: currentUser.name,
          signIn: r.driverSignIn || r.signIn || timeToSave,
          signInSource: 'AUTO',
        };
      })
    );
    showToast(`${entry.emp.name} (${entry.roleLabel}) marked Here at ${formatTime12(timeToSave)}.`);
  };

  const handleUndoHere = async (entry, e) => {
    e.stopPropagation();
    const res = await patchRunCheckin(entry.runId, {
      slot: entry.slot,
      time: '',
      undo: true,
    });
    if (res.apiHandled) {
      if (res.ok && res.run) onAtomicRunUpdated(res.run);
      showToast(`Cleared sign-in time for ${entry.emp.name}.`);
      return;
    }

    setRuns((prev) =>
      prev.map((r) => {
        if (r.id !== entry.runId) return r;
        if (entry.slot === 'driver') {
          return {
            ...r,
            driverSignIn: '',
            driverSignedInBy: '',
            signIn: r.offsiderSignIn || '',
          };
        }
        return { ...r, offsiderSignIn: '', offsiderSignedInBy: '' };
      })
    );
    showToast(`Cleared sign-in time for ${entry.emp.name}.`);
  };

  const handleDepartStamp = async (run) => {
    const nowHHMM = new Date().toTimeString().slice(0, 5);
    const rego = truckById[run.truckId]?.rego || 'Truck';
    const res = await patchRunDepart(run.id, { time: nowHHMM });
    if (res.apiHandled && res.ok && res.run) {
      onAtomicRunUpdated(res.run);
      showToast(`Depart depot logged for ${rego} at ${formatTime12(nowHHMM)}.`);
      return;
    }
    setRuns((prev) =>
      prev.map((r) => (r.id === run.id ? { ...r, depart: nowHHMM } : r))
    );
    showToast(`Depart depot logged for ${rego} at ${formatTime12(nowHHMM)}.`);
  };

  const handleCompleteSignOff = async () => {
    if (!selectedRun) return;
    const rego = truckById[selectedRun.truckId]?.rego || 'Truck';
    const drv = empById[selectedRun.driverId]?.name || 'Driver';
    const off = empById[selectedRun.offsiderId]?.name || 'Offsider';

    const hasReturns = formReturns.length > 0;
    const finalRedelText = formatReturnsList(formReturns);

    const payload = {
      endTrip: formEndTime,
      returns: formReturns,
      redelStatus: hasReturns ? 'ISSUE' : 'CLEAN',
      redelText: finalRedelText,
      gearCheck: formGearCheck,
      damage: formDamage,
      force: Boolean(selectedRun.signedOff),
    };

    const res = await patchRunSignoff(selectedRun.id, payload);
    if (res.apiHandled) {
      if (!res.ok) {
        showToast(res.error || 'Could not save sign-off. Try clicking Sync.');
        return;
      }
      if (res.run) onAtomicRunUpdated(res.run);
      if (res.alreadyUpdated) {
        showToast(
          `Truck ${rego} (${selectedRun.id}) was already signed off by ${res.updatedBy} at ${formatTime12(res.run?.endTrip)}! Screen updated.`
        );
        return;
      }
    } else {
      setRuns((prev) =>
        prev.map((r) =>
          r.id === selectedRun.id
            ? {
                ...r,
                endTrip: formEndTime,
                endTripSource: 'AUTO',
                signedOffBy: currentUser.name,
                returns: formReturns,
                redelStatus: hasReturns ? 'ISSUE' : 'CLEAN',
                redelText: finalRedelText,
                gearCheck: formGearCheck,
                damage: formDamage,
                signedOff: true,
              }
            : r
        )
      );
    }

    if (formGearCheck !== 'ON BOARD') {
      addIssue({
        truckRego: rego,
        category: 'Missing Equipment',
        summary: `${formGearCheck} flagged at Yard Sign-Off (${drv} / ${off})`,
        handledBy: currentUser.name,
        handlerRole: currentUser.role,
        status: 'Open',
        notes: 'Logged automatically from Yard Sign-Off.',
      });
    }
    if (formDamage === 'Y') {
      addIssue({
        truckRego: rego,
        category: 'Damage Reported',
        summary: `Damage reported on ${rego} at Yard Sign-Off (${drv} / ${off})`,
        handledBy: currentUser.name,
        handlerRole: currentUser.role,
        status: 'Open',
        notes: 'Inspection required.',
      });
    }

    showToast(
      `Truck ${rego} (${drv} & ${off}) signed off at ${formatTime12(formEndTime)} — EOD updated.`
    );
  };

  return (
    <div className="space-y-6">
      {/* SECTION 1: MORNING SIGN-IN — INDIVIDUAL ROLL CALL (DRIVER & OFFSIDER SEPARATELY) */}
      <div className="bg-white rounded-2xl border border-slate-200/70 shadow-card overflow-hidden">
        <div className="bg-gradient-to-r from-navy-900 via-navy-800 to-navy-700 text-white px-5 py-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="font-bold text-sm tracking-tight flex items-center gap-2">
              <span className="w-7 h-7 rounded-lg bg-white/10 ring-1 ring-white/15 flex items-center justify-center">
                <UserCheck className="w-4 h-4 text-sky-300" />
              </span>
              Morning Sign-In — Click Name to Mark &ldquo;Here&rdquo;
            </div>
            <div className="text-[11.5px] text-blue-100/70 mt-1">
              Drivers &amp; Offsiders sign in individually — clicking their name records the exact arrival time automatically.
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-xs font-semibold px-3 py-1.5 rounded-xl bg-white/10 ring-1 ring-white/15 text-sky-200 tabular-nums">
              {hereCount} / {rollCallPeople.length} Here
            </span>
            <div className="text-right bg-white/[0.07] ring-1 ring-white/10 rounded-xl px-3.5 py-1.5">
              <div className="text-base font-bold text-sky-300 tabular-nums leading-none">
                {clock}
              </div>
              <div className="text-[10px] text-blue-200/70 mt-1">{dateLabel}</div>
            </div>
          </div>
        </div>

        <div className="p-4 sm:p-5 space-y-3.5">
          {rollCallPeople.length > 0 && (
            <div className="relative max-w-xs">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={rollSearch}
                onChange={(e) => setRollSearch(e.target.value)}
                placeholder="Search name or truck rego..."
                className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-xs outline-none focus:border-blue-600"
              />
            </div>
          )}

          {rollCallPeople.length === 0 ? (
            <div className="border border-dashed border-slate-300 rounded-xl p-8 text-center text-xs text-slate-500">
              No drivers or offsiders rostered yet for {dateLabel}. Assign crews on the <strong>Roster</strong> tab first.
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {/* DRIVERS COLUMN */}
              <div className="bg-slate-50/70 border border-slate-200/70 rounded-2xl p-4 space-y-2.5">
                <div className="flex items-center justify-between px-1 pb-1">
                  <span className="text-[11.5px] font-bold uppercase tracking-[0.08em] text-navy-800">
                    Drivers
                  </span>
                  <span className="text-[11px] font-semibold text-blue-800 bg-blue-50 ring-1 ring-inset ring-blue-200 px-2.5 py-0.5 rounded-full tabular-nums">
                    {driversHere} / {driversTotal} Here
                  </span>
                </div>
                {driverRoll.length === 0 ? (
                  <div className="text-xs text-slate-400 text-center py-4">No matching drivers</div>
                ) : (
                  <div className="space-y-2">
                    {driverRoll.map((p) => {
                      const isHere = Boolean(p.signedInTime);
                      const isPromptOpen = activeHereKey === p.key;
                      return (
                        <div
                          key={p.key}
                          onClick={() => !isHere && !isPromptOpen && openHerePrompt(p)}
                          className={`rounded-xl border p-3 transition space-y-2.5 ${
                            isHere
                              ? 'border-emerald-200 bg-emerald-50/70 ring-1 ring-emerald-200/60'
                              : isPromptOpen
                              ? 'border-blue-500 bg-blue-50/40 ring-2 ring-blue-500/15'
                              : 'border-slate-200/80 bg-white shadow-card hover:border-blue-400 hover:shadow-card-hover cursor-pointer'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-3">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div
                                className={`w-8 h-8 rounded-full font-black text-xs flex items-center justify-center shrink-0 ${
                                  isHere ? 'bg-emerald-600 text-white' : 'bg-[#0D254F] text-sky-300'
                                }`}
                              >
                                {getInitials(p.emp.name)}
                              </div>
                              <div className="min-w-0">
                                <div className="font-extrabold text-xs text-slate-900 truncate">
                                  {p.emp.name}
                                </div>
                                <div className="text-[10.5px] font-bold text-slate-500">
                                  Truck {p.truckRego} · {p.wave} · <span className="font-mono text-[9.5px] text-slate-400">{p.runId}</span>
                                </div>
                                {isHere && p.signedInBy && (
                                  <div className="text-[10px] font-semibold text-emerald-700">
                                    Marked by {p.signedInBy}
                                  </div>
                                )}
                              </div>
                            </div>

                            <div className="shrink-0 text-right">
                              {isHere ? (
                                <div className="flex items-center gap-2">
                                  <span className="inline-flex items-center gap-1 text-[11px] font-black text-emerald-800 bg-emerald-100 px-2.5 py-1 rounded-full tabular-nums">
                                    <CheckCircle2 className="w-3 h-3" /> {formatTime12(p.signedInTime)}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={(e) => handleUndoHere(p, e)}
                                    className="text-[10px] font-semibold text-slate-500 hover:text-red-600 inline-flex items-center gap-0.5 cursor-pointer"
                                  >
                                    <Undo2 className="w-3 h-3" />
                                  </button>
                                </div>
                              ) : !isPromptOpen ? (
                                <button
                                  type="button"
                                  onClick={(e) => openHerePrompt(p, e)}
                                  className="px-3.5 py-1.5 rounded-xl bg-navy-800 hover:bg-navy-700 shadow-sm shadow-navy-900/15 text-white text-xs font-bold cursor-pointer"
                                >
                                  Here ✓
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setActiveHereKey(null);
                                  }}
                                  className="text-[11px] font-bold text-slate-500 hover:text-slate-800 cursor-pointer"
                                >
                                  Cancel
                                </button>
                              )}
                            </div>
                          </div>

                          {isPromptOpen && !isHere && (
                            <div
                              onClick={(e) => e.stopPropagation()}
                              className="pt-2.5 border-t border-blue-200/80 flex flex-wrap items-center gap-2 text-xs animate-pop-in"
                            >
                              <button
                                type="button"
                                onClick={() => handleMarkHere(p)}
                                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Clock className="w-3.5 h-3.5" /> Now ({formatTime12(new Date().toTimeString().slice(0, 5))})
                              </button>
                              <span className="text-[11px] font-semibold text-slate-400">or</span>
                              <input
                                type="time"
                                value={customHereTime}
                                onChange={(e) => setCustomHereTime(e.target.value)}
                                className="border border-slate-300 rounded-lg px-2 py-1 text-xs font-bold bg-white tabular-nums"
                              />
                              <button
                                type="button"
                                onClick={() => handleMarkHere(p, customHereTime)}
                                className="px-3 py-1.5 rounded-lg bg-navy-800 hover:bg-navy-700 shadow-sm shadow-navy-900/15 text-white font-bold cursor-pointer"
                              >
                                Save Time
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* OFFSIDERS COLUMN */}
              <div className="bg-slate-50/70 border border-slate-200/70 rounded-2xl p-4 space-y-2.5">
                <div className="flex items-center justify-between px-1 pb-1">
                  <span className="text-[11.5px] font-bold uppercase tracking-[0.08em] text-slate-700">
                    Offsiders
                  </span>
                  <span className="text-[11px] font-semibold text-slate-700 bg-white ring-1 ring-inset ring-slate-200 px-2.5 py-0.5 rounded-full tabular-nums">
                    {offsidersHere} / {offsidersTotal} Here
                  </span>
                </div>
                {offsiderRoll.length === 0 ? (
                  <div className="text-xs text-slate-400 text-center py-4">No matching offsiders</div>
                ) : (
                  <div className="space-y-2">
                    {offsiderRoll.map((p) => {
                      const isHere = Boolean(p.signedInTime);
                      const isPromptOpen = activeHereKey === p.key;
                      return (
                        <div
                          key={p.key}
                          onClick={() => !isHere && !isPromptOpen && openHerePrompt(p)}
                          className={`rounded-xl border p-3 transition space-y-2.5 ${
                            isHere
                              ? 'border-emerald-200 bg-emerald-50/70 ring-1 ring-emerald-200/60'
                              : isPromptOpen
                              ? 'border-blue-500 bg-blue-50/40 ring-2 ring-blue-500/15'
                              : 'border-slate-200/80 bg-white shadow-card hover:border-blue-400 hover:shadow-card-hover cursor-pointer'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-3">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div
                                className={`w-8 h-8 rounded-full font-black text-xs flex items-center justify-center shrink-0 ${
                                  isHere ? 'bg-emerald-600 text-white' : 'bg-slate-700 text-white'
                                }`}
                              >
                                {getInitials(p.emp.name)}
                              </div>
                              <div className="min-w-0">
                                <div className="font-extrabold text-xs text-slate-900 truncate">
                                  {p.emp.name}
                                </div>
                                <div className="text-[10.5px] font-bold text-slate-500">
                                  Truck {p.truckRego} · {p.wave} · <span className="font-mono text-[9.5px] text-slate-400">{p.runId}</span>
                                </div>
                                {isHere && p.signedInBy && (
                                  <div className="text-[10px] font-semibold text-emerald-700">
                                    Marked by {p.signedInBy}
                                  </div>
                                )}
                              </div>
                            </div>

                            <div className="shrink-0 text-right">
                              {isHere ? (
                                <div className="flex items-center gap-2">
                                  <span className="inline-flex items-center gap-1 text-[11px] font-black text-emerald-800 bg-emerald-100 px-2.5 py-1 rounded-full tabular-nums">
                                    <CheckCircle2 className="w-3 h-3" /> {formatTime12(p.signedInTime)}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={(e) => handleUndoHere(p, e)}
                                    className="text-[10px] font-semibold text-slate-500 hover:text-red-600 inline-flex items-center gap-0.5 cursor-pointer"
                                  >
                                    <Undo2 className="w-3 h-3" />
                                  </button>
                                </div>
                              ) : !isPromptOpen ? (
                                <button
                                  type="button"
                                  onClick={(e) => openHerePrompt(p, e)}
                                  className="px-3.5 py-1.5 rounded-xl bg-navy-800 hover:bg-navy-700 shadow-sm shadow-navy-900/15 text-white text-xs font-bold cursor-pointer"
                                >
                                  Here ✓
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setActiveHereKey(null);
                                  }}
                                  className="text-[11px] font-bold text-slate-500 hover:text-slate-800 cursor-pointer"
                                >
                                  Cancel
                                </button>
                              )}
                            </div>
                          </div>

                          {isPromptOpen && !isHere && (
                            <div
                              onClick={(e) => e.stopPropagation()}
                              className="pt-2.5 border-t border-blue-200/80 flex flex-wrap items-center gap-2 text-xs animate-pop-in"
                            >
                              <button
                                type="button"
                                onClick={() => handleMarkHere(p)}
                                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Clock className="w-3.5 h-3.5" /> Now ({formatTime12(new Date().toTimeString().slice(0, 5))})
                              </button>
                              <span className="text-[11px] font-semibold text-slate-400">or</span>
                              <input
                                type="time"
                                value={customHereTime}
                                onChange={(e) => setCustomHereTime(e.target.value)}
                                className="border border-slate-300 rounded-lg px-2 py-1 text-xs font-bold bg-white tabular-nums"
                              />
                              <button
                                type="button"
                                onClick={() => handleMarkHere(p, customHereTime)}
                                className="px-3 py-1.5 rounded-lg bg-navy-800 hover:bg-navy-700 shadow-sm shadow-navy-900/15 text-white font-bold cursor-pointer"
                              >
                                Save Time
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* SECTION 2: END-OF-DAY SIGN-OFF — TOGETHER PER TRUCK */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Select Truck for EOD Sign-Off */}
        <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200/70 shadow-card overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h2 className="font-extrabold text-slate-900 text-sm flex items-center gap-2">
                <Truck className="w-4 h-4 text-blue-700" />
                End-of-Day Truck Sign-Off (Together per Truck)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Pick a truck when it returns to the yard to log End Trip, Returns, Gear &amp; Damage.
              </p>
            </div>
          </div>

          <div className="p-4">
            {runs.length === 0 ? (
              <div className="border border-dashed border-slate-300 rounded-xl p-8 text-center text-xs text-slate-500">
                No trucks rostered yet for {dateLabel}.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {runs.map((r) => {
                  const rego = truckById[r.truckId]?.rego || 'TBD';
                  const drv = empById[r.driverId]?.name || 'TBD';
                  const off = empById[r.offsiderId]?.name || 'TBD';
                  const isSel = selectedRun?.id === r.id;
                  return (
                    <button
                      key={r.id}
                      onClick={() => setSelectedRunId(r.id)}
                      className={`text-left p-3.5 rounded-xl border transition cursor-pointer ${
                        isSel
                          ? 'border-blue-500 bg-blue-50/60 ring-2 ring-blue-500/15 shadow-card'
                          : !r.signedOff
                          ? 'border-red-200/80 bg-red-50/35 hover:border-red-300 hover:shadow-card'
                          : 'border-slate-200/80 bg-white hover:border-blue-300 hover:shadow-card'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1 mb-1">
                        <div>
                          <span className="font-black text-sm text-slate-900">{rego}</span>
                          <span className="ml-1.5 font-mono text-[9.5px] font-bold text-slate-400">
                            {r.id}
                          </span>
                        </div>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            r.signedOff
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-red-100 text-red-800'
                          }`}
                        >
                          {r.signedOff ? 'Signed Off' : 'Pending'}
                        </span>
                      </div>
                      <div className="font-bold text-xs text-slate-800 truncate">
                        {drv} + {off}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-1 tabular-nums">
                        D: {formatTime12(r.driverSignIn)} · O: {formatTime12(r.offsiderSignIn)}
                      </div>
                      <div className="text-[11px] font-bold text-slate-700 mt-0.5 tabular-nums">
                        End Trip: {r.signedOff ? formatTime12(r.endTrip) : 'PENDING'}
                        {r.signedOff && r.signedOffBy ? (
                          <span className="font-semibold text-emerald-700"> · by {r.signedOffBy}</span>
                        ) : null}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right: Truck Sign-Off & Multiple Returns Form */}
        <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200/70 shadow-card overflow-hidden flex flex-col">
          {selectedRun ? (
            <>
              <div className="p-4 border-b border-slate-100 bg-slate-50/60 flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-bold text-slate-900 text-base">
                    {truckById[selectedRun.truckId]?.rego || 'Truck'} —{' '}
                    {empById[selectedRun.driverId]?.name || 'TBD'} &amp;{' '}
                    {empById[selectedRun.offsiderId]?.name || 'TBD'}
                  </h2>
                  <p className="text-xs text-slate-500">{selectedRun.area || 'No area set'}</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleDepartStamp(selectedRun)}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-blue-50 text-xs font-bold text-slate-700 inline-flex items-center gap-1 cursor-pointer"
                >
                  <MapPin className="w-3.5 h-3.5 text-blue-700" />
                  Depart: {formatTime12(selectedRun.depart)}
                </button>
              </div>

              <div className="p-4 space-y-4 text-xs">
                <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 text-blue-950 flex items-center gap-2 font-medium">
                  <ShieldCheck className="w-4 h-4 shrink-0 text-blue-700" />
                  Sign off the truck once both crew members finish — updates EOD automatically.
                </div>

                <div className="space-y-3.5">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      1. End Trip / Truck Sign-Off Time
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="time"
                        value={formEndTime}
                        onChange={(e) => setFormEndTime(e.target.value)}
                        className="border border-slate-200 rounded-xl px-3 py-1.5 font-extrabold text-sm tabular-nums bg-slate-50 focus:bg-white focus:border-blue-600 outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setFormEndTime(new Date().toTimeString().slice(0, 5))}
                        className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Clock className="w-3.5 h-3.5" /> Now
                      </button>
                    </div>
                  </div>

                  {/* Multiple Returns Builder */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="font-bold text-slate-700">
                        2. Returns / Redeliveries ({formReturns.length === 0 ? 'CLEAN SHEET' : `${formReturns.length} items`})
                      </label>
                      {formReturns.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setFormReturns([])}
                          className="text-[11px] font-bold text-emerald-700 hover:underline cursor-pointer"
                        >
                          Reset to Clean Sheet
                        </button>
                      )}
                    </div>
                    <ReturnsBuilder items={formReturns} onChange={setFormReturns} />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        3. Fuel, TB &amp; Drill
                      </label>
                      <select
                        value={formGearCheck}
                        onChange={(e) => setFormGearCheck(e.target.value)}
                        className="w-full border border-slate-200 rounded-xl px-2.5 py-2 font-semibold bg-slate-50 outline-none"
                      >
                        <option value="ON BOARD">✅ ON BOARD</option>
                        <option value="NO TOOL BAG">🔴 NO TOOL BAG</option>
                        <option value="NO DRILL">🔴 NO DRILL</option>
                        <option value="NO FUEL CARD">🔴 NO FUEL CARD</option>
                      </select>
                    </div>

                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        4. Damage (Y/N)
                      </label>
                      <select
                        value={formDamage}
                        onChange={(e) => setFormDamage(e.target.value)}
                        className="w-full border border-slate-200 rounded-xl px-2.5 py-2 font-semibold bg-slate-50 outline-none"
                      >
                        <option value="N">✅ N — None</option>
                        <option value="Y">🔴 Y — Damage</option>
                      </select>
                    </div>
                  </div>

                  <button
                    onClick={handleCompleteSignOff}
                    className="w-full py-3 rounded-xl bg-navy-800 hover:bg-navy-700 shadow-sm shadow-navy-900/15 text-white font-bold text-xs flex items-center justify-center gap-2 cursor-pointer transition"
                  >
                    <CheckCircle2 className="w-4 h-4 text-sky-300" />
                    Complete Truck Sign-Off &amp; Update EOD Report
                  </button>
                </div>
              </div>
            </>
          ) : (
            <div className="p-8 text-center text-xs text-slate-500">
              Add runs in the <strong>Roster</strong> tab to manage End-of-Day Sign-Off here.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
