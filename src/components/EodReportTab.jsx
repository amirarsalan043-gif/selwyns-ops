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
  FileText,
  Trash2,
  Cloud,
} from 'lucide-react';
import { formatTime12, calcDurationHours, formatReturnsList } from '../data/initialData';
import { generateExactCardPdf } from '../lib/eodPdf';
import {
  saveArchivedPdf,
  fetchArchivedPdfDataUrl,
  deleteArchivedPdfRecord,
} from '../lib/db';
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
  toggleIssueStatus,
  ecoTeam,
  standby,
  savedPdfs,
  setSavedPdfs,
  currentUser,
  showToast,
}) {
  const [editMode, setEditMode] = useState(false);
  const [showNewIssue, setShowNewIssue] = useState(false);
  const [issueTruck, setIssueTruck] = useState(trucks[0]?.rego || '');
  const [issueCategory, setIssueCategory] = useState('Redel / Return');
  const [issueSummary, setIssueSummary] = useState('');
  const [issueNotes, setIssueNotes] = useState('');
  const [savingPdf, setSavingPdf] = useState(false);
  const eodCardRef = useRef(null);

  const empById = Object.fromEntries(employees.map((e) => [e.id, e]));
  const truckById = Object.fromEntries(trucks.map((t) => [t.id, t]));

  const totalStops = runs.reduce((s, r) => s + (Number(r.stops) || 0), 0);
  const returnRows = runs.filter((r) => r.redelStatus !== 'CLEAN').length;
  const pendingCount = runs.filter((r) => !r.signedOff).length;
  const openIssues = issues.filter((i) => i.status === 'Open').length;

  const handlersSummary = Object.entries(
    issues.reduce((acc, iss) => {
      acc[iss.handledBy] = (acc[iss.handledBy] || 0) + 1;
      return acc;
    }, {})
  );

  const editRunField = (runId, field, value) => {
    setRuns((prev) =>
      prev.map((r) => {
        if (r.id !== runId) return r;
        const patch = { [field]: value, lastEditedBy: currentUser.name };
        if (field === 'signIn') patch.signInSource = `EDITED:${currentUser.name}`;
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
      truckRego: issueTruck || trucks[0]?.rego || 'GENERAL',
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
    showToast(`Issue logged under ${currentUser.name}.`);
  };

  // Captures ONLY the exact EOD Report card pixel-for-pixel into a landscape PDF, downloads it, and saves to Cloudflare D1 / Archive
  const handleSaveAndDownloadPdf = async () => {
    setSavingPdf(true);
    const wasEditing = editMode;
    try {
      if (wasEditing) {
        setEditMode(false);
        // Wait one frame so live inputs revert to clean report cells before capture
        await new Promise((r) => setTimeout(r, 120));
      }

      const { fileName, dataUrl } = await generateExactCardPdf(
        eodCardRef.current,
        dateIso
      );

      const entry = {
        id: `pdf-${Date.now()}`,
        fileName,
        dateIso,
        dateLabel,
        savedBy: currentUser.name,
        savedAt: new Date().toLocaleString('en-AU', {
          day: '2-digit',
          month: 'short',
          hour: '2-digit',
          minute: '2-digit',
        }),
        runCount: runs.length,
        totalStops,
        returnRows,
        dataUrl,
      };

      const { savedToCloud } = await saveArchivedPdf(entry);

      setSavedPdfs((prev) => [
        { ...entry, cloudSaved: savedToCloud, dataUrl: savedToCloud ? '' : dataUrl },
        ...prev.filter((p) => p.fileName !== fileName),
      ]);

      showToast(
        savedToCloud
          ? `Saved ${fileName} to Cloudflare D1 & downloaded!`
          : `Saved ${fileName} to PDF Archive & downloaded!`
      );
    } catch (err) {
      console.error(err);
      showToast('Could not generate PDF. Please try again.');
    } finally {
      setSavingPdf(false);
    }
  };

  const reDownloadArchivedPdf = async (entry) => {
    const dataUrl = await fetchArchivedPdfDataUrl(entry);
    if (!dataUrl) {
      showToast('Could not fetch archived PDF.');
      return;
    }
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = entry.fileName;
    a.click();
    showToast(`Downloaded ${entry.fileName}.`);
  };

  const deleteArchivedPdf = async (id) => {
    await deleteArchivedPdfRecord(id);
    setSavedPdfs((prev) => prev.filter((p) => p.id !== id));
    showToast('Removed PDF from archive.');
  };

  const exportPayrollCsv = () => {
    const rows = [
      ['Date', 'Role', 'Employee', 'FarEye Login', 'Truck', 'Wave', 'Sign In', 'Sign Off', 'Hours'],
    ];
    runs.forEach((r) => {
      const rego = truckById[r.truckId]?.rego || '';
      const drv = empById[r.driverId];
      const off = empById[r.offsiderId];
      const hrs = calcDurationHours(r.signIn, r.endTrip);
      if (drv) {
        rows.push([
          dateLabel, 'Driver', drv.name, r.loginOverride || drv.farEyeLogin || drv.name,
          rego, r.wave, r.signIn, r.endTrip || 'PENDING', hrs,
        ]);
      }
      if (off) {
        rows.push([
          dateLabel, 'Offsider', off.name, '', rego, r.wave, r.signIn, r.endTrip || 'PENDING', hrs,
        ]);
      }
    });
    const csv = rows
      .map((row) => row.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `Selwyns-Payroll-${dateIso}.csv`;
    a.click();
    showToast('Payroll CSV downloaded.');
  };

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-extrabold text-slate-900">
            End of Day Report &amp; Permanent PDF Archive
          </h2>
          <p className="text-xs text-slate-500">
            Always generates &amp; saves a branded 1-page landscape PDF copy for your manager.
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
            onClick={exportPayrollCsv}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-white border border-slate-200 hover:bg-slate-50 text-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> Payroll CSV
          </button>
          <button
            onClick={handleSaveAndDownloadPdf}
            disabled={savingPdf}
            className="px-4 py-2 rounded-xl text-xs font-bold bg-[#0D254F] hover:bg-[#13356E] text-white inline-flex items-center gap-1.5 shadow-xs cursor-pointer disabled:opacity-60"
          >
            <FileDown className="w-4 h-4 text-sky-300" />
            {savingPdf ? 'Saving PDF...' : 'Save & Download EOD PDF'}
          </button>
        </div>
      </div>

      {/* SAVED EOD PDF ARCHIVE */}
      <div className="no-print bg-white rounded-2xl border border-slate-200/80 overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-blue-50/40">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-blue-700" />
            <h3 className="font-bold text-slate-900 text-sm">
              Saved EOD PDF Archive ({savedPdfs.length})
            </h3>
          </div>
          <span className="text-[11px] font-semibold text-slate-500">
            Every saved EOD PDF is stored here for instant re-download
          </span>
        </div>

        {savedPdfs.length === 0 ? (
          <div className="p-5 text-xs text-slate-500 flex items-center justify-between flex-wrap gap-3">
            <span>
              No EOD PDFs archived yet. Click <strong>Save &amp; Download EOD PDF</strong> above to generate and store today&apos;s official PDF report.
            </span>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {savedPdfs.map((pdf) => (
              <div
                key={pdf.id}
                className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs hover:bg-slate-50/70"
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-red-50 border border-red-200 text-red-600 font-black text-[10px] flex items-center justify-center shrink-0">
                    PDF
                  </div>
                  <div>
                    <div className="font-extrabold text-slate-900 flex items-center gap-2">
                      {pdf.fileName}
                      {pdf.cloudSaved && (
                        <span className="inline-flex items-center gap-1 text-[10px] bg-blue-50 text-blue-800 px-2 py-0.5 rounded-full font-bold">
                          <Cloud className="w-3 h-3" /> Cloudflare D1
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {pdf.dateLabel} · {pdf.runCount} runs · {pdf.totalStops} stops / {pdf.returnRows} returns · Saved by <strong>{pdf.savedBy}</strong> ({pdf.savedAt})
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => reDownloadArchivedPdf(pdf)}
                    className="px-3 py-1.5 rounded-lg bg-[#0D254F] hover:bg-[#13356E] text-white font-bold text-[11px] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 text-sky-300" /> Download PDF
                  </button>
                  <button
                    onClick={() => deleteArchivedPdf(pdf.id)}
                    className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
                    title="Delete archived PDF"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ADMIN ISSUE HANDLER LOG */}
      <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3 bg-slate-50/70">
          <div className="flex flex-wrap items-center gap-2.5">
            <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-red-600" />
              Daily Issues &amp; Admin Ownership ({openIssues} Open)
            </h3>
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
            className="no-print px-3 py-1.5 rounded-xl text-xs font-bold bg-red-600 hover:bg-red-700 text-white inline-flex items-center gap-1.5 cursor-pointer"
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
                <option>Redel / Return</option>
                <option>Missing Equipment</option>
                <option>Damage Reported</option>
                <option>Late Sign-Off</option>
                <option>Mid-Day Crew Swap</option>
                <option>Login Cover</option>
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
                className="w-full py-2 rounded-xl bg-[#0D254F] hover:bg-[#13356E] text-white font-bold cursor-pointer"
              >
                Save
              </button>
            </div>
          </form>
        )}

        {issues.length === 0 ? (
          <div className="p-5 text-xs text-slate-500">
            No issues logged for {dateLabel}. Click <strong>Log Issue</strong> if any returns, gear issues, or swaps occur.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-100 text-[10.5px] uppercase text-slate-400">
                  <th className="py-2.5 px-4">Truck</th>
                  <th className="py-2.5 px-3">Category</th>
                  <th className="py-2.5 px-3">Issue &amp; Notes</th>
                  <th className="py-2.5 px-3">Admin</th>
                  <th className="py-2.5 px-3">Time</th>
                  <th className="py-2.5 px-4 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {issues.map((iss) => (
                  <tr key={iss.id}>
                    <td className="py-2.5 px-4 font-black text-slate-900">{iss.truckRego}</td>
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
                    <td className="py-2.5 px-3 text-slate-500 tabular-nums">{iss.timestamp}</td>
                    <td className="py-2.5 px-4 text-right">
                      <button
                        onClick={() => toggleIssueStatus(iss.id)}
                        className={`px-2.5 py-0.5 rounded-full font-bold text-[11px] cursor-pointer ${
                          iss.status === 'Resolved'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-red-100 text-red-800'
                        }`}
                      >
                        {iss.status}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* LIVE SELWYNS EOD REPORT SHEET (ONLY THIS CARD IS CAPTURED INTO THE PDF!) */}
      <div
        ref={eodCardRef}
        className="bg-white border-2 border-[#0D254F] rounded-2xl overflow-hidden shadow-xs"
      >
        <div className="grid grid-cols-1 md:grid-cols-12 bg-[#0D254F] text-white border-b-2 border-[#0D254F]">
          <div className="md:col-span-6 p-4">
            <div className="text-[10px] font-extrabold tracking-widest text-sky-300">
              SELWYNS TRANSPORT · END OF DAY OPERATIONS REPORT
            </div>
            <div className="text-xl font-black mt-0.5">{dateLabel}</div>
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
                  const truckIssues = issues.filter((i) => i.truckRego === trk?.rego);
                  const handlerNames = [...new Set(truckIssues.map((i) => i.handledBy))];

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
                      <td className="p-2 border border-slate-200 text-center font-black">
                        {trk?.rego || 'TBD'}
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

                      <td className="p-2 border border-slate-200 text-center tabular-nums">
                        {editMode ? (
                          <input
                            type="time"
                            value={r.signIn}
                            onChange={(e) => editRunField(r.id, 'signIn', e.target.value)}
                            className="border rounded px-1 py-0.5 text-xs font-bold"
                          />
                        ) : (
                          <div>
                            <div className="font-bold">{formatTime12(r.signIn)}</div>
                            {r.signInSource === 'AUTO' && (
                              <span className="text-[9.5px] text-emerald-700 font-bold inline-flex items-center gap-0.5">
                                <Zap className="w-2.5 h-2.5" /> Auto
                              </span>
                            )}
                            {r.signInSource?.startsWith('EDITED:') && (
                              <span className="text-[9.5px] text-blue-700 font-bold block">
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
                        {calcDurationHours(r.signIn, r.endTrip)}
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
                    <th className="p-1.5 border border-blue-950 text-left">ECO YARD TRUCKS</th>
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
              <div>• Any rebooked, cancelled, COA, or undelivered order is marked <strong>FAILED</strong>.</div>
              <div>• Swapovers &amp; collections always require an <strong>HDCR form</strong>.</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
