const LOCAL_SHARED_KEY = 'selwyns_d1_shared_v5';
const LOCAL_DAY_PREFIX = 'selwyns_d1_day_v5_';
const LOCAL_SESSION_KEY = 'selwyns_local_session_v5';

async function fetchJson(url, options = {}) {
  const res = await fetch(url, {
    credentials: 'same-origin',
    cache: 'no-store',
    ...options,
  });
  const ct = res.headers.get('content-type') || '';
  if (!ct.includes('application/json')) {
    return { apiAvailable: false, ok: false, status: res.status, data: null };
  }
  const data = await res.json();
  return { apiAvailable: true, ok: res.ok, status: res.status, data };
}

function readLocalShared() {
  try {
    const raw = localStorage.getItem(LOCAL_SHARED_KEY);
    return raw ? JSON.parse(raw) : { employees: [], trucks: [], serviceBookings: [] };
  } catch {
    return { employees: [], trucks: [], serviceBookings: [] };
  }
}

function writeLocalShared(shared) {
  try {
    localStorage.setItem(LOCAL_SHARED_KEY, JSON.stringify(shared));
  } catch {
    // ignore quota
  }
}

function readLocalDay(dateIso) {
  try {
    const raw = localStorage.getItem(`${LOCAL_DAY_PREFIX}${dateIso}`);
    return raw ? JSON.parse(raw) : { runs: [], issues: [] };
  } catch {
    return { runs: [], issues: [] };
  }
}

export async function checkAuthSession() {
  try {
    const r = await fetchJson('/api/auth/me');
    if (r.apiAvailable && r.ok) {
      return {
        mode: 'cloudflare-d1',
        authenticated: Boolean(r.data?.authenticated),
        user: r.data?.user || null,
        hasAdmins: Boolean(r.data?.hasAdmins),
      };
    }
  } catch {
    // local dev fallback
  }

  const isPortal = (r) => r === 'Supervisor' || r === 'Admin';
  const isActive = (e) => (e.status ? e.status === 'Active' : Boolean(e.active));
  const shared = readLocalShared();
  const savedId = localStorage.getItem(LOCAL_SESSION_KEY);
  const user = (shared.employees || []).find(
    (e) => e.id === savedId && isPortal(e.role) && isActive(e)
  ) || null;
  const hasAdmins = (shared.employees || []).some((e) => isPortal(e.role) && isActive(e));
  return {
    mode: 'local',
    authenticated: Boolean(user),
    user,
    hasAdmins,
  };
}

export async function apiLogin({ username, password }) {
  try {
    const r = await fetchJson('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    });
    if (r.apiAvailable) {
      if (r.ok) return { ok: true, user: r.data.user, mode: 'cloudflare-d1' };
      return { ok: false, error: r.data?.error || 'Sign in failed.' };
    }
  } catch {
    // fallback below
  }

  // Local dev fallback
  const shared = readLocalShared();
  const clean = username.trim().toLowerCase();
  const match = (shared.employees || []).find(
    (e) =>
      (e.status ? e.status === 'Active' : Boolean(e.active)) &&
      (e.role === 'Supervisor' || e.role === 'Admin') &&
      (e.username?.toLowerCase() === clean || e.name.toLowerCase() === clean)
  );
  if (!match) return { ok: false, error: 'Invalid username or password.' };
  if (match.password !== password) return { ok: false, error: 'Incorrect password.' };
  localStorage.setItem(LOCAL_SESSION_KEY, match.id);
  return { ok: true, user: match, mode: 'local' };
}

export async function apiLogout() {
  try {
    await fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' });
  } catch {
    // ignore
  }
  localStorage.removeItem(LOCAL_SESSION_KEY);
}

export async function loadWorkspace(dateIso) {
  try {
    const r = await fetchJson(`/api/workspace?date=${encodeURIComponent(dateIso)}`);
    if (r.apiAvailable) {
      if (r.ok) {
        return { source: 'cloudflare-d1', data: r.data.data, error: null };
      }
      if (r.status === 401) {
        return { source: 'cloudflare-d1', data: null, error: 'UNAUTHENTICATED' };
      }
      return { source: 'local', data: null, error: r.data?.error || `HTTP ${r.status}` };
    }
  } catch {
    // local dev fallback
  }

  const shared = readLocalShared();
  const day = readLocalDay(dateIso);
  return {
    source: 'local',
    data: {
      employees: shared.employees || [],
      trucks: shared.trucks || [],
      serviceBookings: shared.serviceBookings || [],
      timeOffRequests: shared.timeOffRequests || [],
      runs: day.runs || [],
      issues: Array.isArray(shared.issues) ? shared.issues : day.issues || [],
      ecoPlan: day.ecoPlan || { wave: '6:00AM', employeeIds: [], truckIds: [], notes: '' },
      standbyIds: day.standbyIds || [],
      rosterMeta: day.rosterMeta || { locked: false, savedBy: '', savedAt: '' },
      pinnedRosters: shared.pinnedRosters || {},
    },
    error: null,
  };
}

export async function saveWorkspace(payload) {
  const { dateIso, employees, trucks, serviceBookings, timeOffRequests, runs, issues, ecoPlan, standbyIds, rosterMeta } = payload;

  try {
    const r = await fetchJson('/api/workspace', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (r.apiAvailable) {
      if (r.ok) return { source: 'cloudflare-d1', error: null };
      return { source: 'cloudflare-d1', error: r.data?.error || `HTTP ${r.status}` };
    }
  } catch {
    // local dev fallback
  }

  // Local dev mirror (issues & pinnedRosters stay shared across dates)
  const existingShared = readLocalShared();
  writeLocalShared({
    ...existingShared,
    employees,
    trucks,
    serviceBookings,
    timeOffRequests,
    issues,
  });
  try {
    localStorage.setItem(
      `${LOCAL_DAY_PREFIX}${dateIso}`,
      JSON.stringify({ runs, ecoPlan, standbyIds, rosterMeta })
    );
  } catch {
    // ignore
  }
  return { source: 'local', error: null };
}

export async function patchRunCheckin(runId, { slot, time, undo = false }) {
  try {
    const r = await fetchJson(`/api/runs/${encodeURIComponent(runId)}/checkin`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ slot, time, undo }),
    });
    if (r.apiAvailable) {
      if (r.ok) return { apiHandled: true, ...r.data };
      return { apiHandled: true, ok: false, error: r.data?.error || `HTTP ${r.status}` };
    }
  } catch {
    // local dev fallback
  }
  return { apiHandled: false, ok: true };
}

