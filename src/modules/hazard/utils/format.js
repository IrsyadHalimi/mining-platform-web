export function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

export function nowTimeISO() {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function formatTime(val) {
  if (!val) return '--:--';
  const str = String(val);
  return str.length >= 5 ? str.slice(0, 5) : str;
}

export function formatDateTime(iso) {
  if (!iso) return '-';
  try {
    const d = new Date(iso);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    const hh = String(d.getHours()).padStart(2, '0');
    const mi = String(d.getMinutes()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd} ${hh}:${mi}`;
  } catch {
    return String(iso);
  }
}

export function formatBytes(bytes = 0) {
  const n = Number(bytes || 0);
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

export function getInitials(name = '') {
  return (
    name
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((s) => s[0].toUpperCase())
      .join('') || 'US'
  );
}

export function getStatusBadgeVariant(status) {
  switch (status) {
    case 'CLOSED':
      return 'blue';
    case 'RESOLVED':
    case 'IN_PROGRESS':
      return 'sky';
    case 'OPEN':
    case 'CRITICAL':
    case 'HIGH':
    case 'REJECTED':
      return 'danger';
    case 'MEDIUM':
      return 'sky';
    case 'LOW':
    default:
      return 'muted';
  }
}

export const HAZARD_CATEGORIES = [
  { value: 'HOUSEKEEPING', label: 'Housekeeping & Obstruction' },
  { value: 'ELECTRICAL', label: 'Electrical Hazard' },
  { value: 'WORKING_AT_HEIGHT', label: 'Working at Height' },
  { value: 'TRAFFIC_ROAD', label: 'Traffic & Haul Road' },
  { value: 'EQUIPMENT_TOOLS', label: 'Defective Equipment / Tools' },
  { value: 'CHEMICAL_SPILL', label: 'Oil / Chemical Spill' },
  { value: 'FIRE_EXPLOSION', label: 'Fire & Flammable Hazard' },
  { value: 'SLIP_TRIP_FALL', label: 'Slip, Trip & Fall' },
  { value: 'ERGONOMIC', label: 'Ergonomic / Manual Handling' },
  { value: 'OTHER', label: 'Other Unsafe Condition' },
];

export const CATEGORY_LABELS = Object.fromEntries(
  HAZARD_CATEGORIES.map((c) => [c.value, c.label])
);

export const RISK_LEVELS = [
  { value: 'LOW', label: 'Low Risk', description: 'Minor issue, routine fix' },
  { value: 'MEDIUM', label: 'Medium Risk', description: 'Needs timely corrective action' },
  { value: 'HIGH', label: 'High Risk', description: 'Urgent — potential serious injury' },
  { value: 'CRITICAL', label: 'Critical Risk', description: 'Immediate stop-work & escalation' },
];

export const STATUS_OPTIONS = [
  { value: 'OPEN', label: 'OPEN' },
  { value: 'IN_PROGRESS', label: 'IN PROGRESS' },
  { value: 'RESOLVED', label: 'RESOLVED' },
  { value: 'CLOSED', label: 'CLOSED' },
  { value: 'REJECTED', label: 'REJECTED' },
];

export const STATUS_LABELS = {
  OPEN: 'Open',
  IN_PROGRESS: 'In Progress',
  RESOLVED: 'Resolved (Pending Verification)',
  CLOSED: 'Closed',
  REJECTED: 'Rejected',
};
