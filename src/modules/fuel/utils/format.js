export function formatQty(val, uom = '') {
  const num = Number(val || 0);
  const formatted = num.toLocaleString('en-US', {
    minimumFractionDigits: num % 1 === 0 ? 0 : 1,
    maximumFractionDigits: 2,
  });
  return uom ? `${formatted} ${uom}` : formatted;
}

export function formatMeter(val) {
  if (val === null || val === undefined || val === '') return '—';
  const num = Number(val);
  if (Number.isNaN(num)) return String(val);
  return num.toLocaleString('en-US', {
    minimumFractionDigits: num % 1 === 0 ? 0 : 1,
    maximumFractionDigits: 2,
  });
}

export function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

export function daysAgoISO(days = 6) {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString().slice(0, 10);
}

export function nowTimeISO() {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

export function formatTime(val) {
  if (!val) return '--:--';
  const str = String(val);
  if (str.includes('T')) {
    const dt = new Date(str);
    if (!Number.isNaN(dt.getTime())) {
      return `${String(dt.getUTCHours()).padStart(2, '0')}:${String(dt.getUTCMinutes()).padStart(2, '0')}`;
    }
  }
  return str.length >= 5 ? str.slice(0, 5) : str;
}

export function formatDateTime(iso) {
  if (!iso) return '—';
  const str = String(iso);
  if (str.includes('T')) {
    return `${str.slice(0, 10)} ${str.slice(11, 16)}`;
  }
  return str;
}

export function extractDateAndTime(iso) {
  if (!iso) return { date: todayISO(), time: nowTimeISO() };
  const str = String(iso);
  if (str.includes('T')) {
    return { date: str.slice(0, 10), time: str.slice(11, 16) };
  }
  return { date: str.slice(0, 10), time: '08:00' };
}

export function buildTransactionAtISO(dateStr, timeStr) {
  const d = dateStr || todayISO();
  const t = (timeStr || '08:00').slice(0, 5);
  return `${d}T${t}:00Z`;
}

export function getTransactionSubject(trx) {
  if (!trx) return '—';
  if (trx.issue_detail) {
    return trx.issue_detail.equipment_sap_code || trx.issue_detail.equipment_unit_code || '—';
  }
  if (trx.receipt_detail) {
    return trx.receipt_detail.vendor_name || trx.receipt_detail.purchase_order_number || '—';
  }
  if (trx.transfer_detail) {
    return trx.transfer_detail.counterparty_storage_code || trx.transfer_detail.counterparty_storage_name || '—';
  }
  return trx.activity_name || trx.transaction_type || '—';
}

export function getTransactionSubtitle(trx) {
  if (!trx) return '';
  if (trx.issue_detail) {
    return trx.issue_detail.model_name || trx.issue_detail.equipment_technical_id || '';
  }
  if (trx.receipt_detail) {
    const po = trx.receipt_detail.purchase_order_number ? `PO: ${trx.receipt_detail.purchase_order_number}` : '';
    const dorder = trx.receipt_detail.delivery_order_number ? `DO: ${trx.receipt_detail.delivery_order_number}` : '';
    return [po, dorder].filter(Boolean).join(' • ');
  }
  if (trx.transfer_detail) {
    const ref = trx.transfer_detail.transfer_reference_code || '';
    const loss =
      trx.transfer_detail.transit_loss_liters !== null && trx.transfer_detail.transit_loss_liters !== undefined
        ? `Loss: ${formatQty(trx.transfer_detail.transit_loss_liters, 'L')}`
        : '';
    return [ref, loss].filter(Boolean).join(' • ');
  }
  return trx.operator_notes || '';
}

export function getAttachmentUrl(trx, attachmentType) {
  const found = (trx?.attachments || []).find((a) => a.attachment_type === attachmentType);
  return found?.file_url || null;
}

export function getInitials(name = '') {
  return (
    name
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((s) => s[0].toUpperCase())
      .join('') || 'FM'
  );
}

export function getStatusBadgeVariant(status) {
  switch (String(status || '').toUpperCase()) {
    case 'VALIDATED':
    case 'MATCH':
    case 'RECEIPT':
    case 'TRANSFER_IN':
    case 'IN':
    case 'POSTED':
    case 'MAIN_HUB':
    case 'HEALTHY':
    case 'EFFICIENT':
    case 'READY':
    case 'PRODUCTION':
      return 'blue';
    case 'ISSUE':
    case 'TRANSFER_OUT':
    case 'ADJUSTMENT':
    case 'OUT':
    case 'DAY':
    case 'NIGHT':
    case 'PIT_TANK':
    case 'MOBILE_BOWSER':
    case 'MEDIUM':
    case 'NORMAL':
    case 'STANDBY':
      return 'sky';
    case 'MISMATCH':
    case 'FLAGGED':
    case 'CRITICAL':
    case 'LOW':
    case 'OVER_BUDGET':
    case 'BREAKDOWN':
    case 'LONG_BREAKDOWN':
    case 'VOIDED':
      return 'danger';
    default:
      return 'muted';
  }
}

export const TRANSACTION_TYPE_OPTIONS = [
  { value: 'ISSUE', label: 'ISSUE (OFI) — Equipment Refueling' },
  { value: 'RECEIPT', label: 'RECEIPT (GRV) — Vendor Delivery' },
  { value: 'TRANSFER_OUT', label: 'TRANSFER OUT (TFO) — Dispatch' },
  { value: 'TRANSFER_IN', label: 'TRANSFER IN (TFI) — Receive' },
  { value: 'ADJUSTMENT', label: 'ADJUSTMENT (ADJ) — Stock Correction' },
];

export const TRANSACTION_TYPE_SHORT = {
  ISSUE: 'ISSUE',
  RECEIPT: 'RECEIPT',
  TRANSFER_IN: 'TFI',
  TRANSFER_OUT: 'TFO',
  ADJUSTMENT: 'ADJ',
};

export const SHIFT_OPTIONS = [
  { value: '', label: 'All Shifts' },
  { value: 'DAY', label: 'Shift 1 (Day 06:00–17:59)' },
  { value: 'NIGHT', label: 'Shift 2 (Night 18:00–05:59)' },
];

export const VALIDATION_STATUS_OPTIONS = [
  { value: '', label: 'All Statuses' },
  { value: 'PENDING', label: 'Pending' },
  { value: 'VALIDATED', label: 'Validated' },
  { value: 'MISMATCH', label: 'Mismatch' },
  { value: 'FLAGGED', label: 'Flagged' },
];

export const TRANSPORT_MODE_OPTIONS = [
  { value: 'BARGE', label: 'Barge / Vessel' },
  { value: 'TANKER_TRUCK', label: 'Tanker Truck' },
  { value: 'PIPELINE', label: 'Pipeline' },
  { value: 'ISO_TANK', label: 'ISO Tank' },
];

export const OPERATIONAL_STATUS_OPTIONS = [
  { value: 'READY', label: 'Ready for Use (READY)' },
  { value: 'STANDBY', label: 'Standby' },
  { value: 'BREAKDOWN', label: 'Breakdown' },
  { value: 'LONG_BREAKDOWN', label: 'Long Breakdown' },
];

export const STOCK_TAKE_TYPE_OPTIONS = [
  { value: 'OPENING_CUTOFF', label: 'Opening Cutoff' },
  { value: 'SHIFT_SOUNDING', label: 'Shift Sounding (Dipping)' },
  { value: 'PHYSICAL_AUDIT', label: 'Physical Audit' },
];

export const STORAGE_TYPE_LABELS = {
  MAIN_HUB: 'Main Bulk Hub (Jetty)',
  PIT_TANK: 'Pit Skid Tank',
  MOBILE_BOWSER: 'Mobile Fuel Bowser',
  DAY_TANK: 'Day Tank',
};
