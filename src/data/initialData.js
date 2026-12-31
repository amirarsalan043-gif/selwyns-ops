export const ROLES = ['Admin', 'Driver', 'Offsider', 'Eco Team'];

export const TRUCK_TYPES = ['10T', 'Canta', 'Rigid', 'Van'];
export const TRUCK_STATUSES = ['Available', 'In Workshop', 'Eco Yard'];
export const WAVE_TIMES = ['5:30AM', '6:00AM', '6:30AM', '7:00AM'];
export const AVAILABILITY_STATUSES = ['Available', 'Standby', 'Sick / Off', 'Annual Leave', 'RDO'];
export const WEEK_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export const INITIAL_EMPLOYEES = [
  {
    id: 'emp-tasha', name: 'TASHA', username: 'tasha', password: 'tasha2026',
    phone: '+61 412 100 001', role: 'Admin', farEyeLogin: '', active: true,
    todayAvailability: 'Available',
    weeklyAvail: { Mon: true, Tue: true, Wed: true, Thu: true, Fri: true, Sat: true, Sun: false },
    availNote: 'Operations Admin',
  },
  {
    id: 'emp-tala', name: 'TALA', username: 'tala', password: 'tala2026',
    phone: '+61 412 100 002', role: 'Admin', farEyeLogin: '', active: true,
    todayAvailability: 'Available',
    weeklyAvail: { Mon: true, Tue: true, Wed: true, Thu: true, Fri: true, Sat: true, Sun: false },
    availNote: 'Operations Admin',
  },
  {
    id: 'emp-jorge', name: 'JORGE', username: 'jorge', password: 'jorge2026',
    phone: '+61 412 100 003', role: 'Admin', farEyeLogin: '', active: true,
    todayAvailability: 'Available',
    weeklyAvail: { Mon: true, Tue: true, Wed: true, Thu: true, Fri: true, Sat: true, Sun: false },
    availNote: 'Operations Admin',
  },
  {
    id: 'emp-charlie', name: 'CHARLIE', username: '', password: '',
    phone: '+61 412 200 101', role: 'Driver', farEyeLogin: 'CHARLIE', active: true,
    todayAvailability: 'Standby',
    weeklyAvail: { Mon: true, Tue: true, Wed: true, Thu: true, Fri: true, Sat: true, Sun: false },
    availNote: 'Called in from Standby today',
  },
  {
    id: 'emp-faitala', name: 'FAITALA', username: '', password: '',
    phone: '+61 412 200 102', role: 'Offsider', farEyeLogin: '', active: true,
    todayAvailability: 'Available',
    weeklyAvail: { Mon: true, Tue: true, Wed: true, Thu: true, Fri: true, Sat: true, Sun: false },
    availNote: '',
  },
  {
    id: 'emp-anthony', name: 'ANTHONY', username: '', password: '',
    phone: '+61 412 200 103', role: 'Driver', farEyeLogin: 'ANTHONY', active: true,
    todayAvailability: 'Available',
    weeklyAvail: { Mon: true, Tue: true, Wed: true, Thu: true, Fri: true, Sat: true, Sun: false },
    availNote: 'Covering Jeremy FarEye login',
  },
  {
    id: 'emp-mercelo', name: 'MERCELO', username: '', password: '',
    phone: '+61 412 200 104', role: 'Offsider', farEyeLogin: '', active: true,
    todayAvailability: 'Standby',
    weeklyAvail: { Mon: true, Tue: true, Wed: true, Thu: true, Fri: true, Sat: true, Sun: false },
    availNote: 'Called in from Standby today',
  },
  {
    id: 'emp-andrec', name: 'ANDRE C', username: '', password: '',
    phone: '+61 412 200 105', role: 'Driver', farEyeLogin: 'ANDRE C', active: true,
    todayAvailability: 'Available',
    weeklyAvail: { Mon: true, Tue: true, Wed: true, Thu: true, Fri: true, Sat: true, Sun: false },
    availNote: '',
  },
  {
    id: 'emp-amir', name: 'AMIR', username: '', password: '',
    phone: '+61 412 200 117', role: 'Offsider', farEyeLogin: '', active: true,
    todayAvailability: 'Standby',
    weeklyAvail: { Mon: true, Tue: true, Wed: true, Thu: true, Fri: true, Sat: true, Sun: false },
    availNote: 'Called in from Standby today',
  },
  {
    id: 'emp-douglas', name: 'DOUGLAS', username: '', password: '',
    phone: '+61 412 200 106', role: 'Driver', farEyeLogin: 'DOUGLAS', active: true,
    todayAvailability: 'Available',
    weeklyAvail: { Mon: true, Tue: true, Wed: true, Thu: true, Fri: true, Sat: true, Sun: false },
    availNote: '',
  },
  {
    id: 'emp-lawrence', name: 'LAWRENCE', username: '', password: '',
    phone: '+61 412 200 107', role: 'Offsider', farEyeLogin: '', active: true,
    todayAvailability: 'Available',
    weeklyAvail: { Mon: true, Tue: true, Wed: true, Thu: true, Fri: true, Sat: true, Sun: false },
    availNote: '',
  },
  {
    id: 'emp-auvaa', name: 'AUVAA', username: '', password: '',
    phone: '+61 412 200 108', role: 'Driver', farEyeLogin: 'AUVAA', active: true,
    todayAvailability: 'Available',
    weeklyAvail: { Mon: true, Tue: true, Wed: true, Thu: true, Fri: true, Sat: true, Sun: false },
    availNote: '',
  },
  {
    id: 'emp-taga', name: 'TAGA', username: '', password: '',
    phone: '+61 412 200 109', role: 'Offsider', farEyeLogin: '', active: true,
    todayAvailability: 'Available',
    weeklyAvail: { Mon: true, Tue: true, Wed: true, Thu: true, Fri: true, Sat: true, Sun: false },
    availNote: '',
  },
  {
    id: 'emp-ek', name: 'EK', username: '', password: '',
    phone: '+61 412 200 110', role: 'Driver', farEyeLogin: 'EK', active: true,
    todayAvailability: 'Available',
    weeklyAvail: { Mon: true, Tue: true, Wed: true, Thu: true, Fri: true, Sat: true, Sun: false },
    availNote: 'Adhoc + Eco Yard Lead',
  },
  {
    id: 'emp-honda', name: 'HONDA', username: '', password: '',
    phone: '+61 412 200 111', role: 'Eco Team', farEyeLogin: 'HONDA', active: true,
    todayAvailability: 'Available',
    weeklyAvail: { Mon: true, Tue: true, Wed: true, Thu: true, Fri: true, Sat: true, Sun: false },
    availNote: 'Eco Team Lead',
  },
  {
    id: 'emp-seith', name: 'SEITH', username: '', password: '',
    phone: '+61 412 200 112', role: 'Eco Team', farEyeLogin: 'SEITH', active: true,
    todayAvailability: 'Standby',
    weeklyAvail: { Mon: true, Tue: true, Wed: true, Thu: true, Fri: true, Sat: true, Sun: false },
    availNote: 'Eco Team / Backup Driver',
  },
  {
    id: 'emp-jeremy', name: 'JEREMY', username: '', password: '',
    phone: '+61 412 200 113', role: 'Driver', farEyeLogin: 'JEREMY', active: true,
    todayAvailability: 'Sick / Off',
    weeklyAvail: { Mon: true, Tue: true, Wed: true, Thu: true, Fri: true, Sat: false, Sun: false },
    availNote: 'Called in sick 5:45 AM — covered by Anthony',
  },
  {
    id: 'emp-ronaldo', name: 'RONALDO', username: '', password: '',
    phone: '+61 412 200 114', role: 'Offsider', farEyeLogin: '', active: true,
    todayAvailability: 'Annual Leave',
    weeklyAvail: { Mon: false, Tue: false, Wed: false, Thu: false, Fri: false, Sat: false, Sun: false },
    availNote: 'Boxing Day week leave (returns 2 Jan)',
  },
  {
    id: 'emp-vj', name: 'VJ', username: '', password: '',
    phone: '+61 412 200 115', role: 'Driver', farEyeLogin: 'VJ', active: true,
    todayAvailability: 'RDO',
    weeklyAvail: { Mon: true, Tue: true, Wed: true, Thu: true, Fri: true, Sat: false, Sun: false },
    availNote: 'Scheduled Saturday RDO',
  },
  {
    id: 'emp-tommy', name: 'TOMMY', username: '', password: '',
    phone: '+61 412 200 116', role: 'Offsider', farEyeLogin: '', active: true,
    todayAvailability: 'Sick / Off',
    weeklyAvail: { Mon: true, Tue: true, Wed: true, Thu: true, Fri: false, Sat: false, Sun: false },
    availNote: 'Unwell — medical cert provided',
  },
];

