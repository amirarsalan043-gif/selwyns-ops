import { useState } from 'react';
import {
  Wrench,
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Plus,
  Truck,
  DollarSign,
  ShieldAlert,
} from 'lucide-react';
import { getTodayIso } from '../data/initialData';

export default function TruckServiceTab({
  trucks,
  setTrucks,
  serviceBookings,
  setServiceBookings,
  currentUser,
  showToast,
}) {
  const [showForm, setShowForm] = useState(false);
  const [truckId, setTruckId] = useState(trucks[0]?.id || '');
  const [date, setDate] = useState(getTodayIso());
  const [mechanic, setMechanic] = useState('');
  const [jobType, setJobType] = useState('');
  const [estCostAud, setEstCostAud] = useState('');
  const [notes, setNotes] = useState('');
  const [sendNow, setSendNow] = useState(false);

  const inWorkshopTrucks = trucks.filter((t) => t.status === 'In Workshop');
  const dueSoonTrucks = trucks.filter(
    (t) => t.nextServiceKm > 0 && t.nextServiceKm - t.odometerKm <= 1500
  );
  const scheduledBookings = serviceBookings.filter(
    (b) => b.status === 'Scheduled' || b.status === 'In Workshop'
  );
  const activeCostSum = scheduledBookings.reduce(
    (s, b) => s + (Number(b.estCostAud) || 0),
    0
  );

  const handleBookService = (e) => {
    e.preventDefault();
    const trk = trucks.find((t) => t.id === (truckId || trucks[0]?.id));
    if (!trk) {
      showToast('Add a truck in Staff & Fleet first.');
      return;
    }

    const newBooking = {
      id: `srv-${Date.now()}`,
      truckId: trk.id,
      truckRego: trk.rego,
      date,
      mechanic: mechanic.trim() || 'Workshop',
      jobType: jobType.trim() || 'General Service',
      estCostAud: Number(estCostAud) || 0,
      status: sendNow ? 'In Workshop' : 'Scheduled',
      bookedBy: currentUser.name,
      notes: notes.trim() || '',
    };
    setServiceBookings((prev) => [newBooking, ...prev]);

    if (sendNow) {
      setTrucks((prev) =>
        prev.map((t) => (t.id === trk.id ? { ...t, status: 'In Workshop' } : t))
      );
      showToast(`${trk.rego} moved to Workshop & hidden from Roster.`);
    } else {
      showToast(`Mechanic booked for ${trk.rego} on ${date}.`);
    }

    setMechanic('');
    setJobType('');
    setEstCostAud('');
    setNotes('');
    setSendNow(false);
    setShowForm(false);
  };

  const updateBookingStatus = (booking, newStatus) => {
    setServiceBookings((prev) =>
      prev.map((b) => (b.id === booking.id ? { ...b, status: newStatus } : b))
    );

    if (newStatus === 'In Workshop') {
      setTrucks((prev) =>
        prev.map((t) =>
          t.id === booking.truckId ? { ...t, status: 'In Workshop' } : t
        )
      );
      showToast(`${booking.truckRego} is now In Workshop — removed from Roster.`);
    } else if (newStatus === 'Completed') {
      setTrucks((prev) =>
        prev.map((t) =>
          t.id === booking.truckId
            ? { ...t, status: 'Available', nextServiceKm: (t.odometerKm || 0) + 10000 }
            : t
        )
      );
      showToast(
        `${booking.truckRego} service completed — returned to Available fleet.`
      );
    }
  };

  const updateTruckField = (id, field, value) => {
    setTrucks((prev) =>
      prev.map((t) => (t.id === id ? { ...t, [field]: value } : t))
    );
  };

  return (
    <div className="space-y-6">
      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200/70 shadow-card p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500">
              In Workshop
            </span>
            <span className="w-9 h-9 rounded-xl bg-red-50 text-red-600 ring-1 ring-inset ring-red-100 flex items-center justify-center">
              <Wrench className="w-4 h-4" />
            </span>
          </div>
          <div className="text-[28px] leading-none font-bold tracking-tight text-red-600 mt-3 tabular-nums">
            {inWorkshopTrucks.length}
          </div>
          <div className="text-xs text-slate-500 mt-0.5">
            {inWorkshopTrucks.map((t) => t.rego).join(', ') || 'None'}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/70 shadow-card p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500">
              Service Due Soon
            </span>
            <span className="w-9 h-9 rounded-xl bg-blue-50 text-blue-700 ring-1 ring-inset ring-blue-100 flex items-center justify-center">
              <AlertTriangle className="w-4 h-4" />
            </span>
          </div>
          <div className="text-[28px] leading-none font-bold tracking-tight text-blue-800 mt-3 tabular-nums">
            {dueSoonTrucks.length}
          </div>
          <div className="text-xs text-slate-500 mt-0.5">Within 1,500 km</div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/70 shadow-card p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500">
              Active Bookings
            </span>
            <span className="w-9 h-9 rounded-xl bg-blue-50 text-blue-700 ring-1 ring-inset ring-blue-100 flex items-center justify-center">
              <Calendar className="w-4 h-4" />
            </span>
          </div>
          <div className="text-[28px] leading-none font-bold tracking-tight text-slate-900 mt-3 tabular-nums">
            {scheduledBookings.length}
          </div>
          <div className="text-xs text-slate-500 mt-0.5">Scheduled &amp; in progress</div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/70 shadow-card p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500">
              Est. Open Maintenance
            </span>
            <span className="w-9 h-9 rounded-xl bg-slate-100 text-slate-700 ring-1 ring-inset ring-slate-200/80 flex items-center justify-center">
              <DollarSign className="w-4 h-4" />
            </span>
          </div>
          <div className="text-[28px] leading-none font-bold tracking-tight text-slate-900 mt-3 tabular-nums">
            A${activeCostSum.toLocaleString()}
          </div>
          <div className="text-xs text-slate-500 mt-0.5">Upcoming jobs</div>
        </div>
      </div>

      {/* Mechanic Schedule */}
      <div className="bg-white rounded-2xl border border-slate-200/70 shadow-card overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-extrabold text-slate-900 text-base flex items-center gap-2">
              <Wrench className="w-4 h-4 text-blue-700" />
              Mechanic Bookings &amp; Workshop Schedule
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Workshop trucks are automatically hidden from Roster until marked Completed.
            </p>
          </div>
          <button
            onClick={() => setShowForm((v) => !v)}
            disabled={trucks.length === 0}
            className="px-3.5 py-2 rounded-xl bg-navy-800 hover:bg-navy-700 shadow-sm shadow-navy-900/15 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Plus className="w-4 h-4 text-sky-300" /> Book Mechanic
          </button>
        </div>

        {showForm && (
          <form
            onSubmit={handleBookService}
            className="p-5 bg-blue-50/40 border-b border-blue-100 grid grid-cols-1 md:grid-cols-12 gap-3 text-xs"
          >
            <div className="md:col-span-2">
              <label className="block font-bold text-slate-700 mb-1">Truck</label>
              <select
                value={truckId || trucks[0]?.id || ''}
                onChange={(e) => setTruckId(e.target.value)}
                className="w-full border border-slate-200 rounded-xl px-2.5 py-2 bg-white font-black"
              >
                {trucks.map((t) => (
                  <option key={t.id} value={t.id}>{t.rego} ({t.type})</option>
                ))}
              </select>
            </div>
            <div className="md:col-span-2">
              <label className="block font-bold text-slate-700 mb-1">Date</label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full border border-slate-200 rounded-xl px-2.5 py-2 bg-white font-semibold"
              />
            </div>
            <div className="md:col-span-3">
              <label className="block font-bold text-slate-700 mb-1">Mechanic / Workshop</label>
              <input
                type="text"
                required
                value={mechanic}
                onChange={(e) => setMechanic(e.target.value)}
                placeholder="Workshop name"
                className="w-full border border-slate-200 rounded-xl px-2.5 py-2 bg-white"
              />
            </div>
            <div className="md:col-span-3">
              <label className="block font-bold text-slate-700 mb-1">Job Description</label>
              <input
                type="text"
                required
                value={jobType}
                onChange={(e) => setJobType(e.target.value)}
                placeholder="e.g. 10,000km Service / Brakes"
                className="w-full border border-slate-200 rounded-xl px-2.5 py-2 bg-white"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block font-bold text-slate-700 mb-1">Est. Cost (AUD)</label>
              <input
                type="number"
                value={estCostAud}
                onChange={(e) => setEstCostAud(e.target.value)}
                placeholder="0"
                className="w-full border border-slate-200 rounded-xl px-2.5 py-2 bg-white font-bold"
              />
            </div>
            <div className="md:col-span-7">
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Drop-off notes, parts needed..."
                className="w-full border border-slate-200 rounded-xl px-3 py-2 bg-white"
              />
            </div>
            <div className="md:col-span-3 flex items-center">
              <label className="inline-flex items-center gap-2 font-bold text-red-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={sendNow}
                  onChange={(e) => setSendNow(e.target.checked)}
                  className="accent-red-600"
                />
                Put In Workshop Now
              </label>
            </div>
            <div className="md:col-span-2">
              <button
                type="submit"
                className="w-full py-2 rounded-xl bg-navy-800 hover:bg-navy-700 shadow-sm shadow-navy-900/15 text-white font-bold cursor-pointer"
              >
                Save Booking
              </button>
            </div>
          </form>
        )}

        {serviceBookings.length === 0 ? (
          <div className="p-6 text-xs text-slate-500">
            No mechanic bookings yet. {trucks.length === 0 ? 'Add trucks in Staff & Fleet first.' : 'Click Book Mechanic above to schedule a service.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200/70 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-slate-500">
                  <th className="py-3 px-4">Truck</th>
                  <th className="py-3 px-3">Date</th>
                  <th className="py-3 px-3">Mechanic &amp; Job</th>
                  <th className="py-3 px-3">Est. Cost</th>
                  <th className="py-3 px-3">Admin</th>
                  <th className="py-3 px-4 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {serviceBookings.map((b) => (
                  <tr key={b.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-black text-slate-900 text-sm">{b.truckRego}</td>
                    <td className="py-3 px-3 font-semibold text-slate-700 tabular-nums whitespace-nowrap">
                      {b.date}
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-bold text-slate-900">{b.jobType}</div>
                      <div className="text-[11px] text-slate-500">
                        {b.mechanic}{b.notes ? ` · ${b.notes}` : ''}
                      </div>
                    </td>
                    <td className="py-3 px-3 font-extrabold text-slate-800 tabular-nums">
                      A${Number(b.estCostAud || 0).toLocaleString()}
                    </td>
                    <td className="py-3 px-3 font-bold text-blue-900">{b.bookedBy}</td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      {b.status === 'Scheduled' && (
                        <button
                          onClick={() => updateBookingStatus(b, 'In Workshop')}
                          className="px-2.5 py-1 rounded-lg bg-red-50 border border-red-200 hover:bg-red-100 text-red-800 font-bold text-[11px] cursor-pointer"
                        >
                          Send to Workshop
                        </button>
                      )}
                      {b.status === 'In Workshop' && (
                        <button
                          onClick={() => updateBookingStatus(b, 'Completed')}
                          className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" /> Complete &amp; Return
                        </button>
                      )}
                      {b.status === 'Completed' && (
                        <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[11px]">
                          ✓ Completed
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Fleet Service Tracker */}
      <div className="bg-white rounded-2xl border border-slate-200/70 shadow-card overflow-hidden">
        <div className="p-5 border-b border-slate-100">
          <h2 className="font-extrabold text-slate-900 text-base flex items-center gap-2">
            <Truck className="w-4 h-4 text-blue-700" />
            Fleet Service Intervals, Rego &amp; COI ({trucks.length} Trucks)
          </h2>
        </div>

        {trucks.length === 0 ? (
          <div className="p-6 text-xs text-slate-500">
            No trucks added yet. Add your fleet in <strong>Staff, Fleet &amp; Admins</strong> to track odometers, service km, Rego, and COI dates here.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200/70 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-slate-500">
                  <th className="py-3 px-4">Truck</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3">Odometer (km)</th>
                  <th className="py-3 px-3">Next Service (km)</th>
                  <th className="py-3 px-3">Rego Expiry</th>
                  <th className="py-3 px-3">COI</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {trucks.map((t) => {
                  const kmLeft = (t.nextServiceKm || 0) - (t.odometerKm || 0);
                  const overdue = t.nextServiceKm > 0 && kmLeft <= 0;
                  const dueSoon = kmLeft > 0 && kmLeft <= 1500;
                  return (
                    <tr key={t.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4">
                        <span className="font-black text-slate-900">{t.rego}</span>
                        <span className="ml-1.5 text-[11px] text-slate-400 font-semibold">
                          {t.type}
                        </span>
                      </td>
                      <td className="py-3 px-3">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                            t.status === 'Available'
                              ? 'bg-emerald-100 text-emerald-800'
                              : t.status === 'In Workshop'
                              ? 'bg-red-100 text-red-800'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {t.status}
                        </span>
                      </td>
                      <td className="py-3 px-3">
                        <input
                          type="number"
                          value={t.odometerKm || 0}
                          onChange={(e) => updateTruckField(t.id, 'odometerKm', Number(e.target.value) || 0)}
                          className="w-24 border border-slate-200 rounded-lg px-2 py-1 text-xs font-bold tabular-nums bg-slate-50 focus:bg-white outline-none focus:border-blue-600"
                        />
                      </td>
                      <td className="py-3 px-3 space-y-1">
                        <input
                          type="number"
                          value={t.nextServiceKm || 0}
                          onChange={(e) => updateTruckField(t.id, 'nextServiceKm', Number(e.target.value) || 0)}
                          className="w-24 border border-slate-200 rounded-lg px-2 py-1 text-xs font-bold tabular-nums bg-slate-50 focus:bg-white outline-none focus:border-blue-600 block"
                        />
                        <div
                          className={`text-[10.5px] font-bold inline-flex items-center gap-1 ${
                            overdue
                              ? 'text-red-600'
                              : dueSoon
                              ? 'text-blue-700'
                              : 'text-emerald-700'
                          }`}
                        >
                          {(overdue || dueSoon) && <ShieldAlert className="w-3 h-3" />}
                          {overdue
                            ? `OVERDUE by ${Math.abs(kmLeft).toLocaleString()} km`
                            : `${kmLeft.toLocaleString()} km left`}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <input
                          type="date"
                          value={t.regoExpiry || ''}
                          onChange={(e) => updateTruckField(t.id, 'regoExpiry', e.target.value)}
                          className="border border-slate-200 rounded-lg px-2 py-1 text-xs bg-slate-50 focus:bg-white"
                        />
                      </td>
                      <td className="py-3 px-3">
                        <input
                          type="date"
                          value={t.coiExpiry || ''}
                          onChange={(e) => updateTruckField(t.id, 'coiExpiry', e.target.value)}
                          className="border border-slate-200 rounded-lg px-2 py-1 text-xs bg-slate-50 focus:bg-white"
                        />
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          onClick={() => {
                            setTruckId(t.id);
                            setShowForm(true);
                            window.scrollTo({ top: 0, behavior: 'smooth' });
                          }}
                          className="px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-900 font-bold text-[11px] cursor-pointer"
                        >
                          Book Mechanic
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
