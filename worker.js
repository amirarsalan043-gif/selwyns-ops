function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function safeParse(str, fallback) {
  try {
    return str ? JSON.parse(str) : fallback;
  } catch {
    return fallback;
  }
}

async function handleGetWorkspace(request, env) {
  if (!env.DB) {
    return json({ error: 'Cloudflare D1 binding DB is not configured.' }, 503);
  }

  const url = new URL(request.url);
  const dateIso =
    url.searchParams.get('date') || new Date().toISOString().slice(0, 10);

  const [empRes, trkRes, runRes, issRes, srvRes] = await env.DB.batch([
    env.DB.prepare('SELECT * FROM employees ORDER BY role ASC, name ASC'),
    env.DB.prepare('SELECT * FROM trucks ORDER BY rego ASC'),
    env.DB.prepare('SELECT * FROM daily_runs WHERE run_date = ? ORDER BY rowid ASC').bind(dateIso),
    env.DB.prepare('SELECT * FROM daily_issues WHERE issue_date = ? ORDER BY rowid DESC').bind(dateIso),
    env.DB.prepare('SELECT * FROM service_bookings ORDER BY date DESC, rowid DESC'),
  ]);

  const employees = (empRes.results || []).map((r) => ({
    id: r.id,
    name: r.name,
    username: r.username || '',
    password: r.password || '',
    phone: r.phone || '',
    role: r.role,
    farEyeLogin: r.far_eye_login || '',
    active: Boolean(r.active),
    todayAvailability: r.today_availability || 'Available',
    weeklyAvail: safeParse(r.weekly_avail, {
      Mon: true, Tue: true, Wed: true, Thu: true, Fri: true, Sat: true, Sun: false,
    }),
    availNote: r.avail_note || '',
  }));

  const trucks = (trkRes.results || []).map((r) => ({
    id: r.id,
    rego: r.rego,
    type: r.type || '10T',
    status: r.status || 'Available',
    odometerKm: Number(r.odometer_km) || 0,
    nextServiceKm: Number(r.next_service_km) || 10000,
    nextServiceDate: r.next_service_date || '',
    regoExpiry: r.rego_expiry || '',
    coiExpiry: r.coi_expiry || '',
  }));

  const runs = (runRes.results || []).map((r) => ({
    id: r.id,
    wave: r.wave || '6:00AM',
    truckId: r.truck_id || '',
    driverId: r.driver_id || '',
    offsiderId: r.offsider_id || '',
    loginOverride: r.login_override || '',
    area: r.area || '',
    volPct: Number(r.vol_pct) || 0,
    stops: Number(r.stops) || 0,
    adhoc: Boolean(r.adhoc),
    signIn: r.sign_in || '',
    signInSource: r.sign_in_source || '',
    depart: r.depart || '',
    endTrip: r.end_trip || '',
    endTripSource: r.end_trip_source || '',
    returns: safeParse(r.returns_json, []),
    redelStatus: r.redel_status || 'CLEAN',
    redelText: r.redel_text || 'CLEAN SHEET',
    gearCheck: r.gear_check || 'ON BOARD',
    damage: r.damage || 'N',
    signedOff: Boolean(r.signed_off),
    lastEditedBy: r.last_edited_by || '',
  }));

  const issues = (issRes.results || []).map((r) => ({
    id: r.id,
    truckRego: r.truck_rego || '',
    category: r.category,
    summary: r.summary,
    handledBy: r.handled_by,
    handlerRole: r.handler_role || 'Admin',
    timestamp: r.timestamp || '',
    status: r.status || 'Open',
    notes: r.notes || '',
  }));

  const serviceBookings = (srvRes.results || []).map((r) => ({
    id: r.id,
    truckId: r.truck_id || '',
    truckRego: r.truck_rego,
    date: r.date,
    mechanic: r.mechanic,
    jobType: r.job_type,
    estCostAud: Number(r.est_cost_aud) || 0,
    status: r.status || 'Scheduled',
    bookedBy: r.booked_by,
    notes: r.notes || '',
  }));

  return json({
    dateIso,
    data: { employees, trucks, runs, issues, serviceBookings },
  });
}