export const INITIAL_TRUCKS = [
  { id: 'trk-xb53', rego: 'XB53', type: '10T', status: 'Available', odometerKm: 148200, nextServiceKm: 150000, nextServiceDate: '2027-01-12', regoExpiry: '2027-05-18', coiExpiry: '2027-06-01' },
  { id: 'trk-xb45', rego: 'XB45', type: '10T', status: 'Available', odometerKm: 131900, nextServiceKm: 132500, nextServiceDate: '2027-01-03', regoExpiry: '2027-03-22', coiExpiry: '2027-04-10' },
  { id: 'trk-xb44', rego: 'XB44', type: '10T', status: 'Available', odometerKm: 112400, nextServiceKm: 120000, nextServiceDate: '2027-02-05', regoExpiry: '2027-07-14', coiExpiry: '2027-07-20' },
  { id: 'trk-xb55', rego: 'XB55', type: '10T', status: 'Available', odometerKm: 98500, nextServiceKm: 100000, nextServiceDate: '2027-01-08', regoExpiry: '2027-01-15', coiExpiry: '2027-03-01' },
  { id: 'trk-xb40', rego: 'XB40', type: '10T', status: 'Available', odometerKm: 164100, nextServiceKm: 170000, nextServiceDate: '2027-02-14', regoExpiry: '2027-04-28', coiExpiry: '2027-05-05' },
  { id: 'trk-zmm', rego: 'ZMM', type: '10T', status: 'Available', odometerKm: 205400, nextServiceKm: 206000, nextServiceDate: '2027-01-02', regoExpiry: '2027-02-10', coiExpiry: '2027-02-15' },
  { id: 'trk-xb43', rego: 'XB43', type: '10T', status: 'Available', odometerKm: 88300, nextServiceKm: 95000, nextServiceDate: '2027-02-20', regoExpiry: '2027-08-01', coiExpiry: '2027-08-15' },
  { id: 'trk-xb54', rego: 'XB54', type: '10T', status: 'Available', odometerKm: 121000, nextServiceKm: 130000, nextServiceDate: '2027-03-02', regoExpiry: '2027-06-30', coiExpiry: '2027-07-05' },
  { id: 'trk-xb56', rego: 'XB56', type: '10T', status: 'Available', odometerKm: 104600, nextServiceKm: 110000, nextServiceDate: '2027-01-25', regoExpiry: '2027-09-12', coiExpiry: '2027-09-20' },
  { id: 'trk-728zmm', rego: '728ZMM', type: '10T', status: 'Available', odometerKm: 187200, nextServiceKm: 195000, nextServiceDate: '2027-02-18', regoExpiry: '2027-05-11', coiExpiry: '2027-05-22' },
  { id: 'trk-canta', rego: 'CANTA', type: 'Canta', status: 'Available', odometerKm: 156000, nextServiceKm: 160000, nextServiceDate: '2027-01-19', regoExpiry: '2027-04-04', coiExpiry: '2027-04-12' },
  { id: 'trk-bigred', rego: 'BIG RED', type: '10T', status: 'In Workshop', odometerKm: 241800, nextServiceKm: 240000, nextServiceDate: '2026-12-26', regoExpiry: '2027-03-10', coiExpiry: '2027-03-15' },
  { id: 'trk-546', rego: '546', type: '10T', status: 'Eco Yard', odometerKm: 175300, nextServiceKm: 180000, nextServiceDate: '2027-02-01', regoExpiry: '2027-06-19', coiExpiry: '2027-06-25' },
  { id: 'trk-971', rego: '971', type: '10T', status: 'Eco Yard', odometerKm: 143200, nextServiceKm: 150000, nextServiceDate: '2027-02-28', regoExpiry: '2027-07-07', coiExpiry: '2027-07-12' },
  { id: 'trk-890', rego: '890', type: '10T', status: 'Eco Yard', odometerKm: 161500, nextServiceKm: 170000, nextServiceDate: '2027-03-15', regoExpiry: '2027-08-22', coiExpiry: '2027-08-28' },
  { id: 'trk-077', rego: '077', type: '10T', status: 'Eco Yard', odometerKm: 132000, nextServiceKm: 140000, nextServiceDate: '2027-03-10', regoExpiry: '2027-05-30', coiExpiry: '2027-06-05' },
];

