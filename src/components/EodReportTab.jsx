import { useState, useRef } from 'react';
import {
  Download,
  Edit3,
  Check,
  ShieldAlert,
  Plus,
  UserCheck,
  Zap,
  FileDown,
  FolderDown,
  CheckCircle2,
  Lock,
  RotateCcw,
} from 'lucide-react';
import {
  formatTime12,
  calcDurationHours,
  formatReturnsList,
  ISSUE_CATEGORIES,
  isSupervisorRole,
  getLateMinutes,
  formatLateBadge,
} from '../data/initialData';
import { downloadExactEodPdf } from '../lib/eodPdf';
import ReturnsBuilder from './ReturnsBuilder';

export default function EodReportTab({
  dateIso,
  dateLabel,
  runs,
  setRuns,
  employees,
  trucks,
  issues,
  addIssue,
  onResolveIssue,
  onReopenIssue,
  ecoTeam,
  standby,
  currentUser,
  showToast,
}) {
  const isSupervisor = isSupervisorRole(currentUser?.role);
  const [editMode, setEditMode] = useState(false);
  const [issueView, setIssueView] = useState('Open'); // 'Open' | 'Resolved'
  const [showNewIssue, setShowNewIssue] = useState(false);
  const [issueTruck, setIssueTruck] = useState(trucks[0]?.rego || 'GENERAL');
  const [issueCategory, setIssueCategory] = useState('Redel / Return');
  const [issueSummary, setIssueSummary] = useState('');
  const [issueNotes, setIssueNotes] = useState('');
  const [exportingPdf, setExportingPdf] = useState(false);
  const eodCardRef = useRef(null);

  const empById = Object.fromEntries(employees.map((e) => [e.id, e]));
  const truckById = Object.fromEntries(trucks.map((t) => [t.id, t]));

  const totalStops = runs.reduce((s, r) => s + (Number(r.stops) || 0), 0);
  const returnRows = runs.filter((r) => r.redelStatus !== 'CLEAN').length;
  const pendingCount = runs.filter((r) => !r.signedOff).length;
  const lateCrewCount = runs.reduce((cnt, r) => {
    const drvLate = getLateMinutes(r.wave, r.driverSignIn || r.signIn) >= 15 ? 1 : 0;
    const offLate = getLateMinutes(r.wave, r.offsiderSignIn) >= 15 ? 1 : 0;
    return cnt + drvLate + offLate;
  }, 0);

  // All unresolved issues stay visible across days; EOD PDF columns stay scoped to selected dateIso
  const openIssuesList = issues.filter((i) => i.status !== 'Resolved');
  const resolvedIssuesList = issues.filter((i) => i.status === 'Resolved');
  const displayedIssues = issueView === 'Open' ? openIssuesList : resolvedIssuesList;
  const openIssues = openIssuesList.length;

  const dateIssues = issues.filter((i) => !i.issueDate || i.issueDate === dateIso);
  const handlersSummary = Object.entries(
    dateIssues.reduce((acc, iss) => {
      acc[iss.handledBy] = (acc[iss.handledBy] || 0) + 1;
      return acc;
    }, {})
  );

  const editRunField = (runId, field, value) => {
    setRuns((prev) =>
      prev.map((r) => {
        if (r.id !== runId) return r;
        const patch = { [field]: value, lastEditedBy: currentUser.name };
        if (field === 'signIn' || field === 'driverSignIn' || field === 'offsiderSignIn') {
          patch.signInSource = `EDITED:${currentUser.name}`;
          if (field === 'driverSignIn') patch.signIn = value;
        }
        if (field === 'endTrip') {
          patch.endTripSource = `EDITED:${currentUser.name}`;
          patch.signedOff = Boolean(value);
        }
        return { ...r, ...patch };
      })
    );
  };

  const editRunReturns = (runId, nextReturns) => {
    setRuns((prev) =>
      prev.map((r) =>
        r.id === runId
          ? {
              ...r,
              returns: nextReturns,
              redelStatus: nextReturns.length > 0 ? 'ISSUE' : 'CLEAN',
              redelText: formatReturnsList(nextReturns),
              lastEditedBy: currentUser.name,
            }
          : r
      )
    );
  };

  const handleLogIssue = (e) => {
    e.preventDefault();
    if (!issueSummary.trim()) return;
    addIssue({
      issueDate: dateIso,
      truckRego: issueTruck || 'GENERAL',
      category: issueCategory,
      summary: issueSummary.trim(),
      handledBy: currentUser.name,
      handlerRole: currentUser.role,
      status: 'Open',
      notes: issueNotes.trim() || '',
    });
    setIssueSummary('');
    setIssueNotes('');
    setShowNewIssue(false);
    setIssueView('Open');
    showToast(`Issue logged under ${currentUser.name} — stays Open until Supervisor resolves.`);
  };

  const handleDownloadPdf = async (chooseFolder = false) => {
    setExportingPdf(true);
    try {
      if (editMode) {
        setEditMode(false);
        await new Promise((r) => setTimeout(r, 120));
      }
      const res = await downloadExactEodPdf(eodCardRef.current, dateIso, {
        chooseFolder,
      });
      if (!res?.cancelled) {
        showToast(
          res.savedViaPicker
            ? `Saved ${res.fileName} to your selected folder.`
            : `Downloaded ${res.fileName} to your local Downloads folder.`
        );
      }
    } catch (err) {
      console.error(err);
      showToast('Could not generate PDF. Please try again.');
    } finally {
      setExportingPdf(false);
    }
  };

  const exportPayrollCsv = async (chooseFolder = false) => {
    const rows = [
      ['Date', 'Role', 'Employee', 'FarEye Login', 'Truck', 'Wave', 'Sign In', 'Late (+15m)', 'Sign Off', 'Hours'],
    ];
    runs.forEach((r) => {
      const rego = truckById[r.truckId]?.rego || '';
      const drv = empById[r.driverId];
      const off = empById[r.offsiderId];
      const drvStart = r.driverSignIn || r.signIn || '';
      const offStart = r.offsiderSignIn || r.signIn || '';
      const drvLate = getLateMinutes(r.wave, drvStart);
      const offLate = getLateMinutes(r.wave, offStart);
      if (drv) {
        rows.push([
          dateLabel, 'Driver', drv.name, r.loginOverride || drv.name,
          rego, r.wave, drvStart, drvLate >= 15 ? `LATE (${formatLateBadge(drvLate)})` : 'On Time',
          r.endTrip || 'PENDING', calcDurationHours(drvStart, r.endTrip),
        ]);
      }
      if (off) {
        rows.push([
          dateLabel, 'Offsider', off.name, '', rego, r.wave, offStart,
          offLate >= 15 ? `LATE (${formatLateBadge(offLate)})` : 'On Time',
          r.endTrip || 'PENDING', calcDurationHours(offStart, r.endTrip),
        ]);
      }
    });
    const csv = rows
      .map((row) => row.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const fileName = `Selwyns-Payroll-${dateIso}.csv`;
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });

    if (chooseFolder && typeof window.showSaveFilePicker === 'function') {
      try {
        const handle = await window.showSaveFilePicker({
          suggestedName: fileName,
          types: [
            {
              description: 'CSV Spreadsheet',
              accept: { 'text/csv': ['.csv'] },
            },
          ],
        });
        const writable = await handle.createWritable();
        await writable.write(blob);
        await writable.close();
        showToast(`Saved ${fileName} to your selected folder.`);
        return;
      } catch (err) {
        if (err?.name === 'AbortError') return;
      }
    }

    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = fileName;
    a.click();
    showToast(`Downloaded ${fileName} to your local Downloads folder.`);
  };

  const supportsFolderPicker =
    typeof window !== 'undefined' && typeof window.showSaveFilePicker === 'function';

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-extrabold text-slate-900">
            End of Day Report &amp; Daily Issues
          </h2>
          <p className="text-xs text-slate-500">
            Downloads ONLY the dark-blue EOD sheet below as an exact colour-matched PDF straight to your local folder.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setEditMode((v) => !v)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition ${
              editMode
                ? 'bg-blue-600 text-white shadow-xs'
                : 'bg-white border border-slate-200 text-slate-800 hover:bg-slate-50'
            }`}
          >
            {editMode ? <Check className="w-3.5 h-3.5" /> : <Edit3 className="w-3.5 h-3.5" />}
            {editMode ? 'Done Editing' : 'Edit EOD Live'}
          </button>
          <button
            onClick={() => exportPayrollCsv(supportsFolderPicker)}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-white border border-slate-200 hover:bg-slate-50 text-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            {supportsFolderPicker ? 'Save Payroll CSV to Folder...' : 'Payroll CSV'}
          </button>
          {supportsFolderPicker && (
            <button
              onClick={() => handleDownloadPdf(true)}
              disabled={exportingPdf}
              className="px-3.5 py-2 rounded-xl text-xs font-bold bg-white border border-blue-200 hover:bg-blue-50 text-blue-900 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <FolderDown className="w-4 h-4 text-blue-700" /> Save PDF to Folder...
            </button>
          )}
          <button
            onClick={() => handleDownloadPdf(false)}
            disabled={exportingPdf}
            className="px-4 py-2 rounded-xl text-xs font-semibold bg-navy-800 hover:bg-navy-700 shadow-sm shadow-navy-900/15 text-white inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            <FileDown className="w-4 h-4 text-sky-300" />
            {exportingPdf ? 'Building PDF...' : 'Download EOD PDF'}
          </button>
        </div>
      </div>

      {/* ADMIN ISSUE HANDLER LOG */}
      <div className="bg-white rounded-2xl border border-slate-200/70 shadow-card overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3 bg-slate-50/70">
          <div className="flex flex-wrap items-center gap-2.5">
            <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-red-600" />
              Daily Issues &amp; Admin Ownership ({openIssues} Open)
            </h3>
            <div className="inline-flex items-center bg-slate-100/90 ring-1 ring-slate-200/70 p-0.5 rounded-xl text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => setIssueView('Open')}
                className={`px-2.5 py-1 rounded-lg cursor-pointer ${
                  issueView === 'Open'
                    ? 'bg-red-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Open ({openIssues})
              </button>
              <button
                type="button"
                onClick={() => setIssueView('Resolved')}
                className={`px-2.5 py-1 rounded-lg cursor-pointer ${
                  issueView === 'Resolved'
                    ? 'bg-navy-800 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Resolved ({resolvedIssuesList.length})
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {handlersSummary.map(([name, count]) => (
                <span
                  key={name}
                  className="inline-flex items-center gap-1 text-[11px] font-bold bg-blue-50 border border-blue-200 text-blue-900 px-2.5 py-0.5 rounded-full"
                >
                  <UserCheck className="w-3 h-3" /> {name}: {count}
                </span>
              ))}
            </div>
          </div>
          <button
            onClick={() => setShowNewIssue((v) => !v)}
            className="no-print px-3.5 py-2 rounded-xl text-xs font-semibold bg-red-600 hover:bg-red-700 shadow-sm shadow-red-900/15 text-white inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Log Issue ({currentUser.name})
          </button>
        </div>

        {showNewIssue && (
          <form
            onSubmit={handleLogIssue}
            className="no-print p-4 bg-blue-50/40 border-b border-blue-100 grid grid-cols-1 md:grid-cols-12 gap-3 text-xs"
          >
            <div className="md:col-span-2">
              <label className="block font-bold text-slate-700 mb-1">Truck</label>
              <select
                value={issueTruck}
                onChange={(e) => setIssueTruck(e.target.value)}
                className="w-full border border-slate-200 rounded-xl px-2.5 py-2 bg-white font-bold"
              >
                <option value="GENERAL">GENERAL</option>
                {trucks.map((t) => (
                  <option key={t.id} value={t.rego}>{t.rego}</option>
                ))}
              </select>
            </div>
            <div className="md:col-span-2">
              <label className="block font-bold text-slate-700 mb-1">Category</label>
              <select
                value={issueCategory}
                onChange={(e) => setIssueCategory(e.target.value)}
                className="w-full border border-slate-200 rounded-xl px-2.5 py-2 bg-white font-semibold"
              >
                {ISSUE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
            <div className="md:col-span-4">
              <label className="block font-bold text-slate-700 mb-1">Issue Summary</label>
              <input
                type="text"
                required
                value={issueSummary}
                onChange={(e) => setIssueSummary(e.target.value)}
                placeholder="Describe issue..."
                className="w-full border border-slate-200 rounded-xl px-3 py-2 bg-white"
              />
            </div>
            <div className="md:col-span-3">
              <label className="block font-bold text-slate-700 mb-1">Notes</label>
              <input
                type="text"
                value={issueNotes}
                onChange={(e) => setIssueNotes(e.target.value)}
                placeholder="Action taken..."
                className="w-full border border-slate-200 rounded-xl px-3 py-2 bg-white"
              />
            </div>
            <div className="md:col-span-1 flex items-end">
              <button
                type="submit"
                className="w-full py-2 rounded-xl bg-navy-800 hover:bg-navy-700 shadow-sm shadow-navy-900/15 text-white font-bold cursor-pointer"
              >
                Save
              </button>
            </div>
          </form>
        )}

        {displayedIssues.length === 0 ? (
          <div className="p-5 text-xs text-slate-500">
            {issueView === 'Open'
              ? 'No open issues! All issues have been resolved.'
              : 'No resolved issues yet. Once the Supervisor marks an open issue as Resolved, it moves here.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200/70 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-slate-500">
                  <th className="py-2.5 px-4">Date</th>
                  <th className="py-2.5 px-3">Truck</th>
                  <th className="py-2.5 px-3">Category</th>
                  <th className="py-2.5 px-3">Issue &amp; Notes</th>
                  <th className="py-2.5 px-3">Logged By</th>
                  <th className="py-2.5 px-4 text-right">
                    {issueView === 'Open' ? 'Action' : 'Resolved'}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {displayedIssues.map((iss) => (
                  <tr key={iss.id}>
                    <td className="py-2.5 px-4 whitespace-nowrap text-slate-600 tabular-nums">
                      <div className="font-bold text-slate-800">{iss.issueDate || dateIso}</div>
                      <div className="text-[10px] text-slate-400">{iss.timestamp}</div>
                    </td>
                    <td className="py-2.5 px-3 font-black text-slate-900">{iss.truckRego}</td>
                    <td className="py-2.5 px-3">
                      <span className="font-bold px-2 py-0.5 rounded-md bg-slate-100 text-slate-700">
                        {iss.category}
                      </span>
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="font-semibold text-slate-900">{iss.summary}</div>
                      {iss.notes && <div className="text-[11px] text-slate-500">{iss.notes}</div>}
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="inline-flex items-center gap-1 font-bold text-blue-900 bg-blue-50 border border-blue-200 px-2.5 py-0.5 rounded-full">
                        <UserCheck className="w-3 h-3" /> {iss.handledBy}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-right whitespace-nowrap">
                      {issueView === 'Open' ? (
                        isSupervisor ? (
                          <button
                            type="button"
                            onClick={() => onResolveIssue(iss.id)}
                            className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                          >
                            <CheckCircle2 className="w-3 h-3" /> Mark Resolved
                          </button>
                        ) : (
                          <span
                            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-red-50 border border-red-200 text-red-700 font-bold text-[10.5px]"
                            title="Only Supervisor can mark issues as Resolved"
                          >
                            <Lock className="w-3 h-3" /> Supervisor Only
                          </span>
                        )
                      ) : (
                        <div className="inline-flex items-center gap-1.5">
                          <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[11px]">
                            {iss.resolvedBy ? `Resolved · ${iss.resolvedBy}` : 'Resolved'}
                          </span>
                          {isSupervisor && (
                            <button
                              type="button"
                              onClick={() => onReopenIssue(iss.id)}
                              className="p-1 rounded-md text-slate-400 hover:text-blue-700 hover:bg-blue-50 cursor-pointer"
                              title="Reopen issue (Supervisor)"
                            >
                              <RotateCcw className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* EXACT SELWYNS EOD REPORT SHEET (ONLY THIS ELEMENT IS EXPORTED TO PDF!) */}
      <div
        ref={eodCardRef}
        className="bg-white border-2 border-[#0D254F] rounded-2xl overflow-hidden shadow-xs"
      >
        <div className="grid grid-cols-1 md:grid-cols-12 bg-[#0D254F] text-white border-b-2 border-[#0D254F]">
          <div className="md:col-span-6 p-4 flex items-center gap-3.5">
            <img
              src="/selwyns-icon.png?v=2"
              alt="Selwyns Transport"
              className="w-11 h-11 rounded-xl border border-white/20 shadow-xs object-cover shrink-0"
            />
            <div>
              <div className="text-[10px] font-extrabold tracking-widest text-sky-300">
                SELWYNS TRANSPORT · END OF DAY OPERATIONS REPORT
              </div>
              <div className="text-xl font-black mt-0.5">{dateLabel}</div>
            </div>
          </div>
          <div className="md:col-span-2 p-4 border-t md:border-t-0 md:border-l border-white/15 flex flex-col items-center justify-center">
            <div className="text-[10px] text-blue-200 font-bold">STOPS / RETURNS</div>
            <div className="text-2xl font-black text-sky-300 tabular-nums">
              {totalStops} / {returnRows}
            </div>
          </div>
          <div className="md:col-span-4 p-4 border-t md:border-t-0 md:border-l border-white/15 text-xs flex flex-col justify-center gap-1">
            <div>
              Active Runs: <strong>{runs.length}</strong> &nbsp;|&nbsp; Signed Off:{' '}
              <strong>
                {runs.length - pendingCount}/{runs.length}
              </strong>
              {lateCrewCount > 0 && (
                <>
                  {' '}&nbsp;|&nbsp; Late:{' '}
                  <strong className="text-red-300">{lateCrewCount}</strong>
                </>
              )}
            </div>
            <div>
              Issue Admins:{' '}
              <strong className="text-sky-300">
                {handlersSummary.map(([n]) => n).join(', ') || currentUser.name}
              </strong>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="bg-[#13356E] text-white text-[10.5px] uppercase">
                <th className="p-2 border border-blue-900">Wave</th>
                <th className="p-2 border border-blue-900 text-left">Driver &amp; Offsider</th>
                <th className="p-2 border border-blue-900">Type</th>
                <th className="p-2 border border-blue-900">Rego</th>
                <th className="p-2 border border-blue-900 text-left">Area</th>
                <th className="p-2 border border-blue-900">Vol &amp; Stops</th>
                <th className="p-2 border border-blue-900">Start</th>
                <th className="p-2 border border-blue-900">Depart</th>
                <th className="p-2 border border-blue-900">End Trip</th>
                <th className="p-2 border border-blue-900">Hours</th>
                <th className="p-2 border border-blue-900">Redel / Return</th>
                <th className="p-2 border border-blue-900">Fuel, TB &amp; DRL</th>
                <th className="p-2 border border-blue-900">Dmg</th>
                <th className="p-2 border border-blue-900">Admin</th>
              </tr>
            </thead>
            <tbody>
              {runs.length === 0 ? (
                <tr>
                  <td colSpan={14} className="p-8 text-center text-slate-500">
                    No runs rostered yet for {dateLabel}. Add runs on the <strong>Roster</strong> tab and they will populate here automatically.
                  </td>
                </tr>
              ) : (
                runs.map((r) => {
                  const trk = truckById[r.truckId];
                  const drv = empById[r.driverId];
                  const off = empById[r.offsiderId];
                  const truckIssues = dateIssues.filter((i) => i.truckRego === trk?.rego);
                  const handlerNames = [...new Set(truckIssues.map((i) => i.handledBy))];
                  const drvStart = r.driverSignIn || r.signIn || '';
                  const offStart = r.offsiderSignIn || '';
                  const drvLateMins = getLateMinutes(r.wave, drvStart);
                  const offLateMins = getLateMinutes(r.wave, offStart);
                  const rowHasLate = drvLateMins >= 15 || offLateMins >= 15;

                  return (
                    <tr key={r.id}>
                      <td className="p-2 border border-slate-200 bg-blue-50 font-extrabold text-center text-blue-950">
                        {r.wave}
                      </td>

                      <td className="p-2 border border-slate-200">
                        {editMode ? (
                          <div className="space-y-1">
                            <select
                              value={r.driverId}
                              onChange={(e) => editRunField(r.id, 'driverId', e.target.value)}
                              className="border rounded px-1 py-0.5 text-xs font-bold w-full"
                            >
                              <option value="">-- Driver --</option>
                              {employees.map((e) => (
                                <option key={e.id} value={e.id}>{e.name}</option>
                              ))}
                            </select>
                            <select
                              value={r.offsiderId}
                              onChange={(e) => editRunField(r.id, 'offsiderId', e.target.value)}
                              className="border rounded px-1 py-0.5 text-xs w-full"
                            >
                              <option value="">-- Offsider --</option>
                              {employees.map((e) => (
                                <option key={e.id} value={e.id}>{e.name}</option>
                              ))}
                            </select>
                          </div>
                        ) : (
                          <>
                            <div className="font-extrabold text-slate-900">
                              {drv?.name || 'TBD'}{' '}
                              {r.loginOverride && (
                                <span className="text-[10px] bg-blue-100 text-blue-900 px-1 rounded">
                                  LOGIN: {r.loginOverride}
                                </span>
                              )}
                            </div>
                            <div className="text-slate-600 font-semibold">{off?.name || 'TBD'}</div>
                          </>
                        )}
                      </td>

                      <td className="p-2 border border-slate-200 text-center font-bold">
                        {trk?.type || '10T'}
                      </td>
                      <td className="p-2 border border-slate-200 text-center">
                        <div className="font-black">{trk?.rego || 'TBD'}</div>
                        <div className="text-[9px] font-mono text-slate-400">{r.id}</div>
                      </td>
                      <td
                        className={`p-2 border border-slate-200 font-bold ${
                          r.adhoc ? 'bg-blue-50 text-blue-950' : ''
                        }`}
                      >
                        {r.area || '—'}
                      </td>
                      <td className="p-2 border border-slate-200 text-center font-bold">
                        {r.adhoc ? 'ADHOC' : `${r.volPct}% - ${r.stops} STOPS`}
                      </td>

                      <td
                        className={`p-2 border border-slate-200 text-center tabular-nums ${
                          !editMode && rowHasLate ? 'bg-red-50/70' : ''
                        }`}
                      >
                        {editMode ? (
                          <div className="space-y-1">
                            <input
                              type="time"
                              value={r.driverSignIn || r.signIn || ''}
                              onChange={(e) => editRunField(r.id, 'driverSignIn', e.target.value)}
                              title="Driver Sign-In"
                              className="border rounded px-1 py-0.5 text-xs font-bold block mx-auto"
                            />
                            <input
                              type="time"
                              value={r.offsiderSignIn || ''}
                              onChange={(e) => editRunField(r.id, 'offsiderSignIn', e.target.value)}
                              title="Offsider Sign-In"
                              className="border rounded px-1 py-0.5 text-xs block mx-auto"
                            />
                          </div>
                        ) : (
                          <div className="space-y-0.5">
                            <div
                              className={`font-bold flex items-center justify-center gap-1 flex-wrap ${
                                drvLateMins >= 15 ? 'text-red-700' : 'text-slate-900'
                              }`}
                            >
                              <span>{formatTime12(drvStart)}</span>
                              {drvLateMins >= 15 && (
                                <span className="text-[8.5px] font-black px-1 py-0.2 rounded bg-red-600 text-white leading-tight">
                                  LATE {formatLateBadge(drvLateMins)}
                                </span>
                              )}
                            </div>
                            <div
                              className={`font-semibold flex items-center justify-center gap-1 flex-wrap ${
                                offLateMins >= 15 ? 'text-red-700' : 'text-slate-600'
                              }`}
                            >
                              <span>{formatTime12(offStart)}</span>
                              {offLateMins >= 15 && (
                                <span className="text-[8.5px] font-black px-1 py-0.2 rounded bg-red-600 text-white leading-tight">
                                  LATE {formatLateBadge(offLateMins)}
                                </span>
                              )}
                            </div>
                            {r.signInSource === 'AUTO' && (r.driverSignIn || r.offsiderSignIn) && (
                              <span className="text-[9px] text-emerald-700 font-bold inline-flex items-center gap-0.5">
                                <Zap className="w-2.5 h-2.5" /> Auto
                              </span>
                            )}
                            {r.signInSource?.startsWith('EDITED:') && (
                              <span className="text-[9px] text-blue-700 font-bold block">
                                ✏️ {r.signInSource.replace('EDITED:', '')}
                              </span>
                            )}
                          </div>
                        )}
                      </td>

                      <td className="p-2 border border-slate-200 text-center tabular-nums">
                        {editMode ? (
                          <input
                            type="time"
                            value={r.depart}
                            onChange={(e) => editRunField(r.id, 'depart', e.target.value)}
                            className="border rounded px-1 py-0.5 text-xs"
                          />
                        ) : (
                          formatTime12(r.depart)
                        )}
                      </td>

                      <td
                        className={`p-2 border border-slate-200 text-center tabular-nums ${
                          !r.signedOff ? 'bg-red-50 text-red-800' : ''
                        }`}
                      >
                        {editMode ? (
                          <input
                            type="time"
                            value={r.endTrip}
                            onChange={(e) => editRunField(r.id, 'endTrip', e.target.value)}
                            className="border rounded px-1 py-0.5 text-xs font-bold"
                          />
                        ) : r.signedOff ? (
                          <div>
                            <div className="font-black">{formatTime12(r.endTrip)}</div>
                            {r.endTripSource === 'AUTO' && (
                              <span className="text-[9.5px] text-emerald-700 font-bold inline-flex items-center gap-0.5">
                                <Zap className="w-2.5 h-2.5" /> Auto
                              </span>
                            )}
                            {r.endTripSource?.startsWith('EDITED:') && (
                              <span className="text-[9.5px] text-blue-700 font-bold block">
                                ✏️ {r.endTripSource.replace('EDITED:', '')}
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="font-extrabold">PENDING</span>
                        )}
                      </td>

                      <td className="p-2 border border-slate-200 text-center font-bold tabular-nums">
                        <div>{calcDurationHours(r.driverSignIn || r.signIn, r.endTrip)}</div>
                        <div className="text-slate-500 font-semibold">
                          {calcDurationHours(r.offsiderSignIn, r.endTrip)}
                        </div>
                      </td>

                      <td
                        className={`p-2 border border-slate-200 font-bold text-center whitespace-pre-line ${
                          editMode
                            ? 'bg-white text-slate-900 min-w-[230px]'
                            : r.redelStatus === 'CLEAN'
                            ? 'bg-emerald-600 text-white'
                            : 'bg-red-600 text-white'
                        }`}
                      >
                        {editMode ? (
                          <ReturnsBuilder
                            compact
                            items={Array.isArray(r.returns) ? r.returns : []}
                            onChange={(next) => editRunReturns(r.id, next)}
                          />
                        ) : (
                          r.redelText
                        )}
                      </td>

                      <td
                        className={`p-2 border border-slate-200 font-bold text-center ${
                          r.gearCheck === 'ON BOARD'
                            ? 'bg-emerald-600 text-white'
                            : 'bg-red-600 text-white'
                        }`}
                      >
                        {editMode ? (
                          <select
                            value={r.gearCheck}
                            onChange={(e) => editRunField(r.id, 'gearCheck', e.target.value)}
                            className="bg-white text-slate-900 rounded px-1 py-0.5 text-[11px]"
                          >
                            <option value="ON BOARD">ON BOARD</option>
                            <option value="NO TOOL BAG">NO TOOL BAG</option>
                            <option value="NO DRILL">NO DRILL</option>
                            <option value="NO FUEL CARD">NO FUEL CARD</option>
                          </select>
                        ) : (
                          r.gearCheck
                        )}
                      </td>

                      <td
                        className={`p-2 border border-slate-200 font-bold text-center ${
                          r.damage === 'N'
                            ? 'bg-emerald-600 text-white'
                            : 'bg-red-600 text-white'
                        }`}
                      >
                        {editMode ? (
                          <select
                            value={r.damage}
                            onChange={(e) => editRunField(r.id, 'damage', e.target.value)}
                            className="bg-white text-slate-900 rounded px-1 py-0.5 text-[11px]"
                          >
                            <option value="N">N</option>
                            <option value="Y">Y</option>
                          </select>
                        ) : (
                          r.damage
                        )}
                      </td>

                      <td className="p-2 border border-slate-200 text-center font-bold text-blue-900 bg-blue-50/40">
                        {handlerNames.length > 0 ? handlerNames.join(', ') : '—'}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Bottom Standby + Eco Team + Legend */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 p-4 bg-slate-50 border-t-2 border-[#0D254F] text-xs">
          <div className="md:col-span-7 space-y-3">
            <table className="w-full border-collapse bg-white">
              <thead>
                <tr className="bg-[#0D254F] text-white text-[10.5px]">
                  <th className="p-1.5 border border-blue-950 text-left">STANDBY / COVERED (IN)</th>
                  <th className="p-1.5 border border-blue-950 text-left">ABSENT / LEAVE / RDO (OUT)</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="p-2 border border-slate-200 font-bold text-emerald-800">
                    {standby.in.join(' · ') || 'None'}
                  </td>
                  <td className="p-2 border border-slate-200 font-bold bg-red-50 text-red-900">
                    {standby.out.join(' · ') || 'None'}
                  </td>
                </tr>
              </tbody>
            </table>

            {ecoTeam.length > 0 && (
              <table className="w-full border-collapse bg-white">
                <thead>
                  <tr className="bg-[#0D254F] text-white text-[10.5px]">
                    <th className="p-1.5 border border-blue-950 text-left w-28">ECO TEAM</th>
                    <th className="p-1.5 border border-blue-950 text-left">ASSIGNED YARD TRUCKS</th>
                  </tr>
                </thead>
                <tbody>
                  {ecoTeam.map((eco) => (
                    <tr key={eco.lead}>
                      <td className="p-1.5 border border-slate-200 font-extrabold">{eco.lead}</td>
                      <td className="p-1.5 border border-slate-200 font-mono text-[11px]">
                        {eco.trucks}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <div className="md:col-span-5 bg-white border border-slate-200 rounded-xl p-3 flex flex-col justify-between text-[11px]">
            <div>
              <div className="bg-[#0D254F] text-white font-bold px-2.5 py-1 rounded-md text-[10.5px] mb-2">
                LEGEND &amp; RULES
              </div>
              <div className="grid grid-cols-2 gap-1 font-semibold text-slate-800">
                <div><strong>F / FAILED</strong> = Undelivered</div>
                <div><strong>S/O</strong> = Swap Over</div>
                <div><strong>CO</strong> = Collect Only</div>
                <div><strong>ML</strong> = Multi Leg</div>
                <div><strong>TRN</strong> = Transfer</div>
                <div><strong>RO</strong> = Return Only</div>
                <div><strong>D</strong> = Damaged</div>
              </div>
            </div>
            <div className="mt-2 pt-2 border-t border-slate-100 text-slate-500 space-y-1">
              <div>• Any order rebooked, cancelled, COA, or undelivered is marked <strong>FAILED</strong>.</div>
              <div>• Swapovers &amp; collections always require an <strong>HDCR form</strong>.</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
