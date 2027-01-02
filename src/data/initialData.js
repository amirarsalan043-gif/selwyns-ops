export const ROLES = ['Supervisor', 'Admin', 'Driver', 'Offsider'];
export const EMPLOYEE_STATUSES = ['Active', 'Left'];

export const TRUCK_TYPES = ['6T', '8T', '10T'];
export const TRUCK_STATUSES = ['Available', 'In Workshop', 'Eco Yard'];
export const WAVE_TIMES = ['5:00AM', '5:30AM', '6:00AM', '6:30AM', '7:00AM', '7:30AM'];
export const AVAILABILITY_STATUSES = ['Available', 'Standby', 'Sick / Off', 'Annual Leave', 'RDO'];
export const TIME_OFF_REASONS = ['Requested Off', 'Annual Leave', 'Sick / Medical', 'RDO', 'Unpaid Leave'];
export const WEEK_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export const ISSUE_CATEGORIES = [
  'Redel / Return',
  'Customer Not Home',
  'Incorrect Address',
  'Access Issue / No Fit',
  'Customer Refused / Cancelled',
  'Rebooked / COA',
  'Wrong / Missing Stock',
  'Damage Reported',
  'Property Damage',
  'Installation Issue',
  'Missing Equipment',
  'Truck Breakdown / Delay',
  'Late Sign-Off',
  'Mid-Day Crew Swap',
  'Login Cover',
  'Other',
];

export const RETURN_CODES = [
  { code: 'F', label: 'F — Failed' },
  { code: 'S/O', label: 'S/O — Swap Over' },
  { code: 'CO', label: 'CO — Collect Only' },
  { code: 'RO', label: 'RO — Return Only' },
  { code: 'ML', label: 'ML — Multi Leg' },
  { code: 'TRN', label: 'TRN — Transfer' },
  { code: 'D', label: 'D — Damaged' },
];

export const RETURN_APPLIANCES = [
  {
    name: 'FRIDGE',
    sizes: ['Single Door', 'Top Mount', 'Bottom Mount', 'French Door', 'Side by Side', 'Bar Fridge', 'Wine Fridge'],
  },
  {
    name: 'FREEZER',
    sizes: ['Upright', 'Chest Small (<200L)', 'Chest Medium (200-350L)', 'Chest Large (350L+)', 'Bar Freezer'],
  },
  {
    name: 'TOP WASHER',
    sizes: ['5.5-6.5kg', '7-8kg', '8.5-9.5kg', '10kg+'],
  },
  {
    name: 'FRONT WASHER',
    sizes: ['7-7.5kg', '8-8.5kg', '9-10kg', '11kg+'],
  },
  {
    name: 'WASHER DRYER COMBO',
    sizes: ['7.5/4kg', '8.5/5kg', '10/6kg+'],
  },
  {
    name: 'DRYER',
    sizes: ['4-5kg', '6-7kg', '8-9kg', '10kg+'],
  },
  {
    name: 'DISHWASHER',
    sizes: ['45cm Slimline', '60cm Freestanding', '60cm Built-Under', 'Single Drawer', 'Double Drawer'],
  },
  {
    name: 'TV',
    sizes: ['32"', '43"', '50"', '55"', '65"', '75"', '85"', '98"+'],
  },
  {
    name: 'OVEN',
    sizes: ['60cm', '70cm', '90cm', 'Freestanding 60cm', 'Freestanding 90cm', 'Double Oven'],
  },
  {
    name: 'COOKTOP',
    sizes: ['60cm', '70-75cm', '80cm', '90cm'],
  },
  {
    name: 'RANGEHOOD',
    sizes: ['52cm', '60cm', '75cm', '90cm', '120cm'],
  },
  {
    name: 'SOUNDBAR',
    sizes: ['Standard', 'With Subwoofer'],
  },
  {
    name: 'MICROWAVE',
    sizes: ['Compact', 'Medium', 'Large', 'Built-In'],
  },
  {
    name: 'BBQ',
    sizes: ['2 Burner', '4 Burner', '6 Burner'],
  },
  {
    name: 'AIR CON',
    sizes: ['Portable', 'Split System', 'Window Box'],
  },
  {
    name: 'LOAN STOCK',
    sizes: ['Fridge', 'Washer', 'TV', 'Other'],
  },
  {
    name: 'OTHER',
    sizes: [],
  },
];

export function formatReturnsList(items = []) {
  if (!items || items.length === 0) return 'CLEAN SHEET';
  return items
    .map((it) => {
      const sizePart = it.size ? ` (${it.size})` : '';
      return `${it.qty || 1} X ${it.code} ${it.item}${sizePart}`.trim().toUpperCase();
    })
    .join('\n');
}

// Clean slate — zero hardcoded employees or trucks.
// First Admin is created on initial setup; all other Admins, Drivers, Offsiders & Trucks are added manually.
export const INITIAL_EMPLOYEES = [];
export const INITIAL_TRUCKS = [];
export const INITIAL_RUNS = [];
export const INITIAL_ISSUES = [];
export const INITIAL_SERVICE_BOOKINGS = [];
export const INITIAL_ECO_TEAM = [];