export const INITIAL_SERVICE_BOOKINGS = [
  {
    id: 'srv-1',
    truckId: 'trk-bigred',
    truckRego: 'BIG RED',
    date: '2026-12-26',
    mechanic: 'Brisbane Heavy Diesel (Rocklea)',
    jobType: 'Major Service + Tailgate Hydraulic Leak',
    estCostAud: 1850,
    status: 'In Workshop',
    bookedBy: 'JORGE',
    notes: 'Parts ordered; expected ready Monday 28 Dec 2:00 PM.',
  },
  {
    id: 'srv-2',
    truckId: 'trk-zmm',
    truckRego: 'ZMM',
    date: '2027-01-02',
    mechanic: 'Southside Truck & Fleet Mechanics',
    jobType: '10,000km Service + Rear Brake Check',
    estCostAud: 780,
    status: 'Scheduled',
    bookedBy: 'TASHA',
    notes: 'Drop off after Saturday Adhoc run or Monday morning.',
  },
  {
    id: 'srv-3',
    truckId: 'trk-xb45',
    truckRego: 'XB45',
    date: '2027-01-03',
    mechanic: 'Brisbane Heavy Diesel (Rocklea)',
    jobType: 'Routine Oil, Filters & Safety Inspection',
    estCostAud: 620,
    status: 'Scheduled',
    bookedBy: 'TALA',
    notes: '600 km remaining before service limit.',
  },
  {
    id: 'srv-4',
    truckId: 'trk-xb53',
    truckRego: 'XB53',
    date: '2026-12-12',
    mechanic: 'Southside Truck & Fleet Mechanics',
    jobType: 'Front Tyre Replacement + Wheel Alignment',
    estCostAud: 1140,
    status: 'Completed',
    bookedBy: 'TASHA',
    notes: 'Invoice #STF-4421 filed.',
  },
];

