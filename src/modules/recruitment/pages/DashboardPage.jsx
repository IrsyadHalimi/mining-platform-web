import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Award,
  Briefcase,
  FileCheck2,
  Globe,
  RefreshCw,
  Sparkles,
  Users,
} from 'lucide-react';
import { apiRequest } from '../api/client';
import { Badge, Button, Heading, Icon, Skeleton, Surface, Text } from '@shared/components/atoms';
import { StatCard } from '@shared/components/molecules';
import { useToast } from '@shared/context/ToastContext';
import { getScoreVariant, getStatusBadgeVariant, STAGE_LABELS } from '../utils/format';

export function DashboardPage({ onNavigate, onOpenMprCandidates }) {
  const toast = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    apiRequest('/analytics/overview')
      .then((res) => setData(res))
      .catch((err) => toast.error(err.message || 'Failed to load recruitment analytics.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (loading && !data) {
    return (
      <div className="flex flex-col gap-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
          {[1, 2, 3, 4].map((i) => (
            <Surface key={i} elevation="sm" className="p-5 flex flex-col gap-3">
              <Skeleton className="h-3.5 w-28" />
              <Skeleton className="h-8 w-20" />
              <Skeleton className="h-3 w-40" />
            </Surface>
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Surface elevation="sm" className="p-5 h-[280px]" />
          <Surface elevation="sm" className="p-5 h-[280px]" />
        </div>
      </div>
    );
  }

  const kpis = data?.kpis || {};
  const stageFunnel = data?.stage_funnel || [];
  const langBreakdown = data?.language_breakdown || [];
  const topCandidates = data?.top_candidates || [];
  const mprProgress = data?.mpr_progress || [];
  const maxFunnel = Math.max(1, ...stageFunnel.map((s) => s.count || 0));

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <Button
            variant="primary"
            onClick={() => onNavigate?.('candidates')}
            leftIcon={<Icon as={Sparkles} size="sm" />}
          >
            Bulk CV OCR Screening
          </Button>
          <Button
            variant="white"
            onClick={() => onNavigate?.('mpr')}
            leftIcon={<Icon as={Briefcase} size="sm" />}
          >
            Manpower Requests
          </Button>
          <Button
            variant="white"
            onClick={() => onNavigate?.('offers')}
            leftIcon={<Icon as={FileCheck2} size="sm" />}
          >
            Offering Letters
          </Button>
        </div>
        <Button variant="white" onClick={load} leftIcon={<Icon as={RefreshCw} size="sm" />}>
          Refresh
        </Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        <StatCard
          label="Open Manpower Requests"
          value={String(kpis.open_mprs ?? 0)}
          subtext={`${kpis.pending_mprs ?? 0} pending approval • ${kpis.total_headcount ?? 0} total headcount`}
          icon={Briefcase}
        />
        <StatCard
          label="Total Candidates (OCR)"
          value={String(kpis.total_candidates ?? 0)}
          subtext={`${kpis.strong_matches ?? 0} strong matches (≥ 75%)`}
          icon={Users}
        />
        <StatCard
          label="Average CV Match Score"
          value={`${kpis.avg_match_score ?? 0}%`}
          subtext="Bilingual EN / ID weighted OCR scoring"
          icon={Award}
        />
        <StatCard
          label="Offers & Hired"
          value={`${kpis.hired_count ?? 0} Hired`}
          subtext={`${kpis.offering_count ?? 0} currently in Offering Letter stage`}
          icon={FileCheck2}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Surface elevation="sm" className="p-5 lg:col-span-2 flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <div>
              <Heading as="h2" size="lg">
                Recruitment Pipeline Funnel
              </Heading>
              <Text size="sm" tone="muted">
                Active candidates distributed across end-to-end hiring stages
              </Text>
            </div>
            <Button variant="ghost" size="sm" onClick={() => onNavigate?.('candidates')}>
              View Pipeline <Icon as={ArrowRight} size={14} />
            </Button>
          </div>

          <div className="flex flex-col gap-3">
            {stageFunnel.map((item) => {
              const pct = Math.round(((item.count || 0) / maxFunnel) * 100);
              return (
                <div key={item.stage} className="flex flex-col gap-1">
                  <div className="flex items-center justify-between text-[13px]">
                    <span className="font-semibold text-ink">
                      {STAGE_LABELS[item.stage] || item.stage}
                    </span>
                    <span className="font-bold text-brand">{item.count}</span>
                  </div>
                  <div className="w-full h-2.5 bg-canvas overflow-hidden">
                    <div
                      className="h-full bg-brand transition-all duration-300"
                      style={{ width: `${Math.max(item.count > 0 ? 6 : 0, pct)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </Surface>

        <Surface elevation="sm" className="p-5 flex flex-col gap-4">
          <div className="flex items-center gap-2">
            <Icon as={Globe} size="md" className="text-sky" />
            <div>
              <Heading as="h2" size="lg">
                CV Languages Detected
              </Heading>
              <Text size="sm" tone="muted">
                Automatic English &amp; Indonesian OCR parsing
              </Text>
            </div>
          </div>

          {langBreakdown.length === 0 ? (
            <div className="bg-canvas p-4 text-[13px] text-ink-muted">
              No CVs processed yet. Upload CVs in English or Indonesian to see distribution.
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {langBreakdown.map((row) => {
                const total = Math.max(1, kpis.total_candidates || 1);
                const pct = Math.round((row.count / total) * 100);
                const label =
                  row.language === 'BILINGUAL'
                    ? 'Bilingual (EN + ID)'
                    : row.language === 'ID'
                    ? 'Indonesian (Bahasa)'
                    : 'English';
                return (
                  <div key={row.language} className="bg-canvas p-3.5 flex flex-col gap-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[13px] font-bold text-ink">{label}</span>
                      <Badge variant={getStatusBadgeVariant(row.language)}>
                        {row.count} ({pct}%)
                      </Badge>
                    </div>
                    <div className="w-full h-1.5 bg-surface">
                      <div className="h-full bg-sky" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="bg-sky-tint p-3.5 mt-auto text-[12px] text-ink-secondary leading-[1.6]">
            <div className="font-bold text-brand">Bilingual OCR Engine Active</div>
            Reads scanned PDFs, images (PNG/JPG/WEBP), DOCX, and digital PDFs in both English &amp; Bahasa
            Indonesia with cross-language skill synonym matching.
          </div>
        </Surface>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Surface elevation="sm" className="p-5 flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <div>
              <Heading as="h2" size="lg">
                Top Matched Candidates
              </Heading>
              <Text size="sm" tone="muted">
                Highest-scoring active candidates ranked by OCR match %
              </Text>
            </div>
            <Button variant="ghost" size="sm" onClick={() => onNavigate?.('candidates')}>
              All Candidates <Icon as={ArrowRight} size={14} />
            </Button>
          </div>

          {topCandidates.length === 0 ? (
            <div className="bg-canvas p-4 text-[13px] text-ink-muted">No active candidates yet.</div>
          ) : (
            <div className="flex flex-col gap-2.5">
              {topCandidates.map((c) => (
                <div
                  key={c.id}
                  className="bg-canvas p-3.5 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-ink text-[14px]">{c.full_name}</span>
                      <Badge variant={getStatusBadgeVariant(c.detected_language)}>
                        {c.detected_language}
                      </Badge>
                    </div>
                    <div className="text-[12px] text-ink-muted mt-0.5">
                      {c.position_title} ({c.mpr_number}) &bull; {c.experience_years} yrs &bull; {c.education}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={getStatusBadgeVariant(c.current_stage)}>
                      {STAGE_LABELS[c.current_stage] || c.current_stage}
                    </Badge>
                    <Badge variant={getScoreVariant(c.match_score)}>{c.match_score}%</Badge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Surface>

        <Surface elevation="sm" className="p-5 flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <div>
              <Heading as="h2" size="lg">
                Manpower Fulfillment Progress
              </Heading>
              <Text size="sm" tone="muted">
                Applicants, average match score, and hired count per MPR
              </Text>
            </div>
            <Button variant="ghost" size="sm" onClick={() => onNavigate?.('mpr')}>
              All MPRs <Icon as={ArrowRight} size={14} />
            </Button>
          </div>

          {mprProgress.length === 0 ? (
            <div className="bg-canvas p-4 text-[13px] text-ink-muted">No manpower requests yet.</div>
          ) : (
            <div className="flex flex-col gap-2.5">
              {mprProgress.map((m) => (
                <div
                  key={m.id}
                  className="bg-canvas p-3.5 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-brand text-[13px]">{m.mpr_number}</span>
                      <span className="font-bold text-ink text-[14px] truncate">{m.position_title}</span>
                    </div>
                    <div className="text-[12px] text-ink-muted mt-0.5">
                      {m.department_name} &bull; {m.site_name} &bull; {m.applicants} CVs (Avg {m.avg_match}%)
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={getStatusBadgeVariant(m.status)}>{m.status}</Badge>
                    <Badge variant="sky">
                      {m.hired}/{m.headcount} Hired
                    </Badge>
                    <Button
                      variant="white"
                      size="sm"
                      onClick={() => onOpenMprCandidates?.(m.id)}
                    >
                      CVs
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Surface>
      </div>
    </div>
  );
}
