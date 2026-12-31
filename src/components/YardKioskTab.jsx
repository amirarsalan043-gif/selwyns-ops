import { useState, useEffect } from 'react';
import {
  CreditCard,
  QrCode,
  Camera,
  CheckCircle2,
  Clock,
  MapPin,
  ShieldCheck,
} from 'lucide-react';
import { formatTime12 } from '../data/initialData';

export default function YardKioskTab({
  runs,
  setRuns,
  employees,
  trucks,
  addIssue,
  currentUser,
  showToast,
}) {
  const [mode, setMode] = useState('nfc');
  const [selectedRunId, setSelectedRunId] = useState(
    runs.find((r) => !r.signedOff)?.id || runs[0]?.id || ''
  );
  const [clock, setClock] = useState(() =>
    new Date().toLocaleTimeString([], { hour12: false })
  );
  const [qrSeconds, setQrSeconds] = useState(30);
  const [qrToken, setQrToken] = useState('SLW-4821-K9');

  const empById = Object.fromEntries(employees.map((e) => [e.id, e]));
  const truckById = Object.fromEntries(trucks.map((t) => [t.id, t]));
  const selectedRun = runs.find((r) => r.id === selectedRunId) || runs[0];

  const [formEndTime, setFormEndTime] = useState('14:45');
  const [formRedelStatus, setFormRedelStatus] = useState('ISSUE');
  const [formRedelText, setFormRedelText] = useState('1 X F BAR FRIDGE');
  const [formGearCheck, setFormGearCheck] = useState('ON BOARD');
  const [formDamage, setFormDamage] = useState('N');

  useEffect(() => {
    if (!selectedRun) return;
    setFormEndTime(selectedRun.endTrip || '14:45');
    setFormRedelStatus(selectedRun.redelStatus || 'CLEAN');
    setFormRedelText(
      selectedRun.redelStatus === 'CLEAN' ? '' : selectedRun.redelText
    );
    setFormGearCheck(selectedRun.gearCheck || 'ON BOARD');
    setFormDamage(selectedRun.damage || 'N');
  }, [selectedRunId]);

  useEffect(() => {
    const id = setInterval(() => {
      setClock(new Date().toLocaleTimeString([], { hour12: false }));
      setQrSeconds((s) => {
        if (s <= 1) {
          const rand = Math.floor(1000 + Math.random() * 9000);
          const ch = String.fromCharCode(65 + Math.floor(Math.random() * 26));
          setQrToken(`SLW-${rand}-${ch}${Math.floor(Math.random() * 9)}`);
          return 30;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, []);

  const handleAutoSignIn = (run) => {
    const nowHHMM = new Date().toTimeString().slice(0, 5);
    setRuns((prev) =>
      prev.map((r) =>
        r.id === run.id ? { ...r, signIn: nowHHMM, signInSource: 'AUTO' } : r
      )
    );
    const rego = truckById[run.truckId]?.rego || 'Truck';
    showToast(`Auto Sign-In logged for ${rego} at ${formatTime12(nowHHMM)}.`);
  };

  const handleRoadEndTrip = (run) => {
    const suburb = run.area.split('-').pop()?.trim() || 'Karana Downs';
    setRuns((prev) =>
      prev.map((r) =>
        r.id === run.id ? { ...r, roadEnd: '14:18', roadSuburb: suburb } : r
      )
    );
    showToast(`Last stop logged at 2:18 PM (${suburb}).`);
  };

  const handleCompleteSignOff = () => {
    if (!selectedRun) return;
    const rego = truckById[selectedRun.truckId]?.rego || 'Truck';
    const drv = empById[selectedRun.driverId]?.name || 'Driver';
    const off = empById[selectedRun.offsiderId]?.name || 'Offsider';
    const finalRedelText =
      formRedelStatus === 'CLEAN'
        ? 'CLEAN SHEET'
        : formRedelText.trim().toUpperCase() || '1 X RETURN ITEM';

    setRuns((prev) =>
      prev.map((r) =>
        r.id === selectedRun.id
          ? {
              ...r,
              endTrip: formEndTime,
              endTripSource: 'AUTO',
              redelStatus: formRedelStatus,
              redelText: finalRedelText,
              gearCheck: formGearCheck,
              damage: formDamage,
              signedOff: true,
            }
          : r
      )
    );

    if (formGearCheck !== 'ON BOARD') {
      addIssue({
        truckRego: rego,
        category: 'Missing Equipment',
        summary: `${formGearCheck} flagged at Yard Sign-Off (${drv} / ${off})`,
        handledBy: currentUser.name,
        handlerRole: currentUser.role,
        status: 'Open',
        notes: 'Logged automatically from Yard Kiosk checklist.',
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
        notes: 'Photo verification pending review.',
      });
    }

    showToast(
      `${drv} & ${off} (${rego}) signed off at ${formatTime12(formEndTime)} — EOD updated.`
    );
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left: Yard Tablet Kiosk Simulator — Selwyns Dark Blue */}
      <div className="lg:col-span-7 bg-[#081A38] rounded-3xl p-4 shadow-xl text-white">
        <div className="bg-slate-50 text-slate-900 rounded-2xl overflow-hidden">
          <div className="bg-[#0D254F] text-white px-5 py-4 flex items-center justify-between">
            <div>
              <div className="font-extrabold text-sm tracking-wide">
                SELWYNS YARD KIOSK — KEY DESK
              </div>
              <div className="text-[11px] text-blue-200/80">
                Tap NFC card or scan rotating QR at key drop
              </div>
            </div>
            <div className="text-right">
              <div className="text-xl font-black text-sky-300 tabular-nums">
                {clock}
              </div>
              <div className="text-[10px] text-blue-200/70">Sat 26 Dec 2026</div>
            </div>
          </div>

          <div className="p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex gap-2">
                <button
                  onClick={() => setMode('nfc')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                    mode === 'nfc'
                      ? 'bg-[#0D254F] text-white'
                      : 'bg-white border border-slate-200 text-slate-700'
                  }`}
                >
                  <CreditCard className="w-3.5 h-3.5" /> NFC Card Tap
                </button>
                <button
                  onClick={() => setMode('qr')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                    mode === 'qr'
                      ? 'bg-[#0D254F] text-white'
                      : 'bg-white border border-slate-200 text-slate-700'
                  }`}
                >
                  <QrCode className="w-3.5 h-3.5" /> Rotating QR
                </button>
              </div>
              <span className="inline-flex items-center gap-1 text-[11px] font-bold bg-emerald-50 border border-emerald-200 text-emerald-800 px-2.5 py-1 rounded-full">
                <Camera className="w-3.5 h-3.5" /> Verification Photo ON
              </span>
            </div>

            {mode === 'qr' && (
              <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="font-bold text-sm text-slate-900">
                    Dynamic Anti-Screenshot Yard QR
                  </div>
                  <p className="text-xs text-slate-500 max-w-sm">
                    Token refreshes every 30 seconds so screenshots cannot be reused outside the yard.
                  </p>
                  <div className="font-mono text-xs font-bold text-blue-900 pt-1">
                    TOKEN: {qrToken}
                  </div>
                  <div className="text-xs font-bold text-red-600 tabular-nums">
                    Expires in {qrSeconds}s
                  </div>
                </div>
                <div className="w-28 h-28 bg-[#0D254F] rounded-xl p-2.5 grid grid-cols-5 gap-1 shrink-0">
                  {Array.from({ length: 25 }).map((_, idx) => (
                    <div
                      key={idx}
                      className={
                        (idx + qrSeconds) % 2 === 0 || idx === 0 || idx === 4 || idx === 20
                          ? 'bg-white rounded-[2px]'
                          : 'bg-[#0D254F]'
                      }
                    />
                  ))}
                </div>
              </div>
            )}

            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                Select a Crew to Simulate Yard Tap:
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                {runs.map((r) => {
                  const rego = truckById[r.truckId]?.rego || 'TBD';
                  const drv = empById[r.driverId]?.name || 'TBD';
                  const off = empById[r.offsiderId]?.name || 'TBD';
                  const isSel = selectedRun?.id === r.id;
                  return (
                    <button
                      key={r.id}
                      onClick={() => setSelectedRunId(r.id)}
                      className={`text-left p-3 rounded-xl border-2 transition cursor-pointer ${
                        isSel
                          ? 'border-blue-600 bg-blue-50'
                          : !r.signedOff
                          ? 'border-red-300 bg-red-50/70 hover:border-red-400'
                          : 'border-slate-200 bg-white hover:border-blue-300'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1 mb-1">
                        <span className="font-black text-sm text-slate-900">{rego}</span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            r.signedOff
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-red-100 text-red-800'
                          }`}
                        >
                          {r.signedOff ? 'Done' : 'Pending'}
                        </span>
                      </div>
                      <div className="font-bold text-xs text-slate-800 truncate">
                        {drv} + {off}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-1 tabular-nums">
                        In: {formatTime12(r.signIn)} · Out:{' '}
                        {r.signedOff ? formatTime12(r.endTrip) : 'PENDING'}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Right: Sign-Off Form */}
      <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/80 overflow-hidden flex flex-col">
        {selectedRun ? (
          <>
            <div className="p-4 border-b border-slate-100 flex items-center justify-between gap-2">
              <div>
                <h2 className="font-bold text-slate-900 text-base">
                  {truckById[selectedRun.truckId]?.rego || 'Truck'} —{' '}
                  {empById[selectedRun.driverId]?.name || 'TBD'} &amp;{' '}
                  {empById[selectedRun.offsiderId]?.name || 'TBD'}
                </h2>
                <p className="text-xs text-slate-500">{selectedRun.area}</p>
              </div>
              <span
                className={`text-xs font-bold px-2.5 py-1 rounded-full ${
                  selectedRun.signedOff
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-red-100 text-red-800'
                }`}
              >
                {selectedRun.signedOff ? 'Signed Off' : 'Awaiting Key Drop'}
              </span>
            </div>

            <div className="p-4 space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  onClick={() => handleAutoSignIn(selectedRun)}
                  className="p-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-blue-50 hover:border-blue-200 text-left cursor-pointer transition"
                >
                  <div className="font-bold text-slate-800 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-blue-700" />
                    Tap Morning Sign-In
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    Current: {formatTime12(selectedRun.signIn)}
                  </div>
                </button>
                <button
                  onClick={() => handleRoadEndTrip(selectedRun)}
                  className="p-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-blue-50 hover:border-blue-200 text-left cursor-pointer transition"
                >
                  <div className="font-bold text-slate-800 flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-blue-700" />
                    Log Last Stop Time
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    {selectedRun.roadEnd
                      ? `${formatTime12(selectedRun.roadEnd)} (${selectedRun.roadSuburb})`
                      : 'Not logged yet'}
                  </div>
                </button>
              </div>

              <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 text-blue-950 flex items-center gap-2 font-medium">
                <ShieldCheck className="w-4 h-4 shrink-0 text-blue-700" />
                NFC Card verified + verification photo captured. Complete Yard Sign-Off:
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    1. Yard Sign-Off Time
                  </label>
                  <input
                    type="time"
                    value={formEndTime}
                    onChange={(e) => setFormEndTime(e.target.value)}
                    className="border border-slate-200 rounded-xl px-3 py-1.5 font-extrabold text-sm tabular-nums bg-slate-50 focus:bg-white focus:border-blue-600 outline-none"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    2. Returns / Redeliveries
                  </label>
                  <select
                    value={formRedelStatus}
                    onChange={(e) => setFormRedelStatus(e.target.value)}
                    className="w-full border border-slate-200 rounded-xl px-3 py-2 font-semibold bg-slate-50 focus:bg-white outline-none"
                  >
                    <option value="CLEAN">✅ CLEAN SHEET (No returns)</option>
                    <option value="ISSUE">🔴 Returns / Failed / Swapover</option>
                  </select>
                  {formRedelStatus === 'ISSUE' && (
                    <input
                      type="text"
                      value={formRedelText}
                      onChange={(e) => setFormRedelText(e.target.value)}
                      placeholder="e.g. 1 X F BAR FRIDGE"
                      className="w-full mt-2 border border-slate-200 rounded-xl px-3 py-2 font-semibold outline-none focus:border-blue-600"
                    />
                  )}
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
                  className="w-full py-3 rounded-xl bg-[#0D254F] hover:bg-[#13356E] text-white font-bold text-xs flex items-center justify-center gap-2 cursor-pointer transition"
                >
                  <CheckCircle2 className="w-4 h-4 text-sky-300" />
                  Complete Sign-Off &amp; Update EOD Report
                </button>
              </div>
            </div>
          </>
        ) : (
          <div className="p-6 text-sm text-slate-500">No runs rostered yet.</div>
        )}
      </div>
    </div>
  );
}
