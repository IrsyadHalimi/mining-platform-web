export function todayISO() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function addDaysISO(baseDateStr, days = 1) {
  const d = baseDateStr ? new Date(`${baseDateStr}T00:00:00`) : new Date();
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function nowTimeISO() {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function formatTime(val) {
  if (!val) return '-';
  return String(val).slice(0, 5);
}

export function formatCurrency(val, currency = 'IDR') {
  if (val === null || val === undefined || Number.isNaN(Number(val))) return '-';
  const prefix = currency === 'IDR' ? 'Rp ' : `${currency} `;
  return `${prefix}${Number(val).toLocaleString('en-US', { maximumFractionDigits: 0 })}`;
}

export function formatBytes(bytes = 0) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function getInitials(name = '') {
  return (
    name
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0].toUpperCase())
      .join('') || 'U'
  );
}

export const EMPLOYMENT_TYPE_OPTIONS = [
  { value: 'PERMANENT', label: 'Permanent (PKWTT)' },
  { value: 'CONTRACT', label: 'Fixed-Term Contract (PKWT)' },
  { value: 'ROSTER_CONTRACT', label: 'Site Roster Contract' },
  { value: 'INTERNSHIP', label: 'Internship / Management Trainee' },
];

export const EDUCATION_OPTIONS = [
  { value: 'SMA_SMK', label: 'High School / Vocational (SMA / SMK)' },
  { value: 'D3', label: 'Diploma (D3 / D4)' },
  { value: 'S1', label: 'Bachelor Degree (S1 / Sarjana)' },
  { value: 'S2', label: 'Master Degree (S2 / Magister)' },
];

export const LANGUAGE_REQ_OPTIONS = [
  { value: 'BILINGUAL', label: 'Bilingual (Indonesian & English)' },
  { value: 'INDONESIAN', label: 'Indonesian (Bahasa Indonesia)' },
  { value: 'ENGLISH', label: 'English (Fluent)' },
  { value: 'ANY', label: 'Any Language (ID / EN)' },
];

export const PIPELINE_STAGES = [
  { value: 'SCREENING', label: '1. CV Screening' },
  { value: 'HR_INTERVIEW', label: '2. HR Interview' },
  { value: 'USER_INTERVIEW', label: '3. User Interview' },
  { value: 'TECHNICAL_TEST', label: '4. Technical Test' },
  { value: 'MEDICAL_CHECKUP', label: '5. Medical Check-Up (MCU)' },
  { value: 'OFFERING', label: '6. Offering Letter' },
  { value: 'HIRED', label: '7. Hired / Onboarded' },
  { value: 'REJECTED', label: 'Rejected' },
  { value: 'WITHDRAWN', label: 'Withdrawn' },
];

export const STAGE_LABELS = Object.fromEntries(PIPELINE_STAGES.map((s) => [s.value, s.label]));

export const OFFER_LANGUAGE_OPTIONS = [
  { value: 'BILINGUAL', label: 'Bilingual (English + Indonesian)' },
  { value: 'EN', label: 'English Only' },
  { value: 'ID', label: 'Indonesian Only (Bahasa Indonesia)' },
];

export function getScoreVariant(score = 0) {
  if (score >= 75) return 'blue';
  if (score >= 55) return 'sky';
  return 'danger';
}

export function getStatusBadgeVariant(status) {
  const s = String(status || '').toUpperCase();
  if (['OPEN', 'HIRED', 'ACCEPTED', 'FILLED', 'PROCESSED', 'BILINGUAL'].includes(s)) return 'blue';
  if (
    [
      'PENDING_APPROVAL',
      'SCREENING',
      'HR_INTERVIEW',
      'USER_INTERVIEW',
      'TECHNICAL_TEST',
      'MEDICAL_CHECKUP',
      'OFFERING',
      'SENT',
      'DRAFT',
      'EN',
      'ID',
    ].includes(s)
  ) {
    return 'sky';
  }
  if (['REJECTED', 'DECLINED', 'FAILED', 'EXPIRED'].includes(s)) return 'danger';
  return 'muted';
}