export async function patchRunDepart(runId, { time }) {
  try {
    const r = await fetchJson(`/api/runs/${encodeURIComponent(runId)}/depart`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ time }),
    });
    if (r.apiAvailable) {
      if (r.ok) return { apiHandled: true, ...r.data };
      return { apiHandled: true, ok: false, error: r.data?.error || `HTTP ${r.status}` };
    }
  } catch {
    // local dev fallback
  }
  return { apiHandled: false, ok: true };
}

export async function patchRunSignoff(runId, payload) {
  try {
    const r = await fetchJson(`/api/runs/${encodeURIComponent(runId)}/signoff`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (r.apiAvailable) {
      if (r.ok) return { apiHandled: true, ...r.data };
      return { apiHandled: true, ok: false, error: r.data?.error || `HTTP ${r.status}` };
    }
  } catch {
    // local dev fallback
  }
  return { apiHandled: false, ok: true };
}

export async function savePinnedRoster(dayKey, payload) {
  try {
    const r = await fetchJson(`/api/pinned-rosters/${encodeURIComponent(dayKey)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (r.apiAvailable) {
      if (r.ok) return { ok: true, pin: r.data.pin, source: 'cloudflare-d1' };
      return { ok: false, error: r.data?.error || `HTTP ${r.status}` };
    }
  } catch {
    // local dev fallback
  }
  const shared = readLocalShared();
  const nextPin = {
    dayKey,
    runs: payload.runs || [],
    ecoPlan: payload.ecoPlan || { wave: '6:00AM', employeeIds: [], truckIds: [], notes: '' },
    standbyIds: payload.standbyIds || [],
    pinnedBy: payload.pinnedBy || 'Admin',
    pinnedAt: new Date().toISOString(),
  };
  writeLocalShared({
    ...shared,
    pinnedRosters: { ...(shared.pinnedRosters || {}), [dayKey]: nextPin },
  });
  return { ok: true, pin: nextPin, source: 'local' };
}

export async function deletePinnedRoster(dayKey) {
  try {
    const r = await fetchJson(`/api/pinned-rosters/${encodeURIComponent(dayKey)}`, {
      method: 'DELETE',
    });
    if (r.apiAvailable) {
      if (r.ok) return { ok: true, source: 'cloudflare-d1' };
      return { ok: false, error: r.data?.error || `HTTP ${r.status}` };
    }
  } catch {
    // local dev fallback
  }
  const shared = readLocalShared();
  const nextPins = { ...(shared.pinnedRosters || {}) };
  delete nextPins[dayKey];
  writeLocalShared({ ...shared, pinnedRosters: nextPins });
  return { ok: true, source: 'local' };
}
