import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  Image as ImageIcon,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  X,
  XCircle,
} from 'lucide-react';
import { apiRequest, downloadFile, getMediaUrl } from '../api/client';
import {
  Badge,
  Button,
  DateInput,
  Heading,
  Icon,
  Surface,
  Text,
  TextInput,
  Textarea,
  TimeInput,
} from '@shared/components/atoms';
import { FormField, Pagination, PhotoUploadField, SearchInput, SearchableSelect } from '@shared/components/molecules';
import { DataTable } from '@shared/components/organisms';
import { useAuth } from '../context/AuthContext';
import { useConfirm } from '@shared/context/ConfirmContext';
import { useToast } from '@shared/context/ToastContext';
import { useDebounce } from '@shared/hooks/useDebounce';
import { usePaginatedQuery } from '../hooks/usePaginatedQuery';
import {
  CATEGORY_LABELS,
  HAZARD_CATEGORIES,
  RISK_LEVELS,
  STATUS_LABELS,
  STATUS_OPTIONS,
  formatDateTime,
  formatTime,
  getStatusBadgeVariant,
  nowTimeISO,
  todayISO,
} from '../utils/format';

export function HazardsPage({ initialSearch = '', searchNonce = 0, openCreateNonce = 0 }) {
  const { user, hasPermission } = useAuth();
  const confirm = useConfirm();
  const toast = useToast();

  const canCreate = hasPermission('hazard:create');
  const canViewAll = hasPermission('hazard:view_all');
  const canViewArea = hasPermission('hazard:view_area');
  const canAction = hasPermission('hazard:action');
  const canVerify = hasPermission('hazard:verify');
  const canReassign = hasPermission('hazard:reassign');
  const canExport = hasPermission('hazard:export');

  const defaultScope = canViewAll ? 'all' : canViewArea ? 'my_area' : 'mine';
  const [scope, setScope] = useState(defaultScope);
  const [showCreate, setShowCreate] = useState(!canViewAll && !canViewArea && canCreate);
  const [search, setSearch] = useState(initialSearch);
  const [filterArea, setFilterArea] = useState('');
  const [filterRisk, setFilterRisk] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const debouncedSearch = useDebounce(search, 300);

  useEffect(() => {
    if (searchNonce > 0 && initialSearch) {
      setSearch(initialSearch);
    }
  }, [initialSearch, searchNonce]);

  useEffect(() => {
    if (openCreateNonce > 0 && canCreate) {
      setSelectedReport(null);
      setShowCreate(true);
    }
  }, [openCreateNonce, canCreate]);

  const [areas, setAreas] = useState([]);
  const [usersList, setUsersList] = useState([]);

  useEffect(() => {
    apiRequest('/masters/areas', { params: { page_size: 100 } })
      .then((res) => setAreas(res.items || []))
      .catch((err) => toast.error(err.message || 'Failed to load operational areas.'));
    if (canReassign) {
      apiRequest('/users', { params: { page_size: 100 } })
        .then((res) => setUsersList(res.items || []))
        .catch((err) => toast.error(err.message || 'Failed to load users list.'));
    }
  }, [canReassign, toast]);

  const queryParams = useMemo(
    () => ({
      scope,
      search: debouncedSearch || undefined,
      area_id: filterArea || undefined,
      risk_level: filterRisk || undefined,
      status: filterStatus || undefined,
    }),
    [scope, debouncedSearch, filterArea, filterRisk, filterStatus]
  );

  const { items, total, page, pageSize, totalPages, setPage, loading, refetch } = usePaginatedQuery(
    '/hazards',
    { params: queryParams, pageSize: 10 }
  );

  // Create Unsafe Condition Form State
  const [form, setForm] = useState({
    report_date: todayISO(),
    report_time: nowTimeISO(),
    area_id: '',
    location_detail: '',
    category: 'HOUSEKEEPING',
    risk_level: 'MEDIUM',
    title: '',
    description: '',
    immediate_action: '',
  });
  const [initialPhotos, setInitialPhotos] = useState([]);
  const [submitting, setSubmitting] = useState(false);

  // Selected Report Detail & Workflow Actions
  const [selectedReport, setSelectedReport] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [actionMode, setActionMode] = useState(''); // 'progress' | 'resolve' | 'verify' | 'reassign'
  const [progressForm, setProgressForm] = useState({ action_plan: '', due_date: '' });
  const [resolveNotes, setResolveNotes] = useState('');
  const [closurePhotos, setClosurePhotos] = useState([]);
  const [verifyForm, setVerifyForm] = useState({ decision: 'CLOSED', notes: '' });
  const [reassignForm, setReassignForm] = useState({ area_id: '', area_pic_id: '', risk_level: '', due_date: '', notes: '' });
  const [actionBusy, setActionBusy] = useState(false);

  // Lightbox image preview
  const [lightboxUrl, setLightboxUrl] = useState('');

  const openDetail = async (id) => {
    setShowCreate(false);
    setDetailLoading(true);
    setActionMode('');
    try {
      const detail = await apiRequest(`/hazards/${id}`);
      setSelectedReport(detail);
      setProgressForm({
        action_plan: detail.action_plan || '',
        due_date: detail.due_date || '',
      });
      setResolveNotes(detail.corrective_action || '');
      setClosurePhotos([]);
      setVerifyForm({ decision: 'CLOSED', notes: '' });
      setReassignForm({
        area_id: detail.area_id || '',
        area_pic_id: detail.area_pic_id || '',
        risk_level: detail.risk_level || 'MEDIUM',
        due_date: detail.due_date || '',
        notes: '',
      });
    } catch (err) {
      toast.error(err.message || 'Failed to load hazard report details.');
    } finally {
      setDetailLoading(false);
    }
  };

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    if (!form.area_id) {
      toast.warning('Please select the operational area where the unsafe condition was found.');
      return;
    }

    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('report_date', form.report_date);
      fd.append('report_time', form.report_time || nowTimeISO());
      fd.append('area_id', form.area_id);
      fd.append('location_detail', form.location_detail.trim());
      fd.append('category', form.category);
      fd.append('risk_level', form.risk_level);
      fd.append('title', form.title.trim());
      fd.append('description', form.description.trim());
      if (form.immediate_action.trim()) {
        fd.append('immediate_action', form.immediate_action.trim());
      }
      initialPhotos.forEach((file) => {
        fd.append('photos', file);
      });

      const created = await apiRequest('/hazards', { method: 'POST', body: fd });
      toast.success(`Hazard report ${created.report_number} submitted successfully.`);
      setForm({
        report_date: todayISO(),
        report_time: nowTimeISO(),
        area_id: form.area_id,
        location_detail: '',
        category: 'HOUSEKEEPING',
        risk_level: 'MEDIUM',
        title: '',
        description: '',
        immediate_action: '',
      });
      setInitialPhotos([]);
      setShowCreate(false);
      refetch();
      openDetail(created.id);
    } catch (err) {
      toast.error(err.message || 'Failed to submit hazard report.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStartProgress = async (e) => {
    e.preventDefault();
    if (!selectedReport) return;
    setActionBusy(true);
    try {
      const updated = await apiRequest(`/hazards/${selectedReport.id}/start-progress`, {
        method: 'POST',
        body: {
          action_plan: progressForm.action_plan,
          due_date: progressForm.due_date || null,
        },
      });
      setSelectedReport(updated);
      setActionMode('');
      toast.success(`Report ${updated.report_number} is now IN PROGRESS.`);
      refetch();
    } catch (err) {
      toast.error(err.message || 'Failed to update report status.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleResolveSubmit = async (e) => {
    e.preventDefault();
    if (!selectedReport) return;
    setActionBusy(true);
    try {
      const fd = new FormData();
      fd.append('corrective_action', resolveNotes.trim());
      closurePhotos.forEach((f) => fd.append('photos', f));

      const updated = await apiRequest(`/hazards/${selectedReport.id}/resolve`, {
        method: 'POST',
        body: fd,
      });
      setSelectedReport(updated);
      setActionMode('');
      setClosurePhotos([]);
      toast.success(`Report ${updated.report_number} marked as RESOLVED and sent for HSE verification.`);
      refetch();
    } catch (err) {
      toast.error(err.message || 'Failed to resolve hazard report.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleVerifySubmit = async (e) => {
    e.preventDefault();
    if (!selectedReport) return;

    const decisionText =
      verifyForm.decision === 'CLOSED'
        ? 'Verify & Close'
        : verifyForm.decision === 'REOPENED'
          ? 'Reopen for Area PIC'
          : 'Reject';

    const ok = await confirm({
      title: `${decisionText} Report ${selectedReport.report_number}?`,
      message: `Confirm decision "${verifyForm.decision}" for this hazard report?`,
      confirmLabel: decisionText,
      variant: verifyForm.decision === 'REJECTED' ? 'danger' : 'primary',
    });
    if (!ok) return;

    setActionBusy(true);
    try {
      const updated = await apiRequest(`/hazards/${selectedReport.id}/verify`, {
        method: 'POST',
        body: verifyForm,
      });
      setSelectedReport(updated);
      setActionMode('');
      toast.success(`Report ${updated.report_number} updated to ${updated.status}.`);
      refetch();
    } catch (err) {
      toast.error(err.message || 'Failed to verify hazard report.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleReassignSubmit = async (e) => {
    e.preventDefault();
    if (!selectedReport) return;
    setActionBusy(true);
    try {
      const updated = await apiRequest(`/hazards/${selectedReport.id}/reassign`, {
        method: 'POST',
        body: {
          area_id: reassignForm.area_id || null,
          area_pic_id: reassignForm.area_pic_id || null,
          risk_level: reassignForm.risk_level || null,
          due_date: reassignForm.due_date || null,
          notes: reassignForm.notes || null,
        },
      });
      setSelectedReport(updated);
      setActionMode('');
      toast.success(`Report ${updated.report_number} updated successfully.`);
      refetch();
    } catch (err) {
      toast.error(err.message || 'Failed to update report assignment.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleExport = async () => {
    try {
      await downloadFile(
        '/hazards/export',
        {
          area_id: filterArea || undefined,
          risk_level: filterRisk || undefined,
          status: filterStatus || undefined,
        },
        `hazard_reports_${todayISO()}.csv`
      );
      toast.success('Hazard reports CSV downloaded.');
    } catch (err) {
      toast.error(err.message || 'Failed to export CSV.');
    }
  };

  const areaOpts = areas.map((a) => ({
    value: a.id,
    label: `${a.code} — ${a.name}`,
    description: `${a.site_name || ''} • PIC: ${a.pic_name || 'Unassigned'}`,
  }));

  const userOpts = usersList.map((u) => ({
    value: u.id,
    label: u.full_name,
    description: u.employee_code,
  }));

  const managedAreaIdSet = new Set((user?.managed_areas || []).map((a) => a.id));
  const canActOnSelected =
    selectedReport &&
    canAction &&
    ['OPEN', 'IN_PROGRESS'].includes(selectedReport.status) &&
    (canViewAll ||
      selectedReport.area_pic_id === user?.id ||
      managedAreaIdSet.has(selectedReport.area_id));

  const columns = [
    {
      key: 'report_number',
      label: 'Report # / Date & Time',
      render: (_, r) => (
        <div>
          <div className="font-bold text-brand">{r.report_number}</div>
          <div className="text-[12px] text-ink-muted">
            {r.report_date} {formatTime(r.report_time)}
          </div>
        </div>
      ),
    },
    {
      key: 'title',
      label: 'Unsafe Condition & Location',
      render: (_, r) => (
        <div className="max-w-[280px]">
          <div className="font-bold text-ink truncate" title={r.title}>
            {r.title}
          </div>
          <div className="text-[12px] text-ink-muted truncate">
            {r.area_name} &bull; {r.location_detail}
          </div>
        </div>
      ),
    },
    {
      key: 'category',
      label: 'Category / Risk',
      render: (_, r) => (
        <div className="flex flex-col gap-1 items-start">
          <span className="text-[12px] font-bold text-ink-secondary">
            {CATEGORY_LABELS[r.category] || r.category}
          </span>
          <Badge variant={getStatusBadgeVariant(r.risk_level)}>{r.risk_level}</Badge>
        </div>
      ),
    },
    {
      key: 'reporter_name',
      label: 'Reporter / Area PIC',
      render: (_, r) => (
        <div>
          <div className="font-bold text-ink">{r.reporter_name}</div>
          <div className="text-[12px] text-ink-muted">PIC: {r.area_pic_name || 'Unassigned'}</div>
        </div>
      ),
    },
    {
      key: 'attachments',
      label: 'Photos',
      render: (atts = []) => (
        <div className="flex items-center gap-1 text-[12px] font-bold text-ink-secondary">
          <Icon as={ImageIcon} size={14} className="text-sky" />
          <span>{atts.length}</span>
        </div>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      render: (val) => <Badge variant={getStatusBadgeVariant(val)}>{val}</Badge>,
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (_, r) => (
        <Button
          variant="white"
          size="sm"
          leftIcon={<Icon as={Eye} size={13} />}
          onClick={() => openDetail(r.id)}
        >
          View / Action
        </Button>
      ),
    },
  ];

  const initialAtts = (selectedReport?.attachments || []).filter((a) => a.stage === 'INITIAL');
  const closureAtts = (selectedReport?.attachments || []).filter((a) => a.stage === 'CLOSURE');

  return (
    <div className="flex flex-col gap-6">
      {/* Scope Switcher Tabs */}
      {(canViewAll || canViewArea) && (
        <div className="flex flex-wrap gap-2">
          {canViewAll && (
            <Button
              variant={scope === 'all' ? 'primary' : 'white'}
              size="sm"
              onClick={() => setScope('all')}
            >
              All Reports
            </Button>
          )}
          {canViewArea && (
            <Button
              variant={scope === 'my_area' ? 'primary' : 'white'}
              size="sm"
              onClick={() => setScope('my_area')}
            >
              My Area Queue
            </Button>
          )}
          <Button
            variant={scope === 'mine' ? 'primary' : 'white'}
            size="sm"
            onClick={() => setScope('mine')}
          >
            My Submitted Reports
          </Button>
        </div>
      )}

      {/* Filter & Primary Action Toolbar */}
      <Surface elevation="sm" className="p-4 flex flex-wrap items-center justify-between gap-3 relative z-20">
        <div className="flex flex-wrap items-center gap-3 flex-1 min-w-0">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search HZD #, title, location..."
            className="w-full sm:w-[230px]"
          />
          <div className="w-full sm:w-[200px]">
            <SearchableSelect
              options={areaOpts}
              value={filterArea}
              onChange={setFilterArea}
              placeholder="All Areas"
            />
          </div>
          <div className="w-full sm:w-[150px]">
            <SearchableSelect
              options={RISK_LEVELS}
              value={filterRisk}
              onChange={setFilterRisk}
              placeholder="All Risks"
            />
          </div>
          <div className="w-full sm:w-[155px]">
            <SearchableSelect
              options={STATUS_OPTIONS}
              value={filterStatus}
              onChange={setFilterStatus}
              placeholder="All Statuses"
            />
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {canExport && (
            <Button
              variant="white"
              size="sm"
              leftIcon={<Icon as={Download} size={14} />}
              onClick={handleExport}
            >
              Export CSV
            </Button>
          )}
          {canCreate && (
            <Button
              variant={showCreate ? 'white' : 'primary'}
              onClick={() => {
                setSelectedReport(null);
                setShowCreate((v) => !v);
              }}
              leftIcon={<Icon as={showCreate ? X : Plus} size="sm" />}
            >
              {showCreate ? 'Close Form' : 'Report Unsafe Condition'}
            </Button>
          )}
        </div>
      </Surface>

      {/* SIMPLE UNSAFE CONDITION SUBMISSION FORM */}
      {showCreate && canCreate && (
        <Surface elevation="md" className="p-5 sm:p-6 flex flex-col gap-5 relative z-10">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <Icon as={AlertTriangle} size="md" className="text-danger" />
              <div>
                <Heading as="h2" size="lg">
                  Report Unsafe Condition (Hazard Report)
                </Heading>
                <Text size="sm" tone="muted">
                  Describe the hazard clearly and attach a photo from your gallery so the Area PIC can act immediately.
                </Text>
              </div>
            </div>
            <Button variant="ghost" size="icon" onClick={() => setShowCreate(false)}>
              <Icon as={X} size="sm" />
            </Button>
          </div>

          <form onSubmit={handleCreateSubmit} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <FormField label="Report Date" required>
              <DateInput
                value={form.report_date}
                onChange={(e) => setForm((p) => ({ ...p, report_date: e.target.value }))}
                required
              />
            </FormField>

            <FormField label="Report Time" required>
              <TimeInput
                value={form.report_time}
                onChange={(e) => setForm((p) => ({ ...p, report_time: e.target.value }))}
                required
              />
            </FormField>

            <FormField label="Operational Area / Zone" required>
              <SearchableSelect
                options={areaOpts}
                value={form.area_id}
                onChange={(v) => setForm((p) => ({ ...p, area_id: v }))}
                placeholder="Select Area..."
              />
            </FormField>

            <FormField label="Hazard Category" required>
              <SearchableSelect
                options={HAZARD_CATEGORIES}
                value={form.category}
                onChange={(v) => setForm((p) => ({ ...p, category: v || 'HOUSEKEEPING' }))}
                placeholder="Select Category"
              />
            </FormField>

            <div className="md:col-span-1 lg:col-span-2">
              <FormField label="Exact Location Detail" required>
                <TextInput
                  value={form.location_detail}
                  onChange={(e) => setForm((p) => ({ ...p, location_detail: e.target.value }))}
                  placeholder="Example: Workshop Bay 2 walkway near oil drum rack"
                  required
                />
              </FormField>
            </div>

            {/* Quick 1-Tap Risk Level Selector */}
            <div className="md:col-span-2 lg:col-span-3">
              <FormField label="Risk Level" required>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {RISK_LEVELS.map((r) => {
                    const active = form.risk_level === r.value;
                    const isHigh = r.value === 'HIGH' || r.value === 'CRITICAL';
                    return (
                      <button
                        key={r.value}
                        type="button"
                        onClick={() => setForm((p) => ({ ...p, risk_level: r.value }))}
                        className={`p-3 text-left transition-colors cursor-pointer ${
                          active
                            ? isHigh
                              ? 'bg-danger text-surface shadow-sm'
                              : 'bg-brand text-surface shadow-sm'
                            : 'bg-canvas text-ink hover:bg-sky-tint shadow-inset'
                        }`}
                      >
                        <div className="text-[14px] font-bold">{r.label}</div>
                        <div className={`text-[12px] ${active ? 'opacity-90' : 'text-ink-muted'}`}>
                          {r.description}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </FormField>
            </div>

            <div className="md:col-span-2 lg:col-span-3">
              <FormField label="Short Title / Summary" required>
                <TextInput
                  value={form.title}
                  onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                  placeholder="Example: Hydraulic oil spill on Bay 2 pedestrian walkway"
                  required
                />
              </FormField>
            </div>

            <div className="md:col-span-2 lg:col-span-3">
              <FormField label="Description of Unsafe Condition" required>
                <Textarea
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                  placeholder="Explain what unsafe condition you observed and what could happen if not fixed..."
                  required
                />
              </FormField>
            </div>

            <div className="md:col-span-2 lg:col-span-3">
              <FormField label="Immediate Safety Action Taken (Optional)">
                <TextInput
                  value={form.immediate_action}
                  onChange={(e) => setForm((p) => ({ ...p, immediate_action: e.target.value }))}
                  placeholder="Example: Placed warning cone, isolated breaker, or notified nearby team"
                />
              </FormField>
            </div>

            <div className="md:col-span-2 lg:col-span-3">
              <FormField label="Photo Evidence (Choose from Gallery)">
                <PhotoUploadField
                  files={initialPhotos}
                  onChange={setInitialPhotos}
                  label="Attach Hazard Photos from Gallery"
                />
              </FormField>
            </div>

            <div className="md:col-span-2 lg:col-span-3 flex justify-end gap-2 pt-1">
              <Button type="button" variant="white" onClick={() => setShowCreate(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" disabled={submitting}>
                {submitting ? 'Submitting Report...' : 'Submit Hazard Report'}
              </Button>
            </div>
          </form>
        </Surface>
      )}

      {/* INTERACTIVE DETAIL & ACTION PANEL */}
      {selectedReport && (
        <Surface elevation="md" className="p-5 sm:p-6 flex flex-col gap-5 relative z-10">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex flex-col gap-1">
              <div className="flex flex-wrap items-center gap-2">
                <Heading as="h2" size="lg">
                  {selectedReport.report_number} — {selectedReport.title}
                </Heading>
                <Badge variant={getStatusBadgeVariant(selectedReport.risk_level)}>
                  {selectedReport.risk_level}
                </Badge>
                <Badge variant={getStatusBadgeVariant(selectedReport.status)}>
                  {STATUS_LABELS[selectedReport.status] || selectedReport.status}
                </Badge>
              </div>
              <Text size="sm" tone="muted">
                Reported {selectedReport.report_date} {formatTime(selectedReport.report_time)} by{' '}
                <strong>{selectedReport.reporter_name}</strong> ({selectedReport.reporter_code}) &bull;{' '}
                {selectedReport.site_name} / {selectedReport.area_name}
              </Text>
            </div>
            <Button variant="ghost" size="icon" onClick={() => setSelectedReport(null)}>
              <Icon as={X} size="sm" />
            </Button>
          </div>

          {detailLoading ? (
            <div className="p-4 text-[14px] text-ink-muted">Loading report details...</div>
          ) : (
            <>
              {/* Key Info Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 bg-canvas p-4">
                <div>
                  <Text as="div" size="sm" tone="muted">Operational Area &amp; Location</Text>
                  <Text as="div" size="md" weight="bold" tone="primary">{selectedReport.area_name}</Text>
                  <Text as="div" size="sm" tone="secondary">{selectedReport.location_detail}</Text>
                </div>
                <div>
                  <Text as="div" size="sm" tone="muted">Area PIC (Responsible)</Text>
                  <Text as="div" size="md" weight="bold" tone="brand">
                    {selectedReport.area_pic_name || 'Unassigned'}
                  </Text>
                  <Text as="div" size="sm" tone="muted">
                    Due Date: {selectedReport.due_date || 'Not set'}
                  </Text>
                </div>
                <div>
                  <Text as="div" size="sm" tone="muted">Category</Text>
                  <Text as="div" size="md" weight="bold" tone="primary">
                    {CATEGORY_LABELS[selectedReport.category] || selectedReport.category}
                  </Text>
                </div>
                <div>
                  <Text as="div" size="sm" tone="muted">Verification</Text>
                  <Text as="div" size="md" weight="bold" tone="primary">
                    {selectedReport.verified_by_name || 'Pending'}
                  </Text>
                  {selectedReport.verified_at && (
                    <Text as="div" size="sm" tone="muted">
                      {formatDateTime(selectedReport.verified_at)}
                    </Text>
                  )}
                </div>
              </div>

              {/* Description & Corrective Action */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="bg-canvas p-4 flex flex-col gap-2">
                  <Text as="div" size="sm" weight="bold" tone="muted" className="uppercase">
                    Unsafe Condition Description
                  </Text>
                  <Text as="p" size="md" tone="primary" className="whitespace-pre-wrap">
                    {selectedReport.description}
                  </Text>
                  {selectedReport.immediate_action && (
                    <div className="mt-2 bg-sky-tint p-3">
                      <Text as="div" size="sm" weight="bold" tone="brand">Immediate Action Taken</Text>
                      <Text as="div" size="sm" tone="secondary">{selectedReport.immediate_action}</Text>
                    </div>
                  )}
                </div>

                <div className="bg-canvas p-4 flex flex-col gap-2">
                  <Text as="div" size="sm" weight="bold" tone="muted" className="uppercase">
                    Follow-Up &amp; Corrective Action
                  </Text>
                  {selectedReport.action_plan ? (
                    <div>
                      <Text as="div" size="sm" weight="bold" tone="secondary">Action Plan:</Text>
                      <Text as="p" size="md" tone="primary">{selectedReport.action_plan}</Text>
                    </div>
                  ) : (
                    <Text as="div" size="sm" tone="muted">No follow-up action plan recorded yet.</Text>
                  )}
                  {selectedReport.corrective_action && (
                    <div className="mt-2 bg-sky-soft p-3">
                      <Text as="div" size="sm" weight="bold" tone="brand">
                        Corrective Action Completed ({selectedReport.resolved_by_name})
                      </Text>
                      <Text as="div" size="sm" tone="primary">{selectedReport.corrective_action}</Text>
                    </div>
                  )}
                  {selectedReport.verification_notes && (
                    <div className="mt-2 bg-surface p-3 shadow-xs">
                      <Text as="div" size="sm" weight="bold" tone="brand">
                        HSE / HRGA Verification Note
                      </Text>
                      <Text as="div" size="sm" tone="secondary">{selectedReport.verification_notes}</Text>
                    </div>
                  )}
                </div>
              </div>

              {/* Photo Galleries: Before & After */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="flex flex-col gap-2">
                  <Text as="div" size="sm" weight="bold" tone="muted" className="uppercase">
                    Initial Hazard Photos ({initialAtts.length})
                  </Text>
                  {initialAtts.length === 0 ? (
                    <div className="bg-canvas p-4 text-[12px] text-ink-muted">No initial photos attached.</div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                      {initialAtts.map((att) => (
                        <button
                          key={att.id}
                          type="button"
                          onClick={() => setLightboxUrl(getMediaUrl(att.url))}
                          className="bg-canvas p-1.5 shadow-xs hover:shadow-sm text-left cursor-pointer"
                        >
                          <div className="aspect-[4/3] bg-surface overflow-hidden">
                            <img
                              src={getMediaUrl(att.url)}
                              alt={att.file_name}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="text-[12px] text-ink-muted truncate mt-1">{att.file_name}</div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex flex-col gap-2">
                  <Text as="div" size="sm" weight="bold" tone="muted" className="uppercase">
                    After-Fix Proof Photos ({closureAtts.length})
                  </Text>
                  {closureAtts.length === 0 ? (
                    <div className="bg-canvas p-4 text-[12px] text-ink-muted">No after-fix photos uploaded yet.</div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                      {closureAtts.map((att) => (
                        <button
                          key={att.id}
                          type="button"
                          onClick={() => setLightboxUrl(getMediaUrl(att.url))}
                          className="bg-canvas p-1.5 shadow-xs hover:shadow-sm text-left cursor-pointer"
                        >
                          <div className="aspect-[4/3] bg-surface overflow-hidden">
                            <img
                              src={getMediaUrl(att.url)}
                              alt={att.file_name}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="text-[12px] text-ink-muted truncate mt-1">{att.file_name}</div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* ROLE-BASED ACTION BAR */}
              <div className="flex flex-wrap items-center gap-2 pt-2">
                {canActOnSelected && (
                  <>
                    <Button
                      variant={actionMode === 'progress' ? 'primary' : 'white'}
                      size="sm"
                      leftIcon={<Icon as={Play} size={14} />}
                      onClick={() => setActionMode(actionMode === 'progress' ? '' : 'progress')}
                    >
                      {selectedReport.status === 'OPEN' ? 'Start Follow-Up' : 'Update Action Plan'}
                    </Button>
                    <Button
                      variant={actionMode === 'resolve' ? 'primary' : 'soft'}
                      size="sm"
                      leftIcon={<Icon as={CheckCircle2} size={14} />}
                      onClick={() => setActionMode(actionMode === 'resolve' ? '' : 'resolve')}
                    >
                      Mark Resolved + Proof Photo
                    </Button>
                  </>
                )}

                {canVerify && selectedReport.status !== 'REJECTED' && (
                  <Button
                    variant={actionMode === 'verify' ? 'primary' : 'primary'}
                    size="sm"
                    leftIcon={<Icon as={ShieldCheck} size={14} />}
                    onClick={() => {
                      setVerifyForm({
                        decision: selectedReport.status === 'RESOLVED' ? 'CLOSED' : 'REJECTED',
                        notes: '',
                      });
                      setActionMode(actionMode === 'verify' ? '' : 'verify');
                    }}
                  >
                    HSE / HRGA Verification
                  </Button>
                )}

                {canReassign && !['CLOSED', 'REJECTED'].includes(selectedReport.status) && (
                  <Button
                    variant={actionMode === 'reassign' ? 'primary' : 'white'}
                    size="sm"
                    leftIcon={<Icon as={RefreshCw} size={14} />}
                    onClick={() => setActionMode(actionMode === 'reassign' ? '' : 'reassign')}
                  >
                    Reassign Area / PIC
                  </Button>
                )}
              </div>

              {/* Action Sub-Form: Start Progress */}
              {actionMode === 'progress' && (
                <form onSubmit={handleStartProgress} className="bg-sky-tint p-4 grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
                  <div className="md:col-span-2">
                    <FormField label="Corrective Action Plan" required>
                      <TextInput
                        value={progressForm.action_plan}
                        onChange={(e) => setProgressForm((p) => ({ ...p, action_plan: e.target.value }))}
                        placeholder="Describe the steps being taken to fix this unsafe condition..."
                        required
                      />
                    </FormField>
                  </div>
                  <FormField label="Target Due Date">
                    <DateInput
                      value={progressForm.due_date}
                      onChange={(e) => setProgressForm((p) => ({ ...p, due_date: e.target.value }))}
                    />
                  </FormField>
                  <div className="md:col-span-3 flex justify-end gap-2">
                    <Button type="button" variant="white" size="sm" onClick={() => setActionMode('')}>
                      Cancel
                    </Button>
                    <Button type="submit" variant="primary" size="sm" disabled={actionBusy}>
                      {actionBusy ? 'Saving...' : 'Save Follow-Up'}
                    </Button>
                  </div>
                </form>
              )}

              {/* Action Sub-Form: Resolve with Closure Photo */}
              {actionMode === 'resolve' && (
                <form onSubmit={handleResolveSubmit} className="bg-sky-tint p-4 flex flex-col gap-4">
                  <FormField label="Corrective Action Completed" required>
                    <Textarea
                      rows={2}
                      value={resolveNotes}
                      onChange={(e) => setResolveNotes(e.target.value)}
                      placeholder="Describe how the unsafe condition was permanently fixed..."
                      required
                    />
                  </FormField>
                  <FormField label="After-Fix Proof Photos (Choose from Gallery)">
                    <PhotoUploadField
                      files={closurePhotos}
                      onChange={setClosurePhotos}
                      label="Attach After-Fix Proof Photos"
                    />
                  </FormField>
                  <div className="flex justify-end gap-2">
                    <Button type="button" variant="white" size="sm" onClick={() => setActionMode('')}>
                      Cancel
                    </Button>
                    <Button type="submit" variant="primary" size="sm" disabled={actionBusy}>
                      {actionBusy ? 'Submitting...' : 'Submit Resolution for Verification'}
                    </Button>
                  </div>
                </form>
              )}

              {/* Action Sub-Form: HSE / HRGA Verify */}
              {actionMode === 'verify' && (
                <form onSubmit={handleVerifySubmit} className="bg-sky-tint p-4 flex flex-col gap-4">
                  <div className="flex flex-wrap gap-2">
                    {selectedReport.status === 'RESOLVED' && (
                      <Button
                        type="button"
                        variant={verifyForm.decision === 'CLOSED' ? 'primary' : 'white'}
                        size="sm"
                        leftIcon={<Icon as={ShieldCheck} size={14} />}
                        onClick={() => setVerifyForm((p) => ({ ...p, decision: 'CLOSED' }))}
                      >
                        Verify &amp; Close
                      </Button>
                    )}
                    {['RESOLVED', 'CLOSED'].includes(selectedReport.status) && (
                      <Button
                        type="button"
                        variant={verifyForm.decision === 'REOPENED' ? 'primary' : 'white'}
                        size="sm"
                        leftIcon={<Icon as={RotateCcw} size={14} />}
                        onClick={() => setVerifyForm((p) => ({ ...p, decision: 'REOPENED' }))}
                      >
                        Reopen (Send Back to PIC)
                      </Button>
                    )}
                    {selectedReport.status !== 'CLOSED' && (
                      <Button
                        type="button"
                        variant={verifyForm.decision === 'REJECTED' ? 'danger' : 'white'}
                        size="sm"
                        leftIcon={<Icon as={XCircle} size={14} />}
                        onClick={() => setVerifyForm((p) => ({ ...p, decision: 'REJECTED' }))}
                      >
                        Reject Report
                      </Button>
                    )}
                  </div>
                  <FormField label="Verification / Review Notes" required>
                    <Textarea
                      rows={2}
                      value={verifyForm.notes}
                      onChange={(e) => setVerifyForm((p) => ({ ...p, notes: e.target.value }))}
                      placeholder="Enter inspection notes or reason for decision..."
                      required
                    />
                  </FormField>
                  <div className="flex justify-end gap-2">
                    <Button type="button" variant="white" size="sm" onClick={() => setActionMode('')}>
                      Cancel
                    </Button>
                    <Button type="submit" variant="primary" size="sm" disabled={actionBusy}>
                      {actionBusy ? 'Saving...' : `Confirm ${verifyForm.decision}`}
                    </Button>
                  </div>
                </form>
              )}

              {/* Action Sub-Form: Reassign Area / PIC */}
              {actionMode === 'reassign' && (
                <form onSubmit={handleReassignSubmit} className="bg-sky-tint p-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
                  <FormField label="Area">
                    <SearchableSelect
                      options={areaOpts}
                      value={reassignForm.area_id}
                      onChange={(v) => setReassignForm((p) => ({ ...p, area_id: v }))}
                      placeholder="Select Area"
                    />
                  </FormField>
                  <FormField label="Area PIC">
                    <SearchableSelect
                      options={userOpts}
                      value={reassignForm.area_pic_id}
                      onChange={(v) => setReassignForm((p) => ({ ...p, area_pic_id: v }))}
                      placeholder="Select Area PIC"
                    />
                  </FormField>
                  <FormField label="Risk Level">
                    <SearchableSelect
                      options={RISK_LEVELS}
                      value={reassignForm.risk_level}
                      onChange={(v) => setReassignForm((p) => ({ ...p, risk_level: v }))}
                    />
                  </FormField>
                  <FormField label="Due Date">
                    <DateInput
                      value={reassignForm.due_date}
                      onChange={(e) => setReassignForm((p) => ({ ...p, due_date: e.target.value }))}
                    />
                  </FormField>
                  <div className="md:col-span-2 lg:col-span-4">
                    <FormField label="Reassignment Note">
                      <TextInput
                        value={reassignForm.notes}
                        onChange={(e) => setReassignForm((p) => ({ ...p, notes: e.target.value }))}
                        placeholder="Optional note..."
                      />
                    </FormField>
                  </div>
                  <div className="md:col-span-2 lg:col-span-4 flex justify-end gap-2">
                    <Button type="button" variant="white" size="sm" onClick={() => setActionMode('')}>
                      Cancel
                    </Button>
                    <Button type="submit" variant="primary" size="sm" disabled={actionBusy}>
                      {actionBusy ? 'Saving...' : 'Save Changes'}
                    </Button>
                  </div>
                </form>
              )}

              {/* Activity Timeline */}
              {(selectedReport.logs || []).length > 0 && (
                <div className="flex flex-col gap-2 pt-2">
                  <Text as="div" size="sm" weight="bold" tone="muted" className="uppercase">
                    Activity Timeline
                  </Text>
                  <div className="flex flex-col gap-2">
                    {selectedReport.logs.map((lg) => (
                      <div key={lg.id} className="bg-canvas px-3.5 py-2.5 flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <Badge variant={getStatusBadgeVariant(lg.to_status || lg.action)}>
                              {lg.action}
                            </Badge>
                            <span className="text-[12px] font-bold text-ink">{lg.actor_name}</span>
                          </div>
                          {lg.notes && (
                            <div className="text-[12px] text-ink-secondary mt-1">{lg.notes}</div>
                          )}
                        </div>
                        <div className="text-[12px] text-ink-muted flex items-center gap-1 shrink-0">
                          <Icon as={Clock} size={12} />
                          <span>{formatDateTime(lg.created_at)}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </Surface>
      )}

      {/* Paginated Hazard Reports Table */}
      <DataTable
        title={`Unsafe Condition & Hazard Reports (${total})`}
        columns={columns}
        data={items}
        loading={loading}
        emptyText="No hazard reports found."
        footer={
          <Pagination
            page={page}
            totalPages={totalPages}
            total={total}
            pageSize={pageSize}
            onPageChange={setPage}
          />
        }
      />

      {/* Fullscreen Image Lightbox */}
      {lightboxUrl && (
        <div
          onClick={() => setLightboxUrl('')}
          className="fixed inset-0 z-50 bg-ink/85 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-surface p-2 max-w-[90vw] max-h-[90vh] flex flex-col gap-2 shadow-lg"
          >
            <div className="flex justify-end">
              <Button variant="ghost" size="sm" leftIcon={<Icon as={X} size={14} />} onClick={() => setLightboxUrl('')}>
                Close
              </Button>
            </div>
            <img
              src={lightboxUrl}
              alt="Hazard attachment full preview"
              className="max-w-[85vw] max-h-[78vh] object-contain bg-canvas"
            />
          </div>
        </div>
      )}
    </div>
  );
}
