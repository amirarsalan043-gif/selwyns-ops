import { useState } from 'react';
import {
  CalendarCheck,
  UserCheck,
  UserX,
  Clock,
  Search,
  Info,
} from 'lucide-react';
import {
  AVAILABILITY_STATUSES,
  WEEK_DAYS,
  getInitials,
  isWorkableAvailability,
  findTimeOffForDate,
  getEffectiveAvailability,
  getDayKeyFromIso,
  isAvailableOnWeekday,
} from '../data/initialData';

const STATUS_STYLES = {
  Available: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  Standby: 'bg-blue-50 text-blue-900 border-blue-200',
  'Sick / Off': 'bg-red-50 text-red-800 border-red-200',
  'Annual Leave': 'bg-sky-50 text-sky-900 border-sky-200',
  RDO: 'bg-slate-100 text-slate-800 border-slate-300',
};

export default function EmployeeAvailabilityTab({
  dateIso,
  dateLabel,
  employees,
  setEmployees,
  runs,
  timeOffRequests = [],
  showToast,
}) {
  const [filterStatus, setFilterStatus] = useState('ALL');
  const [search, setSearch] = useState('');
  const dayKey = getDayKeyFromIso(dateIso);

  const rosteredIds = new Set(
    runs.flatMap((r) => [r.driverId, r.offsiderId]).filter(Boolean)
  );

  const activeEmps = employees.filter((e) => e.active);
  const availCount = activeEmps.filter(
    (e) => getEffectiveAvailability(e, dateIso, timeOffRequests) === 'Available'
  ).length;
  const standbyCount = activeEmps.filter(
    (e) => getEffectiveAvailability(e, dateIso, timeOffRequests) === 'Standby'
  ).length;
  const outCount = activeEmps.filter(
    (e) => !isWorkableAvailability(getEffectiveAvailability(e, dateIso, timeOffRequests))
  ).length;

  const updateStatus = (empId, newStatus) => {
    const emp = employees.find((e) => e.id === empId);
    if (!isWorkableAvailability(newStatus) && rosteredIds.has(empId)) {
      showToast(
        `${emp?.name} is currently on today's Roster — swap them on the Roster tab.`
      );
    } else {
      showToast(`${emp?.name} marked ${newStatus}.`);
    }
    setEmployees((prev) =>
      prev.map((e) =>
        e.id === empId ? { ...e, todayAvailability: newStatus } : e
      )
    );
  };

  const toggleWeekDay = (empId, day) => {
    const emp = employees.find((e) => e.id === empId);
    const nextVal = !emp?.weeklyAvail?.[day];
    setEmployees((prev) =>
      prev.map((e) =>
        e.id === empId
          ? {
              ...e,
              weeklyAvail: { ...e.weeklyAvail, [day]: nextVal },
            }
          : e
      )
    );
    if (emp) {
      showToast(
        `${emp.name} marked ${nextVal ? 'available' : 'unavailable'} on ${day}.`
      );
    }
  };

  const updateNote = (empId, note) => {
    setEmployees((prev) =>
      prev.map((e) => (e.id === empId ? { ...e, availNote: note } : e))
    );
  };

  const filtered = activeEmps.filter((e) => {
    const matchesSearch =
      e.name.toLowerCase().includes(search.toLowerCase()) ||
      e.role.toLowerCase().includes(search.toLowerCase());
    if (!matchesSearch) return false;
    if (filterStatus === 'ALL') return true;
    const eff = getEffectiveAvailability(e, dateIso, timeOffRequests);
    if (filterStatus === 'OUT') return !isWorkableAvailability(eff);
    return eff === filterStatus;
  });

  return (
    <div className="space-y-6">
      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200/70 shadow-card p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500">
              Available Today
            </span>
            <span className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 ring-1 ring-inset ring-emerald-100 flex items-center justify-center">
              <UserCheck className="w-4 h-4" />
            </span>
          </div>
          <div className="text-[28px] leading-none font-bold tracking-tight text-emerald-600 mt-3 tabular-nums">
            {availCount}
          </div>
          <div className="text-xs text-slate-500 mt-0.5">Ready for shift</div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/70 shadow-card p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500">
              Standby Pool
            </span>
            <span className="w-9 h-9 rounded-xl bg-blue-50 text-blue-700 ring-1 ring-inset ring-blue-100 flex items-center justify-center">
              <Clock className="w-4 h-4" />
            </span>
          </div>
          <div className="text-[28px] leading-none font-bold tracking-tight text-blue-700 mt-3 tabular-nums">
            {standbyCount}
          </div>
          <div className="text-xs text-slate-500 mt-0.5">Backup cover (EOD IN)</div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/70 shadow-card p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500">
              Out / Leave
            </span>
            <span className="w-9 h-9 rounded-xl bg-red-50 text-red-600 ring-1 ring-inset ring-red-100 flex items-center justify-center">
              <UserX className="w-4 h-4" />
            </span>
          </div>
          <div className="text-[28px] leading-none font-bold tracking-tight text-red-600 mt-3 tabular-nums">
            {outCount}
          </div>
          <div className="text-xs text-slate-500 mt-0.5">Blocked from Roster</div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/70 shadow-card p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500">
              Rostered Today
            </span>
            <span className="w-9 h-9 rounded-xl bg-blue-50 text-blue-700 ring-1 ring-inset ring-blue-100 flex items-center justify-center">
              <CalendarCheck className="w-4 h-4" />
            </span>
          </div>
          <div className="text-[28px] leading-none font-bold tracking-tight text-slate-900 mt-3 tabular-nums">
            {rosteredIds.size}
          </div>
          <div className="text-xs text-slate-500 mt-0.5">Assigned to trucks</div>
        </div>
      </div>

      {/* Info Banner */}
      <div className="bg-blue-50/60 border border-blue-200/70 rounded-xl px-4 py-3 text-[12.5px] text-blue-950 flex items-center gap-2.5">
        <Info className="w-4 h-4 text-blue-700 shrink-0" />
        <span>
          <strong>Live Synced:</strong> Staff marked <strong>Sick / Off</strong>,{' '}
          <strong>Annual Leave</strong>, <strong>RDO</strong>, or toggled <strong>OFF</strong> for{' '}
          <strong>{dayKey}</strong> are automatically removed from Roster &amp; Standby counts and dropdowns.
        </span>
      </div>

      {/* Availability Table */}
      <div className="bg-white rounded-2xl border border-slate-200/70 shadow-card overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: 'ALL', label: `All (${activeEmps.length})` },
              { id: 'Available', label: `Available (${availCount})` },
              { id: 'Standby', label: `Standby (${standbyCount})` },
              { id: 'OUT', label: `Out / Leave (${outCount})` },
            ].map((pill) => (
              <button
                key={pill.id}
                onClick={() => setFilterStatus(pill.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                  filterStatus === pill.id
                    ? 'bg-navy-800 text-white shadow-sm'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200/80'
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
              placeholder="Search employee..."
              className="pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 text-xs bg-slate-50 focus:bg-white outline-none focus:border-blue-600 w-52"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-200/70 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-slate-500">
                <th className="py-3 px-4">Employee</th>
                <th className="py-3 px-3">Today ({dateLabel.split(',')[0]})</th>
                <th className="py-3 px-3 text-center">Weekly Workdays</th>
                <th className="py-3 px-4">Notes / Leave Dates</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((emp) => {
                const isRostered = rosteredIds.has(emp.id);
                const dateOff = findTimeOffForDate(emp.id, dateIso, timeOffRequests);
                const availToday = isAvailableOnWeekday(emp, dateIso);
                return (
                  <tr key={emp.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-full bg-[#0D254F] text-sky-300 font-black text-[11px] flex items-center justify-center shrink-0">
                          {getInitials(emp.name)}
                        </div>
                        <div>
                          <div className="font-extrabold text-slate-900 flex items-center gap-1.5">
                            {emp.name}
                            {isRostered && (
                              <span className="text-[9.5px] bg-blue-100 text-blue-900 font-bold px-1.5 py-0.5 rounded-full">
                                On Shift
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500">{emp.role}</div>
                        </div>
                      </div>
                    </td>

                    <td className="py-3 px-3">
                      {dateOff ? (
                        <div className="inline-flex flex-col gap-0.5">
                          <span className="px-2.5 py-1 rounded-xl border bg-red-50 border-red-200 text-red-800 text-xs font-bold">
                            📅 {dateOff.reason}
                          </span>
                          <span className="text-[10px] text-slate-500">
                            Requested Off ({dateOff.startDate === dateOff.endDate ? dateOff.startDate : `${dateOff.startDate} → ${dateOff.endDate}`})
                          </span>
                        </div>
                      ) : (
                        <div className="inline-flex flex-col gap-1">
                          <select
                            value={emp.todayAvailability}
                            onChange={(e) => updateStatus(emp.id, e.target.value)}
                            className={`border rounded-xl px-2.5 py-1.5 text-xs font-bold cursor-pointer ${
                              STATUS_STYLES[emp.todayAvailability] || 'bg-white border-slate-200'
                            }`}
                          >
                            {AVAILABILITY_STATUSES.map((st) => (
                              <option key={st} value={st} className="bg-white text-slate-900">
                                {st}
                              </option>
                            ))}
                          </select>
                          {!availToday && (
                            <span className="text-[10px] font-bold text-red-600">
                              Off on {dayKey} (hidden from Roster)
                            </span>
                          )}
                        </div>
                      )}
                    </td>

                    <td className="py-3 px-3">
                      <div className="flex items-center justify-center gap-1">
                        {WEEK_DAYS.map((day) => {
                          const on = Boolean(emp.weeklyAvail?.[day]);
                          const isSelectedDay = day === dayKey;
                          return (
                            <button
                              key={day}
                              onClick={() => toggleWeekDay(emp.id, day)}
                              title={isSelectedDay ? `${day} (Selected roster date)` : day}
                              className={`w-9 py-1 rounded-lg text-[10.5px] font-bold transition cursor-pointer ${
                                on
                                  ? 'bg-navy-800 text-white shadow-2xs'
                                  : 'bg-slate-100 text-slate-400 hover:bg-slate-200/80'
                              } ${isSelectedDay ? 'ring-2 ring-sky-400 ring-offset-1' : ''}`}
                            >
                              {day}
                            </button>
                          );
                        })}
                      </div>
                    </td>

                    <td className="py-3 px-4">
                      <input
                        type="text"
                        value={emp.availNote || ''}
                        onChange={(e) => updateNote(emp.id, e.target.value)}
                        placeholder="Add note or return date..."
                        className="w-full min-w-[200px] px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50/70 focus:bg-white text-xs text-slate-700 outline-none focus:border-blue-600"
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