export const INITIAL_RUNS = [
  {
    id: 'run-1',
    wave: '6:00AM',
    truckId: 'trk-xb53',
    driverId: 'emp-charlie',
    offsiderId: 'emp-faitala',
    loginOverride: '',
    area: 'PARKINSON - JINDALEE',
    volPct: 94,
    stops: 21,
    adhoc: false,
    signIn: '07:51',
    signInSource: 'AUTO',
    depart: '08:28',
    roadEnd: '15:18',
    roadSuburb: 'Jindalee',
    endTrip: '15:45',
    endTripSource: 'AUTO',
    redelStatus: 'ISSUE',
    redelText: '3 X S/O FREEZER - FRIDGE - FRIDGE',
    gearCheck: 'ON BOARD',
    damage: 'N',
    signedOff: true,
    lastEditedBy: '',
  },
  {
    id: 'run-2',
    wave: '6:30AM',
    truckId: 'trk-xb45',
    driverId: 'emp-anthony',
    offsiderId: 'emp-mercelo',
    loginOverride: 'JEREMY',
    area: 'MCDOWALL - KEDRON',
    volPct: 65,
    stops: 18,
    adhoc: false,
    signIn: '07:40',
    signInSource: 'AUTO',
    depart: '07:53',
    roadEnd: '13:55',
    roadSuburb: 'Kedron',
    endTrip: '14:25',
    endTripSource: 'AUTO',
    redelStatus: 'ISSUE',
    redelText: '1 X FRIDGE COLLECTION LOAN STOCK',
    gearCheck: 'ON BOARD',
    damage: 'N',
    signedOff: true,
    lastEditedBy: '',
  },
  {
    id: 'run-3',
    wave: '6:00AM',
    truckId: 'trk-xb44',
    driverId: 'emp-andrec',
    offsiderId: 'emp-amir',
    loginOverride: '',
    area: 'LOGAN RESERVE - YARRABILBA',
    volPct: 53,
    stops: 24,
    adhoc: false,
    signIn: '06:11',
    signInSource: 'AUTO',
    depart: '07:03',
    roadEnd: '11:20',
    roadSuburb: 'Yarrabilba',
    endTrip: '11:52',
    endTripSource: 'AUTO',
    redelStatus: 'ISSUE',
    redelText: '1 X RETURN BBQ',
    gearCheck: 'ON BOARD',
    damage: 'N',
    signedOff: true,
    lastEditedBy: '',
  },
  {
    id: 'run-4',
    wave: '6:00AM',
    truckId: 'trk-xb55',
    driverId: 'emp-douglas',
    offsiderId: 'emp-lawrence',
    loginOverride: '',
    area: 'WOODRIDGE - BULIMBA',
    volPct: 60,
    stops: 21,
    adhoc: false,
    signIn: '07:17',
    signInSource: 'AUTO',
    depart: '07:57',
    roadEnd: '13:34',
    roadSuburb: 'Bulimba',
    endTrip: '14:00',
    endTripSource: 'AUTO',
    redelStatus: 'ISSUE',
    redelText: '1 X F FRIDGE',
    gearCheck: 'ON BOARD',
    damage: 'N',
    signedOff: true,
    lastEditedBy: '',
  },
  {
    id: 'run-5',
    wave: '6:00AM',
    truckId: 'trk-xb40',
    driverId: 'emp-auvaa',
    offsiderId: 'emp-taga',
    loginOverride: '',
    area: 'REDBANK - KARANA DOWNS',
    volPct: 60,
    stops: 23,
    adhoc: false,
    signIn: '06:47',
    signInSource: 'AUTO',
    depart: '07:37',
    roadEnd: '',
    roadSuburb: '',
    endTrip: '',
    endTripSource: '',
    redelStatus: 'ISSUE',
    redelText: '1 X F BAR FRIDGE',
    gearCheck: 'ON BOARD',
    damage: 'N',
    signedOff: false,
    lastEditedBy: '',
  },
  {
    id: 'run-6',
    wave: '6:00AM',
    truckId: 'trk-zmm',
    driverId: 'emp-ek',
    offsiderId: 'emp-honda',
    loginOverride: '',
    area: 'ADHOC - GOLDCOAST',
    volPct: 0,
    stops: 0,
    adhoc: true,
    signIn: '08:30',
    signInSource: 'AUTO',
    depart: '08:45',
    roadEnd: '11:50',
    roadSuburb: 'Southport',
    endTrip: '12:45',
    endTripSource: 'AUTO',
    redelStatus: 'CLEAN',
    redelText: 'CLEAN SHEET',
    gearCheck: 'NO TOOL BAG',
    damage: 'N',
    signedOff: true,
    lastEditedBy: '',
  },
];

