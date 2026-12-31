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
  const { results } = await env.DB.prepare(
    `SELECT id, file_name AS fileName, date_iso AS dateIso, date_label AS dateLabel,
            saved_by AS savedBy, saved_at AS savedAt, run_count AS runCount,
            total_stops AS totalStops, return_rows AS returnRows
     FROM eod_pdfs
     ORDER BY date_iso DESC, id DESC
     LIMIT 100`
  ).all();

  return json({ pdfs: results || [] });
}

export async function onRequestPost({ request, env }) {
  if (!env.DB) {
    return json({ error: 'Cloudflare D1 binding DB is not configured.' }, 503);
  }
  const body = await request.json();
  const {
    id,
    fileName,
    dateIso,
    dateLabel,
    savedBy,
    savedAt,
    runCount = 0,
    totalStops = 0,
    returnRows = 0,
    dataUrl,
  } = body;

  // Replace existing PDF for the same fileName if re-saved on the same day
  await env.DB.prepare('DELETE FROM eod_pdfs WHERE file_name = ?')
    .bind(fileName)
    .run();

  await env.DB.prepare(
    `INSERT INTO eod_pdfs
      (id, file_name, date_iso, date_label, saved_by, saved_at, run_count, total_stops, return_rows, pdf_data_url)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(
      id,
      fileName,
      dateIso,
      dateLabel,
      savedBy,
      savedAt,
      runCount,
      totalStops,
      returnRows,
      dataUrl
    )
    .run();

  return json({ ok: true, id });
}
