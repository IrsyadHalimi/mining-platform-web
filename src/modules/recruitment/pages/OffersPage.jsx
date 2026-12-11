import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  FileCheck2,
  Plus,
  Printer,
  Send,
  X,
  XCircle,
} from 'lucide-react';
import { apiRequest, fetchAuthHtml } from '../api/client';
import {
  Badge,
  Button,
  Heading,
  Icon,
  NumberInput,
  Surface,
  Text,
  Textarea,
  TextInput,
} from '@shared/components/atoms';
import { FormField, Pagination, SearchInput, SearchableSelect, SelectDropdown } from '@shared/components/molecules';
import { DataTable } from '@shared/components/organisms';
import { useAuth } from '../context/AuthContext';
import { useConfirm } from '@shared/context/ConfirmContext';
import { useToast } from '@shared/context/ToastContext';
import { useDebounce } from '@shared/hooks/useDebounce';
import { usePaginatedQuery } from '../hooks/usePaginatedQuery';
import {
  addDaysISO,
  EMPLOYMENT_TYPE_OPTIONS,
  formatCurrency,
  getStatusBadgeVariant,
  OFFER_LANGUAGE_OPTIONS,
  todayISO,
} from '../utils/format';

const OFFER_STATUS_OPTIONS = [
  { value: '', label: 'All Statuses' },
  { value: 'DRAFT', label: 'Draft' },
  { value: 'SENT', label: 'Sent to Candidate' },
  { value: 'ACCEPTED', label: 'Accepted (Hired)' },
  { value: 'DECLINED', label: 'Declined' },
];

