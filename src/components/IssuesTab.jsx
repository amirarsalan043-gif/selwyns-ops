import { useState } from 'react';
import {
  ShieldAlert,
  CheckCircle2,
  Plus,
  UserCheck,
  Search,
  Lock,
  Crown,
  RotateCcw,
  Calendar,
  Clock,
} from 'lucide-react';
import {
  ISSUE_CATEGORIES,
  isSupervisorRole,
  getTodayIso,
} from '../data/initialData';

export default function IssuesTab({
  dateIso,
  dateLabel,
  trucks,
  issues,
  addIssue,
  onResolveIssue,
  onReopenIssue,
  currentUser,
  showToast,
}) {
  const isSupervisor = isSupervisorRole(currentUser?.role);
  const todayIso = getTodayIso();

  const [issueView, setIssueView] = useState('Open'); // 'Open' | 'Resolved'
  const [search, setSearch] = useState('');
  const [issueTruck, setIssueTruck] = useState(trucks[0]?.rego || 'GENERAL');
  const [issueCategory, setIssueCategory] = useState(ISSUE_CATEGORIES[0]);
  const [issueSummary, setIssueSummary] = useState('');
  const [issueNotes, setIssueNotes] = useState('');

  const openIssues = issues.filter((i) => i.status !== 'Resolved');
  const resolvedIssues = issues.filter((i) => i.status === 'Resolved');
  const loggedTodayCount = issues.filter(
    (i) => (i.issueDate || dateIso) === dateIso
  ).length;

  const activeList = issueView === 'Open' ? openIssues : resolvedIssues;
  const filtered = activeList.filter((iss) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      (iss.truckRego || '').toLowerCase().includes(q) ||
      (iss.category || '').toLowerCase().includes(q) ||
      (iss.summary || '').toLowerCase().includes(q) ||
      (iss.notes || '').toLowerCase().includes(q) ||
      (iss.handledBy || '').toLowerCase().includes(q) ||
      (iss.issueDate || '').includes(q)
    );
  });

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
    setIssueView('Open');
    showToast(`Issue logged under ${currentUser.name} — stays Open until Supervisor resolves.`);
  };

  return (
    <div className="space-y-6">
      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200/70 shadow-card p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500">
              Open Issues
            </span>
            <span className="w-9 h-9 rounded-xl bg-red-50 text-red-600 ring-1 ring-inset ring-red-100 flex items-center justify-center">
              <ShieldAlert className="w-4 h-4" />
            </span>
          </div>
          <div className="text-[28px] leading-none font-bold tracking-tight text-red-600 mt-3 tabular-nums">
            {openIssues.length}
          </div>
          <div className="text-xs text-slate-500 mt-0.5">
            Stays open across days until Supervisor resolves
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/70 shadow-card p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500">
              Resolved Issues
            </span>
            <span className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 ring-1 ring-inset ring-emerald-100 flex items-center justify-center">
              <CheckCircle2 className="w-4 h-4" />
            </span>
          </div>
          <div className="text-[28px] leading-none font-bold tracking-tight text-emerald-600 mt-3 tabular-nums">
            {resolvedIssues.length}
          </div>
          <div className="text-xs text-slate-500 mt-0.5">
            Signed off &amp; archived by Supervisor
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/70 shadow-card p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500">
              Logged on Selected Date
            </span>
            <span className="w-9 h-9 rounded-xl bg-blue-50 text-blue-700 ring-1 ring-inset ring-blue-100 flex items-center justify-center">
              <Calendar className="w-4 h-4" />
            </span>
          </div>
          <div className="text-[28px] leading-none font-bold tracking-tight text-slate-900 mt-3 tabular-nums">
            {loggedTodayCount}
          </div>
          <div className="text-xs text-slate-500 mt-0.5 truncate">{dateLabel}</div>
        </div>
      </div>

      {/* Log New Issue Form (Admins & Supervisors) */}
      <div className="bg-white rounded-2xl border border-slate-200/70 shadow-card overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-extrabold text-slate-900 text-base flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-red-600" />
              Log an Issue ({currentUser.name})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Both Admins &amp; Supervisors can log issues. Only the <strong>Supervisor</strong> can mark an issue as Resolved.
            </p>
          </div>
          {isSupervisor ? (
            <span className="inline-flex items-center gap-1 text-[11px] font-bold bg-navy-800 text-sky-200 px-3 py-1 rounded-full">
              <Crown className="w-3.5 h-3.5" /> Supervisor — Can Resolve
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold bg-slate-100 text-slate-600 px-3 py-1 rounded-full">
              <Lock className="w-3 h-3" /> Log Only (Supervisor resolves)
            </span>
          )}
        </div>

        <form
          onSubmit={handleLogIssue}
          className="p-5 bg-slate-50/60 grid grid-cols-1 md:grid-cols-12 gap-3 text-xs items-end"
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
                <option key={t.id} value={t.rego}>
                  {t.rego}
                </option>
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
              placeholder="Describe what happened..."
              className="w-full border border-slate-200 rounded-xl px-3 py-2 bg-white outline-none focus:border-blue-600"
            />
          </div>

          <div className="md:col-span-3">
            <label className="block font-bold text-slate-700 mb-1">Notes / Action Taken</label>
            <input
              type="text"
              value={issueNotes}
              onChange={(e) => setIssueNotes(e.target.value)}
              placeholder="Optional details..."
              className="w-full border border-slate-200 rounded-xl px-3 py-2 bg-white outline-none focus:border-blue-600"
            />
          </div>

          <div className="md:col-span-1">
            <button
              type="submit"
              className="w-full py-2 rounded-xl bg-red-600 hover:bg-red-700 shadow-sm shadow-red-900/15 text-white font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Log
            </button>
          </div>
        </form>
      </div>

      {/* OPEN ISSUES / RESOLVED ISSUES TABS */}
      <div className="bg-white rounded-2xl border border-slate-200/70 shadow-card overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center bg-slate-100/90 ring-1 ring-slate-200/70 p-1 rounded-xl text-xs font-semibold">
            <button
              type="button"
              onClick={() => setIssueView('Open')}
              className={`px-3.5 py-1.5 rounded-lg inline-flex items-center gap-1.5 cursor-pointer transition ${
                issueView === 'Open'
                  ? 'bg-red-600 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              Open Issues
              <span
                className={`text-[10.5px] font-bold px-1.5 py-0.2 rounded-full ${
                  issueView === 'Open' ? 'bg-white/20 text-white' : 'bg-red-100 text-red-700'
                }`}
              >
                {openIssues.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setIssueView('Resolved')}
              className={`px-3.5 py-1.5 rounded-lg inline-flex items-center gap-1.5 cursor-pointer transition ${
                issueView === 'Resolved'
                  ? 'bg-navy-800 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              Resolved Issues
              <span
                className={`text-[10.5px] font-bold px-1.5 py-0.2 rounded-full ${
                  issueView === 'Resolved'
                    ? 'bg-white/20 text-emerald-300'
                    : 'bg-emerald-100 text-emerald-800'
                }`}
              >
                {resolvedIssues.length}
              </span>
            </button>
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={`Search ${issueView.toLowerCase()} issues...`}
              className="pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 text-xs bg-slate-50 focus:bg-white outline-none focus:border-blue-600 w-60"
            />
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-400">
            {issueView === 'Open'
              ? 'No open issues! Everything is currently resolved.'
              : 'No resolved issues yet. Once the Supervisor marks an open issue as Resolved, it moves here.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200/70 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-slate-500">
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-3">Truck</th>
                  <th className="py-3 px-3">Category</th>
                  <th className="py-3 px-3">Issue &amp; Notes</th>
                  <th className="py-3 px-3">Logged By</th>
                  {issueView === 'Resolved' && <th className="py-3 px-3">Resolved By</th>}
                  <th className="py-3 px-4 text-right">
                    {issueView === 'Open' ? 'Action' : 'Status'}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((iss) => {
                  const isCarryover =
                    iss.status !== 'Resolved' && iss.issueDate && iss.issueDate < todayIso;
                  return (
                    <tr key={iss.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="font-bold text-slate-800 tabular-nums">
                          {iss.issueDate || dateIso}
                        </div>
                        <div className="text-[10.5px] text-slate-400 tabular-nums inline-flex items-center gap-1">
                          <Clock className="w-2.5 h-2.5" /> {iss.timestamp || '—'}
                        </div>
                        {isCarryover && (
                          <div className="mt-1">
                            <span className="text-[9.5px] font-bold px-1.5 py-0.5 rounded bg-red-100 text-red-700">
                              Carryover
                            </span>
                          </div>
                        )}
                      </td>

                      <td className="py-3 px-3 font-black text-slate-900 whitespace-nowrap">
                        {iss.truckRego || 'GENERAL'}
                      </td>

                      <td className="py-3 px-3 whitespace-nowrap">
                        <span className="font-bold px-2 py-0.5 rounded-md bg-slate-100 text-slate-700">
                          {iss.category}
                        </span>
                      </td>

                      <td className="py-3 px-3 max-w-md">
                        <div className="font-semibold text-slate-900">{iss.summary}</div>
                        {iss.notes && (
                          <div className="text-[11px] text-slate-500 mt-0.5">{iss.notes}</div>
                        )}
                      </td>

                      <td className="py-3 px-3 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1 font-bold text-blue-900 bg-blue-50 border border-blue-200 px-2.5 py-0.5 rounded-full">
                          <UserCheck className="w-3 h-3" /> {iss.handledBy}
                        </span>
                      </td>

                      {issueView === 'Resolved' && (
                        <td className="py-3 px-3 whitespace-nowrap">
                          <div className="inline-flex items-center gap-1 font-bold text-emerald-900 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
                            <Crown className="w-3 h-3 text-emerald-700" />
                            {iss.resolvedBy || 'Supervisor'}
                          </div>
                          {iss.resolvedAt && (
                            <div className="text-[10px] text-slate-400 mt-0.5 tabular-nums">
                              {new Date(iss.resolvedAt).toLocaleString('en-AU', {
                                day: 'numeric',
                                month: 'short',
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </div>
                          )}
                        </td>
                      )}

                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {issueView === 'Open' ? (
                          isSupervisor ? (
                            <button
                              type="button"
                              onClick={() => onResolveIssue(iss.id)}
                              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] inline-flex items-center gap-1 shadow-xs cursor-pointer"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" /> Mark Resolved
                            </button>
                          ) : (
                            <span
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-red-50 border border-red-200 text-red-700 font-bold text-[10.5px]"
                              title="Only Supervisor can mark issues as Resolved"
                            >
                              <Lock className="w-3 h-3" /> Open · Supervisor Only
                            </span>
                          )
                        ) : (
                          <div className="inline-flex items-center gap-1.5">
                            <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[11px]">
                              Resolved
                            </span>
                            {isSupervisor && (
                              <button
                                type="button"
                                onClick={() => onReopenIssue(iss.id)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-blue-700 hover:bg-blue-50 cursor-pointer"
                                title="Reopen issue (Supervisor)"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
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
          </div>
        )}
      </div>
    </div>
  );
}
