import { useState } from 'react';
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
} from 'lucide-react';
import {
  WAVE_TIMES,
  isWorkableAvailability,
  formatWhatsAppMention,
} from '../data/initialData';

export default function RosterTab({
  dateLabel,
  runs,
  setRuns,
  employees,
  trucks,
  standby,
  onGoToStaff,
  showToast,
}) {
  const [mentionFormat, setMentionFormat] = useState('intl'); // 'intl' (@614...) | 'local' (@04...)
  const [copied, setCopied] = useState(false);

  const empById = Object.fromEntries(employees.map((e) => [e.id, e]));
  const truckById = Object.fromEntries(trucks.map((t) => [t.id, t]));

  const usedTruckIds = new Set(runs.map((r) => r.truckId).filter(Boolean));
  const usedPersonIds = new Set(
    runs.flatMap((r) => [r.driverId, r.offsiderId]).filter(Boolean)
  );

  const availableTrucksPool = trucks.filter((t) => t.status === 'Available');
  const unassignedTrucksCount = availableTrucksPool.filter(
    (t) => !usedTruckIds.has(t.id)
  ).length;

  const workableStaffPool = employees.filter(
    (e) => e.active && isWorkableAvailability(e.todayAvailability)
  );
  const unassignedStaffCount = workableStaffPool.filter(
    (e) => !usedPersonIds.has(e.id)
  ).length;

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
    setRuns((prev) => [
      ...prev,
      {
        id: `run-${Date.now()}`,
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
        signInSource: '',
        depart: '',
        roadEnd: '',
        roadSuburb: '',
        endTrip: '',
        endTripSource: '',
        returns: [],
        redelStatus: 'CLEAN',
        redelText: 'CLEAN SHEET',
        gearCheck: 'ON BOARD',
        damage: 'N',
        signedOff: false,
        lastEditedBy: '',
      },
    ]);
    showToast(`Added run with Truck ${nextTruck.rego}.`);
  };

  const removeRun = (runId) => {
    const run = runs.find((r) => r.id === runId);
    const rego = truckById[run?.truckId]?.rego || 'Run';
    setRuns((prev) => prev.filter((r) => r.id !== runId));
    showToast(`Removed ${rego} — truck and crew returned to available list.`);
  };

  const buildGroupMessage = () => {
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

  const handleCopyGroupMessage = async () => {
    const text = buildGroupMessage();
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      showToast('Copied roster with @numbers! Paste straight into WhatsApp Group.');
      setTimeout(() => setCopied(false), 2600);
    } catch {
      showToast('Could not auto-copy — select the preview text and press Cmd/Ctrl+C.');
    }
  };

  const assignedCrewCount = runs.reduce(
    (cnt, r) => cnt + (r.driverId ? 1 : 0) + (r.offsiderId ? 1 : 0),
    0
  );

  return (
    <div className="space-y-6">
      {/* Stat Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Active Runs
            </span>
            <span className="w-8 h-8 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center">
              <Truck className="w-4 h-4" />
            </span>
          </div>
          <div className="text-2xl font-black text-slate-900 mt-2 tabular-nums">
            {runs.length}
          </div>
          <div className="text-xs text-slate-500 mt-0.5">{assignedCrewCount} crew assigned</div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Trucks Free
            </span>
            <span className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <Lock className="w-4 h-4" />
            </span>
          </div>
          <div className="text-2xl font-black text-emerald-600 mt-2 tabular-nums">
            {unassignedTrucksCount}
          </div>
          <div className="text-xs text-slate-500 mt-0.5">of {availableTrucksPool.length} available</div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Staff Free
            </span>
            <span className="w-8 h-8 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center">
              <Users className="w-4 h-4" />
            </span>
          </div>
          <div className="text-2xl font-black text-blue-700 mt-2 tabular-nums">
            {unassignedStaffCount}
          </div>
          <div className="text-xs text-slate-500 mt-0.5">Sick / Leave / RDO hidden</div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              WhatsApp Mode
            </span>
            <span className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <MessageSquare className="w-4 h-4" />
            </span>
          </div>
          <div className="text-2xl font-black text-slate-900 mt-2">$0 / mo</div>
          <div className="text-xs text-slate-500 mt-0.5">Copy-paste with @numbers</div>
        </div>
      </div>

      {/* Main Split */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* LEFT: RUN CARDS */}
        <div className="xl:col-span-7 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-extrabold text-slate-900">
                Truck &amp; Crew Allocations ({runs.length})
              </h2>
              <p className="text-xs text-slate-500">
                Once a truck, driver, or offsider is selected, they disappear from other dropdowns.
              </p>
            </div>
            <button
              onClick={addNewRun}
              className="px-3.5 py-2 rounded-xl bg-[#0D254F] hover:bg-[#13356E] text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-xs cursor-pointer transition"
            >
              <Plus className="w-4 h-4 text-sky-300" /> Add Truck Run
            </button>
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
                All sample data has been cleared. Add your Selwyns trucks and employees (with their mobile numbers) in <strong>Staff, Fleet &amp; Admins</strong>, then come back here to build your daily roster.
              </p>
              <button
                onClick={onGoToStaff}
                className="px-4 py-2.5 rounded-xl bg-[#0D254F] hover:bg-[#13356E] text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
              >
                Go to Staff &amp; Fleet <ArrowRight className="w-4 h-4 text-sky-300" />
              </button>
            </div>
          ) : runs.length === 0 ? (
            <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-700 mx-auto flex items-center justify-center">
                <Plus className="w-6 h-6" />
              </div>
              <h3 className="font-extrabold text-slate-900 text-base">
                No Runs Rostered for {dateLabel}
              </h3>
              <p className="text-xs text-slate-500">
                Click <strong>Add Truck Run</strong> to assign your first truck, driver, and offsider.
              </p>
              <button
                onClick={addNewRun}
                className="px-4 py-2.5 rounded-xl bg-[#0D254F] hover:bg-[#13356E] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4 text-sky-300" /> Add First Truck Run
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {runs.map((r, idx) => {
                const truckOpts = getTruckOptionsForRun(r.truckId);
                const driverOpts = getStaffOptionsForSlot(r.driverId);
                const offsiderOpts = getStaffOptionsForSlot(r.offsiderId);

                return (
                  <div
                    key={r.id}
                    className="bg-white rounded-2xl border border-slate-200/80 p-4 hover:border-blue-300/80 transition"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2.5 pb-3 mb-3 border-b border-slate-100">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="w-6 h-6 rounded-lg bg-slate-100 text-slate-500 font-bold text-xs flex items-center justify-center">
                          {idx + 1}
                        </span>

                        <div className="inline-flex items-center gap-1.5 bg-blue-50 border border-blue-200 rounded-lg px-2.5 py-1">
                          <Clock className="w-3.5 h-3.5 text-blue-700" />
                          <select
                            value={r.wave}
                            onChange={(e) => updateRun(r.id, 'wave', e.target.value)}
                            className="bg-transparent text-xs font-bold text-blue-950 outline-none cursor-pointer"
                          >
                            {WAVE_TIMES.map((w) => (
                              <option key={w} value={w}>{w}</option>
                            ))}
                          </select>
                        </div>

                        <div className="inline-flex items-center gap-1.5 bg-[#0D254F] text-white rounded-lg px-2.5 py-1">
                          <Truck className="w-3.5 h-3.5 text-sky-300" />
                          <select
                            value={r.truckId}
                            onChange={(e) => updateRun(r.id, 'truckId', e.target.value)}
                            className="bg-transparent text-xs font-extrabold text-white outline-none cursor-pointer"
                          >
                            <option value="" className="text-slate-900">Select Truck</option>
                            {truckOpts.map((t) => (
                              <option key={t.id} value={t.id} className="text-slate-900">
                                {t.rego} · {t.type}{t.status !== 'Available' ? ` (${t.status})` : ''}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div className="flex items-center gap-2.5">
                        <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={r.adhoc}
                            onChange={(e) => updateRun(r.id, 'adhoc', e.target.checked)}
                            className="accent-blue-700 rounded"
                          />
                          Adhoc
                        </label>
                        <button
                          onClick={() => removeRun(r.id)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer transition"
                          title="Remove run"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-12 gap-3 text-xs">
                      <div className="md:col-span-4 space-y-1.5">
                        <label className="block text-[10.5px] font-bold uppercase tracking-wider text-slate-400">
                          Driver
                        </label>
                        <select
                          value={r.driverId}
                          onChange={(e) => updateRun(r.id, 'driverId', e.target.value)}
                          className="w-full px-2.5 py-2 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white font-bold text-slate-900 outline-none focus:border-blue-600"
                        >
                          <option value="">-- Choose Driver --</option>
                          {driverOpts.map((e) => (
                            <option key={e.id} value={e.id}>
                              {e.name} {e.phone ? `(${e.phone})` : ''}
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          value={r.loginOverride}
                          onChange={(e) =>
                            updateRun(r.id, 'loginOverride', e.target.value.toUpperCase())
                          }
                          placeholder="FarEye cover login (optional)"
                          className="w-full px-2.5 py-1 rounded-lg border border-slate-200/80 bg-white text-[11px] text-slate-600 outline-none focus:border-blue-600"
                        />
                      </div>

                      <div className="md:col-span-4 space-y-1.5">
                        <label className="block text-[10.5px] font-bold uppercase tracking-wider text-slate-400">
                          Offsider
                        </label>
                        <select
                          value={r.offsiderId}
                          onChange={(e) => updateRun(r.id, 'offsiderId', e.target.value)}
                          className="w-full px-2.5 py-2 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white font-bold text-slate-900 outline-none focus:border-blue-600"
                        >
                          <option value="">-- Choose Offsider --</option>
                          {offsiderOpts.map((e) => (
                            <option key={e.id} value={e.id}>
                              {e.name} {e.phone ? `(${e.phone})` : ''}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="md:col-span-4 space-y-1.5">
                        <label className="block text-[10.5px] font-bold uppercase tracking-wider text-slate-400">
                          Area &amp; Stops
                        </label>
                        <div className="relative">
                          <MapPin className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                          <input
                            type="text"
                            value={r.area}
                            placeholder="Suburbs / Area"
                            onChange={(e) =>
                              updateRun(r.id, 'area', e.target.value.toUpperCase())
                            }
                            className={`w-full pl-8 pr-2.5 py-2 rounded-xl border font-bold outline-none focus:border-blue-600 ${
                              r.adhoc
                                ? 'bg-blue-50 border-blue-300 text-blue-950'
                                : 'bg-slate-50/70 border-slate-200 focus:bg-white text-slate-900'
                            }`}
                          />
                        </div>
                        {!r.adhoc && (
                          <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                            <input
                              type="number"
                              value={r.volPct}
                              onChange={(e) =>
                                updateRun(r.id, 'volPct', Number(e.target.value))
                              }
                              className="w-14 px-2 py-1 rounded-lg border border-slate-200 text-center font-bold text-slate-800"
                            />
                            <span>% ·</span>
                            <input
                              type="number"
                              value={r.stops}
                              onChange={(e) =>
                                updateRun(r.id, 'stops', Number(e.target.value))
                              }
                              className="w-14 px-2 py-1 rounded-lg border border-slate-200 text-center font-bold text-slate-800"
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

        {/* RIGHT: MAIN GROUP CHAT COPY-PASTE PREVIEW WITH @NUMBERS */}
        <div className="xl:col-span-5 xl:sticky xl:top-24 bg-white rounded-2xl border border-slate-200/80 overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between gap-2">
            <div>
              <h3 className="font-extrabold text-slate-900 text-sm flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-emerald-600" />
                Main Group Chat (Copy &amp; Paste)
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Auto-tags each employee with their mobile <strong>@number</strong> — zero WhatsApp API cost.
              </p>
            </div>
          </div>

          <div className="p-4 space-y-3.5">
            {/* @number format switcher */}
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-slate-500">@Tag Format:</span>
              <div className="inline-flex bg-slate-100 p-0.5 rounded-lg font-bold">
                <button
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

            {/* WhatsApp Group Preview Box */}
            <div className="rounded-2xl overflow-hidden border border-slate-200 bg-[#efeae2]">
              <div className="bg-[#075e54] text-white px-4 py-3 flex items-center justify-between">
                <div>
                  <div className="font-bold text-xs">Selwyns Main Drivers Group 🚛</div>
                  <div className="text-[10.5px] text-emerald-100/80">
                    Ready to copy &amp; paste into WhatsApp
                  </div>
                </div>
                <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-white/20 text-white">
                  GROUP CHAT
                </span>
              </div>

              <div className="p-3.5 max-h-[380px] overflow-y-auto">
                <div className="bg-[#d9fdd3] rounded-xl p-3.5 shadow-2xs font-mono text-[11.5px] text-slate-900 whitespace-pre-wrap leading-relaxed select-all">
                  {buildGroupMessage()}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                onClick={handleCopyGroupMessage}
                className="py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-xs cursor-pointer transition"
              >
                {copied ? (
                  <>
                    <Check className="w-4 h-4" /> Copied! Paste in Group
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" /> Copy for WhatsApp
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
          </div>
        </div>
      </div>
    </div>
  );
}
