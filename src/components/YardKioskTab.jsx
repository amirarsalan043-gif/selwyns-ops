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
import { formatTime12, formatReturnsList } from '../data/initialData';
import ReturnsBuilder from './ReturnsBuilder';

export default function YardKioskTab({
  dateLabel,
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
  const [qrToken, setQrToken] = useState('SLW-1024-A1');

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

  const handleDepartStamp = (run) => {
    const nowHHMM = new Date().toTimeString().slice(0, 5);
    setRuns((prev) =>
      prev.map((r) => (r.id === run.id ? { ...r, depart: nowHHMM } : r))
    );
    const rego = truckById[run.truckId]?.rego || 'Truck';
    showToast(`Depart depot logged for ${rego} at ${formatTime12(nowHHMM)}.`);
  };

  const handleCompleteSignOff = () => {
    if (!selectedRun) return;
    const rego = truckById[selectedRun.truckId]?.rego || 'Truck';
    const drv = empById[selectedRun.driverId]?.name || 'Driver';
    const off = empById[selectedRun.offsiderId]?.name || 'Offsider';

    const hasReturns = formReturns.length > 0;
    const finalRedelText = formatReturnsList(formReturns);

    setRuns((prev) =>
      prev.map((r) =>
        r.id === selectedRun.id
          ? {
              ...r,
              endTrip: formEndTime,
              endTripSource: 'AUTO',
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

    if (formGearCheck !== 'ON BOARD') {
      addIssue({
        truckRego: rego,
        category: 'Missing Equipment',
        summary: `${formGearCheck} flagged at Yard Sign-Off (${drv} / ${off})`,
        handledBy: currentUser.name,
        handlerRole: currentUser.role,
        status: 'Open',
        notes: 'Logged automatically from Yard Kiosk.',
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
      `${drv} & ${off} (${rego}) signed off at ${formatTime12(formEndTime)} — EOD updated.`
    );
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left: Yard Kiosk */}
      <div className="lg:col-span-7 bg-[#081A38] rounded-3xl p-4 shadow-xl text-white">
        <div className="bg-slate-50 text-slate-900 rounded-2xl overflow-hidden">
          <div className="bg-[#0D254F] text-white px-5 py-4 flex items-center justify-between">
            <div>
              <div className="font-extrabold text-sm tracking-wide">
                SELWYNS YARD KIOSK — KEY DESK
              </div>
              <div className="text-[11px] text-blue-200/80">
                NFC Card Tap or Rotating Yard QR for start &amp; finish times
              </div>
            </div>
            <div className="text-right">
              <div className="text-xl font-black text-sky-300 tabular-nums">
                {clock}
              </div>
              <div className="text-[10px] text-blue-200/70">{dateLabel}</div>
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
                Select Today&apos;s Rostered Crew:
              </div>
              {runs.length === 0 ? (
                <div className="bg-white border border-dashed border-slate-300 rounded-xl p-8 text-center text-xs text-slate-500">
                  No runs rostered yet for {dateLabel}. Add runs on the <strong>Roster</strong> tab first.
                </div>
              ) : (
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
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Right: Sign-Off & Multiple Returns Form */}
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
                <p className="text-xs text-slate-500">{selectedRun.area || 'No area set'}</p>
              </div>
              <span
                className={`text-xs font-bold px-2.5 py-1 rounded-full ${
                  selectedRun.signedOff
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-red-100 text-red-800'
                }`}
              >
                {selectedRun.signedOff ? 'Signed Off' : 'Pending'}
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
                    Stamp Sign-In Now
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    Current: {formatTime12(selectedRun.signIn)}
                  </div>
                </button>
                <button
                  onClick={() => handleDepartStamp(selectedRun)}
                  className="p-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-blue-50 hover:border-blue-200 text-left cursor-pointer transition"
                >
                  <div className="font-bold text-slate-800 flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-blue-700" />
                    Stamp Depart Now
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    Current: {formatTime12(selectedRun.depart)}
                  </div>
                </button>
              </div>

              <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 text-blue-950 flex items-center gap-2 font-medium">
                <ShieldCheck className="w-4 h-4 shrink-0 text-blue-700" />
                Complete End-of-Day Sign-Off (add multiple returns if needed):
              </div>

              <div className="space-y-3.5">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    1. End Trip / Sign-Off Time
                  </label>
                  <input
                    type="time"
                    value={formEndTime}
                    onChange={(e) => setFormEndTime(e.target.value)}
                    className="border border-slate-200 rounded-xl px-3 py-1.5 font-extrabold text-sm tabular-nums bg-slate-50 focus:bg-white focus:border-blue-600 outline-none"
                  />
                </div>

                {/* MULTIPLE RETURNS BUILDER (Appliances + Sizes) */}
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
                  className="w-full py-3 rounded-xl bg-[#0D254F] hover:bg-[#13356E] text-white font-bold text-xs flex items-center justify-center gap-2 cursor-pointer transition"
                >
                  <CheckCircle2 className="w-4 h-4 text-sky-300" />
                  Complete Sign-Off &amp; Update EOD Report
                </button>
              </div>
            </div>
          </>
        ) : (
          <div className="p-8 text-center text-xs text-slate-500">
            Add runs in the <strong>Roster</strong> tab to manage Yard Sign-In &amp; Sign-Off here.
          </div>
        )}
      </div>
    </div>
  );
}
