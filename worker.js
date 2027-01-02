function json(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', ...extraHeaders },
  });
}

function safeParse(str, fallback) {
  try {
    return str ? JSON.parse(str) : fallback;
  } catch {
    return fallback;
  }
}

// ============================================================
// CRYPTO HELPERS (Web Crypto API — PBKDF2 + HMAC-SHA256)
// ============================================================
const encoder = new TextEncoder();

function toHex(buffer) {
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function fromHex(hex) {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

function timingSafeEqual(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function hashPassword(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const derived = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' },
    keyMaterial,
    256
  );
  return `pbkdf2$${toHex(salt)}$${toHex(derived)}`;
}

async function verifyPassword(password, stored) {
  if (!stored) return { valid: false, needsUpgrade: false };
  if (stored.startsWith('pbkdf2$')) {
    const parts = stored.split('$');
    if (parts.length !== 3) return { valid: false, needsUpgrade: false };
    const [, saltHex, hashHex] = parts;
    const keyMaterial = await crypto.subtle.importKey(
      'raw',
      encoder.encode(password),
      'PBKDF2',
      false,
      ['deriveBits']
    );
    const derived = await crypto.subtle.deriveBits(
      { name: 'PBKDF2', salt: fromHex(saltHex), iterations: 100000, hash: 'SHA-256' },
      keyMaterial,
      256
    );
    return { valid: timingSafeEqual(toHex(derived), hashHex), needsUpgrade: false };
  }
  // Legacy plaintext auto-migration so existing D1 admins are never locked out
  return { valid: timingSafeEqual(password, stored), needsUpgrade: true };
}

function getSessionSecret(env) {
  if (!env.SESSION_SECRET || env.SESSION_SECRET.length < 32) {
    throw new Error('Server misconfigured: SESSION_SECRET is not set.');
  }
  return env.SESSION_SECRET;
}

async function signSessionToken(payloadObj, env) {
  const secret = getSessionSecret(env);
  const payloadB64 = btoa(JSON.stringify(payloadObj))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, encoder.encode(payloadB64));
  return `${payloadB64}.${toHex(sig)}`;
}

async function verifySessionToken(token, env) {
  if (!token || !token.includes('.')) return null;
  const [payloadB64, sigHex] = token.split('.');
  const secret = getSessionSecret(env);
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const expectedSig = await crypto.subtle.sign('HMAC', key, encoder.encode(payloadB64));
  if (!timingSafeEqual(toHex(expectedSig), sigHex)) return null;

  try {
    const padded = payloadB64.replace(/-/g, '+').replace(/_/g, '/');
    const data = JSON.parse(atob(padded));
    if (data.exp && Date.now() > data.exp) return null;
    return data;
  } catch {
    return null;
  }
}

function getCookie(request, name) {
  const header = request.headers.get('Cookie') || '';
  const match = header.match(new RegExp(`(?:^|;\\s*)${name}=([^;]+)`));
  return match ? decodeURIComponent(match[1]) : null;
}

function makeSessionCookie(token, request, clear = false) {
  const isHttps = new URL(request.url).protocol === 'https:';
  const parts = [
    `selwyns_session=${clear ? '' : encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    clear ? 'Max-Age=0' : 'Max-Age=604800', // 7 days
  ];
  if (isHttps) parts.push('Secure');
  return parts.join('; ');
}

function isPortalRole(role) {
  return role === 'Supervisor' || role === 'Admin';
}

async function getAuthenticatedAdmin(request, env) {
  const token = getCookie(request, 'selwyns_session');
  const session = await verifySessionToken(token, env);
  if (!session?.userId) return null;

  const row = await env.DB.prepare(
    'SELECT id, first_name, surname, name, username, phone, role, status, active FROM employees WHERE id = ?'
  )
    .bind(session.userId)
    .first();

  const isActive = row && Boolean(row.active) && (row.status || 'Active') !== 'Left';
  if (!isActive || !isPortalRole(row.role)) return null;
  return {
    id: row.id,
    firstName: row.first_name || '',
    surname: row.surname || '',
    name: row.name,
    username: row.username || '',
    phone: row.phone || '',
    role: row.role,
  };
}

// ============================================================
// DATABASE SCHEMA AUTO-MIGRATION
// ============================================================
async function ensureSchema(db) {
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS employees (
      id TEXT PRIMARY KEY,
      first_name TEXT NOT NULL DEFAULT '',
      surname TEXT NOT NULL DEFAULT '',
      name TEXT NOT NULL,
      username TEXT DEFAULT '',
      password TEXT DEFAULT '',
      phone TEXT DEFAULT '',
      role TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Active',
      active INTEGER NOT NULL DEFAULT 1,
      today_availability TEXT NOT NULL DEFAULT 'Available',
      weekly_avail TEXT NOT NULL DEFAULT '{}',
      avail_note TEXT DEFAULT ''
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS trucks (
      id TEXT PRIMARY KEY,
      rego TEXT NOT NULL UNIQUE,
      type TEXT NOT NULL DEFAULT '10T',
      status TEXT NOT NULL DEFAULT 'Available',
      odometer_km INTEGER NOT NULL DEFAULT 0,
      next_service_km INTEGER NOT NULL DEFAULT 10000,
      next_service_date TEXT DEFAULT '',
      rego_expiry TEXT DEFAULT '',
      coi_expiry TEXT DEFAULT ''
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS daily_runs (
      id TEXT PRIMARY KEY,
      run_date TEXT NOT NULL,
      wave TEXT NOT NULL DEFAULT '6:00AM',
      truck_id TEXT DEFAULT '',
      driver_id TEXT DEFAULT '',
      offsider_id TEXT DEFAULT '',
      login_override TEXT DEFAULT '',
      area TEXT DEFAULT '',
      vol_pct INTEGER NOT NULL DEFAULT 0,
      stops INTEGER NOT NULL DEFAULT 0,
      adhoc INTEGER NOT NULL DEFAULT 0,
      sign_in TEXT DEFAULT '',
      driver_sign_in TEXT DEFAULT '',
      driver_signed_in_by TEXT DEFAULT '',
      offsider_sign_in TEXT DEFAULT '',
      offsider_signed_in_by TEXT DEFAULT '',
      sign_in_source TEXT DEFAULT '',
      depart TEXT DEFAULT '',
      end_trip TEXT DEFAULT '',
      end_trip_source TEXT DEFAULT '',
      signed_off_by TEXT DEFAULT '',
      returns_json TEXT NOT NULL DEFAULT '[]',
      redel_status TEXT NOT NULL DEFAULT 'CLEAN',
      redel_text TEXT NOT NULL DEFAULT 'CLEAN SHEET',
      gear_check TEXT NOT NULL DEFAULT 'ON BOARD',
      damage TEXT NOT NULL DEFAULT 'N',
      signed_off INTEGER NOT NULL DEFAULT 0,
      last_edited_by TEXT DEFAULT ''
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS daily_issues (
      id TEXT PRIMARY KEY,
      issue_date TEXT NOT NULL,
      truck_rego TEXT DEFAULT '',
      category TEXT NOT NULL,
      summary TEXT NOT NULL,
      handled_by TEXT NOT NULL,
      handler_role TEXT NOT NULL DEFAULT 'Admin',
      timestamp TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Open',
      notes TEXT DEFAULT '',
      resolved_by TEXT DEFAULT '',
      resolved_at TEXT DEFAULT ''
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS service_bookings (
      id TEXT PRIMARY KEY,
      truck_id TEXT DEFAULT '',
      truck_rego TEXT NOT NULL,
      date TEXT NOT NULL,
      mechanic TEXT NOT NULL,
      job_type TEXT NOT NULL,
      est_cost_aud REAL NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'Scheduled',
      booked_by TEXT NOT NULL,
      notes TEXT DEFAULT ''
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS time_off_requests (
      id TEXT PRIMARY KEY,
      employee_id TEXT NOT NULL,
      employee_name TEXT NOT NULL,
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      reason TEXT NOT NULL DEFAULT 'Requested Off',
      notes TEXT DEFAULT '',
      added_by TEXT NOT NULL DEFAULT ''
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS daily_plans (
      plan_date TEXT PRIMARY KEY,
      eco_json TEXT NOT NULL DEFAULT '{}',
      standby_json TEXT NOT NULL DEFAULT '[]',
      roster_meta_json TEXT NOT NULL DEFAULT '{}'
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS pinned_rosters (
      day_key TEXT PRIMARY KEY,
      runs_json TEXT NOT NULL DEFAULT '[]',
      eco_json TEXT NOT NULL DEFAULT '{}',
      standby_json TEXT NOT NULL DEFAULT '[]',
      pinned_by TEXT DEFAULT '',
      pinned_at TEXT DEFAULT ''
    )`),
  ]);

  const migrations = [
    "ALTER TABLE employees ADD COLUMN first_name TEXT NOT NULL DEFAULT ''",
    "ALTER TABLE employees ADD COLUMN surname TEXT NOT NULL DEFAULT ''",
    "ALTER TABLE employees ADD COLUMN status TEXT NOT NULL DEFAULT 'Active'",
    "ALTER TABLE daily_runs ADD COLUMN driver_sign_in TEXT DEFAULT ''",
    "ALTER TABLE daily_runs ADD COLUMN driver_signed_in_by TEXT DEFAULT ''",
    "ALTER TABLE daily_runs ADD COLUMN offsider_sign_in TEXT DEFAULT ''",
    "ALTER TABLE daily_runs ADD COLUMN offsider_signed_in_by TEXT DEFAULT ''",
    "ALTER TABLE daily_runs ADD COLUMN signed_off_by TEXT DEFAULT ''",
    "ALTER TABLE daily_plans ADD COLUMN roster_meta_json TEXT NOT NULL DEFAULT '{}'",
    "ALTER TABLE daily_issues ADD COLUMN resolved_by TEXT DEFAULT ''",
    "ALTER TABLE daily_issues ADD COLUMN resolved_at TEXT DEFAULT ''",
    "CREATE INDEX IF NOT EXISTS idx_daily_runs_date ON daily_runs(run_date)",
    "CREATE INDEX IF NOT EXISTS idx_daily_issues_date ON daily_issues(issue_date)",
  ];
  for (const sql of migrations) {
    try {
      await db.prepare(sql).run();
    } catch {
      /* already exists */
    }
  }

  // Ensure existing rows have a valid status and promote Jorge to Supervisor if no Supervisor exists yet
  try {
    await db.prepare(
      "UPDATE employees SET status = CASE WHEN active = 1 THEN 'Active' ELSE 'Left' END WHERE status IS NULL OR status = ''"
    ).run();

    const supRow = await db.prepare(
      "SELECT COUNT(*) AS count FROM employees WHERE role = 'Supervisor' AND active = 1 AND status != 'Left'"
    ).first();
    if ((supRow?.count ?? 0) === 0) {
      await db.prepare(
        "UPDATE employees SET role = 'Supervisor' WHERE active = 1 AND status != 'Left' AND (LOWER(username) = 'jorge' OR LOWER(first_name) = 'jorge' OR LOWER(name) LIKE 'jorge%')"
      ).run();
    }
  } catch {
    /* ignore */
  }
}