export function OffersPage({
  initialSearch = '',
  searchNonce = 0,
  initialCandidateId = '',
  candidateNonce = 0,
}) {
  const { hasPermission } = useAuth();
  const confirm = useConfirm();
  const toast = useToast();

  const canManage = hasPermission('offer:manage');

  const [search, setSearch] = useState(initialSearch);
  const [statusFilter, setStatusFilter] = useState('');
  const debouncedSearch = useDebounce(search, 300);

  const [candidates, setCandidates] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    application_id: initialCandidateId || '',
    position_title: '',
    employment_type: 'PERMANENT',
    base_salary: 14000000,
    site_allowance: 3000000,
    other_allowance: 1000000,
    currency: 'IDR',
    roster_pattern: '6 Weeks On / 2 Weeks Off',
    join_date: addDaysISO(todayISO(), 14),
    offer_expiry_date: addDaysISO(todayISO(), 7),
    probation_months: 3,
    letter_language: 'BILINGUAL',
    benefits_summary:
      'BPJS Kesehatan & Ketenagakerjaan, Site Mess & Catering, Roster Flight Ticket (POH), Annual Performance Bonus.',
    special_terms: '',
  });

  useEffect(() => {
    if (searchNonce > 0 && initialSearch) setSearch(initialSearch);
  }, [initialSearch, searchNonce]);

  useEffect(() => {
    apiRequest('/candidates', { params: { page_size: 100 } })
      .then((res) => setCandidates(res.items || []))
      .catch((err) => toast.error(err.message || 'Failed to load candidates list.'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (candidateNonce > 0 && initialCandidateId && canManage) {
      const match = candidates.find((c) => c.id === initialCandidateId);
      setForm((prev) => ({
        ...prev,
        application_id: initialCandidateId,
        position_title: match?.position_title || prev.position_title,
      }));
      setShowForm(true);
    }
  }, [initialCandidateId, candidateNonce, candidates, canManage]);

  const queryParams = useMemo(
    () => ({
      search: debouncedSearch || undefined,
      status: statusFilter || undefined,
    }),
    [debouncedSearch, statusFilter]
  );

  const offersQ = usePaginatedQuery('/offers', { params: queryParams, pageSize: 10 });

  const handleCandidateSelect = (candId) => {
    const match = candidates.find((c) => c.id === candId);
    setForm((prev) => ({
      ...prev,
      application_id: candId,
      position_title: match?.position_title || prev.position_title,
    }));
  };

  const grossTotal =
    (Number(form.base_salary) || 0) +
    (Number(form.site_allowance) || 0) +
    (Number(form.other_allowance) || 0);

  const handleSaveOffer = async (e) => {
    e.preventDefault();
    if (!form.application_id) {
      toast.warning('Please select a candidate for this offering letter.');
      return;
    }
    if (Number(form.base_salary) <= 0) {
      toast.warning('Base salary must be greater than 0.');
      return;
    }

    setSaving(true);
    try {
      const created = await apiRequest('/offers', {
        method: 'POST',
        body: {
          application_id: form.application_id,
          position_title: form.position_title.trim() || null,
          employment_type: form.employment_type,
          base_salary: Number(form.base_salary),
          site_allowance: Number(form.site_allowance) || 0,
          other_allowance: Number(form.other_allowance) || 0,
          currency: form.currency || 'IDR',
          roster_pattern: form.roster_pattern.trim() || null,
          join_date: form.join_date,
          offer_expiry_date: form.offer_expiry_date,
          probation_months: Number(form.probation_months) || 0,
          letter_language: form.letter_language,
          benefits_summary: form.benefits_summary.trim() || null,
          special_terms: form.special_terms.trim() || null,
        },
      });
      toast.success(`Offering Letter ${created.offer_number} saved for ${created.candidate_name}.`);
      setShowForm(false);
      offersQ.refetch();
    } catch (err) {
      toast.error(err.message || 'Failed to save offering letter.');
    } finally {
      setSaving(false);
    }
  };

  const handlePreviewPrint = async (row) => {
    try {
      const htmlContent = await fetchAuthHtml(`/offers/${row.id}/html`);
      const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
      const blobUrl = URL.createObjectURL(blob);
      const win = window.open(blobUrl, '_blank', 'noopener,noreferrer');
      if (!win) {
        toast.warning('Pop-up blocked by browser. Please allow pop-ups to preview the offering letter.');
      }
      setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
    } catch (err) {
      toast.error(err.message || 'Failed to render offering letter document.');
    }
  };

  const handleSendOffer = async (row) => {
    const ok = await confirm({
      title: `Send Offering Letter ${row.offer_number}?`,
      message: `Mark offering letter for ${row.candidate_name} (${formatCurrency(row.total_package, row.currency)}/month) as SENT?`,
      confirmLabel: 'Send Offer',
      variant: 'primary',
    });
    if (!ok) return;
    try {
      await apiRequest(`/offers/${row.id}/send`, { method: 'POST' });
      toast.success(`Offering Letter ${row.offer_number} marked as SENT.`);
      offersQ.refetch();
    } catch (err) {
      toast.error(err.message || 'Failed to send offering letter.');
    }
  };

  const handleRespond = async (row, decision) => {
    const isAccept = decision === 'ACCEPTED';
    const ok = await confirm({
      title: isAccept
        ? `Confirm Candidate Acceptance (${row.offer_number})?`
        : `Record Offer Declined (${row.offer_number})?`,
      message: isAccept
        ? `${row.candidate_name} will automatically move to HIRED stage (and the MPR will mark FILLED if headcount is met).`
        : `${row.candidate_name} will move to WITHDRAWN stage.`,
      confirmLabel: isAccept ? 'Mark Accepted (Hire)' : 'Mark Declined',
      variant: isAccept ? 'primary' : 'danger',
    });
    if (!ok) return;
    try {
      await apiRequest(`/offers/${row.id}/respond`, {
        method: 'POST',
        body: {
          decision,
          candidate_remarks: isAccept
            ? 'Signed offering letter received by HRD.'
            : 'Candidate declined the offer.',
        },
      });
      toast.success(
        isAccept
          ? `${row.candidate_name} accepted ${row.offer_number} and is now HIRED!`
          : `Offer ${row.offer_number} marked as DECLINED.`
      );
      offersQ.refetch();
    } catch (err) {
      toast.error(err.message || 'Failed to record candidate response.');
    }
  };

  const eligibleCandOpts = candidates
    .filter((c) => !['REJECTED', 'WITHDRAWN'].includes(c.current_stage))
    .map((c) => ({
      value: c.id,
      label: `${c.full_name} (${c.match_score}%) — ${c.position_title} [${c.application_number}]`,
    }));

  return (
    <div className="flex flex-col gap-6">
      <Surface elevation="sm" className="p-4 flex flex-wrap items-center justify-between gap-3 relative z-20">
        <div className="flex flex-wrap items-center gap-3 flex-1 min-w-0">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search offer #, candidate name, or position..."
            className="w-full sm:w-[270px]"
          />
          <div className="w-full sm:w-[200px]">
            <SelectDropdown
              options={OFFER_STATUS_OPTIONS}
              value={statusFilter}
              onChange={setStatusFilter}
              placeholder="All Statuses"
            />
          </div>
        </div>

        {canManage && (
          <Button
            variant={showForm ? 'white' : 'primary'}
            onClick={() => setShowForm((v) => !v)}
            leftIcon={<Icon as={showForm ? X : Plus} size="sm" />}
          >
            {showForm ? 'Close Form' : 'Draft Offering Letter'}
          </Button>
        )}
      </Surface>

      {canManage && showForm && (
        <Surface elevation="md" className="p-5 sm:p-6 flex flex-col gap-4 relative z-20">
          <div className="flex items-center justify-between">
            <div>
              <Heading as="h2" size="lg">
                Draft / Update Offering Letter
              </Heading>
              <Text size="sm" tone="muted">
                Automatically transitions the candidate to the Offering stage and generates a printable Bilingual, English, or Indonesian letter.
              </Text>
            </div>
            <Button variant="ghost" size="icon" onClick={() => setShowForm(false)}>
              <Icon as={X} size="sm" />
            </Button>
          </div>

          <form onSubmit={handleSaveOffer} className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-3.5 items-end">
            <FormField label="Candidate" required className="md:col-span-2">
              <SearchableSelect
                options={eligibleCandOpts}
                value={form.application_id}
                onChange={handleCandidateSelect}
                placeholder="Select candidate..."
              />
            </FormField>
            <FormField label="Offered Position Title">
              <TextInput
                value={form.position_title}
                onChange={(e) => setForm((p) => ({ ...p, position_title: e.target.value }))}
                placeholder="Defaults to MPR position"
              />
            </FormField>
            <FormField label="Letter Language" required>
              <SelectDropdown
                options={OFFER_LANGUAGE_OPTIONS}
                value={form.letter_language}
                onChange={(v) => setForm((p) => ({ ...p, letter_language: v }))}
              />
            </FormField>

            <FormField label="Base Salary / Month (IDR)" required>
              <NumberInput
                min={1}
                step={500000}
                value={form.base_salary}
                onChange={(e) => setForm((p) => ({ ...p, base_salary: e.target.value }))}
                required
              />
            </FormField>
            <FormField label="Site / Roster Allowance (IDR)">
              <NumberInput
                min={0}
                step={250000}
                value={form.site_allowance}
                onChange={(e) => setForm((p) => ({ ...p, site_allowance: e.target.value }))}
              />
            </FormField>
            <FormField label="Other Allowance (IDR)">
              <NumberInput
                min={0}
                step={250000}
                value={form.other_allowance}
                onChange={(e) => setForm((p) => ({ ...p, other_allowance: e.target.value }))}
              />
            </FormField>
            <div className="bg-sky-tint p-3 flex flex-col justify-center">
              <div className="text-[11px] font-bold text-ink-muted uppercase">Total Monthly Gross Package</div>
              <div className="text-[18px] font-extrabold text-brand">
                {formatCurrency(grossTotal, form.currency)}
              </div>
            </div>

            <FormField label="Employment Type" required>
              <SelectDropdown
                options={EMPLOYMENT_TYPE_OPTIONS}
                value={form.employment_type}
                onChange={(v) => setForm((p) => ({ ...p, employment_type: v }))}
              />
            </FormField>
            <FormField label="Work Roster Pattern">
              <TextInput
                value={form.roster_pattern}
                onChange={(e) => setForm((p) => ({ ...p, roster_pattern: e.target.value }))}
                placeholder="6 Weeks On / 2 Weeks Off"
              />
            </FormField>
            <FormField label="Expected Join Date" required>
              <TextInput
                type="date"
                value={form.join_date}
                onChange={(e) => setForm((p) => ({ ...p, join_date: e.target.value }))}
                required
              />
            </FormField>
            <FormField label="Offer Expiry Date" required>
              <TextInput
                type="date"
                value={form.offer_expiry_date}
                onChange={(e) => setForm((p) => ({ ...p, offer_expiry_date: e.target.value }))}
                required
              />
            </FormField>

            <FormField label="Probation (Months)">
              <NumberInput
                min={0}
                max={12}
                value={form.probation_months}
                onChange={(e) => setForm((p) => ({ ...p, probation_months: e.target.value }))}
              />
            </FormField>
            <FormField label="Benefits & Facilities Summary" className="md:col-span-2 lg:col-span-3">
              <TextInput
                value={form.benefits_summary}
                onChange={(e) => setForm((p) => ({ ...p, benefits_summary: e.target.value }))}
              />
            </FormField>

            <FormField label="Special Terms (Optional)" className="md:col-span-3 lg:col-span-4">
              <Textarea
                rows={2}
                value={form.special_terms}
                onChange={(e) => setForm((p) => ({ ...p, special_terms: e.target.value }))}
                placeholder="Medical fit-to-work clearance requirement, onboarding briefing notes..."
              />
            </FormField>

            <div className="md:col-span-3 lg:col-span-4 flex justify-end gap-2 pt-2">
              <Button type="button" variant="white" onClick={() => setShowForm(false)}>
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                disabled={saving}
                leftIcon={<Icon as={FileCheck2} size="sm" />}
              >
                {saving ? 'Saving...' : 'Save Offering Letter'}
              </Button>
            </div>
          </form>
        </Surface>
      )}

      <DataTable
        title={`Offering Letters (${offersQ.total})`}
        loading={offersQ.loading}
        data={offersQ.items}
        columns={[
          {
            key: 'offer_number',
            label: 'Offer # / Candidate',
            render: (_, r) => (
              <div>
                <div className="font-bold text-brand text-[12px]">{r.offer_number}</div>
                <div className="font-bold text-ink">{r.candidate_name}</div>
                <div className="text-[12px] text-ink-muted">
                  {r.application_number} &bull; Match {r.candidate_match_score}%
                </div>
              </div>
            ),
          },
          {
            key: 'position_title',
            label: 'Position & Site',
            render: (_, r) => (
              <div>
                <div className="font-bold text-ink text-[13px]">{r.position_title}</div>
                <div className="text-[12px] text-ink-muted">
                  {r.department_name} &bull; {r.site_name}
                </div>
              </div>
            ),
          },
          {
            key: 'total_package',
            label: 'Monthly Package',
            render: (_, r) => (
              <div>
                <div className="font-bold text-brand">{formatCurrency(r.total_package, r.currency)}</div>
                <div className="text-[11px] text-ink-muted">
                  Base {formatCurrency(r.base_salary, r.currency)} + Allow{' '}
                  {formatCurrency((r.site_allowance || 0) + (r.other_allowance || 0), r.currency)}
                </div>
              </div>
            ),
          },
          {
            key: 'join_date',
            label: 'Join / Expiry',
            render: (_, r) => (
              <div className="text-[12px]">
                <div className="font-semibold text-ink">Join: {r.join_date}</div>
                <div className="text-ink-muted">Valid until: {r.offer_expiry_date}</div>
              </div>
            ),
          },
          {
            key: 'status',
            label: 'Status / Lang',
            render: (v, r) => (
              <div className="flex flex-col gap-1">
                <Badge variant={getStatusBadgeVariant(v)}>{v}</Badge>
                <span className="text-[11px] text-ink-muted">{r.letter_language}</span>
              </div>
            ),
          },
          {
            key: 'actions',
            label: 'Actions',
            render: (_, r) => (
              <div className="flex flex-wrap items-center gap-1.5">
                <Button
                  variant="white"
                  size="sm"
                  leftIcon={<Icon as={Printer} size={13} />}
                  onClick={() => handlePreviewPrint(r)}
                >
                  Print Letter
                </Button>
                {canManage && r.status === 'DRAFT' && (
                  <Button
                    variant="primary"
                    size="sm"
                    leftIcon={<Icon as={Send} size={13} />}
                    onClick={() => handleSendOffer(r)}
                  >
                    Send
                  </Button>
                )}
                {canManage && ['DRAFT', 'SENT'].includes(r.status) && (
                  <>
                    <Button
                      variant="primary"
                      size="sm"
                      leftIcon={<Icon as={CheckCircle2} size={13} />}
                      onClick={() => handleRespond(r, 'ACCEPTED')}
                    >
                      Accept
                    </Button>
                    <Button
                      variant="white"
                      size="icon"
                      title="Mark Declined"
                      onClick={() => handleRespond(r, 'DECLINED')}
                    >
                      <Icon as={XCircle} size="sm" />
                    </Button>
                  </>
                )}
              </div>
            ),
          },
        ]}
        footer={
          <Pagination
            page={offersQ.page}
            totalPages={offersQ.totalPages}
            total={offersQ.total}
            pageSize={offersQ.pageSize}
            onPageChange={offersQ.setPage}
          />
        }
      />
    </div>
  );
}
