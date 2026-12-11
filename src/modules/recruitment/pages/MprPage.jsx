import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  PauseCircle,
  Plus,
  Sparkles,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { apiRequest } from '../api/client';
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
  EDUCATION_OPTIONS,
  EMPLOYMENT_TYPE_OPTIONS,
  formatCurrency,
  formatTime,
  getScoreVariant,
  getStatusBadgeVariant,
  LANGUAGE_REQ_OPTIONS,
  nowTimeISO,
  todayISO,
} from '../utils/format';

const MPR_STATUS_OPTIONS = [
  { value: '', label: 'All Statuses' },
  { value: 'PENDING_APPROVAL', label: 'Pending Approval' },
  { value: 'OPEN', label: 'Open / Recruiting' },
  { value: 'ON_HOLD', label: 'On Hold' },
  { value: 'FILLED', label: 'Filled' },
  { value: 'REJECTED', label: 'Rejected' },
];

function splitCommaTags(str) {
  return String(str || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

export function MprPage({ initialSearch = '', searchNonce = 0, onOpenCandidates }) {
  const { user, hasPermission } = useAuth();
  const confirm = useConfirm();
  const toast = useToast();

  const canCreate = hasPermission('mpr:create') || hasPermission('mpr:approve');
  const canApprove = hasPermission('mpr:approve');
  const canUploadCv = hasPermission('cv:upload');

  const [search, setSearch] = useState(initialSearch);
  const [statusFilter, setStatusFilter] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const debouncedSearch = useDebounce(search, 300);

  const [sites, setSites] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [jobLevels, setJobLevels] = useState([]);

  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [selectedMpr, setSelectedMpr] = useState(null);

  const [form, setForm] = useState({
    position_title: '',
    department_id: user?.department_id || '',
    site_id: user?.site_id || '',
    job_level_id: '',
    headcount: 1,
    employment_type: 'PERMANENT',
    request_date: todayISO(),
    request_time: nowTimeISO(),
    target_join_date: addDaysISO(todayISO(), 30),
    min_experience_years: 2,
    min_education: 'S1',
    language_requirement: 'BILINGUAL',
    required_skills_text: '',
    preferred_skills_text: '',
    required_certifications_text: '',
    salary_min: '',
    salary_max: '',
    job_description: '',
    justification: '',
  });

  useEffect(() => {
    if (searchNonce > 0 && initialSearch) setSearch(initialSearch);
  }, [initialSearch, searchNonce]);

  useEffect(() => {
    Promise.all([
      apiRequest('/masters/sites', { params: { page_size: 100 } }),
      apiRequest('/masters/departments', { params: { page_size: 100 } }),
      apiRequest('/masters/job-levels', { params: { page_size: 100 } }),
    ])
      .then(([s, d, l]) => {
        setSites(s.items || []);
        setDepartments(d.items || []);
        setJobLevels(l.items || []);
        setForm((prev) => ({
          ...prev,
          site_id: prev.site_id || user?.site_id || s.items?.[0]?.id || '',
          department_id: prev.department_id || user?.department_id || d.items?.[0]?.id || '',
          job_level_id: prev.job_level_id || l.items?.[0]?.id || '',
        }));
      })
      .catch((err) => toast.error(err.message || 'Failed to load master reference data.'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const queryParams = useMemo(
    () => ({
      search: debouncedSearch || undefined,
      status: statusFilter || undefined,
      department_id: deptFilter || undefined,
    }),
    [debouncedSearch, statusFilter, deptFilter]
  );

  const mprQ = usePaginatedQuery('/mpr', { params: queryParams, pageSize: 10 });

  const handleSubmit = async (e) => {
    e.preventDefault();
    const reqSkills = splitCommaTags(form.required_skills_text);
    if (reqSkills.length === 0) {
      toast.warning('Please enter at least one required skill (comma-separated) for OCR matching.');
      return;
    }
    if (form.job_description.trim().length < 10) {
      toast.warning('Job description must be at least 10 characters.');
      return;
    }
    const sMin = form.salary_min === '' ? null : Number(form.salary_min);
    const sMax = form.salary_max === '' ? null : Number(form.salary_max);
    if (sMin !== null && sMax !== null && sMax < sMin) {
      toast.warning('Maximum salary cannot be lower than minimum salary.');
      return;
    }

    setSaving(true);
    try {
      const created = await apiRequest('/mpr', {
        method: 'POST',
        body: {
          position_title: form.position_title.trim(),
          department_id: form.department_id || null,
          site_id: form.site_id || null,
          job_level_id: form.job_level_id || null,
          headcount: Number(form.headcount) || 1,
          employment_type: form.employment_type,
          request_date: form.request_date,
          request_time: form.request_time,
          target_join_date: form.target_join_date || null,
          min_experience_years: Number(form.min_experience_years) || 0,
          min_education: form.min_education,
          language_requirement: form.language_requirement,
          required_skills: reqSkills,
          preferred_skills: splitCommaTags(form.preferred_skills_text),
          required_certifications: splitCommaTags(form.required_certifications_text),
          salary_min: sMin,
          salary_max: sMax,
          job_description: form.job_description.trim(),
          justification: form.justification.trim() || null,
        },
      });
      toast.success(
        `Manpower Request ${created.mpr_number} submitted (${created.status === 'OPEN' ? 'Open for CV Screening' : 'Pending HRGA Approval'}).`
      );
      setShowForm(false);
      setForm((prev) => ({
        ...prev,
        position_title: '',
        headcount: 1,
        request_time: nowTimeISO(),
        required_skills_text: '',
        preferred_skills_text: '',
        required_certifications_text: '',
        salary_min: '',
        salary_max: '',
        job_description: '',
        justification: '',
      }));
      setSelectedMpr(created);
      mprQ.refetch();
    } catch (err) {
      toast.error(err.message || 'Failed to submit manpower request.');
    } finally {
      setSaving(false);
    }
  };

  const handleApprove = async (row) => {
    const ok = await confirm({
      title: `Approve ${row.mpr_number}?`,
      message: `Approve hiring ${row.headcount}x ${row.position_title} for ${row.department_name}? HRD will be able to upload and match CVs immediately.`,
      confirmLabel: 'Approve & Open MPR',
      variant: 'primary',
    });
    if (!ok) return;
    try {
      const updated = await apiRequest(`/mpr/${row.id}/approve`, {
        method: 'POST',
        body: { approval_notes: 'Approved via TalentFlow HRGA workflow.' },
      });
      toast.success(`${row.mpr_number} is now OPEN for recruitment.`);
      if (selectedMpr?.id === row.id) setSelectedMpr(updated);
      mprQ.refetch();
    } catch (err) {
      toast.error(err.message || 'Failed to approve MPR.');
    }
  };

  const handleChangeStatus = async (row, nextStatus, label) => {
    const ok = await confirm({
      title: `${label} — ${row.mpr_number}?`,
      message: `Change status of "${row.position_title}" to ${nextStatus}?`,
      confirmLabel: label,
      variant: nextStatus === 'REJECTED' ? 'danger' : 'primary',
    });
    if (!ok) return;
    try {
      const updated = await apiRequest(`/mpr/${row.id}/status`, {
        method: 'POST',
        body: { status: nextStatus },
      });
      toast.success(`${row.mpr_number} updated to ${nextStatus}.`);
      if (selectedMpr?.id === row.id) setSelectedMpr(updated);
      mprQ.refetch();
    } catch (err) {
      toast.error(err.message || 'Failed to update MPR status.');
    }
  };

  const siteOpts = sites.map((s) => ({ value: s.id, label: `${s.code} — ${s.name}` }));
  const deptOpts = departments.map((d) => ({ value: d.id, label: d.name }));
  const levelOpts = jobLevels.map((l) => ({ value: l.id, label: `${l.name} (Grade ${l.grade_rank})` }));

  return (
    <div className="flex flex-col gap-6">
      <Surface elevation="sm" className="p-4 flex flex-wrap items-center justify-between gap-3 relative z-20">
        <div className="flex flex-wrap items-center gap-3 flex-1 min-w-0">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search MPR #, position title, or JD..."
            className="w-full sm:w-[260px]"
          />
          <div className="w-full sm:w-[190px]">
            <SelectDropdown
              options={MPR_STATUS_OPTIONS}
              value={statusFilter}
              onChange={setStatusFilter}
              placeholder="All Statuses"
            />
          </div>
          <div className="w-full sm:w-[210px]">
            <SearchableSelect
              options={deptOpts}
              value={deptFilter}
              onChange={setDeptFilter}
              placeholder="All Departments"
            />
          </div>
        </div>

        {canCreate && (
          <Button
            variant={showForm ? 'white' : 'primary'}
            onClick={() => setShowForm((v) => !v)}
            leftIcon={<Icon as={showForm ? X : Plus} size="sm" />}
          >
            {showForm ? 'Close Form' : 'New Manpower Request'}
          </Button>
        )}
      </Surface>

      {showForm && (
        <Surface elevation="md" className="p-5 sm:p-6 flex flex-col gap-4 relative z-20">
          <div className="flex items-center justify-between">
            <div>
              <Heading as="h2" size="lg">
                Submit Manpower Request (MPR) &amp; Candidate Requirements
              </Heading>
              <Text size="sm" tone="muted">
                Specify skills, certifications, education, and language requirements (supports both English &amp; Indonesian terms for CV OCR matching).
              </Text>
            </div>
            <Button variant="ghost" size="icon" onClick={() => setShowForm(false)}>
              <Icon as={X} size="sm" />
            </Button>
          </div>

          <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-3.5 items-end">
            <FormField label="Position Title" required className="md:col-span-2">
              <TextInput
                value={form.position_title}
                onChange={(e) => setForm((p) => ({ ...p, position_title: e.target.value }))}
                placeholder="e.g. Heavy Equipment Maintenance Engineer"
                required
              />
            </FormField>
            <FormField label="Department" required>
              <SearchableSelect
                options={deptOpts}
                value={form.department_id}
                onChange={(v) => setForm((p) => ({ ...p, department_id: v }))}
                placeholder="Select Department"
              />
            </FormField>
            <FormField label="Work Site" required>
              <SearchableSelect
                options={siteOpts}
                value={form.site_id}
                onChange={(v) => setForm((p) => ({ ...p, site_id: v }))}
                placeholder="Select Site"
              />
            </FormField>

            <FormField label="Job Level">
              <SearchableSelect
                options={levelOpts}
                value={form.job_level_id}
                onChange={(v) => setForm((p) => ({ ...p, job_level_id: v }))}
                placeholder="Select Grade"
              />
            </FormField>
            <FormField label="Headcount Needed" required>
              <NumberInput
                min={1}
                max={100}
                value={form.headcount}
                onChange={(e) => setForm((p) => ({ ...p, headcount: e.target.value }))}
                required
              />
            </FormField>
            <FormField label="Employment Type" required>
              <SelectDropdown
                options={EMPLOYMENT_TYPE_OPTIONS}
                value={form.employment_type}
                onChange={(v) => setForm((p) => ({ ...p, employment_type: v }))}
              />
            </FormField>
            <FormField label="Language Requirement" required>
              <SelectDropdown
                options={LANGUAGE_REQ_OPTIONS}
                value={form.language_requirement}
                onChange={(v) => setForm((p) => ({ ...p, language_requirement: v }))}
              />
            </FormField>

            <FormField label="Min. Experience (Years)" required>
              <NumberInput
                min={0}
                max={30}
                value={form.min_experience_years}
                onChange={(e) => setForm((p) => ({ ...p, min_experience_years: e.target.value }))}
                required
              />
            </FormField>
            <FormField label="Min. Education" required>
              <SelectDropdown
                options={EDUCATION_OPTIONS}
                value={form.min_education}
                onChange={(v) => setForm((p) => ({ ...p, min_education: v }))}
              />
            </FormField>
            <FormField label="Request Date & Time" required>
              <div className="grid grid-cols-2 gap-2">
                <TextInput
                  type="date"
                  value={form.request_date}
                  onChange={(e) => setForm((p) => ({ ...p, request_date: e.target.value }))}
                  required
                />
                <TextInput
                  type="time"
                  value={form.request_time}
                  onChange={(e) => setForm((p) => ({ ...p, request_time: e.target.value }))}
                  required
                />
              </div>
            </FormField>
            <FormField label="Target Join Date">
              <TextInput
                type="date"
                value={form.target_join_date}
                onChange={(e) => setForm((p) => ({ ...p, target_join_date: e.target.value }))}
              />
            </FormField>

            <FormField
              label="Required Skills (Comma-Separated)"
              helper="Used heavily in OCR Match %. Accepts English or Indonesian keywords."
              required
              className="md:col-span-2"
            >
              <TextInput
                value={form.required_skills_text}
                onChange={(e) => setForm((p) => ({ ...p, required_skills_text: e.target.value }))}
                placeholder="Heavy Equipment, Hydraulic, Preventive Maintenance, Troubleshooting, Safety"
                required
              />
            </FormField>
            <FormField
              label="Preferred / Bonus Skills"
              helper="Optional nice-to-have skills."
            >
              <TextInput
                value={form.preferred_skills_text}
                onChange={(e) => setForm((p) => ({ ...p, preferred_skills_text: e.target.value }))}
                placeholder="SAP, AutoCAD, Leadership"
              />
            </FormField>
            <FormField
              label="Required Certifications"
              helper="Comma-separated licenses/certs."
            >
              <TextInput
                value={form.required_certifications_text}
                onChange={(e) => setForm((p) => ({ ...p, required_certifications_text: e.target.value }))}
                placeholder="POP, AK3U, SIM B2"
              />
            </FormField>

            <FormField label="Salary Range Min (IDR)">
              <NumberInput
                min={0}
                step={500000}
                value={form.salary_min}
                onChange={(e) => setForm((p) => ({ ...p, salary_min: e.target.value }))}
                placeholder="12000000"
              />
            </FormField>
            <FormField label="Salary Range Max (IDR)">
              <NumberInput
                min={0}
                step={500000}
                value={form.salary_max}
                onChange={(e) => setForm((p) => ({ ...p, salary_max: e.target.value }))}
                placeholder="18000000"
              />
            </FormField>
            <FormField label="Hiring Justification" className="md:col-span-2">
              <TextInput
                value={form.justification}
                onChange={(e) => setForm((p) => ({ ...p, justification: e.target.value }))}
                placeholder="Expansion of Pit B fleet operations / replacement..."
              />
            </FormField>

            <FormField label="Detailed Job Description & Responsibilities" required className="md:col-span-3 lg:col-span-4">
              <Textarea
                rows={3}
                value={form.job_description}
                onChange={(e) => setForm((p) => ({ ...p, job_description: e.target.value }))}
                placeholder="Describe core duties, shift/roster schedule, reporting line, and key deliverables..."
                required
              />
            </FormField>

            <div className="md:col-span-3 lg:col-span-4 flex justify-end gap-2 pt-2">
              <Button type="button" variant="white" onClick={() => setShowForm(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" disabled={saving} leftIcon={<Icon as={Plus} size="sm" />}>
                {saving ? 'Submitting...' : 'Submit Manpower Request'}
              </Button>
            </div>
          </form>
        </Surface>
      )}

      {selectedMpr && (
        <Surface elevation="md" className="p-5 sm:p-6 flex flex-col gap-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-bold text-brand text-[14px]">{selectedMpr.mpr_number}</span>
                <Badge variant={getStatusBadgeVariant(selectedMpr.status)}>{selectedMpr.status}</Badge>
                <Badge variant="sky">{selectedMpr.employment_type}</Badge>
                <Badge variant="sky">Lang: {selectedMpr.language_requirement}</Badge>
              </div>
              <Heading as="h2" size="lg" className="mt-1">
                {selectedMpr.position_title}
              </Heading>
              <Text size="sm" tone="muted">
                {selectedMpr.department_name} &bull; {selectedMpr.site_name} &bull; Requested by{' '}
                {selectedMpr.requester_name} on {selectedMpr.request_date} at {formatTime(selectedMpr.request_time)}
              </Text>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {canApprove && selectedMpr.status === 'PENDING_APPROVAL' && (
                <Button
                  variant="primary"
                  size="sm"
                  leftIcon={<Icon as={CheckCircle2} size={14} />}
                  onClick={() => handleApprove(selectedMpr)}
                >
                  Approve &amp; Open
                </Button>
              )}
              {(selectedMpr.status === 'OPEN' || selectedMpr.applicant_count > 0) && (
                <Button
                  variant="primary"
                  size="sm"
                  leftIcon={<Icon as={canUploadCv ? Sparkles : Users} size={14} />}
                  onClick={() => onOpenCandidates?.(selectedMpr.id)}
                >
                  {canUploadCv ? 'Bulk Upload & Match CVs' : `View Candidates (${selectedMpr.applicant_count})`}
                </Button>
              )}
              <Button variant="ghost" size="icon" onClick={() => setSelectedMpr(null)}>
                <Icon as={X} size="sm" />
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 bg-canvas p-4 text-[13px]">
            <div>
              <div className="text-ink-muted text-[11px] font-bold uppercase">Headcount / Hired</div>
              <div className="font-bold text-ink mt-0.5">
                {selectedMpr.hired_count} / {selectedMpr.headcount} Filled
              </div>
            </div>
            <div>
              <div className="text-ink-muted text-[11px] font-bold uppercase">Min. Exp &amp; Education</div>
              <div className="font-bold text-ink mt-0.5">
                {selectedMpr.min_experience_years}+ Years &bull; {selectedMpr.min_education}
              </div>
            </div>
            <div>
              <div className="text-ink-muted text-[11px] font-bold uppercase">Salary Budget</div>
              <div className="font-bold text-ink mt-0.5">
                {selectedMpr.salary_min || selectedMpr.salary_max
                  ? `${formatCurrency(selectedMpr.salary_min)} – ${formatCurrency(selectedMpr.salary_max)}`
                  : 'Negotiable'}
              </div>
            </div>
            <div>
              <div className="text-ink-muted text-[11px] font-bold uppercase">Applicants &amp; Avg Match</div>
              <div className="font-bold text-ink mt-0.5">
                {selectedMpr.applicant_count} CVs &bull; Avg {selectedMpr.avg_match_score}%
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-canvas p-3.5 flex flex-col gap-2">
              <div className="text-[12px] font-bold text-brand uppercase">Required Skills</div>
              <div className="flex flex-wrap gap-1.5">
                {(selectedMpr.required_skills || []).length > 0 ? (
                  selectedMpr.required_skills.map((s) => (
                    <Badge key={s} variant="blue">
                      {s}
                    </Badge>
                  ))
                ) : (
                  <Text size="sm" tone="muted">None specified</Text>
                )}
              </div>
            </div>
            <div className="bg-canvas p-3.5 flex flex-col gap-2">
              <div className="text-[12px] font-bold text-brand uppercase">Preferred Skills</div>
              <div className="flex flex-wrap gap-1.5">
                {(selectedMpr.preferred_skills || []).length > 0 ? (
                  selectedMpr.preferred_skills.map((s) => (
                    <Badge key={s} variant="sky">
                      {s}
                    </Badge>
                  ))
                ) : (
                  <Text size="sm" tone="muted">None specified</Text>
                )}
              </div>
            </div>
            <div className="bg-canvas p-3.5 flex flex-col gap-2">
              <div className="text-[12px] font-bold text-brand uppercase">Certifications</div>
              <div className="flex flex-wrap gap-1.5">
                {(selectedMpr.required_certifications || []).length > 0 ? (
                  selectedMpr.required_certifications.map((c) => (
                    <Badge key={c} variant="blue">
                      {c}
                    </Badge>
                  ))
                ) : (
                  <Text size="sm" tone="muted">None specified</Text>
                )}
              </div>
            </div>
          </div>

          <div className="bg-canvas p-4 text-[13px] text-ink-secondary leading-[1.6]">
            <div className="font-bold text-ink mb-1">Job Description</div>
            {selectedMpr.job_description}
            {selectedMpr.justification && (
              <div className="mt-2 pt-2 text-[12px] text-ink-muted">
                <strong>Justification:</strong> {selectedMpr.justification}
              </div>
            )}
          </div>
        </Surface>
      )}

      <DataTable
        title={`Manpower Requests (${mprQ.total})`}
        loading={mprQ.loading}
        data={mprQ.items}
        columns={[
          {
            key: 'mpr_number',
            label: 'MPR # / Position',
            render: (_, r) => (
              <div>
                <div className="font-bold text-brand text-[12px]">{r.mpr_number}</div>
                <div className="font-bold text-ink">{r.position_title}</div>
                <div className="text-[12px] text-ink-muted">
                  {r.department_name} &bull; {r.site_name}
                </div>
              </div>
            ),
          },
          {
            key: 'required_skills',
            label: 'Key Requirements',
            render: (_, r) => (
              <div className="flex flex-col gap-1">
                <div className="text-[12px] text-ink-secondary">
                  {r.min_experience_years}+ yrs &bull; {r.min_education} &bull; {r.language_requirement}
                </div>
                <div className="flex flex-wrap gap-1">
                  {(r.required_skills || []).slice(0, 3).map((sk) => (
                    <Badge key={sk} variant="sky">
                      {sk}
                    </Badge>
                  ))}
                  {(r.required_skills || []).length > 3 && (
                    <Badge variant="muted">+{r.required_skills.length - 3}</Badge>
                  )}
                </div>
              </div>
            ),
          },
          {
            key: 'headcount',
            label: 'Progress',
            render: (_, r) => (
              <div className="flex flex-col gap-1">
                <span className="font-bold text-ink text-[13px]">
                  {r.hired_count} / {r.headcount} Hired
                </span>
                <span className="text-[12px] text-ink-muted">{r.applicant_count} CVs</span>
              </div>
            ),
          },
          {
            key: 'avg_match_score',
            label: 'Avg Match',
            render: (v, r) =>
              r.applicant_count > 0 ? <Badge variant={getScoreVariant(v)}>{v}%</Badge> : <span className="text-ink-muted">-</span>,
          },
          {
            key: 'status',
            label: 'Status',
            render: (v) => <Badge variant={getStatusBadgeVariant(v)}>{v}</Badge>,
          },
          {
            key: 'actions',
            label: 'Actions',
            render: (_, r) => (
              <div className="flex flex-wrap items-center gap-1.5">
                <Button
                  variant="white"
                  size="sm"
                  leftIcon={<Icon as={Eye} size={13} />}
                  onClick={() => setSelectedMpr(r)}
                >
                  Details
                </Button>
                <Button
                  variant="white"
                  size="sm"
                  leftIcon={<Icon as={Users} size={13} />}
                  onClick={() => onOpenCandidates?.(r.id)}
                >
                  CVs ({r.applicant_count})
                </Button>
                {canApprove && r.status === 'PENDING_APPROVAL' && (
                  <>
                    <Button
                      variant="primary"
                      size="sm"
                      leftIcon={<Icon as={CheckCircle2} size={13} />}
                      onClick={() => handleApprove(r)}
                    >
                      Approve
                    </Button>
                    <Button
                      variant="white"
                      size="icon"
                      title="Reject MPR"
                      onClick={() => handleChangeStatus(r, 'REJECTED', 'Reject MPR')}
                    >
                      <Icon as={XCircle} size="sm" />
                    </Button>
                  </>
                )}
                {canApprove && r.status === 'OPEN' && (
                  <Button
                    variant="white"
                    size="icon"
                    title="Put On Hold"
                    onClick={() => handleChangeStatus(r, 'ON_HOLD', 'Put On Hold')}
                  >
                    <Icon as={PauseCircle} size="sm" />
                  </Button>
                )}
              </div>
            ),
          },
        ]}
        footer={
          <Pagination
            page={mprQ.page}
            totalPages={mprQ.totalPages}
            total={mprQ.total}
            pageSize={mprQ.pageSize}
            onPageChange={mprQ.setPage}
          />
        }
      />
    </div>
  );
}
