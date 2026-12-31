import { useState } from 'react';
import {
  Truck,
  Plus,
  Trash2,
  Send,
  Users,
  MessageSquare,
  CheckCircle2,
  Lock,
  Clock,
  MapPin,
} from 'lucide-react';
import { WAVE_TIMES, isWorkableAvailability } from '../data/initialData';

export default function RosterTab({
  dateLabel,
  runs,
  setRuns,
  employees,
  trucks,
  standby,
  waPublishedAt,
  onPublishWhatsApp,
  showToast,
}) {
  const [waPreviewTab, setWaPreviewTab] = useState('group');
  const [selectedDmEmpId, setSelectedDmEmpId] = useState('');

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
      showToast('No available trucks left. Free one or complete a workshop service.');
      return;
    }
    setRuns((prev) => [
      ...prev,
      {
        id: `run-${Date.now()}`,
        wave: '6:30AM',
        truckId: nextTruck.id,
        driverId: '',
        offsiderId: '',
        loginOverride: '',
        area: 'NEW AREA',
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
        redelStatus: 'CLEAN',
        redelText: 'CLEAN SHEET',
        gearCheck: 'ON BOARD',
        damage: 'N',
        signedOff: false,
        lastEditedBy: '',
      },
    ]);
    showToast(`Added Truck ${nextTruck.rego}.`);
  };

  const removeRun = (runId) => {
    const run = runs.find((r) => r.id === runId);
    const rego = truckById[run?.truckId]?.rego || 'Run';
    setRuns((prev) => prev.filter((r) => r.id !== runId));
    showToast(`Removed ${rego} — truck and crew released.`);
  };

  const dmRecipients = runs.flatMap((r) => {
    const trk = truckById[r.truckId];
    const drv = empById[r.driverId];
    const off = empById[r.offsiderId];
    const list = [];
    if (drv) list.push({ emp: drv, roleInRun: 'Driver', partner: off?.name || 'TBD', run: r, truck: trk });
    if (off) list.push({ emp: off, roleInRun: 'Offsider', partner: drv?.name || 'TBD', run: r, truck: trk });
    return list;
  });

  const activeDmTarget =
    dmRecipients.find((d) => d.emp.id === selectedDmEmpId) || dmRecipients[0];

  const buildGroupMessage = () => {
    const lines = [
      `🚛 *SELWYNS DAILY ROSTER*`,
      `📅 *${dateLabel.toUpperCase()}*`,
      `━━━━━━━━━━━━━━━━━━━━`,
    ];
    runs.forEach((r) => {
      const trk = truckById[r.truckId];
      const drv = empById[r.driverId];
      const off = empById[r.offsiderId];
      const loginTag = r.loginOverride ? ` _(Login: ${r.loginOverride})_` : '';
      const stopTag = r.adhoc ? 'ADHOC' : `${r.volPct}% · ${r.stops} stops`;
      lines.push(`⏰ *${r.wave}* | Truck *${trk?.rego || 'TBD'}* (${trk?.type || '10T'})`);
      lines.push(`👷 ${drv?.name || 'TBD'}${loginTag} + ${off?.name || 'TBD'}`);
      lines.push(`📍 ${r.area} (${stopTag})`);
      lines.push('');
    });
    lines.push(`✅ *IN (Standby):* ${standby.in.join(', ') || 'None'}`);
    lines.push(`❌ *OUT:* ${standby.out.join(', ') || 'None'}`);
    lines.push(`━━━━━━━━━━━━━━━━━━━━`);
    lines.push(`💳 Please tap NFC / sign in at the key desk on arrival & return.`);
    return lines.join('\n');
  };

  const buildPrivateDm = (target) => {
    if (!target) return 'Assign a driver or offsider to preview private DMs.';
    const { emp, roleInRun, partner, run, truck } = target;
    return [
      `Hi ${emp.name} 👋`,
      ``,
      `Here is your *Selwyns Shift* for *${dateLabel}*:`,
      ``,
      `⏰ *Wave Start:* ${run.wave}`,
      `🚛 *Truck:* ${truck?.rego || 'TBD'} (${truck?.type || '10T'})`,
      `👷 *Role:* ${roleInRun} with ${partner}`,
      run.loginOverride && roleInRun === 'Driver'
        ? `🔑 *FarEye Login:* ${run.loginOverride}`
        : null,
      `📍 *Area:* ${run.area} (${run.adhoc ? 'ADHOC' : `${run.volPct}% · ${run.stops} stops`})`,
      ``,
      `Please reply *OK* to confirm.`,
    ]
      .filter((l) => l !== null)
      .join('\n');
  };

  return (
    <div className="space-y-6">
      {/* Clean Stat Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Active Fleet
            </span>
            <span className="w-8 h-8 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center">
              <Truck className="w-4 h-4" />
            </span>
          </div>
          <div className="text-2xl font-black text-slate-900 mt-2 tabular-nums">
            {runs.length} <span className="text-xs font-semibold text-slate-400">trucks</span>
          </div>
          <div className="text-xs text-slate-500 mt-0.5">{dmRecipients.length} crew assigned</div>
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
          <div className="text-xs text-slate-500 mt-0.5">Booked &amp; workshop hidden</div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Staff Ready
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
              WhatsApp Status
            </span>
            <span className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <MessageSquare className="w-4 h-4" />
            </span>
          </div>
          <div className="text-2xl font-black text-slate-900 mt-2">
            {waPublishedAt ? 'Sent' : 'Draft'}
          </div>
          <div className="text-xs text-slate-500 mt-0.5">
            {waPublishedAt ? `Published at ${waPublishedAt}` : `Group + ${dmRecipients.length} DMs`}
          </div>
        </div>
      </div>

      {/* Main Two-Column Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* LEFT: RUN CARDS */}
        <div className="xl:col-span-7 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-extrabold text-slate-900">
                Truck &amp; Crew Allocations ({runs.length})
              </h2>
              <p className="text-xs text-slate-500">
                Selected trucks and staff disappear from other dropdowns automatically.
              </p>
            </div>
            <button
              onClick={addNewRun}
              className="px-3.5 py-2 rounded-xl bg-[#0D254F] hover:bg-[#13356E] text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-xs cursor-pointer transition"
            >
              <Plus className="w-4 h-4 text-sky-300" /> Add Truck Run
            </button>
          </div>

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
                            {e.name} ({e.role}){!isWorkableAvailability(e.todayAvailability) ? ` · ${e.todayAvailability}` : ''}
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
                            {e.name} ({e.role}){!isWorkableAvailability(e.todayAvailability) ? ` · ${e.todayAvailability}` : ''}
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
        </div>

        {/* RIGHT: STICKY WHATSAPP BROADCAST */}
        <div className="xl:col-span-5 xl:sticky xl:top-24 bg-white rounded-2xl border border-slate-200/80 overflow-hidden">
          <div className="p-4 border-b border-slate-100">
            <h3 className="font-extrabold text-slate-900 text-sm flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-emerald-600" />
              WhatsApp Broadcast Preview
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Drivers receive this roster directly in Main Group Chat &amp; Private DMs.
            </p>
          </div>

          <div className="p-4 space-y-3.5">
            <div className="grid grid-cols-2 bg-slate-100 p-1 rounded-xl text-xs font-bold">
              <button
                onClick={() => setWaPreviewTab('group')}
                className={`py-2 rounded-lg transition cursor-pointer ${
                  waPreviewTab === 'group'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Main Group Chat
              </button>
              <button
                onClick={() => setWaPreviewTab('dm')}
                className={`py-2 rounded-lg transition cursor-pointer ${
                  waPreviewTab === 'dm'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Private DMs ({dmRecipients.length})
              </button>
            </div>

            {waPreviewTab === 'dm' && (
              <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                {dmRecipients.map((d) => (
                  <button
                    key={d.emp.id}
                    onClick={() => setSelectedDmEmpId(d.emp.id)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition cursor-pointer ${
                      activeDmTarget?.emp.id === d.emp.id
                        ? 'bg-[#0D254F] text-white border-[#0D254F]'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {d.emp.name}
                  </button>
                ))}
              </div>
            )}

            <div className="rounded-2xl overflow-hidden border border-slate-200 bg-[#efeae2]">
              <div className="bg-[#075e54] text-white px-4 py-3 flex items-center justify-between">
                <div>
                  <div className="font-bold text-xs">
                    {waPreviewTab === 'group'
                      ? 'Selwyns Main Drivers Group 🚛'
                      : `${activeDmTarget?.emp.name || 'Employee'} · ${activeDmTarget?.emp.phone || ''}`}
                  </div>
                  <div className="text-[10.5px] text-emerald-100/80">
                    {waPreviewTab === 'group' ? 'Main Group Chat' : 'Private 1-on-1 DM'}
                  </div>
                </div>
                <span
                  className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                    waPublishedAt
                      ? 'bg-emerald-400 text-emerald-950'
                      : 'bg-white/20 text-white'
                  }`}
                >
                  {waPublishedAt ? '✓✓ SENT' : 'READY'}
                </span>
              </div>

              <div className="p-3.5 max-h-[360px] overflow-y-auto">
                <div className="bg-[#d9fdd3] rounded-xl p-3.5 shadow-2xs font-mono text-[11.5px] text-slate-900 whitespace-pre-wrap leading-relaxed">
                  {waPreviewTab === 'group'
                    ? buildGroupMessage()
                    : buildPrivateDm(activeDmTarget)}
                  <div className="text-right text-[10px] text-slate-500 font-sans mt-2">
                    {waPublishedAt ? `Delivered ${waPublishedAt} ✓✓` : 'Ready to send'}
                  </div>
                </div>
              </div>
            </div>

            <button
              onClick={() => onPublishWhatsApp(dmRecipients.length)}
              className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-sm cursor-pointer transition"
            >
              {waPublishedAt ? (
                <>
                  <CheckCircle2 className="w-4 h-4" /> Re-Publish Roster (Group + {dmRecipients.length} DMs)
                </>
              ) : (
                <>
                  <Send className="w-4 h-4" /> Publish to Group Chat + {dmRecipients.length} Private DMs
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
