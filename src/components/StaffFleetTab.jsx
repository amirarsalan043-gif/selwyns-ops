import { useState } from 'react';
import {
  Users,
  Truck,
  UserPlus,
  UserMinus,
  RotateCcw,
  Plus,
  Trash2,
  Shield,
  Crown,
  Phone,
  KeyRound,
  CheckCircle2,
  Wrench,
  MessageSquare,
  Search,
  Lock,
} from 'lucide-react';
import {
  ROLES,
  TRUCK_TYPES,
  TRUCK_STATUSES,
  AVAILABILITY_STATUSES,
  getInitials,
  isAdminRole,
  isSupervisorRole,
  isEmployeeActive,
  getTodayIso,
} from '../data/initialData';

export default function StaffFleetTab({
  employees,
  setEmployees,
  trucks,
  setTrucks,
  runs,
  currentUser,
  showToast,
}) {
  const isSupervisor = isSupervisorRole(currentUser?.role);
  const assignableRoles = isSupervisor ? ROLES : ['Driver', 'Offsider'];

  const [firstName, setFirstName] = useState('');
  const [surname, setSurname] = useState('');
  const [empPhone, setEmpPhone] = useState('');
  const [empRole, setEmpRole] = useState('Driver');
  const [empAvailability, setEmpAvailability] = useState('Available');
  const [empUsername, setEmpUsername] = useState('');
  const [empPassword, setEmpPassword] = useState('');

  const [empStatusFilter, setEmpStatusFilter] = useState('Active'); // 'Active' | 'Left'
  const [empSearch, setEmpSearch] = useState('');

  const [trkRego, setTrkRego] = useState('');
  const [trkType, setTrkType] = useState('10T');
  const [trkOdo, setTrkOdo] = useState('');

  const [editingPwId, setEditingPwId] = useState(null);
  const [newPwValue, setNewPwValue] = useState('');

  const assignedEmpIds = new Set(
    runs.flatMap((r) => [r.driverId, r.offsiderId]).filter(Boolean)
  );
  const assignedTruckIds = new Set(runs.map((r) => r.truckId).filter(Boolean));
  const addingPortalUser = isAdminRole(empRole);

  const activeEmployees = employees.filter((e) => isEmployeeActive(e));
  const leftEmployees = employees.filter((e) => !isEmployeeActive(e));
  const supervisorCount = activeEmployees.filter((e) => isSupervisorRole(e.role)).length;
  const adminCount = activeEmployees.filter((e) => e.role === 'Admin').length;

  const visibleEmployees = (empStatusFilter === 'Active' ? activeEmployees : leftEmployees).filter(
    (e) => {
      const q = empSearch.trim().toLowerCase();
      if (!q) return true;
      return (
        e.name.toLowerCase().includes(q) ||
        e.role.toLowerCase().includes(q) ||
        (e.phone || '').toLowerCase().includes(q)
      );
    }
  );

  const canManageTarget = (target) => {
    if (!target) return false;
    if (isSupervisor) return true;
    return !isAdminRole(target.role);
  };

  const handleAddEmployee = (e) => {
    e.preventDefault();
    const cleanFirst = firstName.trim();
    const cleanSur = surname.trim();
    const cleanPhone = empPhone.trim();
    if (!cleanFirst) return;

    if (addingPortalUser && !isSupervisor) {
      showToast('Only the Supervisor can add Admin or Supervisor accounts.');
      return;
    }
    if (!addingPortalUser && !cleanPhone) {
      showToast('Please enter a mobile number so this employee can be @tagged in WhatsApp.');
      return;
    }

    const fullName = `${cleanFirst} ${cleanSur}`.trim().toUpperCase();
    const cleanUser = addingPortalUser
      ? empUsername.trim().toLowerCase() || cleanFirst.toLowerCase().replace(/\s+/g, '')
      : '';
    const cleanPw = addingPortalUser ? empPassword.trim() || 'selwyns2026' : '';

    const newEmp = {
      id: `emp-${Date.now()}`,
      firstName: cleanFirst,
      surname: cleanSur,
      name: fullName,
      username: cleanUser,
      newPassword: cleanPw,
      password: cleanPw,
      phone: cleanPhone,
      role: empRole,
      status: 'Active',
      active: true,
      todayAvailability: empAvailability,
      weeklyAvail: { Mon: true, Tue: true, Wed: true, Thu: true, Fri: true, Sat: true, Sun: false },
      availNote: '',
    };
    setEmployees((prev) => [newEmp, ...prev]);
    setFirstName('');
    setSurname('');
    setEmpPhone('');
    setEmpAvailability('Available');
    setEmpUsername('');
    setEmpPassword('');
    setEmpStatusFilter('Active');
    showToast(
      addingPortalUser
        ? `Added ${empRole} ${fullName} (${cleanUser} / ${cleanPw}).`
        : `Added ${fullName} (${empRole}).`
    );
  };

  const handleUpdatePhone = (id, phone) => {
    const target = employees.find((e) => e.id === id);
    if (!canManageTarget(target)) {
      showToast('Only Supervisor can edit Admin/Supervisor accounts.');
      return;
    }
    setEmployees((prev) => prev.map((e) => (e.id === id ? { ...e, phone } : e)));
  };

  const handleUpdateAvailability = (id, todayAvailability) => {
    const target = employees.find((e) => e.id === id);
    if (!canManageTarget(target)) {
      showToast('Only Supervisor can edit Admin/Supervisor accounts.');
      return;
    }
    setEmployees((prev) =>
      prev.map((e) => (e.id === id ? { ...e, todayAvailability } : e))
    );
  };

  const handleRoleChange = (id, newRole) => {
    const target = employees.find((e) => e.id === id);
    if (!canManageTarget(target) || (!isSupervisor && isAdminRole(newRole))) {
      showToast('Only Supervisor can assign or change Admin/Supervisor roles.');
      return;
    }
    if (
      target &&
      isSupervisorRole(target.role) &&
      !isSupervisorRole(newRole) &&
      supervisorCount <= 1
    ) {
      showToast('At least one active Supervisor must remain.');
      return;
    }
    const becomingPortal = isAdminRole(newRole);
    setEmployees((prev) =>
      prev.map((e) => {
        if (e.id !== id) return e;
        return {
          ...e,
          role: newRole,
          username: becomingPortal
            ? e.username || (e.firstName || e.name).toLowerCase().replace(/\s+/g, '')
            : '',
          password: becomingPortal ? e.password || 'selwyns2026' : '',
        };
      })
    );
    showToast(`Updated ${target?.name} to ${newRole}.`);
  };

  const handleSavePassword = (id) => {
    if (!isSupervisor) {
      showToast('Only Supervisor can change Admin/Supervisor passwords.');
      return;
    }
    if (newPwValue.trim().length < 4) {
      showToast('Password must be at least 4 characters.');
      return;
    }
    const target = employees.find((e) => e.id === id);
    setEmployees((prev) =>
      prev.map((e) =>
        e.id === id
          ? { ...e, newPassword: newPwValue.trim(), password: newPwValue.trim() }
          : e
      )
    );
    setEditingPwId(null);
    setNewPwValue('');
    showToast(`Password hashed & updated for ${target?.name}.`);
  };

  // Soft-remove: keeps employee record in D1 with status = 'Left' so they can be brought back anytime
  const handleMarkAsLeft = (id) => {
    const target = employees.find((e) => e.id === id);
    if (!target) return;
    if (id === currentUser.id) {
      showToast('Cannot mark your own currently signed-in account as Left.');
      return;
    }
    if (!canManageTarget(target)) {
      showToast('Only Supervisor can mark Admin or Supervisor accounts as Left.');
      return;
    }
    if (assignedEmpIds.has(id)) {
      showToast('Cannot mark as Left: employee is rostered on the current date.');
      return;
    }
    setEmployees((prev) =>
      prev.map((e) => (e.id === id ? { ...e, status: 'Left', active: false } : e))
    );
    showToast(`${target.name} marked as Left (kept in database — can be brought back anytime).`);
  };

  // Bring back a Left employee into Active status
  const handleBringBack = (id) => {
    const target = employees.find((e) => e.id === id);
    if (!target) return;
    if (!canManageTarget(target)) {
      showToast('Only Supervisor can reactivate Admin or Supervisor accounts.');
      return;
    }
    setEmployees((prev) =>
      prev.map((e) =>
        e.id === id
          ? { ...e, status: 'Active', active: true, todayAvailability: 'Available' }
          : e
      )
    );
    showToast(`Brought ${target.name} back to Active staff.`);
  };

  // Supervisor-only permanent delete for mistakes/duplicates on the Left tab
  const handlePermanentDelete = (id) => {
    if (!isSupervisor) {
      showToast('Only Supervisor can permanently delete a record.');
      return;
    }
    const target = employees.find((e) => e.id === id);
    if (!target) return;
    if (!window.confirm(`Permanently delete ${target.name} from the database? This cannot be undone.`)) {
      return;
    }
    setEmployees((prev) => prev.filter((e) => e.id !== id));
    showToast(`Permanently deleted ${target.name}.`);
  };

  const handleAddTruck = (e) => {
    e.preventDefault();
    const clean = trkRego.trim().toUpperCase();
    if (!clean) return;
    if (trucks.some((t) => t.rego === clean)) {
      showToast(`Truck ${clean} already exists.`);
      return;
    }
    const odo = Number(trkOdo) || 0;
    const today = getTodayIso();
    setTrucks((prev) => [
      {
        id: `trk-${Date.now()}`,
        rego: clean,
        type: trkType,
        status: 'Available',
        odometerKm: odo,
        nextServiceKm: odo + 10000,
        nextServiceDate: today,
        regoExpiry: today,
        coiExpiry: today,
      },
      ...prev,
    ]);
    setTrkRego('');
    setTrkOdo('');
    showToast(`Added Truck ${clean} (${trkType}).`);
  };

  const handleTruckStatus = (id, status) => {
    const t = trucks.find((x) => x.id === id);
    setTrucks((prev) => prev.map((x) => (x.id === id ? { ...x, status } : x)));
    showToast(`Truck ${t?.rego} set to ${status}.`);
  };

  const handleRemoveTruck = (id) => {
    if (!isSupervisor) {
      showToast('Only Supervisor can permanently remove trucks from the fleet.');
      return;
    }
    if (assignedTruckIds.has(id)) {
      showToast('Cannot remove: truck is rostered today.');
      return;
    }
    const t = trucks.find((x) => x.id === id);
    setTrucks((prev) => prev.filter((x) => x.id !== id));
    showToast(`Removed Truck ${t?.rego}.`);
  };

  return (
    <div className="space-y-5">
      {/* Permission Context Banner */}
      <div className="bg-blue-50/60 border border-blue-200/70 rounded-xl px-4 py-3 text-[12.5px] text-blue-950 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {isSupervisor ? (
            <Crown className="w-4 h-4 text-blue-700 shrink-0" />
          ) : (
            <Shield className="w-4 h-4 text-blue-700 shrink-0" />
          )}
          <span>
            {isSupervisor ? (
              <>
                <strong>Supervisor Access ({currentUser.name}):</strong> Full privileges — manage Admins, Supervisors, passwords, Active/Left staff, and fleet deletions.
              </>
            ) : (
              <>
                <strong>Admin Access ({currentUser.name}):</strong> Can manage Drivers, Offsiders, Left/Active staff, and fleet status. Admin &amp; Supervisor accounts are protected (Supervisor only).
              </>
            )}
          </span>
        </div>
        <div className="flex items-center gap-1.5 text-[11px] font-bold">
          <span className="bg-navy-800 text-sky-200 px-2.5 py-0.5 rounded-full inline-flex items-center gap-1">
            <Crown className="w-3 h-3" /> {supervisorCount} Supervisor
          </span>
          <span className="bg-blue-100 text-blue-900 px-2.5 py-0.5 rounded-full inline-flex items-center gap-1">
            <Shield className="w-3 h-3" /> {adminCount} Admins
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* LEFT: EMPLOYEES (Active & Left soft-archive) */}
        <div className="xl:col-span-7 bg-white rounded-2xl border border-slate-200/70 shadow-card overflow-hidden">
          <div className="p-5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-extrabold text-slate-900 flex items-center gap-2 text-base">
                <Users className="w-4 h-4 text-blue-700" />
                Employees ({activeEmployees.length} Active)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Removing an employee marks them as <strong>Left</strong> in the database so you can bring them back anytime.
              </p>
            </div>

            {/* Active / Left Filter Pills */}
            <div className="inline-flex items-center bg-slate-100/90 ring-1 ring-slate-200/70 p-0.5 rounded-xl text-[11.5px] font-semibold">
              <button
                type="button"
                onClick={() => setEmpStatusFilter('Active')}
                className={`px-3 py-1.5 rounded-lg cursor-pointer ${
                  empStatusFilter === 'Active'
                    ? 'bg-navy-800 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Active ({activeEmployees.length})
              </button>
              <button
                type="button"
                onClick={() => setEmpStatusFilter('Left')}
                className={`px-3 py-1.5 rounded-lg cursor-pointer ${
                  empStatusFilter === 'Left'
                    ? 'bg-navy-800 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Left ({leftEmployees.length})
              </button>
            </div>
          </div>

          {/* Add Employee Form (shown on Active tab) */}
          {empStatusFilter === 'Active' && (
            <form
              onSubmit={handleAddEmployee}
              className="p-4 bg-slate-50/70 border-b border-slate-100 space-y-2.5 text-xs"
            >
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                <input
                  type="text"
                  required
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  placeholder="Name"
                  className="sm:col-span-3 border border-slate-200 rounded-xl px-3 py-2 bg-white font-semibold outline-none focus:border-blue-600"
                />
                <input
                  type="text"
                  value={surname}
                  onChange={(e) => setSurname(e.target.value)}
                  placeholder="Surname (optional)"
                  className="sm:col-span-3 border border-slate-200 rounded-xl px-3 py-2 bg-white font-semibold outline-none focus:border-blue-600"
                />
                <input
                  type="tel"
                  required={!addingPortalUser}
                  value={empPhone}
                  onChange={(e) => setEmpPhone(e.target.value)}
                  placeholder="Mobile (04xx...)"
                  className="sm:col-span-3 border border-slate-200 rounded-xl px-3 py-2 bg-white outline-none focus:border-blue-600"
                />
                <select
                  value={empRole}
                  onChange={(e) => setEmpRole(e.target.value)}
                  className="sm:col-span-3 border border-slate-200 rounded-xl px-2.5 py-2 bg-white font-bold"
                >
                  {assignableRoles.map((r) => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                <select
                  value={empAvailability}
                  onChange={(e) => setEmpAvailability(e.target.value)}
                  className="sm:col-span-4 border border-slate-200 rounded-xl px-2.5 py-2 bg-white font-semibold"
                >
                  {AVAILABILITY_STATUSES.map((st) => (
                    <option key={st} value={st}>Availability: {st}</option>
                  ))}
                </select>

                {addingPortalUser ? (
                  <>
                    <input
                      type="text"
                      value={empUsername}
                      onChange={(e) => setEmpUsername(e.target.value)}
                      placeholder={`${empRole} Username`}
                      className="sm:col-span-3 border border-blue-200 rounded-xl px-3 py-2 bg-blue-50/40 font-mono"
                    />
                    <input
                      type="text"
                      value={empPassword}
                      onChange={(e) => setEmpPassword(e.target.value)}
                      placeholder={`${empRole} Password`}
                      className="sm:col-span-3 border border-blue-200 rounded-xl px-3 py-2 bg-blue-50/40 font-mono"
                    />
                  </>
                ) : (
                  <div className="sm:col-span-6" />
                )}

                <button
                  type="submit"
                  className="sm:col-span-2 bg-navy-800 hover:bg-navy-700 shadow-sm shadow-navy-900/15 text-white font-bold rounded-xl px-3 py-2 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <UserPlus className="w-4 h-4 text-sky-300" /> Add
                </button>
              </div>
            </form>
          )}

          {/* Quick Search Bar */}
          <div className="px-4 py-2.5 border-b border-slate-100 bg-white flex items-center justify-between gap-2">
            <div className="relative flex-1 max-w-xs">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={empSearch}
                onChange={(e) => setEmpSearch(e.target.value)}
                placeholder={`Search ${empStatusFilter.toLowerCase()} employees...`}
                className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50/70 focus:bg-white text-xs outline-none focus:border-blue-600"
              />
            </div>
            <span className="text-[11px] font-medium text-slate-400 tabular-nums">
              Showing {visibleEmployees.length}
            </span>
          </div>

          <div className="overflow-x-auto max-h-[540px] overflow-y-auto">
            {visibleEmployees.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-400">
                {empStatusFilter === 'Left'
                  ? 'No employees marked as Left. When you remove an employee, their record stays safely here so you can bring them back anytime.'
                  : 'No matching active employees found.'}
              </div>
            ) : (
              <table className="w-full text-left border-collapse text-xs">
                <thead className="sticky top-0 backdrop-blur-sm bg-slate-50/95 border-b border-slate-200/70 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-slate-500 z-10">
                  <tr>
                    <th className="py-3 px-4">Name &amp; Surname</th>
                    <th className="py-3 px-3">Mobile Number</th>
                    <th className="py-3 px-3">Role</th>
                    <th className="py-3 px-3">
                      {empStatusFilter === 'Active' ? 'Availability' : 'Status'}
                    </th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {visibleEmployees.map((emp) => {
                    const supervisor = isSupervisorRole(emp.role);
                    const portalUser = isAdminRole(emp.role);
                    const manageable = canManageTarget(emp);
                    const isEditing = editingPwId === emp.id;
                    const isLeft = !isEmployeeActive(emp);

                    return (
                      <tr key={emp.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2.5">
                            <div
                              className={`w-8 h-8 rounded-full font-black text-[11px] flex items-center justify-center shrink-0 ${
                                isLeft
                                  ? 'bg-slate-200 text-slate-500'
                                  : supervisor
                                  ? 'bg-gradient-to-br from-navy-800 to-blue-600 text-sky-200 ring-2 ring-sky-400/50'
                                  : portalUser
                                  ? 'bg-[#0D254F] text-sky-300'
                                  : 'bg-slate-100 text-slate-600'
                              }`}
                            >
                              {getInitials(emp.name)}
                            </div>
                            <div>
                              <div className="font-extrabold text-slate-900 flex items-center gap-1.5">
                                <span className={isLeft ? 'text-slate-500' : ''}>{emp.name}</span>
                                {!isLeft && assignedEmpIds.has(emp.id) && (
                                  <span className="text-[9.5px] bg-blue-100 text-blue-900 font-bold px-1.5 py-0.5 rounded-full">
                                    Rostered
                                  </span>
                                )}
                              </div>
                              {portalUser && emp.username && (
                                <div className="text-[10.5px] text-blue-700 font-mono">
                                  @{emp.username}
                                </div>
                              )}
                            </div>
                          </div>
                        </td>

                        <td className="py-3 px-3">
                          <div className="relative flex items-center">
                            <Phone className="w-3 h-3 text-emerald-600 absolute left-2" />
                            <input
                              type="tel"
                              disabled={!manageable || isLeft}
                              value={emp.phone || ''}
                              onChange={(e) => handleUpdatePhone(emp.id, e.target.value)}
                              placeholder="04xx xxx xxx"
                              className="pl-6 pr-2 py-1 rounded-lg border border-slate-200 bg-slate-50/60 focus:bg-white font-mono text-[11px] w-32 outline-none focus:border-blue-600 disabled:opacity-60 disabled:cursor-not-allowed"
                            />
                          </div>
                        </td>

                        <td className="py-3 px-3">
                          {manageable && !isLeft ? (
                            <select
                              value={emp.role}
                              onChange={(e) => handleRoleChange(emp.id, e.target.value)}
                              className={`border rounded-lg px-2 py-1 text-xs font-bold cursor-pointer ${
                                supervisor
                                  ? 'bg-navy-800 border-navy-800 text-white'
                                  : portalUser
                                  ? 'bg-blue-50 border-blue-200 text-blue-900'
                                  : 'bg-white border-slate-200 text-slate-700'
                              }`}
                            >
                              {assignableRoles.map((r) => (
                                <option key={r} value={r} className="bg-white text-slate-900">
                                  {r}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <span
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold ${
                                supervisor
                                  ? 'bg-navy-800 text-sky-200'
                                  : portalUser
                                  ? 'bg-blue-50 border border-blue-200 text-blue-900'
                                  : 'bg-slate-100 text-slate-600'
                              }`}
                            >
                              {supervisor ? (
                                <Crown className="w-3 h-3" />
                              ) : portalUser ? (
                                <Shield className="w-3 h-3" />
                              ) : null}
                              {emp.role}
                            </span>
                          )}
                        </td>

                        <td className="py-3 px-3">
                          {isLeft ? (
                            <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-slate-100 border border-slate-200 text-slate-600 font-bold text-[11px]">
                              Left
                            </span>
                          ) : (
                            <select
                              disabled={!manageable}
                              value={emp.todayAvailability || 'Available'}
                              onChange={(e) => handleUpdateAvailability(emp.id, e.target.value)}
                              className="border border-slate-200 rounded-lg px-2 py-1 text-xs font-semibold bg-white cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                            >
                              {AVAILABILITY_STATUSES.map((st) => (
                                <option key={st} value={st}>{st}</option>
                              ))}
                            </select>
                          )}
                        </td>

                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          {isLeft ? (
                            <div className="inline-flex items-center gap-1.5">
                              {manageable ? (
                                <button
                                  type="button"
                                  onClick={() => handleBringBack(emp.id)}
                                  className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                                  title="Bring employee back to Active"
                                >
                                  <RotateCcw className="w-3 h-3" /> Bring Back
                                </button>
                              ) : (
                                <span
                                  className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-slate-400"
                                  title="Only Supervisor can reactivate Admin/Supervisor"
                                >
                                  <Lock className="w-3 h-3" /> Supervisor
                                </span>
                              )}
                              {isSupervisor && (
                                <button
                                  type="button"
                                  onClick={() => handlePermanentDelete(emp.id)}
                                  className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
                                  title="Permanently delete record (Supervisor only)"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-1">
                              {portalUser ? (
                                isSupervisor ? (
                                  isEditing ? (
                                    <>
                                      <input
                                        type="text"
                                        value={newPwValue}
                                        onChange={(e) => setNewPwValue(e.target.value)}
                                        placeholder="New pw"
                                        className="w-20 border border-blue-400 rounded-md px-2 py-1 text-[11px] font-mono"
                                      />
                                      <button
                                        type="button"
                                        onClick={() => handleSavePassword(emp.id)}
                                        className="px-2 py-1 rounded-md bg-emerald-600 text-white font-bold text-[10.5px] cursor-pointer"
                                      >
                                        Save
                                      </button>
                                    </>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setEditingPwId(emp.id);
                                        setNewPwValue('');
                                      }}
                                      className="p-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-900 cursor-pointer"
                                      title="Change password (Supervisor)"
                                    >
                                      <KeyRound className="w-3.5 h-3.5" />
                                    </button>
                                  )
                                ) : (
                                  <span
                                    className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-slate-400 px-1.5"
                                    title="Protected — Supervisor only"
                                  >
                                    <Lock className="w-3 h-3" />
                                  </span>
                                )
                              ) : (
                                <span className="p-1.5 text-emerald-600" title="WhatsApp @tag">
                                  <MessageSquare className="w-3.5 h-3.5" />
                                </span>
                              )}

                              {manageable && emp.id !== currentUser.id && (
                                <button
                                  type="button"
                                  onClick={() => handleMarkAsLeft(emp.id)}
                                  className="px-2 py-1 rounded-lg text-slate-500 hover:text-red-700 hover:bg-red-50 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                                  title="Mark employee as Left (keeps record in database)"
                                >
                                  <UserMinus className="w-3.5 h-3.5" />
                                  <span className="hidden sm:inline">Left</span>
                                </button>
                              )}
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>

        {/* RIGHT: FLEET (6T, 8T, 10T ONLY) */}
        <div className="xl:col-span-5 bg-white rounded-2xl border border-slate-200/70 shadow-card overflow-hidden">
          <div className="p-5 border-b border-slate-100">
            <h2 className="font-extrabold text-slate-900 flex items-center gap-2 text-base">
              <Truck className="w-4 h-4 text-blue-700" />
              Fleet Registry ({trucks.length} Trucks)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Truck types: 6T, 8T, 10T — synced live with Cloudflare D1.
            </p>
          </div>

          <form
            onSubmit={handleAddTruck}
            className="p-4 bg-slate-50/70 border-b border-slate-100 grid grid-cols-12 gap-2 text-xs"
          >
            <input
              type="text"
              required
              value={trkRego}
              onChange={(e) => setTrkRego(e.target.value)}
              placeholder="Rego"
              className="col-span-4 border border-slate-200 rounded-xl px-2.5 py-2 bg-white font-bold uppercase outline-none focus:border-blue-600"
            />
            <select
              value={trkType}
              onChange={(e) => setTrkType(e.target.value)}
              className="col-span-3 border border-slate-200 rounded-xl px-2 py-2 bg-white font-bold"
            >
              {TRUCK_TYPES.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
            <input
              type="number"
              value={trkOdo}
              onChange={(e) => setTrkOdo(e.target.value)}
              placeholder="Odo km"
              className="col-span-3 border border-slate-200 rounded-xl px-2.5 py-2 bg-white outline-none focus:border-blue-600"
            />
            <button
              type="submit"
              className="col-span-2 bg-navy-800 hover:bg-navy-700 shadow-sm shadow-navy-900/15 text-white font-bold rounded-xl py-2 inline-flex items-center justify-center cursor-pointer"
              title="Add truck"
            >
              <Plus className="w-4 h-4 text-sky-300" />
            </button>
          </form>

          {trucks.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              No trucks added yet. Enter a truck Rego, choose 6T / 8T / 10T, and click <strong>+</strong>.
            </div>
          ) : (
            <div className="overflow-x-auto max-h-[540px] overflow-y-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="sticky top-0 backdrop-blur-sm bg-slate-50/95 border-b border-slate-200/70 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-slate-500 z-10">
                  <tr>
                    <th className="py-3 px-4">Truck</th>
                    <th className="py-3 px-3">Size</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {trucks.map((t) => (
                    <tr key={t.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-black text-slate-900">
                        {t.rego}
                        {assignedTruckIds.has(t.id) && (
                          <span className="ml-1.5 text-[9.5px] bg-blue-100 text-blue-900 font-bold px-1.5 py-0.5 rounded-full">
                            Booked
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 font-bold text-slate-700">{t.type}</td>
                      <td className="py-3 px-3">
                        <select
                          value={t.status}
                          onChange={(e) => handleTruckStatus(t.id, e.target.value)}
                          className={`border rounded-lg px-2 py-1 text-xs font-bold cursor-pointer ${
                            t.status === 'Available'
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                              : t.status === 'In Workshop'
                              ? 'bg-red-50 border-red-200 text-red-900'
                              : 'bg-slate-100 border-slate-200 text-slate-700'
                          }`}
                        >
                          {TRUCK_STATUSES.map((s) => (
                            <option key={s} value={s}>{s}</option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3 px-4 text-right">
                        {isSupervisor ? (
                          <button
                            onClick={() => handleRemoveTruck(t.id)}
                            className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
                            title="Remove truck (Supervisor)"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        ) : (
                          <span
                            className="p-1.5 text-slate-300 inline-flex"
                            title="Only Supervisor can delete trucks"
                          >
                            <Lock className="w-3.5 h-3.5" />
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="p-3.5 bg-slate-50 border-t border-slate-100 text-xs font-semibold text-slate-600 flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              Available: {trucks.filter((t) => t.status === 'Available').length}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Wrench className="w-4 h-4 text-red-600" />
              Workshop: {trucks.filter((t) => t.status === 'In Workshop').length}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