// ============================================================
// AUTH HANDLERS
// ============================================================
async function handleAuthMe(request, env) {
  await ensureSchema(env.DB);
  const adminCountRow = await env.DB.prepare(
    "SELECT COUNT(*) AS count FROM employees WHERE role IN ('Supervisor', 'Admin') AND active = 1 AND status != 'Left'"
  ).first();
  const user = await getAuthenticatedAdmin(request, env);
  return json({
    authenticated: Boolean(user),
    user,
    hasAdmins: (adminCountRow?.count ?? 0) > 0,
  });
}

async function handleLogin(request, env) {
  await ensureSchema(env.DB);
  const { username = '', password = '' } = await request.json();
  const cleanUser = username.trim().toLowerCase();

  const row = await env.DB.prepare(
    "SELECT * FROM employees WHERE role IN ('Supervisor', 'Admin') AND active = 1 AND status != 'Left' AND (LOWER(username) = ? OR LOWER(name) = ?) LIMIT 1"
  )
    .bind(cleanUser, cleanUser)
    .first();

  if (!row) {
    return json({ error: 'Invalid username or password.' }, 401);
  }

  const check = await verifyPassword(password, row.password);
  if (!check.valid) {
    return json({ error: 'Incorrect password.' }, 401);
  }

  // Upgrade legacy plaintext password to PBKDF2 hash transparently
  if (check.needsUpgrade) {
    const upgraded = await hashPassword(password);
    await env.DB.prepare('UPDATE employees SET password = ? WHERE id = ?')
      .bind(upgraded, row.id)
      .run();
  }

  const token = await signSessionToken(
    { userId: row.id, exp: Date.now() + 7 * 24 * 60 * 60 * 1000 },
    env
  );

  return json(
    {
      ok: true,
      user: {
        id: row.id,
        firstName: row.first_name || '',
        surname: row.surname || '',
        name: row.name,
        username: row.username || '',
        phone: row.phone || '',
        role: row.role,
      },
    },
    200,
    { 'Set-Cookie': makeSessionCookie(token, request) }
  );
}

