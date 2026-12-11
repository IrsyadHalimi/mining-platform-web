import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Download,
  ExternalLink,
  Eye,
  FileCheck2,
  FileText,
  Globe,
  Sparkles,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import { apiRequest, downloadFile, getMediaUrl } from '../api/client';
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
import { useToast } from '@shared/context/ToastContext';
import { useDebounce } from '@shared/hooks/useDebounce';
import { usePaginatedQuery } from '../hooks/usePaginatedQuery';
import {
  formatBytes,
  formatTime,
  getScoreVariant,
  getStatusBadgeVariant,
  nowTimeISO,
  PIPELINE_STAGES,
  STAGE_LABELS,
  todayISO,
} from '../utils/format';

const STAGE_FILTER_OPTIONS = [{ value: '', label: 'All Pipeline Stages' }, ...PIPELINE_STAGES];

const LANG_FILTER_OPTIONS = [
  { value: '', label: 'All CV Languages' },
  { value: 'BILINGUAL', label: 'Bilingual (EN + ID)' },
  { value: 'EN', label: 'English (EN)' },
  { value: 'ID', label: 'Indonesian (ID)' },
];

const ACCEPTED_CV_EXTENSIONS = '.pdf,.docx,.png,.jpg,.jpeg,.webp,.bmp,.tif,.tiff,.txt';