export const INITIAL_ISSUES = [
  {
    id: 'iss-1',
    truckRego: 'ZMM',
    category: 'Missing Equipment',
    summary: 'NO TOOL BAG reported at yard return (EK / HONDA)',
    handledBy: 'JORGE',
    handlerRole: 'Admin',
    timestamp: '12:50 PM',
    status: 'Open',
    notes: 'Checked yard rack; following up with previous shift crew.',
  },
  {
    id: 'iss-2',
    truckRego: 'XB45',
    category: 'Login Cover',
    summary: 'Anthony covered Jeremy (OUT) using FarEye login JEREMY',
    handledBy: 'TASHA',
    handlerRole: 'Admin',
    timestamp: '06:22 AM',
    status: 'Resolved',
    notes: 'Payroll linked to ANTHONY; HDC EOD shows JEREMY login.',
  },
  {
    id: 'iss-3',
    truckRego: 'XB53',
    category: 'Redel / Return',
    summary: '3 X S/O FREEZER - FRIDGE - FRIDGE returned with HDCR forms',
    handledBy: 'TALA',
    handlerRole: 'Admin',
    timestamp: '03:50 PM',
    status: 'Resolved',
    notes: 'All 3 HDCR forms verified and stacked in returns bay.',
  },
  {
    id: 'iss-4',
    truckRego: 'XB40',
    category: 'Pending Sign-Off',
    summary: 'Auvaa & Taga have not tapped off at yard kiosk yet',
    handledBy: 'TASHA',
    handlerRole: 'Admin',
    timestamp: '02:30 PM',
    status: 'Open',
    notes: 'Auto WhatsApp reminder queued.',
  },
];

export const INITIAL_ECO_TEAM = [
  { lead: 'HONDA', trucks: '971, 890, 077, XB43, XB54, XB56, 728ZMM' },
  { lead: 'EK', trucks: 'CANTA, BIG RED, 546' },
  { lead: 'SEITH', trucks: '972, 729, 592, ZFS' },
];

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

export function isAdminRole(role) {
  return role === 'Admin';
}

export function isWorkableAvailability(status) {
  return status === 'Available' || status === 'Standby';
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