async function handleSignup() {
  return json(
    { error: 'Public sign up is disabled. Only an existing Selwyns Admin can create new accounts.' },
    403
  );
}

// ============================================================
// PROTECTED WORKSPACE HANDLERS
// ============================================================
async function handleGetWorkspace(request, env) {
  await ensureSchema(env.DB);
  const admin = await getAuthenticatedAdmin(request, env);
  if (!admin) {
    return json({ error: 'Authentication required.' }, 401);
  }

  const url = new URL(request.url);
  const dateIso =
    url.searchParams.get('date') || new Date().toISOString().slice(0, 10);

  const [empRes, trkRes, runRes, issRes, srvRes, offRes, planRes, pinRes] = await env.DB.batch([
    env.DB.prepare(
      'SELECT id, first_name, surname, name, username, phone, role, status, active, today_availability, weekly_avail, avail_note, CASE WHEN password != "" THEN 1 ELSE 0 END AS has_password FROM employees ORDER BY CASE role WHEN "Supervisor" THEN 0 WHEN "Admin" THEN 1 WHEN "Driver" THEN 2 ELSE 3 END ASC, name ASC'
    ),
    env.DB.prepare('SELECT * FROM trucks ORDER BY rego ASC'),
    env.DB.prepare('SELECT * FROM daily_runs WHERE run_date = ? ORDER BY rowid ASC').bind(dateIso),
    env.DB.prepare("SELECT * FROM daily_issues ORDER BY CASE status WHEN 'Open' THEN 0 ELSE 1 END, issue_date DESC, rowid DESC LIMIT 500"),
    env.DB.prepare('SELECT * FROM service_bookings ORDER BY date DESC, rowid DESC'),
    env.DB.prepare('SELECT * FROM time_off_requests ORDER BY start_date ASC, rowid DESC'),
    env.DB.prepare('SELECT * FROM daily_plans WHERE plan_date = ?').bind(dateIso),
    env.DB.prepare('SELECT * FROM pinned_rosters'),
  ]);

  const employees = (empRes.results || []).map((r) => {
    const parts = (r.name || '').trim().split(/\s+/);
    const firstName = r.first_name || parts[0] || '';
    const surname = r.surname || parts.slice(1).join(' ') || '';
    const status = r.status || (r.active ? 'Active' : 'Left');
    return {
      id: r.id,
      firstName,
      surname,
      name: r.name || `${firstName} ${surname}`.trim(),
      username: r.username || '',
      hasPassword: Boolean(r.has_password),
      phone: r.phone || '',
      role: r.role,
      status,
      active: status === 'Active',
      todayAvailability: r.today_availability || 'Available',
      weeklyAvail: safeParse(r.weekly_avail, {
        Mon: true, Tue: true, Wed: true, Thu: true, Fri: true, Sat: true, Sun: false,
      }),
      availNote: r.avail_note || '',
    };
  });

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
    driverSignIn: r.driver_sign_in || r.sign_in || '',
    driverSignedInBy: r.driver_signed_in_by || '',
    offsiderSignIn: r.offsider_sign_in || '',
    offsiderSignedInBy: r.offsider_signed_in_by || '',
    signInSource: r.sign_in_source || '',
    depart: r.depart || '',
    endTrip: r.end_trip || '',
    endTripSource: r.end_trip_source || '',
    signedOffBy: r.signed_off_by || '',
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
    issueDate: r.issue_date || dateIso,
    truckRego: r.truck_rego || '',
    category: r.category,
    summary: r.summary,
    handledBy: r.handled_by,
    handlerRole: r.handler_role || 'Admin',
    timestamp: r.timestamp || '',
    status: r.status || 'Open',
    notes: r.notes || '',
    resolvedBy: r.resolved_by || '',
    resolvedAt: r.resolved_at || '',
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

  const timeOffRequests = (offRes.results || []).map((r) => ({
    id: r.id,
    employeeId: r.employee_id,
    employeeName: r.employee_name,
    startDate: r.start_date,
    endDate: r.end_date,
    reason: r.reason || 'Requested Off',
    notes: r.notes || '',
    addedBy: r.added_by || '',
  }));

  const planRow = (planRes.results || [])[0];
  const ecoPlan = safeParse(planRow?.eco_json, {
    wave: '6:00AM',
    employeeIds: [],
    truckIds: [],
    notes: '',
  });
  const standbyIds = safeParse(planRow?.standby_json, []);
  const rosterMeta = safeParse(planRow?.roster_meta_json, {
    locked: false,
    savedBy: '',
    savedAt: '',
  });

  const pinnedRosters = {};
  for (const r of pinRes.results || []) {
    pinnedRosters[r.day_key] = {
      dayKey: r.day_key,
      runs: safeParse(r.runs_json, []),
      ecoPlan: safeParse(r.eco_json, { wave: '6:00AM', employeeIds: [], truckIds: [], notes: '' }),
      standbyIds: safeParse(r.standby_json, []),
      pinnedBy: r.pinned_by || '',
      pinnedAt: r.pinned_at || '',
    };
  }

  return json({
    dateIso,
    syncedAt: new Date().toISOString(),
    data: { employees, trucks, runs, issues, serviceBookings, timeOffRequests, ecoPlan, standbyIds, rosterMeta, pinnedRosters },
  });
}

