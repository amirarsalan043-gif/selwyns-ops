-- Selwyns Transport — Cloudflare D1 Relational Schema
-- Database ID: 31ead958-559f-4683-813d-c6e2e9039d9b

CREATE TABLE IF NOT EXISTS employees (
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
);

CREATE TABLE IF NOT EXISTS trucks (
  id TEXT PRIMARY KEY,
  rego TEXT NOT NULL UNIQUE,
  type TEXT NOT NULL DEFAULT '10T',
  status TEXT NOT NULL DEFAULT 'Available',
  odometer_km INTEGER NOT NULL DEFAULT 0,
  next_service_km INTEGER NOT NULL DEFAULT 10000,
  next_service_date TEXT DEFAULT '',
  rego_expiry TEXT DEFAULT '',
  coi_expiry TEXT DEFAULT ''
);

CREATE TABLE IF NOT EXISTS daily_runs (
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
);

CREATE TABLE IF NOT EXISTS daily_issues (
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
);

CREATE TABLE IF NOT EXISTS service_bookings (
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
);

CREATE TABLE IF NOT EXISTS time_off_requests (
  id TEXT PRIMARY KEY,
  employee_id TEXT NOT NULL,
  employee_name TEXT NOT NULL,
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  reason TEXT NOT NULL DEFAULT 'Requested Off',
  notes TEXT DEFAULT '',
  added_by TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS daily_plans (
  plan_date TEXT PRIMARY KEY,
  eco_json TEXT NOT NULL DEFAULT '{}',
  standby_json TEXT NOT NULL DEFAULT '[]',
  roster_meta_json TEXT NOT NULL DEFAULT '{}'
);

CREATE TABLE IF NOT EXISTS pinned_rosters (
  day_key TEXT PRIMARY KEY,
  runs_json TEXT NOT NULL DEFAULT '[]',
  eco_json TEXT NOT NULL DEFAULT '{}',
  standby_json TEXT NOT NULL DEFAULT '[]',
  pinned_by TEXT DEFAULT '',
  pinned_at TEXT DEFAULT ''
);

CREATE INDEX IF NOT EXISTS idx_daily_runs_date ON daily_runs(run_date);
CREATE INDEX IF NOT EXISTS idx_daily_issues_date ON daily_issues(issue_date);
CREATE INDEX IF NOT EXISTS idx_service_bookings_date ON service_bookings(date DESC);
CREATE INDEX IF NOT EXISTS idx_time_off_dates ON time_off_requests(start_date, end_date);
