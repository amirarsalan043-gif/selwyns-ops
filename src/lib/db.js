const LOCAL_SHARED_KEY = 'selwyns_d1_shared_v4';
const LOCAL_DAY_PREFIX = 'selwyns_d1_day_v4_';

export async function loadWorkspace(dateIso) {
  try {
    const res = await fetch(`/api/workspace?date=${encodeURIComponent(dateIso)}`, {
      cache: 'no-store',
    });
    const contentType = res.headers.get('content-type') || '';
    if (res.ok && contentType.includes('application/json')) {
      const json = await res.json();
      return { source: 'cloudflare-d1', data: json.data, error: null };
    }
    if (contentType.includes('application/json')) {
      const errJson = await res.json();
      return { source: 'local', data: readLocal(dateIso), error: errJson.error || `HTTP ${res.status}` };
    }
  } catch {
    // Running locally without Worker API
  }

  return { source: 'local', data: readLocal(dateIso), error: null };
}

function readLocal(dateIso) {
  try {
    const sharedRaw = localStorage.getItem(LOCAL_SHARED_KEY);
    const dayRaw = localStorage.getItem(`${LOCAL_DAY_PREFIX}${dateIso}`);
    const shared = sharedRaw ? JSON.parse(sharedRaw) : null;
    const day = dayRaw ? JSON.parse(dayRaw) : null;
    if (!shared && !day) return null;
    return {
      employees: shared?.employees || [],
      trucks: shared?.trucks || [],
      serviceBookings: shared?.serviceBookings || [],
      runs: day?.runs || [],
      issues: day?.issues || [],
    };
  } catch {
    return null;
  }
}

export async function saveWorkspace(payload) {
  const { dateIso, employees, trucks, serviceBookings, runs, issues } = payload;

  try {
    localStorage.setItem(
      LOCAL_SHARED_KEY,
      JSON.stringify({ employees, trucks, serviceBookings })
    );
    localStorage.setItem(
      `${LOCAL_DAY_PREFIX}${dateIso}`,
      JSON.stringify({ runs, issues })
    );
  } catch {
    // ignore local quota
  }

  try {
    const res = await fetch('/api/workspace', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const contentType = res.headers.get('content-type') || '';
    if (res.ok && contentType.includes('application/json')) {
      return { source: 'cloudflare-d1', error: null };
    }
    if (contentType.includes('application/json')) {
      const errJson = await res.json();
      return { source: 'local', error: errJson.error || `HTTP ${res.status}` };
    }
  } catch {
    // local dev mode
  }

  return { source: 'local', error: null };
}

export function clearLocalCache() {
  localStorage.removeItem(LOCAL_SHARED_KEY);
  Object.keys(localStorage)
    .filter((k) => k.startsWith(LOCAL_DAY_PREFIX))
    .forEach((k) => localStorage.removeItem(k));
}