async function handlePutWorkspace(request, env) {
  await ensureSchema(env.DB);
  const admin = await getAuthenticatedAdmin(request, env);
  if (!admin) {
    return json({ error: 'Authentication required.' }, 401);
  }

  const body = await request.json();
  const {
    dateIso,
    employees = [],
    trucks = [],
    runs = [],
    issues = [],
    serviceBookings = [],
    timeOffRequests = [],
    ecoPlan = { wave: '6:00AM', employeeIds: [], truckIds: [], notes: '' },
    standbyIds = [],
    rosterMeta = { locked: false, savedBy: '', savedAt: '' },
  } = body;

  const targetDate = dateIso || new Date().toISOString().slice(0, 10);

  // Fetch existing employees to preserve hashed passwords AND enforce Supervisor-only privilege rules
  const existingEmpRes = await env.DB.prepare('SELECT * FROM employees').all();
  const existingEmpMap = Object.fromEntries(
    (existingEmpRes.results || []).map((r) => [r.id, r])
  );
  const callerIsSupervisor = admin.role === 'Supervisor';

  // Build final employee list enforcing RBAC:
  // Non-supervisor Admins cannot create/promote/demote/remove/mark-left/change-password of Supervisors or Admins
  const incomingById = Object.fromEntries(employees.map((e) => [e.id, e]));
  const finalEmployees = [];

  for (const e of employees) {
    const existing = existingEmpMap[e.id];
    const incomingStatus = e.status || (e.active === false ? 'Left' : 'Active');

    if (!callerIsSupervisor) {
      if (existing && isPortalRole(existing.role)) {
        // Regular Admins cannot alter Supervisor/Admin role, credentials, or Left/Active status
        const exStatus = existing.status || (existing.active ? 'Active' : 'Left');
        finalEmployees.push({
          ...e,
          role: existing.role,
          username: existing.username || '',
          status: exStatus,
          active: exStatus === 'Active',
          newPassword: '',
          password: '',
          _preservedPw: existing.password || '',
        });
        continue;
      }
      if (!existing && isPortalRole(e.role)) {
        // Block non-supervisors from creating new Admin or Supervisor accounts
        continue;
      }
      if (existing && !isPortalRole(existing.role) && isPortalRole(e.role)) {
        // Block non-supervisors from promoting a Driver/Offsider to Admin/Supervisor
        finalEmployees.push({
          ...e,
          role: existing.role,
          username: '',
          status: incomingStatus,
          active: incomingStatus === 'Active',
          newPassword: '',
          password: '',
        });
        continue;
      }
    }

    finalEmployees.push({
      ...e,
      status: incomingStatus,
      active: incomingStatus === 'Active',
      _preservedPw: existing?.password || '',
    });
  }

  // If a non-supervisor tried to delete an existing Supervisor/Admin row, keep it intact
  if (!callerIsSupervisor) {
    for (const ex of existingEmpRes.results || []) {
      if (isPortalRole(ex.role) && !incomingById[ex.id]) {
        const exStatus = ex.status || (ex.active ? 'Active' : 'Left');
        finalEmployees.push({
          id: ex.id,
          firstName: ex.first_name || '',
          surname: ex.surname || '',
          name: ex.name,
          username: ex.username || '',
          phone: ex.phone || '',
          role: ex.role,
          status: exStatus,
          active: exStatus === 'Active',
          todayAvailability: ex.today_availability || 'Available',
          weeklyAvail: safeParse(ex.weekly_avail, {}),
          availNote: ex.avail_note || '',
          _preservedPw: ex.password || '',
        });
      }
    }
  }

  // Fetch existing issues to enforce Supervisor-only resolution on the backend
  const existingIssRes = await env.DB.prepare('SELECT * FROM daily_issues').all();
  const existingIssMap = Object.fromEntries(
    (existingIssRes.results || []).map((r) => [r.id, r])
  );

  const stmts = [
    env.DB.prepare('DELETE FROM employees'),
    env.DB.prepare('DELETE FROM trucks'),
    env.DB.prepare('DELETE FROM daily_runs WHERE run_date = ?').bind(targetDate),
    env.DB.prepare('DELETE FROM daily_issues'),
    env.DB.prepare('DELETE FROM service_bookings'),
    env.DB.prepare('DELETE FROM time_off_requests'),
  ];

  for (const e of finalEmployees) {
    const fullName =
      e.name || `${e.firstName || ''} ${e.surname || ''}`.trim().toUpperCase();
    const status = e.status === 'Left' ? 'Left' : 'Active';
    const activeInt = status === 'Active' ? 1 : 0;

    let pwToStore = e._preservedPw || '';
    if (!isPortalRole(e.role)) {
      pwToStore = '';
    } else if (callerIsSupervisor && e.newPassword && e.newPassword.trim()) {
      pwToStore = await hashPassword(e.newPassword.trim());
    } else if (!pwToStore && callerIsSupervisor && e.password && e.password.trim()) {
      pwToStore = e.password.startsWith('pbkdf2$')
        ? e.password
        : await hashPassword(e.password.trim());
    }

    stmts.push(
      env.DB.prepare(
        `INSERT INTO employees
          (id, first_name, surname, name, username, password, phone, role, status, active, today_availability, weekly_avail, avail_note)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).bind(
        e.id,
        e.firstName || '',
        e.surname || '',
        fullName,
        isPortalRole(e.role) ? e.username || '' : '',
        pwToStore,
        e.phone || '',
        e.role,
        status,
        activeInt,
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
           sign_in, driver_sign_in, driver_signed_in_by, offsider_sign_in, offsider_signed_in_by, sign_in_source, depart, end_trip, end_trip_source, signed_off_by, returns_json, redel_status, redel_text,
           gear_check, damage, signed_off, last_edited_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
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
        r.driverSignIn || r.signIn || '',
        r.driverSignIn || '',
        r.driverSignedInBy || '',
        r.offsiderSignIn || '',
        r.offsiderSignedInBy || '',
        r.signInSource || '',
        r.depart || '',
        r.endTrip || '',
        r.endTripSource || '',
        r.signedOffBy || '',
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
    const existingIss = existingIssMap[i.id];
    let finalStatus = i.status === 'Resolved' ? 'Resolved' : 'Open';
    let finalResolvedBy = i.resolvedBy || '';
    let finalResolvedAt = i.resolvedAt || '';

    // Server-side RBAC: ONLY Supervisors can mark an issue as Resolved or reopen a Resolved issue!
    if (!callerIsSupervisor) {
      if (existingIss) {
        finalStatus = existingIss.status || 'Open';
        finalResolvedBy = existingIss.resolved_by || '';
        finalResolvedAt = existingIss.resolved_at || '';
      } else {
        finalStatus = 'Open';
        finalResolvedBy = '';
        finalResolvedAt = '';
      }
    }

    stmts.push(
      env.DB.prepare(
        `INSERT INTO daily_issues
          (id, issue_date, truck_rego, category, summary, handled_by, handler_role, timestamp, status, notes, resolved_by, resolved_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).bind(
        i.id,
        i.issueDate || existingIss?.issue_date || targetDate,
        i.truckRego || '',
        i.category,
        i.summary,
        i.handledBy,
        i.handlerRole || 'Admin',
        i.timestamp || '',
        finalStatus,
        i.notes || '',
        finalResolvedBy,
        finalResolvedAt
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

  for (const off of timeOffRequests) {
    stmts.push(
      env.DB.prepare(
        `INSERT INTO time_off_requests
          (id, employee_id, employee_name, start_date, end_date, reason, notes, added_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      ).bind(
        off.id,
        off.employeeId,
        off.employeeName,
        off.startDate,
        off.endDate || off.startDate,
        off.reason || 'Requested Off',
        off.notes || '',
        off.addedBy || admin.name
      )
    );
  }

  stmts.push(
    env.DB.prepare(
      `INSERT INTO daily_plans (plan_date, eco_json, standby_json, roster_meta_json)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(plan_date) DO UPDATE SET
         eco_json = excluded.eco_json,
         standby_json = excluded.standby_json,
         roster_meta_json = excluded.roster_meta_json`
    ).bind(
      targetDate,
      JSON.stringify(ecoPlan),
      JSON.stringify(standbyIds),
      JSON.stringify(rosterMeta)
    )
  );

  await env.DB.batch(stmts);
  return json({ ok: true, dateIso: targetDate, syncedAt: new Date().toISOString() });
}

// ============================================================
// ATOMIC PER-RUN CONCURRENCY HANDLERS (No Admin Overwrites!)
// ============================================================
function mapRunRow(r) {
  return {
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
    driverSignIn: r.driver_sign_in || r.sign_in || '',
    driverSignedInBy: r.driver_signed_in_by || '',
    offsiderSignIn: r.offsider_sign_in || '',
    offsiderSignedInBy: r.offsider_signed_in_by || '',
    signInSource: r.sign_in_source || '',
    depart: r.depart || '',
    endTrip: r.end_trip || '',
    endTripSource: r.end_trip_source || '',
    signedOffBy: r.signed_off_by || '',
    returns: safeParse(r.returns_json, []),
    redelStatus: r.redel_status || 'CLEAN',
    redelText: r.redel_text || 'CLEAN SHEET',
    gearCheck: r.gear_check || 'ON BOARD',
    damage: r.damage || 'N',
    signedOff: Boolean(r.signed_off),
    lastEditedBy: r.last_edited_by || '',
  };
}

async function handlePatchRun(runId, action, request, env) {
  await ensureSchema(env.DB);
  const admin = await getAuthenticatedAdmin(request, env);
  if (!admin) return json({ error: 'Authentication required.' }, 401);

  const existing = await env.DB.prepare('SELECT * FROM daily_runs WHERE id = ?')
    .bind(runId)
    .first();
  if (!existing) {
    return json({ error: `Run ${runId} not found in database yet.` }, 404);
  }

  const body = await request.json();

  if (action === 'checkin') {
    const { slot, time = '', undo = false } = body; // slot: 'driver' | 'offsider'
    if (slot === 'driver') {
      if (!undo && existing.driver_sign_in) {
        return json({
          ok: true,
          alreadyUpdated: true,
          updatedBy: existing.driver_signed_in_by || 'Another Admin',
          run: mapRunRow(existing),
        });
      }
      const nextTime = undo ? '' : time;
      const nextBy = undo ? '' : admin.name;
      const nextSignIn = undo ? existing.offsider_sign_in || '' : time;
      await env.DB.prepare(
        `UPDATE daily_runs
         SET driver_sign_in = ?, driver_signed_in_by = ?, sign_in = ?, sign_in_source = ?
         WHERE id = ?`
      )
        .bind(nextTime, nextBy, nextSignIn, undo ? existing.sign_in_source : 'AUTO', runId)
        .run();
    } else if (slot === 'offsider') {
      if (!undo && existing.offsider_sign_in) {
        return json({
          ok: true,
          alreadyUpdated: true,
          updatedBy: existing.offsider_signed_in_by || 'Another Admin',
          run: mapRunRow(existing),
        });
      }
      const nextTime = undo ? '' : time;
      const nextBy = undo ? '' : admin.name;
      const nextSignIn = existing.driver_sign_in || existing.sign_in || nextTime;
      await env.DB.prepare(
        `UPDATE daily_runs
         SET offsider_sign_in = ?, offsider_signed_in_by = ?, sign_in = ?, sign_in_source = ?
         WHERE id = ?`
      )
        .bind(nextTime, nextBy, nextSignIn, undo ? existing.sign_in_source : 'AUTO', runId)
        .run();
    } else {
      return json({ error: 'Invalid slot' }, 400);
    }

    const updated = await env.DB.prepare('SELECT * FROM daily_runs WHERE id = ?')
      .bind(runId)
      .first();
    return json({ ok: true, alreadyUpdated: false, run: mapRunRow(updated) });
  }

  if (action === 'depart') {
    const { time = '' } = body;
    await env.DB.prepare('UPDATE daily_runs SET depart = ? WHERE id = ?')
      .bind(time, runId)
      .run();
    const updated = await env.DB.prepare('SELECT * FROM daily_runs WHERE id = ?')
      .bind(runId)
      .first();
    return json({ ok: true, run: mapRunRow(updated) });
  }

  if (action === 'signoff') {
    const {
      endTrip = '',
      returns = [],
      redelStatus = 'CLEAN',
      redelText = 'CLEAN SHEET',
      gearCheck = 'ON BOARD',
      damage = 'N',
      force = false,
    } = body;

    if (!force && existing.signed_off && existing.signed_off_by && existing.signed_off_by !== admin.name) {
      return json({
        ok: true,
        alreadyUpdated: true,
        updatedBy: existing.signed_off_by,
        run: mapRunRow(existing),
      });
    }

    await env.DB.prepare(
      `UPDATE daily_runs
       SET end_trip = ?, end_trip_source = 'AUTO', signed_off = 1, signed_off_by = ?,
           returns_json = ?, redel_status = ?, redel_text = ?, gear_check = ?, damage = ?
       WHERE id = ?`
    )
      .bind(
        endTrip,
        admin.name,
        JSON.stringify(returns),
        redelStatus,
        redelText,
        gearCheck,
        damage,
        runId
      )
      .run();

    const updated = await env.DB.prepare('SELECT * FROM daily_runs WHERE id = ?')
      .bind(runId)
      .first();
    return json({ ok: true, alreadyUpdated: false, run: mapRunRow(updated) });
  }

  return json({ error: 'Unknown run action' }, 400);
}

const VALID_WEEK_DAYS = new Set(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']);

async function handlePinnedRoster(dayKey, request, env) {
  await ensureSchema(env.DB);
  const admin = await getAuthenticatedAdmin(request, env);
  if (!admin) return json({ error: 'Authentication required.' }, 401);
  if (!VALID_WEEK_DAYS.has(dayKey)) {
    return json({ error: 'Invalid weekday key. Expected Mon-Sun.' }, 400);
  }

  if (request.method === 'DELETE') {
    await env.DB.prepare('DELETE FROM pinned_rosters WHERE day_key = ?')
      .bind(dayKey)
      .run();
    return json({ ok: true, dayKey });
  }

  if (request.method === 'PUT') {
    const body = await request.json();
    const cleanRuns = (Array.isArray(body.runs) ? body.runs : []).map((r) => ({
      wave: r.wave || '6:00AM',
      truckId: r.truckId || '',
      driverId: r.driverId || '',
      offsiderId: r.offsiderId || '',
      loginOverride: r.loginOverride || '',
      area: r.area || '',
      volPct: Number(r.volPct) || 0,
      stops: Number(r.stops) || 0,
      adhoc: Boolean(r.adhoc),
    }));
    const cleanEco = body.ecoPlan || { wave: '6:00AM', employeeIds: [], truckIds: [], notes: '' };
    const cleanStandby = Array.isArray(body.standbyIds) ? body.standbyIds : [];
    const pinnedAt = new Date().toISOString();

    await env.DB.prepare(
      `INSERT INTO pinned_rosters (day_key, runs_json, eco_json, standby_json, pinned_by, pinned_at)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(day_key) DO UPDATE SET
         runs_json = excluded.runs_json,
         eco_json = excluded.eco_json,
         standby_json = excluded.standby_json,
         pinned_by = excluded.pinned_by,
         pinned_at = excluded.pinned_at`
    )
      .bind(
        dayKey,
        JSON.stringify(cleanRuns),
        JSON.stringify(cleanEco),
        JSON.stringify(cleanStandby),
        admin.name,
        pinnedAt
      )
      .run();

    return json({
      ok: true,
      pin: {
        dayKey,
        runs: cleanRuns,
        ecoPlan: cleanEco,
        standbyIds: cleanStandby,
        pinnedBy: admin.name,
        pinnedAt,
      },
    });
  }

  return json({ error: 'Method not allowed' }, 405);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname.startsWith('/api/')) {
      if (!env.DB) {
        return json({ error: 'Cloudflare D1 binding DB is not configured.' }, 503);
      }

      try {
        if (url.pathname === '/api/health' && request.method === 'GET') {
          await ensureSchema(env.DB);
          return json({ ok: true, database: 'selwyns-db', auth: 'enabled' });
        }
        if (url.pathname === '/api/auth/me' && request.method === 'GET') {
          return await handleAuthMe(request, env);
        }
        if (url.pathname === '/api/auth/login' && request.method === 'POST') {
          return await handleLogin(request, env);
        }
        if (url.pathname === '/api/auth/signup' && request.method === 'POST') {
          return await handleSignup();
        }
        if (url.pathname === '/api/auth/logout' && request.method === 'POST') {
          return json(
            { ok: true },
            200,
            { 'Set-Cookie': makeSessionCookie('', request, true) }
          );
        }
        if (url.pathname === '/api/workspace') {
          if (request.method === 'GET') return await handleGetWorkspace(request, env);
          if (request.method === 'PUT') return await handlePutWorkspace(request, env);
          return json({ error: 'Method not allowed' }, 405);
        }
        const runMatch = url.pathname.match(/^\/api\/runs\/([^/]+)\/(checkin|depart|signoff)$/);
        if (runMatch && request.method === 'PATCH') {
          return await handlePatchRun(decodeURIComponent(runMatch[1]), runMatch[2], request, env);
        }
        const pinMatch = url.pathname.match(/^\/api\/pinned-rosters\/([^/]+)$/);
        if (pinMatch) {
          return await handlePinnedRoster(decodeURIComponent(pinMatch[1]), request, env);
        }
        return json({ error: 'Not found' }, 404);
      } catch (err) {
        return json({ error: err?.message || 'Server error' }, 500);
      }
    }

    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return new Response('Not found', { status: 404 });
  },
};
