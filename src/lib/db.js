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

  const shared = readLocalShared();
  const savedId = localStorage.getItem(LOCAL_SESSION_KEY);
  const user = (shared.employees || []).find(
    (e) => e.id === savedId && e.role === 'Admin' && e.active
  ) || null;
  const hasAdmins = (shared.employees || []).some((e) => e.role === 'Admin' && e.active);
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
      e.active &&
      e.role === 'Admin' &&
      (e.username?.toLowerCase() === clean || e.name.toLowerCase() === clean)
  );
  if (!match) return { ok: false, error: 'Admin account not found. Click Sign Up.' };
  if (match.password !== password) return { ok: false, error: 'Incorrect password.' };
  localStorage.setItem(LOCAL_SESSION_KEY, match.id);
  return { ok: true, user: match, mode: 'local' };
}

export async function apiSignup({ firstName, surname, phone, username, password }) {
  try {
    const r = await fetchJson('/api/auth/signup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ firstName, surname, phone, username, password }),
    });
    if (r.apiAvailable) {
      if (r.ok) return { ok: true, user: r.data.user, mode: 'cloudflare-d1' };
      return { ok: false, error: r.data?.error || 'Sign up failed.' };
    }
  } catch {
    // fallback below
  }

  // Local dev fallback
  const shared = readLocalShared();
  const cleanUser = username.trim().toLowerCase();
  if ((shared.employees || []).some((e) => e.username?.toLowerCase() === cleanUser)) {
    return { ok: false, error: 'That username is already taken.' };
  }
  const newAdmin = {
    id: `emp-${Date.now()}`,
    firstName: firstName.trim(),
    surname: surname.trim(),
    name: `${firstName.trim()} ${surname.trim()}`.trim().toUpperCase(),
    username: cleanUser,
    password: password.trim(),
    phone: phone.trim(),
    role: 'Admin',
    active: true,
    todayAvailability: 'Available',
    weeklyAvail: { Mon: true, Tue: true, Wed: true, Thu: true, Fri: true, Sat: true, Sun: false },
    availNote: '',
  };
  writeLocalShared({
    ...shared,
    employees: [newAdmin, ...(shared.employees || [])],
  });
  localStorage.setItem(LOCAL_SESSION_KEY, newAdmin.id);
  return { ok: true, user: newAdmin, mode: 'local' };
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
      runs: day.runs || [],
      issues: day.issues || [],
    },
    error: null,
  };
}

export async function saveWorkspace(payload) {
  const { dateIso, employees, trucks, serviceBookings, runs, issues } = payload;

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

  // Local dev mirror
  writeLocalShared({ employees, trucks, serviceBookings });
  try {
    localStorage.setItem(
      `${LOCAL_DAY_PREFIX}${dateIso}`,
      JSON.stringify({ runs, issues })
    );
  } catch {
    // ignore
  }
  return { source: 'local', error: null };
}
