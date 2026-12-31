function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

export async function onRequestGet({ params, env }) {
  if (!env.DB) {
    return json({ error: 'Cloudflare D1 binding DB is not configured.' }, 503);
  }
  const row = await env.DB.prepare(
    'SELECT file_name AS fileName, pdf_data_url AS dataUrl FROM eod_pdfs WHERE id = ?'
  )
    .bind(params.id)
    .first();

  if (!row) return json({ error: 'PDF not found' }, 404);
  return json(row);
}

export async function onRequestDelete({ params, env }) {
  if (!env.DB) {
    return json({ error: 'Cloudflare D1 binding DB is not configured.' }, 503);
  }
  await env.DB.prepare('DELETE FROM eod_pdfs WHERE id = ?')
    .bind(params.id)
    .run();
  return json({ ok: true });
}
