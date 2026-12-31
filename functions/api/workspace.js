const ROW_ID = 'selwyns-main';

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

export async function onRequestGet({ env }) {
  if (!env.DB) {
    return json({ error: 'Cloudflare D1 binding DB is not configured.' }, 503);
  }
  const row = await env.DB.prepare(
    'SELECT payload, updated_at FROM workspace_state WHERE id = ?'
  )
    .bind(ROW_ID)
    .first();

  if (!row) {
    return json({ data: null, updatedAt: null });
  }
  return json({ data: JSON.parse(row.payload), updatedAt: row.updated_at });
}

export async function onRequestPut({ request, env }) {
  if (!env.DB) {
    return json({ error: 'Cloudflare D1 binding DB is not configured.' }, 503);
  }
  const body = await request.json();
  const now = new Date().toISOString();
  await env.DB.prepare(
    `INSERT INTO workspace_state (id, payload, updated_at)
     VALUES (?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET payload = excluded.payload, updated_at = excluded.updated_at`
  )
    .bind(ROW_ID, JSON.stringify(body), now)
    .run();

  return json({ ok: true, updatedAt: now });
}
