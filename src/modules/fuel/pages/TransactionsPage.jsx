import { useCallback, useEffect, useState } from 'react';
import {
  Ban,
  Camera,
  CheckCircle2,
  Cpu,
  Download,
  Edit3,
  Plus,
  RefreshCw,
  ScanLine,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { apiRequest, downloadCsv, getMediaUrl } from '../api/client';
import {
  Badge,
  Button,
  DateInput,
  Heading,
  Icon,
  NumberInput,
  Skeleton,
  Surface,
  Text,
  TextInput,
  Textarea,
} from '@shared/components/atoms';
import { FormField, ModalOverlay, SearchInput, SearchableSelect } from '@shared/components/molecules';
import { useAuth } from '../context/AuthContext';
import { useConfirm } from '@shared/context/ConfirmContext';
import { useToast } from '@shared/context/ToastContext';
import {
  SHIFT_OPTIONS,
  TRANSACTION_TYPE_OPTIONS,
  TRANSACTION_TYPE_SHORT,
  TRANSPORT_MODE_OPTIONS,
  VALIDATION_STATUS_OPTIONS,
  buildTransactionAtISO,
  daysAgoISO,
  extractDateAndTime,
  formatDateTime,
  formatMeter,
  formatQty,
  getAttachmentUrl,
  getStatusBadgeVariant,
  getTransactionSubject,
  getTransactionSubtitle,
  nowTimeISO,
  todayISO,
} from '../utils/format';

const EMPTY_FORM = {
  transaction_type: 'ISSUE',
  stock_direction: 'OUT',
  transaction_date: todayISO(),
  transaction_time: nowTimeISO(),
  storage_id: '',
  quantity_liters: '',
  flow_meter_start: '',
  flow_meter_end: '',
  // ISSUE detail
  equipment_unit_id: '',
  pit_location_id: '',
  previous_hour_meter: '',
  current_hour_meter: '',
  equipment_operator_name: '',
  // RECEIPT detail
  vendor_id: '',
  purchase_order_number: '',
  delivery_order_number: '',
  transport_mode: 'BARGE',
  vessel_or_vehicle_number: '',
  bill_of_lading_liters: '',
  // TRANSFER detail
  counterparty_storage_id: '',
  transfer_reference_code: '',
  paired_transaction_id: '',
  // Attachments
  flow_meter_photo: null,
  hour_meter_photo: null,
  delivery_order_photo: null,
  // AI pre-readings
  ai_flow_meter_reading: null,
  ai_hour_meter_reading: null,
  ai_flow_meter_confidence: null,
  ai_hour_meter_confidence: null,
  operator_notes: '',
  operator_name: '',
};

export function TransactionsPage({ initialSearch = '', searchNonce = 0 }) {
  const { user, hasPermission } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();

  const canCreate = hasPermission('fuel:create');
  const canEdit = hasPermission('fuel:edit');
  const canDelete = hasPermission('fuel:delete');
  const canValidate = hasPermission('fuel:validate');
  const canAiRead = hasPermission('fuel:ai_read');

  const [filters, setFilters] = useState({
    search: initialSearch,
    transaction_type: '',
    storage_id: '',
    shift: '',
    validation_status: '',
    start_date: daysAgoISO(13),
    end_date: todayISO(),
    page: 1,
    page_size: 15,
  });

  useEffect(() => {
    if (searchNonce > 0) {
      setFilters((p) => ({ ...p, search: initialSearch, page: 1 }));
    }
  }, [initialSearch, searchNonce]);

  const [storages, setStorages] = useState([]);
  const [units, setUnits] = useState([]);
  const [vendors, setVendors] = useState([]);
  const [pitLocations, setPitLocations] = useState([]);
  const [rows, setRows] = useState([]);
  const [meta, setMeta] = useState({ total: 0, total_pages: 1 });
  const [loading, setLoading] = useState(true);
  const [selectedIds, setSelectedIds] = useState([]);

  // Create / Edit Modal
  const [formOpen, setFormOpen] = useState(false);
  const [editingRow, setEditingRow] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [aiBusy, setAiBusy] = useState({ flow: false, hm: false });

  // Validate / Screening Modal
  const [valModal, setValModal] = useState(null);
  const [valForm, setValForm] = useState({
    validation_status: 'VALIDATED',
    verified_flow_meter: '',
    verified_hour_meter: '',
    validator_notes: '',
  });
  const [screeningBusy, setScreeningBusy] = useState(false);

  // Void Modal
  const [voidModal, setVoidModal] = useState(null);
  const [voidReason, setVoidReason] = useState('');
  const [voidBusy, setVoidBusy] = useState(false);

  // Embedded Meter AI Tester Modal
  const [aiTesterOpen, setAiTesterOpen] = useState(false);
  const [aiStatus, setAiStatus] = useState(null);
  const [testerType, setTesterType] = useState('flowmeter');
  const [testerPrevHm, setTesterPrevHm] = useState('');
  const [testerBusy, setTesterBusy] = useState(false);
  const [testerResult, setTesterResult] = useState(null);
  const [testerPreview, setTesterPreview] = useState('');

  useEffect(() => {
    Promise.all([
      apiRequest('/masters/storages', { params: { page_size: 100, active_only: true } }),
      apiRequest('/masters/units', { params: { page_size: 200, active_only: true } }),
      apiRequest('/masters/vendors', { params: { page_size: 100, active_only: true } }),
      apiRequest('/masters/pit-locations', { params: { page_size: 100 } }),
    ])
      .then(([stRes, uRes, vRes, pRes]) => {
        setStorages(stRes.items || []);
        setUnits(uRes.items || []);
        setVendors(vRes.items || []);
        setPitLocations(pRes.items || []);
      })
      .catch(() => {});
  }, []);

  const loadRows = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest('/transactions', { params: filters });
      setRows(res.items || []);
      setMeta({ total: res.total || 0, total_pages: res.total_pages || 1 });
    } catch (err) {
      toast.error(err.message || 'Failed to load fuel transactions.');
    } finally {
      setLoading(false);
    }
  }, [filters, toast]);

  useEffect(() => {
    loadRows();
  }, [loadRows]);

  const storageOptions = storages.map((s) => ({
    value: s.id,
    label: `${s.storage_code} — ${s.name}`,
    description: `FM: ${formatMeter(s.current_flow_meter)}`,
  }));

  const unitOptions = units.map((u) => ({
    value: u.id,
    label: `${u.sap_code} (${u.unit_code})`,
    description: `${u.model_name || u.technical_id} • HM: ${u.current_hour_meter}h`,
  }));

  const vendorOptions = vendors.map((v) => ({
    value: v.id,
    label: `${v.code} — ${v.name}`,
  }));

  const pitOptions = pitLocations.map((p) => ({
    value: p.id,
    label: `${p.code} — ${p.name}`,
    description: p.area_type,
  }));

  const openCreateModal = () => {
    const defaultStorage = storages.find((s) => s.id === user?.assigned_storage_id) || storages[0];
    setEditingRow(null);
    setForm({
      ...EMPTY_FORM,
      transaction_date: todayISO(),
      transaction_time: nowTimeISO(),
      storage_id: defaultStorage?.id || '',
      flow_meter_start: defaultStorage ? String(defaultStorage.current_flow_meter) : '',
      vendor_id: vendors[0]?.id || '',
      operator_name: user?.full_name || '',
    });
    setFormOpen(true);
  };

  const openEditModal = (row) => {
    const { date, time } = extractDateAndTime(row.transaction_at);
    const findAtt = (type) => (row.attachments || []).find((a) => a.attachment_type === type) || null;
    setEditingRow(row);
    setForm({
      ...EMPTY_FORM,
      transaction_type: row.transaction_type,
      stock_direction: row.stock_direction,
      transaction_date: date,
      transaction_time: time,
      storage_id: row.storage_id || '',
      quantity_liters: String(row.quantity_liters ?? ''),
      flow_meter_start: row.flow_meter_start !== null ? String(row.flow_meter_start) : '',
      flow_meter_end: row.flow_meter_end !== null ? String(row.flow_meter_end) : '',
      equipment_unit_id: row.issue_detail?.equipment_unit_id || '',
      pit_location_id: row.issue_detail?.pit_location_id || '',
      previous_hour_meter:
        row.issue_detail?.previous_hour_meter !== null && row.issue_detail?.previous_hour_meter !== undefined
          ? String(row.issue_detail.previous_hour_meter)
          : '',
      current_hour_meter:
        row.issue_detail?.current_hour_meter !== null && row.issue_detail?.current_hour_meter !== undefined
          ? String(row.issue_detail.current_hour_meter)
          : '',
      equipment_operator_name: row.issue_detail?.equipment_operator_name || '',
      vendor_id: row.receipt_detail?.vendor_id || '',
      purchase_order_number: row.receipt_detail?.purchase_order_number || '',
      delivery_order_number: row.receipt_detail?.delivery_order_number || '',
      transport_mode: row.receipt_detail?.transport_mode || 'BARGE',
      vessel_or_vehicle_number: row.receipt_detail?.vessel_or_vehicle_number || '',
      bill_of_lading_liters:
        row.receipt_detail?.bill_of_lading_liters !== null && row.receipt_detail?.bill_of_lading_liters !== undefined
          ? String(row.receipt_detail.bill_of_lading_liters)
          : '',
      counterparty_storage_id: row.transfer_detail?.counterparty_storage_id || '',
      transfer_reference_code: row.transfer_detail?.transfer_reference_code || '',
      paired_transaction_id: row.transfer_detail?.paired_transaction_id || '',
      flow_meter_photo: findAtt('FLOW_METER'),
      hour_meter_photo: findAtt('HOUR_METER'),
      delivery_order_photo: findAtt('DELIVERY_ORDER'),
      ai_flow_meter_reading: row.ai_flow_meter_reading,
      ai_hour_meter_reading: row.ai_hour_meter_reading,
      ai_flow_meter_confidence: row.ai_flow_meter_confidence,
      ai_hour_meter_confidence: row.ai_hour_meter_confidence,
      operator_notes: row.operator_notes || '',
      operator_name: row.operator_name || '',
    });
    setFormOpen(true);
  };

  const handleStorageSelect = (stId) => {
    const st = storages.find((s) => s.id === stId);
    setForm((p) => {
      const startVal = st ? st.current_flow_meter : '';
      const qtyNum = Number(p.quantity_liters);
      const endVal = st && qtyNum > 0 ? String(Number(startVal) + qtyNum) : p.flow_meter_end;
      return { ...p, storage_id: stId, flow_meter_start: String(startVal), flow_meter_end: endVal };
    });
  };

  const handleUnitSelect = (uId) => {
    const u = units.find((item) => item.id === uId);
    setForm((p) => ({
      ...p,
      equipment_unit_id: uId,
      pit_location_id: u?.default_pit_location_id || p.pit_location_id,
      previous_hour_meter: u ? String(u.current_hour_meter) : '',
    }));
  };

  const handleFlowEndChange = (val) => {
    setForm((p) => {
      const startN = Number(p.flow_meter_start);
      const endN = Number(val);
      const qtyAuto =
        !Number.isNaN(startN) && !Number.isNaN(endN) && endN > startN
          ? String(+(endN - startN).toFixed(2))
          : p.quantity_liters;
      return { ...p, flow_meter_end: val, quantity_liters: qtyAuto };
    });
  };

  const handleQtyChange = (val) => {
    setForm((p) => {
      const startN = Number(p.flow_meter_start);
      const qtyN = Number(val);
      const endAuto =
        p.flow_meter_start !== '' && !Number.isNaN(startN) && !Number.isNaN(qtyN) && qtyN > 0
          ? String(+(startN + qtyN).toFixed(2))
          : p.flow_meter_end;
      return { ...p, quantity_liters: val, flow_meter_end: endAuto };
    });
  };

  const handleUploadAndRead = async (e, attachmentType, formField, runAi = false) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const fd = new FormData();
      fd.append('file', file);
      const uploaded = await apiRequest('/transactions/upload-attachment', {
        method: 'POST',
        params: { attachment_type: attachmentType },
        body: fd,
      });
      setForm((p) => ({ ...p, [formField]: uploaded }));
      toast.success(`Attachment uploaded (${attachmentType}).`);

      if (runAi && canAiRead) {
        const isFlow = attachmentType === 'FLOW_METER';
        const key = isFlow ? 'flow' : 'hm';
        setAiBusy((p) => ({ ...p, [key]: true }));
        try {
          const aiFd = new FormData();
          aiFd.append('file', file);
          const endpoint = isFlow ? '/meter-ai/read-flowmeter' : '/meter-ai/read-hm';
          const params = !isFlow && form.previous_hour_meter ? { previous_hm: form.previous_hour_meter } : undefined;
          const aiRes = await apiRequest(endpoint, { method: 'POST', params, body: aiFd });
          if (aiRes.success && aiRes.extracted_value !== null && aiRes.extracted_value !== undefined) {
            if (isFlow) {
              setForm((p) => ({
                ...p,
                ai_flow_meter_reading: aiRes.extracted_value,
                ai_flow_meter_confidence: aiRes.confidence || 0,
                flow_meter_end: p.flow_meter_end || String(aiRes.extracted_value),
              }));
              toast.success(
                `AI Flowmeter Read: ${aiRes.extracted_value} (${Math.round((aiRes.confidence || 0) * 100)}% conf • ${aiRes.latency_ms}ms)`
              );
            } else {
              setForm((p) => ({
                ...p,
                ai_hour_meter_reading: aiRes.extracted_value,
                ai_hour_meter_confidence: aiRes.recognition_confidence || 0,
                current_hour_meter: p.current_hour_meter || String(aiRes.extracted_value),
              }));
              toast.success(
                `AI HM Read: ${aiRes.extracted_value} h (${Math.round((aiRes.recognition_confidence || 0) * 100)}% conf • ${aiRes.latency_ms}ms)`
              );
            }
          } else {
            toast.info(aiRes.message || `AI could not read ${attachmentType} clearly — manual entry ready.`);
          }
        } catch (aiErr) {
          toast.error(aiErr.message || 'AI meter read failed.');
        } finally {
          setAiBusy((p) => ({ ...p, [key]: false }));
        }
      }
    } catch (err) {
      toast.error(err.message || 'Failed to upload attachment.');
    }
  };

  const handleSubmitForm = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const attachments = [form.flow_meter_photo, form.hour_meter_photo, form.delivery_order_photo]
        .filter((a) => a && a.file_url)
        .map((a) => ({
          attachment_type: a.attachment_type,
          file_url: a.file_url,
          file_name: a.file_name || null,
          mime_type: a.mime_type || null,
          file_size_bytes: a.file_size_bytes || null,
        }));

      const issue_detail =
        form.transaction_type === 'ISSUE'
          ? {
              equipment_unit_id: form.equipment_unit_id,
              pit_location_id: form.pit_location_id || null,
              previous_hour_meter: form.previous_hour_meter !== '' ? Number(form.previous_hour_meter) : null,
              current_hour_meter: form.current_hour_meter !== '' ? Number(form.current_hour_meter) : null,
              equipment_operator_name: form.equipment_operator_name || null,
            }
          : null;

      const receipt_detail =
        form.transaction_type === 'RECEIPT'
          ? {
              vendor_id: form.vendor_id,
              purchase_order_number: form.purchase_order_number || null,
              delivery_order_number: form.delivery_order_number || null,
              transport_mode: form.transport_mode || 'BARGE',
              vessel_or_vehicle_number: form.vessel_or_vehicle_number || null,
              bill_of_lading_liters: form.bill_of_lading_liters !== '' ? Number(form.bill_of_lading_liters) : null,
            }
          : null;

      const transfer_detail =
        form.transaction_type === 'TRANSFER_IN' || form.transaction_type === 'TRANSFER_OUT'
          ? {
              counterparty_storage_id: form.counterparty_storage_id,
              transfer_reference_code: form.transfer_reference_code || null,
              paired_transaction_id: form.paired_transaction_id || null,
            }
          : null;

      const basePayload = {
        transaction_at: buildTransactionAtISO(form.transaction_date, form.transaction_time),
        quantity_liters: Number(form.quantity_liters),
        flow_meter_start: form.flow_meter_start !== '' ? Number(form.flow_meter_start) : null,
        flow_meter_end: form.flow_meter_end !== '' ? Number(form.flow_meter_end) : null,
        operator_notes: form.operator_notes || null,
        operator_name: form.operator_name || user?.full_name || 'Operator',
        issue_detail,
        receipt_detail,
        transfer_detail,
        attachments,
      };

      if (editingRow) {
        await apiRequest(`/transactions/${editingRow.id}`, { method: 'PATCH', body: basePayload });
        toast.success(`Transaction ${editingRow.transaction_code} updated.`);
      } else {
        const createPayload = {
          ...basePayload,
          transaction_type: form.transaction_type,
          stock_direction: form.transaction_type === 'ADJUSTMENT' ? form.stock_direction : null,
          storage_id: form.storage_id,
          ai_flow_meter_reading: form.ai_flow_meter_reading,
          ai_hour_meter_reading: form.ai_hour_meter_reading,
          ai_flow_meter_confidence: form.ai_flow_meter_confidence,
          ai_hour_meter_confidence: form.ai_hour_meter_confidence,
        };
        const created = await apiRequest('/transactions', { method: 'POST', body: createPayload });
        toast.success(`Transaction ${created.transaction_code} created.`);
      }
      setFormOpen(false);
      loadRows();
    } catch (err) {
      toast.error(err.message || 'Failed to save transaction.');
    } finally {
      setSubmitting(false);
    }
  };

  const openValidateModal = (row) => {
    setValModal(row);
    setValForm({
      validation_status: row.validation_status === 'PENDING' ? 'VALIDATED' : row.validation_status,
      verified_flow_meter: row.verified_flow_meter ?? row.flow_meter_end ?? '',
      verified_hour_meter: row.verified_hour_meter ?? row.issue_detail?.current_hour_meter ?? '',
      validator_notes: row.validator_notes || '',
    });
  };

  const handleRunAiScreen = async (row) => {
    setScreeningBusy(true);
    try {
      const res = await apiRequest(`/transactions/${row.id}/ai-screen`, { method: 'POST' });
      setValModal(res.transaction);
      toast.success(`AI Screening completed (${res.screening_log.latency_ms}ms) — Status: ${res.transaction.validation_status}`);
      loadRows();
    } catch (err) {
      toast.error(err.message || 'AI Screening failed.');
    } finally {
      setScreeningBusy(false);
    }
  };

  const handleSubmitValidation = async (e) => {
    e.preventDefault();
    try {
      await apiRequest(`/transactions/${valModal.id}/validate`, {
        method: 'POST',
        body: {
          validation_status: valForm.validation_status,
          verified_flow_meter: valForm.verified_flow_meter !== '' ? Number(valForm.verified_flow_meter) : null,
          verified_hour_meter: valForm.verified_hour_meter !== '' ? Number(valForm.verified_hour_meter) : null,
          validator_notes: valForm.validator_notes || null,
        },
      });
      toast.success(`Transaction ${valModal.transaction_code} marked as ${valForm.validation_status}.`);
      setValModal(null);
      loadRows();
    } catch (err) {
      toast.error(err.message || 'Validation failed.');
    }
  };

  const handleSubmitVoid = async (e) => {
    e.preventDefault();
    if (!voidModal || !voidReason.trim()) return;
    setVoidBusy(true);
    try {
      await apiRequest(`/transactions/${voidModal.id}/void`, {
        method: 'POST',
        body: { void_reason: voidReason.trim() },
      });
      toast.success(`Transaction ${voidModal.transaction_code} voided & ledger reversed.`);
      setVoidModal(null);
      setVoidReason('');
      loadRows();
    } catch (err) {
      toast.error(err.message || 'Failed to void transaction.');
    } finally {
      setVoidBusy(false);
    }
  };

  const handleDelete = async (row) => {
    const ok = await confirm({
      title: `Delete ${row.transaction_code}?`,
      message: `Permanently remove ${row.transaction_type} (${formatQty(row.quantity_liters, 'L')})? Consider using Void to preserve ledger audit history.`,
      confirmLabel: 'Delete',
      variant: 'danger',
    });
    if (!ok) return;
    try {
      await apiRequest(`/transactions/${row.id}`, { method: 'DELETE' });
      toast.success(`Deleted ${row.transaction_code}.`);
      setSelectedIds((p) => p.filter((id) => id !== row.id));
      loadRows();
    } catch (err) {
      toast.error(err.message || 'Failed to delete transaction.');
    }
  };

  const handleBulkDelete = async () => {
    const ok = await confirm({
      title: `Delete ${selectedIds.length} Selected Transactions?`,
      message: 'This action permanently deletes the selected fuel records and their ledger entries.',
      confirmLabel: `Delete (${selectedIds.length})`,
      variant: 'danger',
    });
    if (!ok) return;
    try {
      await apiRequest('/transactions/bulk-delete', { method: 'POST', body: { ids: selectedIds } });
      toast.success(`Deleted ${selectedIds.length} transactions.`);
      setSelectedIds([]);
      loadRows();
    } catch (err) {
      toast.error(err.message || 'Bulk delete failed.');
    }
  };

  const openAiTester = async () => {
    setAiTesterOpen(true);
    setTesterResult(null);
    setTesterPreview('');
    try {
      const st = await apiRequest('/meter-ai/status');
      setAiStatus(st);
    } catch {
      setAiStatus(null);
    }
  };

  const handleRunTester = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setTesterPreview(URL.createObjectURL(file));
    setTesterBusy(true);
    setTesterResult(null);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const endpoint = testerType === 'flowmeter' ? '/meter-ai/read-flowmeter' : '/meter-ai/read-hm';
      const params = testerType === 'hm' && testerPrevHm ? { previous_hm: testerPrevHm } : undefined;
      const res = await apiRequest(endpoint, { method: 'POST', params, body: fd });
      setTesterResult(res);
    } catch (err) {
      toast.error(err.message || 'Meter AI inference failed.');
    } finally {
      setTesterBusy(false);
    }
  };

  const allSelected = rows.length > 0 && rows.every((r) => selectedIds.includes(r.id));
  const valFlowPhoto = valModal ? getAttachmentUrl(valModal, 'FLOW_METER') : null;
  const valHmPhoto = valModal ? getAttachmentUrl(valModal, 'HOUR_METER') : null;

  return (
    <div className="flex flex-col gap-5">
      {/* Toolbar & Filters */}
      <Surface elevation="sm" className="p-4 sm:p-5 flex flex-col gap-4 relative z-20">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="w-full sm:w-[320px]">
            <SearchInput
              value={filters.search}
              onChange={(val) => setFilters((p) => ({ ...p, search: val, page: 1 }))}
              placeholder="Search code, Unit SAP, Vendor, PO, Operator..."
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {canAiRead && (
              <Button variant="white" onClick={openAiTester}>
                <Icon as={ScanLine} size="sm" className="text-sky" />
                Meter AI Reader (YOLO + CRNN)
              </Button>
            )}
            <Button
              variant="white"
              onClick={() =>
                downloadCsv('/transactions/export/csv', {
                  params: {
                    transaction_type: filters.transaction_type,
                    storage_id: filters.storage_id,
                    shift: filters.shift,
                    validation_status: filters.validation_status,
                    start_date: filters.start_date,
                    end_date: filters.end_date,
                  },
                  filename: `fuel_transactions_${filters.start_date}_${filters.end_date}.csv`,
                }).catch((err) => toast.error(err.message))
              }
            >
              <Icon as={Download} size="sm" />
              Export CSV
            </Button>
            {canCreate && (
              <Button variant="primary" onClick={openCreateModal}>
                <Icon as={Plus} size="sm" />
                New Transaction
              </Button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
          <FormField label="From Date">
            <DateInput
              value={filters.start_date}
              onChange={(e) => setFilters((p) => ({ ...p, start_date: e.target.value, page: 1 }))}
            />
          </FormField>
          <FormField label="To Date">
            <DateInput
              value={filters.end_date}
              onChange={(e) => setFilters((p) => ({ ...p, end_date: e.target.value, page: 1 }))}
            />
          </FormField>
          <FormField label="Transaction Type">
            <SearchableSelect
              options={[{ value: '', label: 'All Types' }, ...TRANSACTION_TYPE_OPTIONS]}
              value={filters.transaction_type}
              onChange={(val) => setFilters((p) => ({ ...p, transaction_type: val, page: 1 }))}
              placeholder="All Types"
            />
          </FormField>
          <FormField label="Storage">
            <SearchableSelect
              options={storageOptions}
              value={filters.storage_id}
              onChange={(val) => setFilters((p) => ({ ...p, storage_id: val, page: 1 }))}
              placeholder="All Storages"
            />
          </FormField>
          <FormField label="Validation">
            <SearchableSelect
              options={VALIDATION_STATUS_OPTIONS}
              value={filters.validation_status}
              onChange={(val) => setFilters((p) => ({ ...p, validation_status: val, page: 1 }))}
              placeholder="All Statuses"
            />
          </FormField>
          <div className="flex items-center gap-2">
            <SearchableSelect
              options={SHIFT_OPTIONS}
              value={filters.shift}
              onChange={(val) => setFilters((p) => ({ ...p, shift: val, page: 1 }))}
              placeholder="Shift"
            />
            <Button variant="white" size="icon" onClick={loadRows} aria-label="Reload">
              <Icon as={RefreshCw} size="sm" />
            </Button>
          </div>
        </div>

        {selectedIds.length > 0 && canDelete && (
          <div className="bg-danger-soft p-3 flex items-center justify-between gap-3">
            <Text size="sm" weight="bold" className="text-danger">
              {selectedIds.length} transaction(s) selected
            </Text>
            <div className="flex items-center gap-2">
              <Button variant="white" size="sm" onClick={() => setSelectedIds([])}>
                Clear
              </Button>
              <Button variant="danger" size="sm" onClick={handleBulkDelete}>
                <Icon as={Trash2} size="sm" /> Delete Selected
              </Button>
            </div>
          </div>
        )}
      </Surface>

      {/* Transactions Table */}
      <Surface elevation="sm" className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[13px]">
            <thead>
              <tr className="bg-canvas text-ink-muted text-[11px] uppercase">
                {canDelete && (
                  <th className="p-3 w-10">
                    <input
                      type="checkbox"
                      checked={allSelected}
                      onChange={(e) => setSelectedIds(e.target.checked ? rows.map((r) => r.id) : [])}
                    />
                  </th>
                )}
                <th className="p-3">Code &amp; Timestamp</th>
                <th className="p-3">Type</th>
                <th className="p-3">Storage</th>
                <th className="p-3">Unit / Vendor / Counterparty</th>
                <th className="p-3 text-right">Qty (L)</th>
                <th className="p-3 text-right">Flowmeter (Start &rarr; End)</th>
                <th className="p-3 text-right">HM &amp; L/HM</th>
                <th className="p-3">Validation</th>
                <th className="p-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-canvas">
              {loading && !rows.length ? (
                <tr>
                  <td colSpan={10} className="p-5">
                    <Skeleton className="h-10 w-full" />
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={10} className="p-8 text-center text-ink-muted">
                    No fuel transactions match the active filters.
                  </td>
                </tr>
              ) : (
                rows.map((r) => {
                  const isVoided = r.lifecycle_status === 'VOIDED';
                  return (
                    <tr key={r.id} className={isVoided ? 'opacity-60 bg-danger-soft/20' : 'hover:bg-sky-tint/40'}>
                      {canDelete && (
                        <td className="p-3">
                          <input
                            type="checkbox"
                            checked={selectedIds.includes(r.id)}
                            onChange={(e) =>
                              setSelectedIds((p) =>
                                e.target.checked ? [...p, r.id] : p.filter((id) => id !== r.id)
                              )
                            }
                          />
                        </td>
                      )}
                      <td className="p-3">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono font-bold text-[12px] text-ink">{r.transaction_code}</span>
                          {isVoided && <Badge variant="danger">VOIDED</Badge>}
                        </div>
                        <div className="text-[11px] text-ink-muted">
                          {formatDateTime(r.transaction_at)} &bull; {r.shift} &bull; {r.operator_name}
                        </div>
                      </td>
                      <td className="p-3">
                        <div className="flex flex-col items-start gap-1">
                          <Badge variant={getStatusBadgeVariant(r.transaction_type)}>
                            {TRANSACTION_TYPE_SHORT[r.transaction_type] || r.transaction_type}
                          </Badge>
                          <span className="text-[10px] font-mono text-ink-muted">{r.stock_direction}</span>
                        </div>
                      </td>
                      <td className="p-3">
                        <div className="font-bold text-ink">{r.storage_code}</div>
                        <div className="text-[11px] text-ink-muted">{r.fuel_type_code || r.site_code}</div>
                      </td>
                      <td className="p-3">
                        <div className="font-bold text-ink">{getTransactionSubject(r)}</div>
                        <div className="text-[11px] text-ink-muted">{getTransactionSubtitle(r)}</div>
                      </td>
                      <td className="p-3 text-right font-mono font-bold tabular-nums text-brand">
                        {formatQty(r.quantity_liters)}
                      </td>
                      <td className="p-3 text-right font-mono text-[12px] tabular-nums">
                        <div>
                          {formatMeter(r.flow_meter_start)} &rarr; <strong>{formatMeter(r.flow_meter_end)}</strong>
                        </div>
                        {r.ai_flow_meter_reading !== null && (
                          <div className={r.flow_meter_match_status === 'MISMATCH' ? 'text-danger font-bold' : 'text-sky-hover'}>
                            AI: {formatMeter(r.ai_flow_meter_reading)} ({r.flow_meter_match_status})
                          </div>
                        )}
                      </td>
                      <td className="p-3 text-right font-mono text-[12px] tabular-nums">
                        {r.issue_detail ? (
                          <>
                            <div>
                              {formatMeter(r.issue_detail.current_hour_meter)} h{' '}
                              {r.issue_detail.hour_meter_delta !== null && (
                                <span className={r.issue_detail.hour_meter_delta < 0 ? 'text-danger font-bold' : 'text-ink-muted'}>
                                  ({r.issue_detail.hour_meter_delta >= 0 ? '+' : ''}
                                  {r.issue_detail.hour_meter_delta}h)
                                </span>
                              )}
                            </div>
                            {r.issue_detail.fuel_rate_l_per_hm !== null && (
                              <div className="text-ink-muted">{r.issue_detail.fuel_rate_l_per_hm} L/HM</div>
                            )}
                          </>
                        ) : (
                          <span className="text-ink-muted">—</span>
                        )}
                      </td>
                      <td className="p-3">
                        <div className="flex flex-col gap-1 items-start">
                          <Badge variant={getStatusBadgeVariant(r.validation_status)}>{r.validation_status}</Badge>
                          {(r.attachments || []).length > 0 && (
                            <span className="inline-flex items-center gap-1 text-[11px] text-brand font-semibold">
                              <Camera className="w-3 h-3" /> {r.attachments.length} File(s)
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="p-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {canValidate && !isVoided && (
                            <button
                              type="button"
                              onClick={() => openValidateModal(r)}
                              title="Screen & Validate"
                              className="bg-sky-tint text-brand p-1.5 hover:bg-sky-soft cursor-pointer"
                            >
                              <ShieldCheck className="w-4 h-4" />
                            </button>
                          )}
                          {canEdit && !isVoided && (
                            <button
                              type="button"
                              onClick={() => openEditModal(r)}
                              title="Edit"
                              className="bg-canvas text-ink p-1.5 hover:bg-sky-tint cursor-pointer"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                          )}
                          {canDelete && !isVoided && (
                            <button
                              type="button"
                              onClick={() => {
                                setVoidModal(r);
                                setVoidReason('');
                              }}
                              title="Void Transaction (Ledger Reversal)"
                              className="bg-canvas text-danger p-1.5 hover:bg-danger-soft cursor-pointer"
                            >
                              <Ban className="w-4 h-4" />
                            </button>
                          )}
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => handleDelete(r)}
                              title="Delete Permanently"
                              className="bg-canvas text-ink-muted p-1.5 hover:bg-danger-soft hover:text-danger cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="p-4 bg-canvas flex flex-wrap items-center justify-between gap-3 text-[12px]">
          <span className="text-ink-secondary font-semibold">
            Showing {rows.length} of {meta.total} transactions (Page {filters.page} / {meta.total_pages})
          </span>
          <div className="flex items-center gap-2">
            <Button
              variant="white"
              size="sm"
              disabled={filters.page <= 1}
              onClick={() => setFilters((p) => ({ ...p, page: p.page - 1 }))}
            >
              Previous
            </Button>
            <Button
              variant="white"
              size="sm"
              disabled={filters.page >= meta.total_pages}
              onClick={() => setFilters((p) => ({ ...p, page: p.page + 1 }))}
            >
              Next
            </Button>
          </div>
        </div>
      </Surface>

      {/* CREATE / EDIT FUEL TRANSACTION MODAL */}
      {formOpen && (
        <ModalOverlay onClose={() => setFormOpen(false)}>
          <Surface elevation="lg" className="w-full max-w-[840px] max-h-[92vh] overflow-y-auto p-6 flex flex-col gap-5">
            <div className="flex items-center justify-between">
              <div>
                <Heading as="h2" size="lg">
                  {editingRow ? `Edit ${editingRow.transaction_code}` : 'New Fuel Transaction'}
                </Heading>
                <Text size="sm" tone="muted">
                  Record normalized ISSUE, RECEIPT, TRANSFER, or ADJUSTMENT movements with Flowmeter continuity &amp; AI OCR
                </Text>
              </div>
              <Button variant="white" size="icon" onClick={() => setFormOpen(false)}>
                <Icon as={X} size="sm" />
              </Button>
            </div>

            <form onSubmit={handleSubmitForm} className="flex flex-col gap-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <FormField label="Transaction Type" required>
                  <SearchableSelect
                    options={TRANSACTION_TYPE_OPTIONS}
                    value={form.transaction_type}
                    onChange={(val) =>
                      setForm((p) => ({
                        ...p,
                        transaction_type: val,
                        stock_direction: val === 'RECEIPT' || val === 'TRANSFER_IN' ? 'IN' : 'OUT',
                      }))
                    }
                    disabled={Boolean(editingRow)}
                  />
                </FormField>
                <FormField label="Date" required>
                  <DateInput
                    value={form.transaction_date}
                    onChange={(e) => setForm((p) => ({ ...p, transaction_date: e.target.value }))}
                    required
                  />
                </FormField>
                <FormField label="Time (HH:MM)" required>
                  <TextInput
                    type="time"
                    value={form.transaction_time}
                    onChange={(e) => setForm((p) => ({ ...p, transaction_time: e.target.value }))}
                    required
                  />
                </FormField>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField
                  label={
                    form.transaction_type === 'RECEIPT' || form.transaction_type === 'TRANSFER_IN'
                      ? 'Receiving Storage Tank'
                      : 'Source Storage Tank'
                  }
                  required
                >
                  <SearchableSelect
                    options={storageOptions}
                    value={form.storage_id}
                    onChange={handleStorageSelect}
                    placeholder="Select Storage Tank"
                    disabled={Boolean(editingRow)}
                  />
                </FormField>

                {form.transaction_type === 'ISSUE' && (
                  <FormField label="Equipment Unit (SAP Code)" required>
                    <SearchableSelect
                      options={unitOptions}
                      value={form.equipment_unit_id}
                      onChange={handleUnitSelect}
                      placeholder="Select Heavy Equipment / Support Unit"
                    />
                  </FormField>
                )}

                {(form.transaction_type === 'TRANSFER_IN' || form.transaction_type === 'TRANSFER_OUT') && (
                  <FormField
                    label={form.transaction_type === 'TRANSFER_OUT' ? 'Destination Storage Tank' : 'Origin Storage Tank'}
                    required
                  >
                    <SearchableSelect
                      options={storageOptions.filter((s) => s.value !== form.storage_id)}
                      value={form.counterparty_storage_id}
                      onChange={(val) => setForm((p) => ({ ...p, counterparty_storage_id: val }))}
                      placeholder="Select Counterparty Storage"
                    />
                  </FormField>
                )}

                {form.transaction_type === 'RECEIPT' && (
                  <FormField label="Approved Vendor / Supplier" required>
                    <SearchableSelect
                      options={vendorOptions}
                      value={form.vendor_id}
                      onChange={(val) => setForm((p) => ({ ...p, vendor_id: val }))}
                      placeholder="Select Vendor"
                    />
                  </FormField>
                )}

                {form.transaction_type === 'ADJUSTMENT' && (
                  <FormField label="Adjustment Direction" required>
                    <SearchableSelect
                      options={[
                        { value: 'IN', label: 'IN — Stock Gain (+)' },
                        { value: 'OUT', label: 'OUT — Stock Loss (-)' },
                      ]}
                      value={form.stock_direction}
                      onChange={(val) => setForm((p) => ({ ...p, stock_direction: val }))}
                    />
                  </FormField>
                )}
              </div>

              {/* RECEIPT specific fields */}
              {form.transaction_type === 'RECEIPT' && (
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                  <FormField label="PO Number" required>
                    <TextInput
                      value={form.purchase_order_number}
                      onChange={(e) => setForm((p) => ({ ...p, purchase_order_number: e.target.value }))}
                      placeholder="PO-32000116"
                      required
                    />
                  </FormField>
                  <FormField label="Delivery Order No.">
                    <TextInput
                      value={form.delivery_order_number}
                      onChange={(e) => setForm((p) => ({ ...p, delivery_order_number: e.target.value }))}
                      placeholder="DO-BARGE-01"
                    />
                  </FormField>
                  <FormField label="Transport Mode">
                    <SearchableSelect
                      options={TRANSPORT_MODE_OPTIONS}
                      value={form.transport_mode}
                      onChange={(val) => setForm((p) => ({ ...p, transport_mode: val }))}
                    />
                  </FormField>
                  <FormField label="Bill of Lading (L)">
                    <NumberInput
                      value={form.bill_of_lading_liters}
                      onChange={(e) => setForm((p) => ({ ...p, bill_of_lading_liters: e.target.value }))}
                      placeholder="e.g. 60000"
                    />
                  </FormField>
                </div>
              )}

              {/* TRANSFER specific reference */}
              {(form.transaction_type === 'TRANSFER_IN' || form.transaction_type === 'TRANSFER_OUT') && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FormField label="Transfer Reference Code">
                    <TextInput
                      value={form.transfer_reference_code}
                      onChange={(e) => setForm((p) => ({ ...p, transfer_reference_code: e.target.value }))}
                      placeholder="Auto-generated if blank (e.g. TRF-20261211-A)"
                    />
                  </FormField>
                  <FormField label="Pit Location">
                    <SearchableSelect
                      options={pitOptions}
                      value={form.pit_location_id}
                      onChange={(val) => setForm((p) => ({ ...p, pit_location_id: val }))}
                      placeholder="Optional Area"
                    />
                  </FormField>
                </div>
              )}

              {/* Flowmeter & Quantity */}
              <div className="bg-canvas p-4 grid grid-cols-1 sm:grid-cols-3 gap-4">
                <FormField label="Flowmeter Start">
                  <NumberInput
                    value={form.flow_meter_start}
                    onChange={(e) => setForm((p) => ({ ...p, flow_meter_start: e.target.value }))}
                    placeholder="e.g. 412500"
                  />
                </FormField>
                <FormField label="Flowmeter End">
                  <NumberInput
                    value={form.flow_meter_end}
                    onChange={(e) => handleFlowEndChange(e.target.value)}
                    placeholder="e.g. 413180"
                  />
                </FormField>
                <FormField label="Fuel Volume (Liters)" required>
                  <NumberInput
                    value={form.quantity_liters}
                    onChange={(e) => handleQtyChange(e.target.value)}
                    placeholder="680"
                    required
                  />
                </FormField>
              </div>

              {/* Hour Meter (ISSUE only) */}
              {form.transaction_type === 'ISSUE' && (
                <div className="bg-sky-tint p-4 grid grid-cols-1 sm:grid-cols-4 gap-4">
                  <FormField label="Previous HM (h)">
                    <NumberInput
                      value={form.previous_hour_meter}
                      onChange={(e) => setForm((p) => ({ ...p, previous_hour_meter: e.target.value }))}
                    />
                  </FormField>
                  <FormField label="Current HM (h)">
                    <NumberInput
                      value={form.current_hour_meter}
                      onChange={(e) => setForm((p) => ({ ...p, current_hour_meter: e.target.value }))}
                      placeholder="e.g. 18430"
                    />
                  </FormField>
                  <FormField label="Pit Location">
                    <SearchableSelect
                      options={pitOptions}
                      value={form.pit_location_id}
                      onChange={(val) => setForm((p) => ({ ...p, pit_location_id: val }))}
                      placeholder="Auto from unit"
                    />
                  </FormField>
                  <div className="flex flex-col justify-end pb-2 text-[12px]">
                    <span className="text-ink-muted font-bold">Auto Delta &amp; Rate</span>
                    <span className="font-mono font-bold text-brand">
                      {form.current_hour_meter && form.previous_hour_meter
                        ? `${(Number(form.current_hour_meter) - Number(form.previous_hour_meter)).toFixed(1)} h`
                        : '—'}
                      {form.quantity_liters && Number(form.current_hour_meter) > Number(form.previous_hour_meter)
                        ? ` • ${(Number(form.quantity_liters) / (Number(form.current_hour_meter) - Number(form.previous_hour_meter))).toFixed(1)} L/HM`
                        : ''}
                    </span>
                  </div>
                </div>
              )}

              {/* Photo Uploads + Direct YOLOv8/CRNN AI Reading */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="bg-canvas p-3.5 flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[12px] font-bold text-ink">Flowmeter Photo + AI Reader</span>
                    {form.ai_flow_meter_reading !== null && (
                      <Badge variant="blue">AI: {form.ai_flow_meter_reading}</Badge>
                    )}
                  </div>
                  <label className="inline-flex items-center justify-center gap-2 bg-surface shadow-xs px-3 py-2 text-[12px] font-bold text-brand hover:bg-sky-tint cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    {aiBusy.flow ? 'Running Flowmeter CRNN AI...' : 'Upload & Auto-Read Flowmeter'}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleUploadAndRead(e, 'FLOW_METER', 'flow_meter_photo', true)}
                    />
                  </label>
                  {form.flow_meter_photo?.file_url && (
                    <span className="text-[11px] text-ink-muted truncate">{form.flow_meter_photo.file_url}</span>
                  )}
                </div>

                {form.transaction_type === 'ISSUE' ? (
                  <div className="bg-canvas p-3.5 flex flex-col gap-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[12px] font-bold text-ink">Hour Meter (HM) Photo + AI Reader</span>
                      {form.ai_hour_meter_reading !== null && (
                        <Badge variant="blue">AI: {form.ai_hour_meter_reading} h</Badge>
                      )}
                    </div>
                    <label className="inline-flex items-center justify-center gap-2 bg-surface shadow-xs px-3 py-2 text-[12px] font-bold text-brand hover:bg-sky-tint cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      {aiBusy.hm ? 'Running HM CRNN AI...' : 'Upload & Auto-Read HM'}
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => handleUploadAndRead(e, 'HOUR_METER', 'hour_meter_photo', true)}
                      />
                    </label>
                    {form.hour_meter_photo?.file_url && (
                      <span className="text-[11px] text-ink-muted truncate">{form.hour_meter_photo.file_url}</span>
                    )}
                  </div>
                ) : (
                  <div className="bg-canvas p-3.5 flex flex-col gap-2">
                    <span className="text-[12px] font-bold text-ink">Delivery Order / Supporting Evidence</span>
                    <label className="inline-flex items-center justify-center gap-2 bg-surface shadow-xs px-3 py-2 text-[12px] font-bold text-brand hover:bg-sky-tint cursor-pointer">
                      <Upload className="w-3.5 h-3.5" /> Upload Supporting Photo
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => handleUploadAndRead(e, 'DELIVERY_ORDER', 'delivery_order_photo', false)}
                      />
                    </label>
                    {form.delivery_order_photo?.file_url && (
                      <span className="text-[11px] text-ink-muted truncate">{form.delivery_order_photo.file_url}</span>
                    )}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField label="Fuel Operator Name">
                  <TextInput
                    value={form.operator_name}
                    onChange={(e) => setForm((p) => ({ ...p, operator_name: e.target.value }))}
                  />
                </FormField>
                <FormField label="Operator Notes">
                  <TextInput
                    value={form.operator_notes}
                    onChange={(e) => setForm((p) => ({ ...p, operator_notes: e.target.value }))}
                    placeholder="Optional field notes"
                  />
                </FormField>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <Button type="button" variant="white" onClick={() => setFormOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="primary" disabled={submitting}>
                  {submitting ? 'Saving...' : editingRow ? 'Save Changes' : 'Submit Transaction'}
                </Button>
              </div>
            </form>
          </Surface>
        </ModalOverlay>
      )}

      {/* VALIDATION & AI SCREENING MODAL */}
      {valModal && (
        <ModalOverlay onClose={() => setValModal(null)}>
          <Surface elevation="lg" className="w-full max-w-[680px] max-h-[90vh] overflow-y-auto p-6 flex flex-col gap-5">
            <div className="flex items-center justify-between">
              <div>
                <Heading as="h2" size="lg">Screening &amp; Validation — {valModal.transaction_code}</Heading>
                <Text size="sm" tone="muted">
                  {getTransactionSubject(valModal)} &bull; {valModal.storage_code} &bull; {formatQty(valModal.quantity_liters, 'L')}
                </Text>
              </div>
              <Button variant="white" size="icon" onClick={() => setValModal(null)}>
                <Icon as={X} size="sm" />
              </Button>
            </div>

            {/* Side-by-side User vs AI comparison */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="bg-canvas p-4 flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[12px] font-bold text-ink">Flowmeter Comparison</span>
                  <Badge variant={getStatusBadgeVariant(valModal.flow_meter_match_status)}>
                    {valModal.flow_meter_match_status}
                  </Badge>
                </div>
                <div className="text-[13px] font-mono">
                  Submitted: <strong>{formatMeter(valModal.flow_meter_end)}</strong>
                </div>
                <div className="text-[13px] font-mono text-brand">
                  AI CRNN Read: <strong>{formatMeter(valModal.ai_flow_meter_reading)}</strong>
                </div>
                {valFlowPhoto && (
                  <img src={getMediaUrl(valFlowPhoto)} alt="Flowmeter" className="w-full h-36 object-contain bg-surface mt-2" />
                )}
              </div>

              <div className="bg-canvas p-4 flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[12px] font-bold text-ink">Hour Meter (HM) Comparison</span>
                  <Badge variant={getStatusBadgeVariant(valModal.hour_meter_match_status)}>
                    {valModal.hour_meter_match_status}
                  </Badge>
                </div>
                <div className="text-[13px] font-mono">
                  Submitted: <strong>{formatMeter(valModal.issue_detail?.current_hour_meter)} h</strong>
                </div>
                <div className="text-[13px] font-mono text-brand">
                  AI CRNN Read: <strong>{formatMeter(valModal.ai_hour_meter_reading)} h</strong>
                </div>
                {valHmPhoto && (
                  <img src={getMediaUrl(valHmPhoto)} alt="Hour Meter" className="w-full h-36 object-contain bg-surface mt-2" />
                )}
              </div>
            </div>

            {canAiRead && (valFlowPhoto || valHmPhoto) && (
              <Button variant="white" onClick={() => handleRunAiScreen(valModal)} disabled={screeningBusy}>
                <Icon as={ScanLine} size="sm" className="text-sky" />
                {screeningBusy ? 'Running YOLOv8 + CRNN AI Screening...' : 'Re-Run Embedded AI Screening on Photos'}
              </Button>
            )}

            <form onSubmit={handleSubmitValidation} className="flex flex-col gap-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <FormField label="Validation Decision" required>
                  <SearchableSelect
                    options={VALIDATION_STATUS_OPTIONS.filter((o) => o.value)}
                    value={valForm.validation_status}
                    onChange={(val) => setValForm((p) => ({ ...p, validation_status: val }))}
                  />
                </FormField>
                <FormField label="Verified Flowmeter">
                  <NumberInput
                    value={valForm.verified_flow_meter}
                    onChange={(e) => setValForm((p) => ({ ...p, verified_flow_meter: e.target.value }))}
                  />
                </FormField>
                <FormField label="Verified Hour Meter">
                  <NumberInput
                    value={valForm.verified_hour_meter}
                    onChange={(e) => setValForm((p) => ({ ...p, verified_hour_meter: e.target.value }))}
                  />
                </FormField>
              </div>
              <FormField label="Validator Notes">
                <Textarea
                  value={valForm.validator_notes}
                  onChange={(e) => setValForm((p) => ({ ...p, validator_notes: e.target.value }))}
                  placeholder="Enter audit notes or correction reason..."
                  rows={2}
                />
              </FormField>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="white" onClick={() => setValModal(null)}>Cancel</Button>
                <Button type="submit" variant="primary">
                  <Icon as={CheckCircle2} size="sm" /> Save Validation
                </Button>
              </div>
            </form>
          </Surface>
        </ModalOverlay>
      )}

      {/* VOID TRANSACTION MODAL (AUDIT-SAFE LEDGER REVERSAL) */}
      {voidModal && (
        <ModalOverlay onClose={() => setVoidModal(null)}>
          <Surface elevation="lg" className="w-full max-w-[520px] p-6 flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <div>
                <Heading as="h2" size="lg">Void {voidModal.transaction_code}</Heading>
                <Text size="sm" tone="muted">
                  Marks transaction VOIDED and appends a compensating VOID_REVERSAL entry to the fuel stock ledger.
                </Text>
              </div>
              <Button variant="white" size="icon" onClick={() => setVoidModal(null)}>
                <Icon as={X} size="sm" />
              </Button>
            </div>
            <form onSubmit={handleSubmitVoid} className="flex flex-col gap-4">
              <FormField label="Void Reason" required>
                <Textarea
                  value={voidReason}
                  onChange={(e) => setVoidReason(e.target.value)}
                  placeholder="Explain why this transaction is being voided (min 3 chars)..."
                  rows={3}
                  required
                />
              </FormField>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="white" onClick={() => setVoidModal(null)}>Cancel</Button>
                <Button type="submit" variant="danger" disabled={voidBusy || voidReason.trim().length < 3}>
                  <Icon as={Ban} size="sm" /> {voidBusy ? 'Voiding...' : 'Confirm Void'}
                </Button>
              </div>
            </form>
          </Surface>
        </ModalOverlay>
      )}

      {/* EMBEDDED METER-AI TESTER MODAL (YOLOv8 + CRNN) */}
      {aiTesterOpen && (
        <ModalOverlay onClose={() => setAiTesterOpen(false)}>
          <Surface elevation="lg" className="w-full max-w-[680px] max-h-[90vh] overflow-y-auto p-6 flex flex-col gap-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Icon as={Cpu} size="md" className="text-brand" />
                <div>
                  <Heading as="h2" size="lg">Meter AI Reader (Flowmeter &amp; Hour Meter)</Heading>
                  <Text size="sm" tone="muted">
                    Embedded YOLOv8 Detector + MobileNetV3-BiLSTM CRNN Sequence Recognizer
                  </Text>
                </div>
              </div>
              <Button variant="white" size="icon" onClick={() => setAiTesterOpen(false)}>
                <Icon as={X} size="sm" />
              </Button>
            </div>

            {aiStatus && (
              <div className="bg-sky-tint p-3.5 text-[12px] flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-brand">{aiStatus.engine}</span>
                  <Badge variant={aiStatus.ready ? 'blue' : 'danger'}>
                    {aiStatus.ready ? `READY (${aiStatus.device.toUpperCase()})` : 'UNAVAILABLE'}
                  </Badge>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mt-1 font-mono text-[11px] text-ink-secondary">
                  {Object.entries(aiStatus.models || {}).slice(0, 3).map(([k, m]) => (
                    <div key={k} className="bg-surface p-2">
                      <div className="font-bold text-ink">{k}</div>
                      <div>{m.present ? `${m.size_mb} MB OK` : 'Missing'}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex items-center gap-2">
              <Button
                variant={testerType === 'flowmeter' ? 'primary' : 'white'}
                onClick={() => {
                  setTesterType('flowmeter');
                  setTesterResult(null);
                }}
              >
                Flowmeter Totalizer (8-Digit)
              </Button>
              <Button
                variant={testerType === 'hm' ? 'primary' : 'white'}
                onClick={() => {
                  setTesterType('hm');
                  setTesterResult(null);
                }}
              >
                Hour Meter (HM)
              </Button>
            </div>

            {testerType === 'hm' && (
              <FormField label="Optional Previous HM (for regression check)">
                <NumberInput
                  value={testerPrevHm}
                  onChange={(e) => setTesterPrevHm(e.target.value)}
                  placeholder="e.g. 18000"
                />
              </FormField>
            )}

            <label className="bg-canvas p-5 text-center cursor-pointer hover:bg-sky-tint flex flex-col items-center gap-2">
              <Upload className="w-6 h-6 text-brand" />
              <span className="font-bold text-[13px] text-brand">
                {testerBusy
                  ? 'Running YOLOv8 + CRNN Inference...'
                  : `Select ${testerType === 'flowmeter' ? 'Flowmeter' : 'Hour Meter'} Photo (JPG / PNG / WEBP)`}
              </span>
              <input type="file" accept="image/*" className="hidden" onChange={handleRunTester} disabled={testerBusy} />
            </label>

            {testerPreview && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <img src={testerPreview} alt="Test preview" className="w-full h-52 object-contain bg-canvas" />
                <div className="bg-canvas p-4 flex flex-col gap-2 text-[13px]">
                  <div className="font-bold text-ink">AI Recognition Result</div>
                  {testerBusy ? (
                    <Skeleton className="h-24 w-full" />
                  ) : testerResult ? (
                    <>
                      <div className="text-[26px] font-extrabold font-mono text-brand">
                        {testerResult.extracted_value !== null && testerResult.extracted_value !== undefined
                          ? `${testerResult.extracted_value}${testerType === 'hm' ? ' h' : ''}`
                          : 'Not Detected'}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        <Badge variant={testerResult.success ? 'blue' : 'danger'}>{testerResult.status}</Badge>
                        <Badge variant="sky">{testerResult.latency_ms} ms</Badge>
                      </div>
                      {testerResult.totalizer && (
                        <div className="text-[12px] font-mono text-ink-secondary">
                          Totalizer: {testerResult.totalizer.value} (Det {Math.round(testerResult.totalizer.detection_confidence * 100)}% / Rec {Math.round(testerResult.totalizer.recognition_confidence * 100)}%)
                        </div>
                      )}
                      {testerResult.recognition_confidence > 0 && (
                        <div className="text-[12px] font-mono text-ink-secondary">
                          Det {Math.round((testerResult.detection_confidence || 0) * 100)}% &bull; Rec {Math.round((testerResult.recognition_confidence || 0) * 100)}%
                        </div>
                      )}
                      {testerResult.message && (
                        <div className="text-[12px] text-danger font-semibold">{testerResult.message}</div>
                      )}
                    </>
                  ) : null}
                </div>
              </div>
            )}
          </Surface>
        </ModalOverlay>
      )}
    </div>
  );
}