function BreakdownBar({ label, score, max }) {
  const pct = max > 0 ? Math.min(100, Math.round((score / max) * 100)) : 0;
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between text-[12px]">
        <span className="font-semibold text-ink-secondary">{label}</span>
        <span className="font-bold text-brand">
          {Number(score || 0).toFixed(1)} / {max}
        </span>
      </div>
      <div className="w-full h-2 bg-surface">
        <div className="h-full bg-brand transition-all duration-300" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export function CandidatesPage({
  initialSearch = '',
  searchNonce = 0,
  initialMprId = '',
  mprNonce = 0,
  onDraftOffer,
}) {
  const { hasPermission } = useAuth();
  const toast = useToast();
  const fileInputRef = useRef(null);

  const canUpload = hasPermission('cv:upload');
  const canAdvanceStage = hasPermission('pipeline:manage') || hasPermission('interview:evaluate');
  const canManageOffer = hasPermission('offer:manage');

  const [mprs, setMprs] = useState([]);
  const [mprFilter, setMprFilter] = useState(initialMprId || '');
  const [stageFilter, setStageFilter] = useState('');
  const [langFilter, setLangFilter] = useState('');
  const [minScoreFilter, setMinScoreFilter] = useState('');
  const [search, setSearch] = useState(initialSearch);
  const debouncedSearch = useDebounce(search, 300);

  // Bulk Upload state
  const [showBulkPanel, setShowBulkPanel] = useState(false);
  const [uploadMprId, setUploadMprId] = useState(initialMprId || '');
  const [queuedFiles, setQueuedFiles] = useState([]);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [lastBatchResult, setLastBatchResult] = useState(null);

  // Candidate detail + stage advancement
  const [selectedCand, setSelectedCand] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [showRawOcr, setShowRawOcr] = useState(false);
  const [stageForm, setStageForm] = useState({
    to_stage: 'HR_INTERVIEW',
    interview_date: todayISO(),
    interview_time: nowTimeISO(),
    evaluation_score: '',
    notes: '',
  });
  const [savingStage, setSavingStage] = useState(false);

  useEffect(() => {
    if (searchNonce > 0 && initialSearch) setSearch(initialSearch);
  }, [initialSearch, searchNonce]);

  useEffect(() => {
    if (mprNonce > 0 && initialMprId) {
      setMprFilter(initialMprId);
      setUploadMprId(initialMprId);
      if (canUpload) setShowBulkPanel(true);
    }
  }, [initialMprId, mprNonce, canUpload]);

  useEffect(() => {
    apiRequest('/mpr', { params: { page_size: 100 } })
      .then((res) => {
        const list = res.items || [];
        setMprs(list);
        const firstOpen = list.find((m) => m.status === 'OPEN') || list[0];
        setUploadMprId((prev) => prev || firstOpen?.id || '');
      })
      .catch((err) => toast.error(err.message || 'Failed to load manpower requests.'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const queryParams = useMemo(
    () => ({
      mpr_id: mprFilter || undefined,
      stage: stageFilter || undefined,
      language: langFilter || undefined,
      min_score: minScoreFilter !== '' ? Number(minScoreFilter) : undefined,
      search: debouncedSearch || undefined,
      sort_by: 'match_score',
    }),
    [mprFilter, stageFilter, langFilter, minScoreFilter, debouncedSearch]
  );

  const candQ = usePaginatedQuery('/candidates', { params: queryParams, pageSize: 12 });

  const openCandidateDetail = async (row) => {
    setLoadingDetail(true);
    setShowRawOcr(false);
    try {
      const full = await apiRequest(`/candidates/${row.id}`);
      setSelectedCand(full);
      const nextStageMap = {
        SCREENING: 'HR_INTERVIEW',
        HR_INTERVIEW: 'USER_INTERVIEW',
        USER_INTERVIEW: 'TECHNICAL_TEST',
        TECHNICAL_TEST: 'MEDICAL_CHECKUP',
        MEDICAL_CHECKUP: 'OFFERING',
        OFFERING: 'HIRED',
      };
      setStageForm({
        to_stage: nextStageMap[full.current_stage] || full.current_stage,
        interview_date: todayISO(),
        interview_time: nowTimeISO(),
        evaluation_score: '',
        notes: '',
      });
    } catch (err) {
      toast.error(err.message || 'Failed to load candidate details.');
    } finally {
      setLoadingDetail(false);
    }
  };

  const addFilesToQueue = (fileList) => {
    const incoming = Array.from(fileList || []);
    if (incoming.length === 0) return;
    setQueuedFiles((prev) => {
      const existingNames = new Set(prev.map((f) => `${f.name}-${f.size}`));
      const unique = incoming.filter((f) => !existingNames.has(`${f.name}-${f.size}`));
      const combined = [...prev, ...unique];
      if (combined.length > 30) {
        toast.warning('Maximum 30 CV files per bulk batch. Extra files were skipped.');
        return combined.slice(0, 30);
      }
      return combined;
    });
  };

  const handleBulkUpload = async (e) => {
    e.preventDefault();
    if (!uploadMprId) {
      toast.warning('Please select a target Manpower Request (MPR) first.');
      return;
    }
    if (queuedFiles.length === 0) {
      toast.warning('Please select or drop one or more CV files (PDF, DOCX, PNG, JPG, WEBP, TXT).');
      return;
    }

    setUploading(true);
    setLastBatchResult(null);
    try {
      const fd = new FormData();
      fd.append('mpr_id', uploadMprId);
      queuedFiles.forEach((f) => fd.append('files', f));

      const res = await apiRequest('/candidates/bulk-upload', {
        method: 'POST',
        body: fd,
      });

      setLastBatchResult(res);
      setQueuedFiles([]);
      if (fileInputRef.current) fileInputRef.current.value = '';

      if (res.processed_count > 0 && res.failed_count === 0) {
        toast.success(
          `OCR complete: ${res.processed_count} CV(s) parsed & ranked against ${res.mpr_number}.`
        );
      } else if (res.processed_count > 0 && res.failed_count > 0) {
        toast.warning(
          `Processed ${res.processed_count} CV(s), but ${res.failed_count} file(s) failed.`
        );
      } else {
        toast.error(`All ${res.failed_count} file(s) failed to process.`);
      }

      setMprFilter(uploadMprId);
      candQ.refetch();
      if (res.items?.[0]) {
        openCandidateDetail(res.items[0]);
      }
    } catch (err) {
      toast.error(err.message || 'Bulk CV upload & OCR failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleAdvanceStage = async (e) => {
    e.preventDefault();
    if (!selectedCand) return;
    setSavingStage(true);
    try {
      const updated = await apiRequest(`/candidates/${selectedCand.id}/stage`, {
        method: 'POST',
        body: {
          to_stage: stageForm.to_stage,
          interview_date: stageForm.interview_date || null,
          interview_time: stageForm.interview_time || null,
          evaluation_score:
            stageForm.evaluation_score !== '' ? Number(stageForm.evaluation_score) : null,
          notes: stageForm.notes.trim() || null,
        },
      });
      setSelectedCand(updated);
      setStageForm((p) => ({ ...p, evaluation_score: '', notes: '' }));
      toast.success(
        `${updated.full_name} moved to ${STAGE_LABELS[updated.current_stage] || updated.current_stage}.`
      );
      candQ.refetch();
    } catch (err) {
      toast.error(err.message || 'Failed to update candidate pipeline stage.');
    } finally {
      setSavingStage(false);
    }
  };

  const handleExportCsv = async () => {
    try {
      await downloadFile('/candidates/export', {
        params: {
          mpr_id: mprFilter || undefined,
          stage: stageFilter || undefined,
        },
        filename: `candidates_ranking_${todayISO()}.csv`,
      });
      toast.success('Ranked candidates CSV exported.');
    } catch (err) {
      toast.error(err.message || 'Failed to export candidates CSV.');
    }
  };

  const mprOpts = mprs.map((m) => ({
    value: m.id,
    label: `${m.mpr_number} — ${m.position_title} (${m.status})`,
  }));
  const openMprOpts = mprs
    .filter((m) => m.status === 'OPEN' || m.status === 'PENDING_APPROVAL')
    .map((m) => ({
      value: m.id,
      label: `${m.mpr_number} — ${m.position_title} (${m.department_name})`,
    }));

  const bd = selectedCand?.match_breakdown || {};
  const scores = bd.scores || {};

  return (
    <div className="flex flex-col gap-6">
      {/* Filter & Actions Bar */}
      <Surface elevation="sm" className="p-4 flex flex-wrap items-center justify-between gap-3 relative z-20">
        <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-0">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search candidate, CAN #, email, CV file..."
            className="w-full sm:w-[230px]"
          />
          <div className="w-full sm:w-[240px]">
            <SearchableSelect
              options={mprOpts}
              value={mprFilter}
              onChange={setMprFilter}
              placeholder="All Manpower Requests"
            />
          </div>
          <div className="w-full sm:w-[180px]">
            <SelectDropdown
              options={STAGE_FILTER_OPTIONS}
              value={stageFilter}
              onChange={setStageFilter}
              placeholder="All Stages"
            />
          </div>
          <div className="w-full sm:w-[160px]">
            <SelectDropdown
              options={LANG_FILTER_OPTIONS}
              value={langFilter}
              onChange={setLangFilter}
              placeholder="All Languages"
            />
          </div>
          <div className="w-[125px]">
            <NumberInput
              min={0}
              max={100}
              value={minScoreFilter}
              onChange={(e) => setMinScoreFilter(e.target.value)}
              placeholder="Min % (e.g. 70)"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canUpload && (
            <Button
              variant="white"
              onClick={handleExportCsv}
              leftIcon={<Icon as={Download} size="sm" />}
            >
              Export CSV
            </Button>
          )}
          {canUpload && (
            <Button
              variant={showBulkPanel ? 'white' : 'primary'}
              onClick={() => setShowBulkPanel((v) => !v)}
              leftIcon={<Icon as={showBulkPanel ? X : UploadCloud} size="sm" />}
            >
              {showBulkPanel ? 'Close Bulk Upload' : 'Bulk Upload CVs (OCR)'}
            </Button>
          )}
        </div>
      </Surface>

      {/* Bulk Multi-CV OCR Upload Panel */}
      {canUpload && showBulkPanel && (
        <Surface elevation="md" className="p-5 sm:p-6 flex flex-col gap-4 relative z-20">
          <div className="flex items-start justify-between gap-2">
            <div>
              <Heading as="h2" size="lg">
                Bulk CV Upload &amp; Bilingual OCR Matching (English &amp; Bahasa Indonesia)
              </Heading>
              <Text size="sm" tone="muted">
                Upload up to 30 CVs at once (.pdf, .docx, .png, .jpg, .webp, .txt). The OCR engine extracts text,
                detects language, and calculates match % automatically.
              </Text>
            </div>
            <Button variant="ghost" size="icon" onClick={() => setShowBulkPanel(false)}>
              <Icon as={X} size="sm" />
            </Button>
          </div>

          <form onSubmit={handleBulkUpload} className="flex flex-col gap-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-end">
              <FormField label="Target Manpower Request (MPR)" required>
                <SearchableSelect
                  options={openMprOpts}
                  value={uploadMprId}
                  onChange={setUploadMprId}
                  placeholder="Select an open Manpower Request..."
                />
              </FormField>
              <div className="bg-sky-tint p-3 text-[12px] text-ink-secondary leading-[1.5]">
                <strong className="text-brand">Bilingual Match Engine:</strong> Automatically bridges English &amp;
                Indonesian terms (e.g., <em>Alat Berat ↔ Heavy Equipment</em>, <em>Perawatan ↔ Maintenance</em>,{' '}
                <em>Keselamatan Kerja / K3 ↔ HSE Safety</em>).
              </div>
            </div>

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                addFilesToQueue(e.dataTransfer.files);
              }}
              onClick={() => fileInputRef.current?.click()}
              className={`p-8 text-center cursor-pointer transition-colors ${
                dragging ? 'bg-sky-soft' : 'bg-canvas hover:bg-sky-tint'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept={ACCEPTED_CV_EXTENSIONS}
                className="hidden"
                onChange={(e) => addFilesToQueue(e.target.files)}
              />
              <div className="flex flex-col items-center gap-2">
                <div className="w-12 h-12 bg-surface shadow-xs flex items-center justify-center text-brand">
                  <Icon as={UploadCloud} size={24} />
                </div>
                <div className="font-bold text-ink text-[15px]">
                  Drop multiple CV files here, or click to browse
                </div>
                <div className="text-[12px] text-ink-muted">
                  Supports scanned or digital PDF, DOCX, PNG, JPG, WEBP, TXT &bull; Up to 30 files per batch (max 15 MB each)
                </div>
              </div>
            </div>

            {queuedFiles.length > 0 && (
              <div className="bg-canvas p-4 flex flex-col gap-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[13px] font-bold text-ink">
                    Ready for OCR Processing ({queuedFiles.length} file{queuedFiles.length > 1 ? 's' : ''})
                  </span>
                  <Button type="button" variant="ghost" size="sm" onClick={() => setQueuedFiles([])}>
                    Clear All
                  </Button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {queuedFiles.map((f, idx) => (
                    <div
                      key={`${f.name}-${f.size}-${idx}`}
                      className="bg-surface shadow-xs px-3 py-2 flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <Icon as={FileText} size={14} className="text-brand shrink-0" />
                        <div className="min-w-0">
                          <div className="text-[12px] font-bold text-ink truncate">{f.name}</div>
                          <div className="text-[11px] text-ink-muted">{formatBytes(f.size)}</div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setQueuedFiles((prev) => prev.filter((_, i) => i !== idx))}
                        className="text-ink-muted hover:text-danger cursor-pointer p-1"
                        title="Remove file"
                      >
                        <Icon as={Trash2} size={13} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2">
              <Button type="button" variant="white" onClick={() => setShowBulkPanel(false)}>
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                disabled={uploading || queuedFiles.length === 0}
                leftIcon={<Icon as={Sparkles} size="sm" />}
              >
                {uploading
                  ? `Running OCR & Scoring ${queuedFiles.length} CV(s)...`
                  : `Run OCR & Match (${queuedFiles.length} CV${queuedFiles.length === 1 ? '' : 's'})`}
              </Button>
            </div>
          </form>

          {lastBatchResult && (
            <div className="bg-sky-tint p-4 flex flex-col gap-2">
              <div className="font-bold text-brand text-[13px]">
                Latest Batch Result ({lastBatchResult.mpr_number}): {lastBatchResult.processed_count} Processed,{' '}
                {lastBatchResult.failed_count} Failed
              </div>
              {(lastBatchResult.items || []).length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {lastBatchResult.items.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => openCandidateDetail(item)}
                      className="bg-surface shadow-xs px-3 py-1.5 text-[12px] flex items-center gap-2 hover:bg-sky-soft cursor-pointer"
                    >
                      <span className="font-bold text-ink">{item.full_name}</span>
                      <Badge variant={getStatusBadgeVariant(item.detected_language)}>
                        {item.detected_language}
                      </Badge>
                      <Badge variant={getScoreVariant(item.match_score)}>{item.match_score}%</Badge>
                    </button>
                  ))}
                </div>
              )}
              {(lastBatchResult.failed || []).length > 0 && (
                <div className="text-[12px] text-danger">
                  Failed:{' '}
                  {lastBatchResult.failed.map((f) => `${f.filename} (${f.error})`).join('; ')}
                </div>
              )}
            </div>
          )}
        </Surface>
      )}

      {/* Candidate Detail, OCR Match Breakdown & Pipeline Stage Advancement */}
      {selectedCand && (
        <Surface elevation="md" className="p-5 sm:p-6 flex flex-col gap-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-bold text-brand text-[13px]">{selectedCand.application_number}</span>
                <Badge variant={getScoreVariant(selectedCand.match_score)}>
                  Match: {selectedCand.match_score}%
                </Badge>
                <Badge variant={getStatusBadgeVariant(selectedCand.current_stage)}>
                  {STAGE_LABELS[selectedCand.current_stage] || selectedCand.current_stage}
                </Badge>
                <Badge variant={getStatusBadgeVariant(selectedCand.detected_language)}>
                  <Icon as={Globe} size={11} className="mr-1 inline" />
                  {selectedCand.detected_language}
                </Badge>
              </div>
              <Heading as="h2" size="lg" className="mt-1">
                {selectedCand.full_name}
              </Heading>
              <Text size="sm" tone="muted">
                Applying for <strong>{selectedCand.position_title}</strong> ({selectedCand.mpr_number} &bull;{' '}
                {selectedCand.department_name}) &bull; {selectedCand.email || 'No email'} &bull;{' '}
                {selectedCand.phone || 'No phone'}
              </Text>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {selectedCand.cv_file_path && (
                <a
                  href={getMediaUrl(selectedCand.cv_file_path)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 bg-surface shadow-xs px-3 py-1.5 text-[12px] font-bold text-brand hover:bg-sky-tint"
                >
                  <Icon as={ExternalLink} size={13} />
                  Open Original CV
                </a>
              )}
              {canManageOffer && !['REJECTED', 'WITHDRAWN'].includes(selectedCand.current_stage) && (
                <Button
                  variant="primary"
                  size="sm"
                  leftIcon={<Icon as={FileCheck2} size={14} />}
                  onClick={() => onDraftOffer?.(selectedCand.id)}
                >
                  {selectedCand.offering_letter
                    ? `View Offer (${selectedCand.offering_letter.offer_number})`
                    : 'Create Offering Letter'}
                </Button>
              )}
              <Button variant="ghost" size="icon" onClick={() => setSelectedCand(null)}>
                <Icon as={X} size="sm" />
              </Button>
            </div>
          </div>

          {/* OCR Extracted Profile + Weighted Score Breakdown */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="bg-canvas p-4 flex flex-col gap-3">
              <div className="text-[12px] font-bold text-brand uppercase">
                OCR Match Score Breakdown ({selectedCand.match_score}%)
              </div>
              <BreakdownBar label="Required Skills" score={scores.required_skills ?? 0} max={45} />
              <BreakdownBar label="Experience Years" score={scores.experience ?? 0} max={20} />
              <BreakdownBar label="Education Level" score={scores.education ?? 0} max={10} />
              <BreakdownBar label="Certifications" score={scores.certifications ?? 0} max={10} />
              <BreakdownBar label="Preferred Skills" score={scores.preferred_skills ?? 0} max={10} />
              <BreakdownBar label="Language Match" score={scores.language ?? 0} max={5} />
              <div className="text-[11px] text-ink-muted pt-1">
                OCR Engine: <strong>{selectedCand.ocr_engine}</strong> &bull; File:{' '}
                {selectedCand.cv_original_name} ({formatBytes(selectedCand.cv_file_size)})
              </div>
            </div>

            <div className="bg-canvas p-4 flex flex-col gap-3 lg:col-span-2">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-[13px]">
                <div className="bg-surface p-2.5 shadow-xs">
                  <div className="text-[11px] text-ink-muted uppercase font-bold">Experience</div>
                  <div className="font-bold text-ink mt-0.5">
                    {selectedCand.extracted_experience_years} yrs
                    <span className="text-[11px] text-ink-muted font-normal">
                      {' '}
                      (req {bd.required_experience_years ?? 0}+)
                    </span>
                  </div>
                </div>
                <div className="bg-surface p-2.5 shadow-xs">
                  <div className="text-[11px] text-ink-muted uppercase font-bold">Education</div>
                  <div className="font-bold text-ink mt-0.5">
                    {selectedCand.extracted_education}
                    <span className="text-[11px] text-ink-muted font-normal">
                      {' '}
                      (req {bd.required_education || '-'})
                    </span>
                  </div>
                </div>
                <div className="bg-surface p-2.5 shadow-xs">
                  <div className="text-[11px] text-ink-muted uppercase font-bold">CV Language</div>
                  <div className="font-bold text-ink mt-0.5">{selectedCand.detected_language}</div>
                </div>
                <div className="bg-surface p-2.5 shadow-xs">
                  <div className="text-[11px] text-ink-muted uppercase font-bold">Location</div>
                  <div className="font-bold text-ink mt-0.5 truncate">
                    {selectedCand.current_location || '-'}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <div className="text-[12px] font-bold text-brand mb-1.5">
                    Matched Required Skills ({(bd.matched_required_skills || []).length})
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(bd.matched_required_skills || []).length > 0 ? (
                      bd.matched_required_skills.map((s) => (
                        <Badge key={s} variant="blue">
                          {s}
                        </Badge>
                      ))
                    ) : (
                      <Text size="sm" tone="muted">None matched</Text>
                    )}
                  </div>
                </div>
                <div>
                  <div className="text-[12px] font-bold text-danger mb-1.5">
                    Missing Required Skills ({(bd.missing_required_skills || []).length})
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(bd.missing_required_skills || []).length > 0 ? (
                      bd.missing_required_skills.map((s) => (
                        <Badge key={s} variant="danger">
                          {s}
                        </Badge>
                      ))
                    ) : (
                      <Badge variant="blue">All required skills matched</Badge>
                    )}
                  </div>
                </div>
              </div>

              {((bd.matched_certifications || []).length > 0 ||
                (bd.missing_certifications || []).length > 0) && (
                <div className="flex flex-wrap items-center gap-1.5 text-[12px]">
                  <span className="font-bold text-ink-secondary">Certifications:</span>
                  {(bd.matched_certifications || []).map((c) => (
                    <Badge key={`m-${c}`} variant="blue">
                      ✓ {c}
                    </Badge>
                  ))}
                  {(bd.missing_certifications || []).map((c) => (
                    <Badge key={`x-${c}`} variant="danger">
                      Missing: {c}
                    </Badge>
                  ))}
                </div>
              )}

              <div>
                <Button
                  type="button"
                  variant="white"
                  size="sm"
                  onClick={() => setShowRawOcr((v) => !v)}
                >
                  {showRawOcr ? 'Hide Extracted OCR Text' : 'Inspect Extracted OCR Text'}
                </Button>
                {showRawOcr && (
                  <pre className="mt-2 bg-surface p-3 text-[12px] text-ink-secondary whitespace-pre-wrap max-h-[200px] overflow-y-auto shadow-xs font-mono">
                    {selectedCand.ocr_text || '(No text extracted)'}
                  </pre>
                )}
              </div>
            </div>
          </div>

          {/* Advance Pipeline Stage Form + History Timeline */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {canAdvanceStage && (
              <form onSubmit={handleAdvanceStage} className="bg-canvas p-4 flex flex-col gap-3">
                <div className="text-[13px] font-bold text-brand uppercase">
                  Update Recruitment Stage &amp; Evaluation
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <FormField label="Next Pipeline Stage" required>
                    <SelectDropdown
                      options={PIPELINE_STAGES}
                      value={stageForm.to_stage}
                      onChange={(v) => setStageForm((p) => ({ ...p, to_stage: v }))}
                    />
                  </FormField>
                  <FormField label="Interview / Test Score (0–100)">
                    <NumberInput
                      min={0}
                      max={100}
                      value={stageForm.evaluation_score}
                      onChange={(e) => setStageForm((p) => ({ ...p, evaluation_score: e.target.value }))}
                      placeholder="e.g. 88"
                    />
                  </FormField>
                  <FormField label="Schedule Date">
                    <TextInput
                      type="date"
                      value={stageForm.interview_date}
                      onChange={(e) => setStageForm((p) => ({ ...p, interview_date: e.target.value }))}
                    />
                  </FormField>
                  <FormField label="Schedule Time">
                    <TextInput
                      type="time"
                      value={stageForm.interview_time}
                      onChange={(e) => setStageForm((p) => ({ ...p, interview_time: e.target.value }))}
                    />
                  </FormField>
                </div>
                <FormField label="Interviewer / HRD Notes">
                  <Textarea
                    rows={2}
                    value={stageForm.notes}
                    onChange={(e) => setStageForm((p) => ({ ...p, notes: e.target.value }))}
                    placeholder="Record interview impressions, technical test findings, MCU result, or rejection reason..."
                  />
                </FormField>
                <div className="flex justify-end">
                  <Button
                    type="submit"
                    variant="primary"
                    disabled={savingStage}
                    leftIcon={<Icon as={ArrowRight} size="sm" />}
                  >
                    {savingStage ? 'Saving...' : 'Save Stage Update'}
                  </Button>
                </div>
              </form>
            )}

            <div className="bg-canvas p-4 flex flex-col gap-3">
              <div className="text-[13px] font-bold text-brand uppercase">
                Stage History Timeline ({(selectedCand.stage_logs || []).length})
              </div>
              <div className="flex flex-col gap-2 max-h-[280px] overflow-y-auto">
                {(selectedCand.stage_logs || []).map((lg) => (
                  <div key={lg.id} className="bg-surface p-3 shadow-xs flex flex-col gap-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        {lg.from_stage && (
                          <span className="text-[11px] text-ink-muted">
                            {STAGE_LABELS[lg.from_stage] || lg.from_stage} →
                          </span>
                        )}
                        <Badge variant={getStatusBadgeVariant(lg.to_stage)}>
                          {STAGE_LABELS[lg.to_stage] || lg.to_stage}
                        </Badge>
                        {lg.evaluation_score !== null && lg.evaluation_score !== undefined && (
                          <Badge variant="blue">Score: {lg.evaluation_score}</Badge>
                        )}
                      </div>
                      <span className="text-[11px] text-ink-muted">{lg.actor_name}</span>
                    </div>
                    {(lg.interview_date || lg.interview_time) && (
                      <div className="text-[11px] text-brand font-semibold">
                        Schedule: {lg.interview_date || '-'} {lg.interview_time ? `at ${formatTime(lg.interview_time)}` : ''}
                      </div>
                    )}
                    {lg.notes && <div className="text-[12px] text-ink-secondary">{lg.notes}</div>}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </Surface>
      )}

      {/* Ranked Candidates Table */}
      <DataTable
        title={`Ranked Candidates (${candQ.total}) — Sorted by OCR Match %`}
        loading={candQ.loading || loadingDetail}
        data={candQ.items}
        columns={[
          {
            key: 'match_score',
            label: 'Match %',
            render: (v) => (
              <Badge variant={getScoreVariant(v)} className="text-[13px] font-extrabold">
                {v}%
              </Badge>
            ),
          },
          {
            key: 'full_name',
            label: 'Candidate / CV File',
            render: (_, r) => (
              <div>
                <div className="font-bold text-ink">{r.full_name}</div>
                <div className="text-[12px] text-ink-muted">
                  {r.application_number} &bull; {r.email || r.cv_original_name}
                </div>
              </div>
            ),
          },
          {
            key: 'position_title',
            label: 'MPR Position',
            render: (_, r) => (
              <div>
                <div className="font-bold text-ink text-[13px]">{r.position_title}</div>
                <div className="text-[12px] text-ink-muted">
                  {r.mpr_number} &bull; {r.department_name}
                </div>
              </div>
            ),
          },
          {
            key: 'detected_language',
            label: 'Profile (OCR)',
            render: (_, r) => (
              <div className="flex flex-col gap-1">
                <div className="flex items-center gap-1.5">
                  <Badge variant={getStatusBadgeVariant(r.detected_language)}>
                    {r.detected_language}
                  </Badge>
                  <span className="text-[12px] text-ink-secondary">
                    {r.extracted_experience_years} yrs &bull; {r.extracted_education}
                  </span>
                </div>
                <div className="text-[11px] text-ink-muted">
                  Matched {(r.match_breakdown?.matched_required_skills || []).length} req skills
                </div>
              </div>
            ),
          },
          {
            key: 'current_stage',
            label: 'Stage',
            render: (v, r) => (
              <div className="flex flex-col gap-1">
                <Badge variant={getStatusBadgeVariant(v)}>{STAGE_LABELS[v] || v}</Badge>
                {r.offering_letter && (
                  <span className="text-[11px] font-semibold text-brand">
                    Offer: {r.offering_letter.status}
                  </span>
                )}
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
                  leftIcon={<Icon as={Eye} size={13} />}
                  onClick={() => openCandidateDetail(r)}
                >
                  Inspect &amp; Stage
                </Button>
                {canManageOffer && !['REJECTED', 'WITHDRAWN'].includes(r.current_stage) && (
                  <Button
                    variant="primary"
                    size="sm"
                    leftIcon={<Icon as={r.offering_letter ? CheckCircle2 : FileCheck2} size={13} />}
                    onClick={() => onDraftOffer?.(r.id)}
                  >
                    {r.offering_letter ? 'Offer' : 'Draft Offer'}
                  </Button>
                )}
              </div>
            ),
          },
        ]}
        footer={
          <Pagination
            page={candQ.page}
            totalPages={candQ.totalPages}
            total={candQ.total}
            pageSize={candQ.pageSize}
            onPageChange={candQ.setPage}
          />
        }
      />
    </div>
  );
}
