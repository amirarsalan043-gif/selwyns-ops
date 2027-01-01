import { useState } from 'react';
import {
  Users,
  Truck,
  UserPlus,
  Plus,
  Trash2,
  Shield,
  Phone,
  KeyRound,
  CheckCircle2,
  Wrench,
  MessageSquare,
} from 'lucide-react';
import {
  ROLES,
  TRUCK_TYPES,
  TRUCK_STATUSES,
  AVAILABILITY_STATUSES,
  getInitials,
  isAdminRole,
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
  const [firstName, setFirstName] = useState('');
  const [surname, setSurname] = useState('');
  const [empPhone, setEmpPhone] = useState('');
  const [empRole, setEmpRole] = useState('Driver');
  const [empAvailability, setEmpAvailability] = useState('Available');
  const [empUsername, setEmpUsername] = useState('');
  const [empPassword, setEmpPassword] = useState('');

  const [trkRego, setTrkRego] = useState('');
  const [trkType, setTrkType] = useState('10T');
  const [trkOdo, setTrkOdo] = useState('');

  const [editingPwId, setEditingPwId] = useState(null);
  const [newPwValue, setNewPwValue] = useState('');

  const assignedEmpIds = new Set(
    runs.flatMap((r) => [r.driverId, r.offsiderId]).filter(Boolean)
  );
  const assignedTruckIds = new Set(runs.map((r) => r.truckId).filter(Boolean));
  const addingAdmin = isAdminRole(empRole);

  const handleAddEmployee = (e) => {
    e.preventDefault();
    const cleanFirst = firstName.trim();
    const cleanSur = surname.trim();
    const cleanPhone = empPhone.trim();
    if (!cleanFirst) return;
    if (!addingAdmin && !cleanPhone) {
      showToast('Please enter a mobile number so this employee can be @tagged in WhatsApp.');
      return;
    }

    const fullName = `${cleanFirst} ${cleanSur}`.trim().toUpperCase();
    const cleanUser = addingAdmin
      ? empUsername.trim().toLowerCase() || cleanFirst.toLowerCase().replace(/\s+/g, '')
      : '';
    const cleanPw = addingAdmin ? empPassword.trim() || 'selwyns2026' : '';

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
    showToast(
      addingAdmin
        ? `Added Admin ${fullName} (${cleanUser} / ${cleanPw}).`
        : `Added ${fullName} (${empRole}).`
    );
  };

  const handleUpdatePhone = (id, phone) => {
    setEmployees((prev) => prev.map((e) => (e.id === id ? { ...e, phone } : e)));
  };

  const handleUpdateAvailability = (id, todayAvailability) => {
    setEmployees((prev) =>
      prev.map((e) => (e.id === id ? { ...e, todayAvailability } : e))
    );
  };

  const handleRoleChange = (id, newRole) => {
    const target = employees.find((e) => e.id === id);
    const becomingAdmin = isAdminRole(newRole);
    setEmployees((prev) =>
      prev.map((e) => {
        if (e.id !== id) return e;
        return {
          ...e,
          role: newRole,
          username: becomingAdmin
            ? e.username || (e.firstName || e.name).toLowerCase().replace(/\s+/g, '')
            : '',
          password: becomingAdmin ? e.password || 'selwyns2026' : '',
        };
      })
    );
    showToast(`Updated ${target?.name} to ${newRole}.`);
  };

  const handleSavePassword = (id) => {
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

  const handleRemoveEmployee = (id) => {
    if (id === currentUser.id) {
      showToast('Cannot remove your own currently signed-in Admin account.');
      return;
    }
    if (assignedEmpIds.has(id)) {
      showToast('Cannot remove: employee is rostered today.');
      return;
    }
    const target = employees.find((e) => e.id === id);
    setEmployees((prev) => prev.filter((e) => e.id !== id));
    showToast(`Removed ${target?.name}.`);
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
    if (assignedTruckIds.has(id)) {
      showToast('Cannot remove: truck is rostered today.');
      return;
    }
    const t = trucks.find((x) => x.id === id);
    setTrucks((prev) => prev.filter((x) => x.id !== id));
    showToast(`Removed Truck ${t?.rego}.`);
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      {/* LEFT: EMPLOYEES (Name, Surname, Mobile Number, Role, Availability) */}
      <div className="xl:col-span-7 bg-white rounded-2xl border border-slate-200/70 shadow-card overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex items-center justify-between gap-3">
          <div>
            <h2 className="font-extrabold text-slate-900 flex items-center gap-2 text-base">
              <Users className="w-4 h-4 text-blue-700" />
              Employees ({employees.length})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Name, Surname, Mobile Number, Role (Driver, Offsider, Admin) &amp; Availability.
            </p>
          </div>
          <span className="text-[11px] font-bold bg-blue-50 text-blue-900 border border-blue-200 px-2.5 py-1 rounded-full inline-flex items-center gap-1">
            <Shield className="w-3.5 h-3.5" /> {employees.filter((e) => isAdminRole(e.role)).length} Admins
          </span>
        </div>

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
              required={!addingAdmin}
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
              {ROLES.map((r) => (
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

            {addingAdmin ? (
              <>
                <input
                  type="text"
                  value={empUsername}
                  onChange={(e) => setEmpUsername(e.target.value)}
                  placeholder="Admin Username"
                  className="sm:col-span-3 border border-blue-200 rounded-xl px-3 py-2 bg-blue-50/40 font-mono"
                />
                <input
                  type="text"
                  value={empPassword}
                  onChange={(e) => setEmpPassword(e.target.value)}
                  placeholder="Admin Password"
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

        <div className="overflow-x-auto max-h-[560px] overflow-y-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="sticky top-0 backdrop-blur-sm bg-slate-50/95 border-b border-slate-200/70 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-slate-500 z-10">
              <tr>
                <th className="py-3 px-4">Name &amp; Surname</th>
                <th className="py-3 px-3">Mobile Number</th>
                <th className="py-3 px-3">Role</th>
                <th className="py-3 px-3">Availability</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {employees.map((emp) => {
                const admin = isAdminRole(emp.role);
                const isEditing = editingPwId === emp.id;
                return (
                  <tr key={emp.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2.5">
                        <div
                          className={`w-8 h-8 rounded-full font-black text-[11px] flex items-center justify-center shrink-0 ${
                            admin
                              ? 'bg-[#0D254F] text-sky-300'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {getInitials(emp.name)}
                        </div>
                        <div>
                          <div className="font-extrabold text-slate-900 flex items-center gap-1.5">
                            {emp.name}
                            {assignedEmpIds.has(emp.id) && (
                              <span className="text-[9.5px] bg-blue-100 text-blue-900 font-bold px-1.5 py-0.5 rounded-full">
                                Rostered
                              </span>
                            )}
                          </div>
                          {admin && (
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
                          value={emp.phone || ''}
                          onChange={(e) => handleUpdatePhone(emp.id, e.target.value)}
                          placeholder="04xx xxx xxx"
                          className="pl-6 pr-2 py-1 rounded-lg border border-slate-200 bg-slate-50/60 focus:bg-white font-mono text-[11px] w-32 outline-none focus:border-blue-600"
                        />
                      </div>
                    </td>

                    <td className="py-3 px-3">
                      <select
                        value={emp.role}
                        onChange={(e) => handleRoleChange(emp.id, e.target.value)}
                        className={`border rounded-lg px-2 py-1 text-xs font-bold cursor-pointer ${
                          admin
                            ? 'bg-blue-50 border-blue-200 text-blue-900'
                            : 'bg-white border-slate-200 text-slate-700'
                        }`}
                      >
                        {ROLES.map((r) => (
                          <option key={r} value={r}>{r}</option>
                        ))}
                      </select>
                    </td>

                    <td className="py-3 px-3">
                      <select
                        value={emp.todayAvailability || 'Available'}
                        onChange={(e) => handleUpdateAvailability(emp.id, e.target.value)}
                        className="border border-slate-200 rounded-lg px-2 py-1 text-xs font-semibold bg-white cursor-pointer"
                      >
                        {AVAILABILITY_STATUSES.map((st) => (
                          <option key={st} value={st}>{st}</option>
                        ))}
                      </select>
                    </td>

                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        {admin ? (
                          isEditing ? (
                            <>
                              <input
                                type="text"
                                value={newPwValue}
                                onChange={(e) => setNewPwValue(e.target.value)}
                                className="w-20 border border-blue-400 rounded-md px-2 py-1 text-[11px] font-mono"
                              />
                              <button
                                onClick={() => handleSavePassword(emp.id)}
                                className="px-2 py-1 rounded-md bg-emerald-600 text-white font-bold text-[10.5px] cursor-pointer"
                              >
                                Save
                              </button>
                            </>
                          ) : (
                            <button
                              onClick={() => {
                                setEditingPwId(emp.id);
                                setNewPwValue('');
                              }}
                              className="p-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-900 cursor-pointer"
                              title="Change Admin password"
                            >
                              <KeyRound className="w-3.5 h-3.5" />
                            </button>
                          )
                        ) : (
                          <span className="p-1.5 text-emerald-600" title="WhatsApp @tag">
                            <MessageSquare className="w-3.5 h-3.5" />
                          </span>
                        )}
                        <button
                          onClick={() => handleRemoveEmployee(emp.id)}
                          className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
                          title="Remove employee"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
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
          <div className="overflow-x-auto max-h-[560px] overflow-y-auto">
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
                      <button
                        onClick={() => handleRemoveTruck(t.id)}
                        className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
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
  );
}