async function handlePutWorkspace(request, env) {
  if (!env.DB) {
    return json({ error: 'Cloudflare D1 binding DB is not configured.' }, 503);
  }

  const body = await request.json();
  const {
    dateIso,
    employees = [],
    trucks = [],
    runs = [],
    issues = [],
    serviceBookings = [],
  } = body;

  const targetDate = dateIso || new Date().toISOString().slice(0, 10);

  const stmts = [
    env.DB.prepare('DELETE FROM employees'),
    env.DB.prepare('DELETE FROM trucks'),
    env.DB.prepare('DELETE FROM daily_runs WHERE run_date = ?').bind(targetDate),
    env.DB.prepare('DELETE FROM daily_issues WHERE issue_date = ?').bind(targetDate),
    env.DB.prepare('DELETE FROM service_bookings'),
  ];

  for (const e of employees) {
    stmts.push(
      env.DB.prepare(
        `INSERT INTO employees
          (id, name, username, password, phone, role, far_eye_login, active, today_availability, weekly_avail, avail_note)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).bind(
        e.id,
        e.name,
        e.username || '',
        e.password || '',
        e.phone || '',
        e.role,
        e.farEyeLogin || '',
        e.active ? 1 : 0,
        e.todayAvailability || 'Available',
        JSON.stringify(e.weeklyAvail || {}),
        e.availNote || ''
      )
    );
  }

  for (const t of trucks) {
    stmts.push(
      env.DB.prepare(
        `INSERT INTO trucks
          (id, rego, type, status, odometer_km, next_service_km, next_service_date, rego_expiry, coi_expiry)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).bind(
        t.id,
        t.rego,
        t.type || '10T',
        t.status || 'Available',
        Number(t.odometerKm) || 0,
        Number(t.nextServiceKm) || 10000,
        t.nextServiceDate || '',
        t.regoExpiry || '',
        t.coiExpiry || ''
      )
    );
  }

  for (const r of runs) {
    stmts.push(
      env.DB.prepare(
        `INSERT INTO daily_runs
          (id, run_date, wave, truck_id, driver_id, offsider_id, login_override, area, vol_pct, stops, adhoc,
           sign_in, sign_in_source, depart, end_trip, end_trip_source, returns_json, redel_status, redel_text,
           gear_check, damage, signed_off, last_edited_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).bind(
        r.id,
        targetDate,
        r.wave || '6:00AM',
        r.truckId || '',
        r.driverId || '',
        r.offsiderId || '',
        r.loginOverride || '',
        r.area || '',
        Number(r.volPct) || 0,
        Number(r.stops) || 0,
        r.adhoc ? 1 : 0,
        r.signIn || '',
        r.signInSource || '',
        r.depart || '',
        r.endTrip || '',
        r.endTripSource || '',
        JSON.stringify(r.returns || []),
        r.redelStatus || 'CLEAN',
        r.redelText || 'CLEAN SHEET',
        r.gearCheck || 'ON BOARD',
        r.damage || 'N',
        r.signedOff ? 1 : 0,
        r.lastEditedBy || ''
      )
    );
  }

  for (const i of issues) {
    stmts.push(
      env.DB.prepare(
        `INSERT INTO daily_issues
          (id, issue_date, truck_rego, category, summary, handled_by, handler_role, timestamp, status, notes)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).bind(
        i.id,
        targetDate,
        i.truckRego || '',
        i.category,
        i.summary,
        i.handledBy,
        i.handlerRole || 'Admin',
        i.timestamp || '',
        i.status || 'Open',
        i.notes || ''
      )
    );
  }

  for (const b of serviceBookings) {
    stmts.push(
      env.DB.prepare(
        `INSERT INTO service_bookings
          (id, truck_id, truck_rego, date, mechanic, job_type, est_cost_aud, status, booked_by, notes)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).bind(
        b.id,
        b.truckId || '',
        b.truckRego,
        b.date,
        b.mechanic,
        b.jobType,
        Number(b.estCostAud) || 0,
        b.status || 'Scheduled',
        b.bookedBy,
        b.notes || ''
      )
    );
  }

  await env.DB.batch(stmts);
  return json({ ok: true, dateIso: targetDate });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === '/api/workspace') {
      try {
        if (request.method === 'GET') {
          return await handleGetWorkspace(request, env);
        }
        if (request.method === 'PUT') {
          return await handlePutWorkspace(request, env);
        }
        return json({ error: 'Method not allowed' }, 405);
      } catch (err) {
        return json({ error: err?.message || 'Database error' }, 500);
      }
    }

    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return new Response('Not found', { status: 404 });
  },
};
