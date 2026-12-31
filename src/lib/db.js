const LOCAL_STATE_KEY = 'selwyns_d1_workspace_v2';
const LOCAL_PDFS_KEY = 'selwyns_d1_pdfs_v2';

export async function loadWorkspace() {
  // 1. Try Cloudflare D1 Pages Function API
  try {
    const res = await fetch('/api/workspace', { cache: 'no-store' });
    if (res.ok) {
      const json = await res.json();
      let pdfs = [];
      try {
        const pdfRes = await fetch('/api/pdfs', { cache: 'no-store' });
        if (pdfRes.ok) {
          const pdfJson = await pdfRes.json();
          pdfs = pdfJson.pdfs || [];
        }
      } catch {
        // ignore
      }
      return { source: 'cloudflare-d1', data: json.data, pdfs };
    }
  } catch {
    // Running locally without Cloudflare Pages Functions — fall back cleanly
  }

  // 2. Fallback to localStorage
  try {
    const raw = localStorage.getItem(LOCAL_STATE_KEY);
    const rawPdfs = localStorage.getItem(LOCAL_PDFS_KEY);
    return {
      source: 'local',
      data: raw ? JSON.parse(raw) : null,
      pdfs: rawPdfs ? JSON.parse(rawPdfs) : [],
    };
  } catch {
    return { source: 'local', data: null, pdfs: [] };
  }
}

export async function saveWorkspace(payload) {
  // Keep fast local copy
  try {
    localStorage.setItem(LOCAL_STATE_KEY, JSON.stringify(payload));
  } catch {
    // ignore local quota
  }

  // Persist to Cloudflare D1 when hosted on Cloudflare Pages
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

export async function saveArchivedPdf(entry) {
  // Try Cloudflare D1 first
  try {
    const res = await fetch('/api/pdfs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(entry),
    });
    if (res.ok) {
      return { savedToCloud: true };
    }
  } catch {
    // local fallback
  }

  try {
    const raw = localStorage.getItem(LOCAL_PDFS_KEY);
    const list = raw ? JSON.parse(raw) : [];
    const next = [entry, ...list.filter((p) => p.fileName !== entry.fileName)].slice(0, 12);
    localStorage.setItem(LOCAL_PDFS_KEY, JSON.stringify(next));
  } catch {
    // ignore local quota
  }
  return { savedToCloud: false };
}

export async function fetchArchivedPdfDataUrl(entry) {
  if (entry.dataUrl) return entry.dataUrl;
  try {
    const res = await fetch(`/api/pdfs/${encodeURIComponent(entry.id)}`);
    if (res.ok) {
      const json = await res.json();
      return json.dataUrl || null;
    }
  } catch {
    // ignore
  }
  return null;
}

export async function deleteArchivedPdfRecord(id) {
  try {
    await fetch(`/api/pdfs/${encodeURIComponent(id)}`, { method: 'DELETE' });
  } catch {
    // ignore
  }
  try {
    const raw = localStorage.getItem(LOCAL_PDFS_KEY);
    if (raw) {
      const next = JSON.parse(raw).filter((p) => p.id !== id);
      localStorage.setItem(LOCAL_PDFS_KEY, JSON.stringify(next));
    }
  } catch {
    // ignore
  }
}

export function clearLocalCache() {
  localStorage.removeItem(LOCAL_STATE_KEY);
  localStorage.removeItem(LOCAL_PDFS_KEY);
}
