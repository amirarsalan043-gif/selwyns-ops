const LOCAL_SHARED_KEY = 'selwyns_d1_shared_v3';
const LOCAL_DAY_PREFIX = 'selwyns_d1_day_v3_';

export async function loadWorkspace(dateIso) {
  // 1. Try Cloudflare D1 Pages Function API
  try {
    const res = await fetch(`/api/workspace?date=${encodeURIComponent(dateIso)}`, {
      cache: 'no-store',
    });
    if (res.ok) {
      const json = await res.json();
      return { source: 'cloudflare-d1', data: json.data };
    }
  } catch {
    // Running locally without Cloudflare Pages Functions
  }

  // 2. Fallback to localStorage (shared staff/trucks/service + per-date runs/issues)
  try {
    const sharedRaw = localStorage.getItem(LOCAL_SHARED_KEY);
    const dayRaw = localStorage.getItem(`${LOCAL_DAY_PREFIX}${dateIso}`);
    const shared = sharedRaw ? JSON.parse(sharedRaw) : null;
    const day = dayRaw ? JSON.parse(dayRaw) : null;
    if (!shared && !day) return { source: 'local', data: null };
    return {
      source: 'local',
      data: {
        employees: shared?.employees || [],
        trucks: shared?.trucks || [],
        serviceBookings: shared?.serviceBookings || [],
        runs: day?.runs || [],
        issues: day?.issues || [],
      },
    };
  } catch {
    return { source: 'local', data: null };
  }
}

export async function saveWorkspace(payload) {
  const { dateIso, employees, trucks, serviceBookings, runs, issues } = payload;

  // Keep fast local mirror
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
    // ignore storage limits
  }

  // Sync atomically to Cloudflare D1 relational tables
  try {
    const res = await fetch('/api/workspace', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.ok) return 'cloudflare-d1';
  } catch {
    // local mode
  }
  return 'local';
}

export function clearLocalCache() {
  localStorage.removeItem(LOCAL_SHARED_KEY);
  Object.keys(localStorage)
    .filter((k) => k.startsWith(LOCAL_DAY_PREFIX))
    .forEach((k) => localStorage.removeItem(k));
}