export function getTodayIso() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getTomorrowIso() {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function formatIsoDateLong(iso) {
  if (!iso) return '';
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  return dt.toLocaleDateString('en-AU', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export function formatTime12(hhmm) {
  if (!hhmm) return '—';
  const [hStr, mStr] = hhmm.split(':');
  let h = parseInt(hStr, 10);
  if (Number.isNaN(h)) return hhmm;
  const ampm = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return `${h}:${mStr} ${ampm}`;
}

export function calcDurationHours(start, end) {
  if (!start || !end) return '—';
  const [sh, sm] = start.split(':').map(Number);
  const [eh, em] = end.split(':').map(Number);
  const mins = eh * 60 + em - (sh * 60 + sm);
  if (Number.isNaN(mins) || mins <= 0) return '—';
  return `${(mins / 60).toFixed(1)}h`;
}

export const LATE_THRESHOLD_MINUTES = 15;

export function parseWaveMinutes(waveStr = '') {
  const m = String(waveStr)
    .trim()
    .toUpperCase()
    .match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/);
  if (!m) return null;
  let h = parseInt(m[1], 10);
  const mins = parseInt(m[2], 10);
  const ampm = m[3];
  if (ampm === 'AM') {
    if (h === 12) h = 0;
  } else {
    if (h !== 12) h += 12;
  }
  return h * 60 + mins;
}

export function parseHHMMMinutes(hhmm = '') {
  if (!hhmm || !String(hhmm).includes(':')) return null;
  const [hStr, mStr] = String(hhmm).split(':');
  const h = parseInt(hStr, 10);
  const m = parseInt(mStr, 10);
  if (Number.isNaN(h) || Number.isNaN(m)) return null;
  return h * 60 + m;
}

/**
 * Returns minutes past wave time if >= threshold (default 15 mins), otherwise 0.
 */
export function getLateMinutes(waveStr, signInHHMM, threshold = LATE_THRESHOLD_MINUTES) {
  const waveMins = parseWaveMinutes(waveStr);
  const signMins = parseHHMMMinutes(signInHHMM);
  if (waveMins === null || signMins === null) return 0;
  const diff = signMins - waveMins;
  return diff >= threshold ? diff : 0;
}

export function formatLateBadge(lateMins) {
  if (!lateMins || lateMins <= 0) return '';
  if (lateMins >= 60) {
    const hrs = Math.floor(lateMins / 60);
    const rem = lateMins % 60;
    return rem > 0 ? `+${hrs}h ${rem}m` : `+${hrs}h`;
  }
  return `+${lateMins}m`;
}

export function isSupervisorRole(role) {
  return role === 'Supervisor';
}

export function isAdminRole(role) {
  return role === 'Supervisor' || role === 'Admin';
}

export function isEmployeeActive(emp) {
  if (!emp) return false;
  if (emp.status) return emp.status === 'Active';
  return Boolean(emp.active);
}

export function isWorkableAvailability(status) {
  return status === 'Available' || status === 'Standby';
}

export function findTimeOffForDate(employeeId, dateIso, timeOffRequests = []) {
  if (!employeeId || !dateIso) return null;
  return (
    timeOffRequests.find(
      (req) =>
        req.employeeId === employeeId &&
        req.startDate <= dateIso &&
        (req.endDate || req.startDate) >= dateIso
    ) || null
  );
}

export function getDayKeyFromIso(iso) {
  if (!iso) return 'Mon';
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  // JS getDay(): 0=Sun, 1=Mon ... 6=Sat
  const map = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  return map[dt.getDay()] || 'Mon';
}

export function isAvailableOnWeekday(emp, dateIso) {
  if (!emp?.weeklyAvail || typeof emp.weeklyAvail !== 'object') return true;
  if (Object.keys(emp.weeklyAvail).length === 0) return true;
  const dayKey = getDayKeyFromIso(dateIso);
  return Boolean(emp.weeklyAvail[dayKey]);
}

export function getEffectiveAvailability(emp, dateIso, timeOffRequests = []) {
  const req = findTimeOffForDate(emp.id, dateIso, timeOffRequests);
  if (req) return req.reason || 'Requested Off';
  const status = emp.todayAvailability || 'Available';
  if (!isWorkableAvailability(status)) return status;
  if (!isAvailableOnWeekday(emp, dateIso)) return 'Day Off';
  return status;
}

export function getInitials(name = '') {
  return name
    .trim()
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

export function generateRunId(dateIso) {
  const shortDate = (dateIso || getTodayIso()).replace(/-/g, '').slice(2); // e.g. 270101
  const rand =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID().slice(0, 6).toUpperCase()
      : Math.random().toString(36).slice(2, 8).toUpperCase();
  return `RUN-${shortDate}-${rand}`;
}

/**
 * Formats an Australian mobile number into a WhatsApp @mention tag.
 * mode === 'intl'  -> @61412345678
 * mode === 'local' -> @0412345678
 */
export function formatWhatsAppDigits(phone = '') {
  const digits = String(phone).replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0') && digits.length === 10) {
    return `61${digits.slice(1)}`;
  }
  return digits;
}

export function formatWhatsAppMention(phone = '', mode = 'intl') {
  const digits = String(phone).replace(/\D/g, '');
  if (!digits) return '';
  if (mode === 'local') {
    if (digits.startsWith('61') && digits.length === 11) {
      return `@0${digits.slice(2)}`;
    }
    return `@${digits}`;
  }
  // intl format (61...)
  if (digits.startsWith('0') && digits.length === 10) {
    return `@61${digits.slice(1)}`;
  }
  return `@${digits}`;
}
