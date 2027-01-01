import { useState } from 'react';
import {
  CalendarOff,
  Plus,
  Trash2,
  UserX,
  Calendar,
  Search,
  Info,
} from 'lucide-react';
import {
  TIME_OFF_REASONS,
  getInitials,
  getTodayIso,
} from '../data/initialData';
import SearchableSelect from './SearchableSelect';

export default function RequestedOffTab({
  dateIso,
  dateLabel,
  employees,
  timeOffRequests,
  setTimeOffRequests,
  currentUser,
  showToast,
}) {
  const [employeeId, setEmployeeId] = useState('');
  const [startDate, setStartDate] = useState(dateIso || getTodayIso());
  const [endDate, setEndDate] = useState(dateIso || getTodayIso());
  const [reason, setReason] = useState('Requested Off');
  const [notes, setNotes] = useState('');
  const [filterView, setFilterView] = useState('upcoming'); // 'upcoming' | 'selected' | 'all'
  const [search, setSearch] = useState('');

  const today = getTodayIso();
  const activeEmps = employees.filter((e) => e.active);
  const empById = Object.fromEntries(employees.map((e) => [e.id, e]));

  const offOnSelectedDate = timeOffRequests.filter(
    (r) => r.startDate <= dateIso && (r.endDate || r.startDate) >= dateIso
  );
  const upcomingList = timeOffRequests.filter(
    (r) => (r.endDate || r.startDate) >= today
  );

  const handleAddRequest = (e) => {
    e.preventDefault();
    const emp = empById[employeeId];
    if (!emp) {
      showToast('Select an employee first.');
      return;
    }
    const finalEnd = endDate && endDate >= startDate ? endDate : startDate;

    const newReq = {
      id: `off-${Date.now()}`,
      employeeId: emp.id,
      employeeName: emp.name,
      startDate,
      endDate: finalEnd,
      reason,
      notes: notes.trim(),
      addedBy: currentUser.name,
    };

    setTimeOffRequests((prev) =>
      [newReq, ...prev].sort((a, b) => a.startDate.localeCompare(b.startDate))
    );
    setEmployeeId('');
    setNotes('');
    showToast(
      finalEnd === startDate
        ? `${emp.name} marked ${reason} for ${startDate} — hidden from that day's Roster.`
        : `${emp.name} marked ${reason} from ${startDate} to ${finalEnd} — hidden from Roster.`
    );
  };

  const handleRemove = (id) => {
    const target = timeOffRequests.find((r) => r.id === id);
    setTimeOffRequests((prev) => prev.filter((r) => r.id !== id));
    showToast(`Removed time off for ${target?.employeeName || 'employee'}.`);
  };

  const visibleList = timeOffRequests
    .filter((r) => {
      if (filterView === 'selected') {
        return r.startDate <= dateIso && (r.endDate || r.startDate) >= dateIso;
      }
      if (filterView === 'upcoming') {
        return (r.endDate || r.startDate) >= today;
      }
      return true;
    })
    .filter((r) => {
      const q = search.trim().toLowerCase();
      if (!q) return true;
      return (
        r.employeeName.toLowerCase().includes(q) ||
        r.reason.toLowerCase().includes(q) ||
        r.notes.toLowerCase().includes(q) ||
        r.startDate.includes(q)
      );
    });

  return (
    <div className="space-y-6">
      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200/70 shadow-card p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500">
              Off on Selected Date
            </span>
            <span className="w-9 h-9 rounded-xl bg-red-50 text-red-600 ring-1 ring-inset ring-red-100 flex items-center justify-center">
              <UserX className="w-4 h-4" />
            </span>
          </div>
          <div className="text-[28px] leading-none font-bold tracking-tight text-red-600 mt-3 tabular-nums">
            {offOnSelectedDate.length}
          </div>
          <div className="text-xs text-slate-500 mt-0.5 truncate">{dateLabel}</div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/70 shadow-card p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500">
              Upcoming Time Off
            </span>
            <span className="w-9 h-9 rounded-xl bg-blue-50 text-blue-700 ring-1 ring-inset ring-blue-100 flex items-center justify-center">
              <Calendar className="w-4 h-4" />
            </span>
          </div>
          <div className="text-[28px] leading-none font-bold tracking-tight text-slate-900 mt-3 tabular-nums">
            {upcomingList.length}
          </div>
          <div className="text-xs text-slate-500 mt-0.5">Scheduled from today onwards</div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/70 shadow-card p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500">
              Total Logged Records
            </span>
            <span className="w-9 h-9 rounded-xl bg-slate-100 text-slate-700 ring-1 ring-inset ring-slate-200/80 flex items-center justify-center">
              <CalendarOff className="w-4 h-4" />
            </span>
          </div>
          <div className="text-[28px] leading-none font-bold tracking-tight text-slate-900 mt-3 tabular-nums">
            {timeOffRequests.length}
          </div>
          <div className="text-xs text-slate-500 mt-0.5">Synced with Cloudflare D1</div>
        </div>
      </div>

      {/* Auto-Block Info Banner */}
      <div className="bg-blue-50/60 border border-blue-200/70 rounded-xl px-4 py-3 text-[12.5px] text-blue-950 flex items-center gap-2.5">
        <Info className="w-4 h-4 text-blue-700 shrink-0" />
        <span>
          <strong>Automatic Roster Protection:</strong> Whenever you schedule an employee off for a specific date (or date range) below, they will <strong>automatically be blocked from the Roster dropdowns</strong> and shown as <strong>OUT</strong> whenever you pick that date.
        </span>
      </div>

      {/* Add Requested Off Form */}
      <div className="bg-white rounded-2xl border border-slate-200/70 shadow-card overflow-visible">
        <div className="p-5 border-b border-slate-100">
          <h2 className="font-extrabold text-slate-900 text-base flex items-center gap-2">
            <CalendarOff className="w-4 h-4 text-blue-700" />
            Add Requested Off / Time Off
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Pick a single day or a date range — saves straight to Cloudflare D1.
          </p>
        </div>

        <form
          onSubmit={handleAddRequest}
          className="p-5 grid grid-cols-1 md:grid-cols-12 gap-3 text-xs items-end"
        >
          <div className="md:col-span-3">
            <label className="block font-bold text-slate-700 mb-1">Employee</label>
            <SearchableSelect
              value={employeeId}
              onChange={setEmployeeId}
              placeholder="Search employee..."
              searchPlaceholder="Type employee name..."
              options={activeEmps.map((e) => ({
                value: e.id,
                label: e.name,
                sublabel: e.role,
              }))}
            />
          </div>

          <div className="md:col-span-2">
            <label className="block font-bold text-slate-700 mb-1">From Date</label>
            <input
              type="date"
              required
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value);
                if (!endDate || endDate < e.target.value) {
                  setEndDate(e.target.value);
                }
              }}
              className="w-full border border-slate-200 rounded-xl px-2.5 py-2 bg-slate-50 focus:bg-white font-semibold outline-none focus:border-blue-600"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block font-bold text-slate-700 mb-1">To Date</label>
            <input
              type="date"
              required
              min={startDate}
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full border border-slate-200 rounded-xl px-2.5 py-2 bg-slate-50 focus:bg-white font-semibold outline-none focus:border-blue-600"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block font-bold text-slate-700 mb-1">Reason</label>
            <select
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full border border-slate-200 rounded-xl px-2.5 py-2 bg-slate-50 font-bold outline-none focus:border-blue-600"
            >
              {TIME_OFF_REASONS.map((r) => (
                <option key={r} value={r}>{r}</option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <label className="block font-bold text-slate-700 mb-1">Notes (optional)</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Approved"
              className="w-full border border-slate-200 rounded-xl px-2.5 py-2 bg-slate-50 focus:bg-white outline-none focus:border-blue-600"
            />
          </div>

          <div className="md:col-span-1">
            <button
              type="submit"
              className="w-full py-2 rounded-xl bg-navy-800 hover:bg-navy-700 shadow-sm shadow-navy-900/15 text-white font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
              title="Add Requested Off"
            >
              <Plus className="w-4 h-4 text-sky-300" /> Add
            </button>
          </div>
        </form>
      </div>

      {/* Scheduled Time-Off Table */}
      <div className="bg-white rounded-2xl border border-slate-200/70 shadow-card overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: 'upcoming', label: `Upcoming (${upcomingList.length})` },
              { id: 'selected', label: `Selected Date (${offOnSelectedDate.length})` },
              { id: 'all', label: `All History (${timeOffRequests.length})` },
            ].map((pill) => (
              <button
                key={pill.id}
                onClick={() => setFilterView(pill.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                  filterView === pill.id
                    ? 'bg-[#0D254F] text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {pill.label}
              </button>
            ))}
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, date, reason..."
              className="pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 text-xs bg-slate-50 focus:bg-white outline-none focus:border-blue-600 w-56"
            />
          </div>
        </div>

        {visibleList.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            No requested days off in this view.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200/70 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-slate-500">
                  <th className="py-3 px-4">Employee</th>
                  <th className="py-3 px-3">Date(s) Off</th>
                  <th className="py-3 px-3">Reason</th>
                  <th className="py-3 px-3">Notes</th>
                  <th className="py-3 px-3">Added By</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visibleList.map((req) => {
                  const isActiveSelected =
                    req.startDate <= dateIso && (req.endDate || req.startDate) >= dateIso;
                  const singleDay = !req.endDate || req.endDate === req.startDate;
                  return (
                    <tr
                      key={req.id}
                      className={isActiveSelected ? 'bg-red-50/40' : 'hover:bg-slate-50/70'}
                    >
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-full bg-[#0D254F] text-sky-300 font-black text-[11px] flex items-center justify-center shrink-0">
                            {getInitials(req.employeeName)}
                          </div>
                          <div>
                            <div className="font-extrabold text-slate-900 flex items-center gap-1.5">
                              {req.employeeName}
                              {isActiveSelected && (
                                <span className="text-[9.5px] bg-red-100 text-red-800 font-bold px-1.5 py-0.5 rounded-full">
                                  Off on Selected Day
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-3 font-bold text-slate-800 tabular-nums whitespace-nowrap">
                        {singleDay ? req.startDate : `${req.startDate} → ${req.endDate}`}
                      </td>

                      <td className="py-3 px-3">
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-red-50 border border-red-200 text-red-800">
                          {req.reason}
                        </span>
                      </td>

                      <td className="py-3 px-3 text-slate-600">{req.notes || '—'}</td>
                      <td className="py-3 px-3 font-bold text-blue-900">{req.addedBy || '—'}</td>
                      <td className="py-3 px-4 text-right">
                        <button
                          onClick={() => handleRemove(req.id)}
                          className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
                          title="Cancel / remove time off"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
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
