import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { apiRequest } from '../api/client';
import {
  Badge,
  Button,
  DateInput,
  Heading,
  Icon,
  Skeleton,
  StatCardSkeleton,
  Surface,
  Text,
} from '@shared/components/atoms';
import { FormField, SearchableSelect, StatCard } from '@shared/components/molecules';
import { useToast } from '@shared/context/ToastContext';
import { usePersistedState } from '../hooks/usePersistedState';
import {
  CATEGORY_LABELS,
  HAZARD_CATEGORIES,
  RISK_LEVELS,
  getStatusBadgeVariant,
} from '../utils/format';

export function DashboardPage({ onNavigate, onOpenReport }) {
  const toast = useToast();
  const [filters, setFilters] = usePersistedState('dashboard_filters', {
    site_id: '',
    area_id: '',
    category: '',
    risk_level: '',
    start_date: '',
    end_date: '',
  });
  const [sites, setSites] = useState([]);
  const [areas, setAreas] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      apiRequest('/masters/sites', { params: { page_size: 100 } }),
      apiRequest('/masters/areas', { params: { page_size: 100 } }),
    ])
      .then(([s, a]) => {
        setSites((s.items || []).map((i) => ({ value: i.id, label: i.name, description: i.code })));
        setAreas(
          (a.items || []).map((i) => ({
            value: i.id,
            label: `${i.code} — ${i.name}`,
            description: i.pic_name ? `PIC: ${i.pic_name}` : 'No PIC assigned',
          }))
        );
      })
      .catch((err) => toast.error(err.message || 'Failed to load dashboard filters.'));
  }, [toast]);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiRequest('/analytics/overview', { params: filters });
      setAnalytics(data);
    } catch (err) {
      setAnalytics(null);
      toast.error(err.message || 'Failed to load HSE analytics.');
    } finally {
      setLoading(false);
    }
  }, [filters, toast]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const kpis = analytics?.kpis || {};
  const highAlerts = analytics?.high_risk_alerts || [];
  const byArea = analytics?.by_area || [];
  const byCategory = analytics?.by_category || [];
  const byRisk = analytics?.by_risk || [];
  const dailyTrend = analytics?.daily_trend || [];

  const maxCat = Math.max(...byCategory.map((c) => c.count), 1);
  const maxDaily = Math.max(...dailyTrend.map((d) => Math.max(d.reported, d.closed)), 1);

  return (
    <div className="flex flex-col gap-6">
      {/* Filter Bar */}
      <Surface
        elevation="sm"
        className="p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4 items-end relative z-20"
      >
        <FormField label="Site">
          <SearchableSelect
            options={sites}
            value={filters.site_id}
            onChange={(val) => setFilters((p) => ({ ...p, site_id: val }))}
            placeholder="All Sites"
          />
        </FormField>

        <FormField label="Area / Zone">
          <SearchableSelect
            options={areas}
            value={filters.area_id}
            onChange={(val) => setFilters((p) => ({ ...p, area_id: val }))}
            placeholder="All Areas"
          />
        </FormField>

        <FormField label="Hazard Category">
          <SearchableSelect
            options={HAZARD_CATEGORIES}
            value={filters.category}
            onChange={(val) => setFilters((p) => ({ ...p, category: val }))}
            placeholder="All Categories"
          />
        </FormField>

        <FormField label="Risk Level">
          <SearchableSelect
            options={RISK_LEVELS}
            value={filters.risk_level}
            onChange={(val) => setFilters((p) => ({ ...p, risk_level: val }))}
            placeholder="All Risks"
          />
        </FormField>

        <FormField label="From Date">
          <DateInput
            value={filters.start_date}
            onChange={(e) => setFilters((p) => ({ ...p, start_date: e.target.value }))}
          />
        </FormField>

        <div className="flex items-center gap-2">
          <Button
            variant="white"
            fullWidth
            onClick={() =>
              setFilters({
                site_id: '',
                area_id: '',
                category: '',
                risk_level: '',
                start_date: '',
                end_date: '',
              })
            }
          >
            Reset
          </Button>
          <Button variant="primary" size="icon" onClick={loadAnalytics} aria-label="Refresh analytics">
            <Icon as={RefreshCw} size="sm" />
          </Button>
        </div>
      </Surface>

      {/* 4 Symmetrical KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        {loading ? (
          <>
            <StatCardSkeleton />
            <StatCardSkeleton />
            <StatCardSkeleton />
            <StatCardSkeleton />
          </>
        ) : (
          <>
            <StatCard
              label="Total Hazard Reports"
              value={String(kpis.total_reports || 0)}
              delta={`${kpis.high_critical_open || 0} High/Critical open`}
              deltaVariant={(kpis.high_critical_open || 0) > 0 ? 'danger' : 'blue'}
              icon={ShieldAlert}
              iconTone="text-brand"
            />
            <StatCard
              label="Open & In Progress"
              value={String((kpis.open_count || 0) + (kpis.in_progress_count || 0))}
              delta={`${kpis.open_count || 0} Open • ${kpis.in_progress_count || 0} In Progress`}
              deltaVariant={(kpis.open_count || 0) > 0 ? 'danger' : 'sky'}
              icon={Clock}
              iconTone="text-sky"
            />
            <StatCard
              label="Pending Verification"
              value={String(kpis.resolved_count || 0)}
              delta="Resolved by Area PIC"
              deltaVariant="sky"
              icon={CheckCircle2}
              iconTone="text-brand"
            />
            <StatCard
              label="Closure Rate"
              value={`${kpis.closure_rate || 0}%`}
              delta={`${kpis.closed_count || 0} Closed • ${kpis.rejected_count || 0} Rejected`}
              deltaVariant="blue"
              icon={ShieldCheck}
              iconTone="text-sky"
            />
          </>
        )}
      </div>

      {/* High / Critical Risk Open Alerts */}
      {!loading && highAlerts.length > 0 && (
        <Surface elevation="sm" className="p-4 sm:p-5 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Icon as={AlertTriangle} size="sm" className="text-danger" />
              <Heading as="h2" size="lg">
                High &amp; Critical Open Hazards ({highAlerts.length})
              </Heading>
            </div>
            <Button variant="white" size="sm" onClick={() => onNavigate?.('hazards')}>
              Open Hazard List
            </Button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {highAlerts.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onOpenReport?.(item.report_number)}
                className="bg-danger-soft px-3.5 py-3 text-left flex items-start justify-between gap-2 hover:opacity-90 cursor-pointer"
              >
                <div className="min-w-0">
                  <Text as="div" size="md" weight="bold" tone="danger" className="truncate">
                    {item.report_number} — {item.title}
                  </Text>
                  <Text as="div" size="sm" tone="secondary" className="truncate mt-0.5">
                    {item.area_name} &bull; PIC: {item.area_pic_name}
                  </Text>
                  <Text as="div" size="sm" tone="muted">
                    {item.report_date} {item.report_time}
                  </Text>
                </div>
                <div className="flex flex-col items-end gap-1 shrink-0">
                  <Badge variant="danger">{item.risk_level}</Badge>
                  <Badge variant={getStatusBadgeVariant(item.status)}>{item.status}</Badge>
                </div>
              </button>
            ))}
          </div>
        </Surface>
      )}

      {/* Operational Areas Summary Grid */}
      <Surface elevation="sm" className="p-4 sm:p-6 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <Heading as="h2" size="lg">
              Hazard Summary by Operational Area
            </Heading>
            <Text size="sm" tone="muted">
              Track open hazards and closure progress per Area PIC
            </Text>
          </div>
          <Button variant="white" size="sm" onClick={() => onNavigate?.('hazards')}>
            View All Reports
          </Button>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
            <Skeleton className="h-28 w-full" />
            <Skeleton className="h-28 w-full" />
            <Skeleton className="h-28 w-full" />
            <Skeleton className="h-28 w-full" />
          </div>
        ) : byArea.length === 0 ? (
          <div className="bg-canvas p-6 text-center text-[14px] text-ink-muted">
            No hazard reports recorded yet for this filter.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
            {byArea.map((ar) => {
              const closedPct = Math.round((ar.closed / Math.max(ar.total, 1)) * 100);
              return (
                <div key={ar.area_id} className="bg-canvas p-4 flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <Text as="span" size="md" weight="bold" tone="primary" className="truncate">
                      {ar.area_name}
                    </Text>
                    <Badge variant={ar.high_critical > 0 ? 'danger' : 'blue'}>
                      {ar.total} total
                    </Badge>
                  </div>
                  <Text as="div" size="sm" tone="muted" className="truncate">
                    PIC: {ar.pic_name} &bull; {ar.site_name}
                  </Text>
                  <div className="flex flex-wrap gap-2 text-[12px] mt-1">
                    <span className="font-bold text-danger">Open: {ar.open}</span>
                    <span className="font-bold text-sky-hover">Progress: {ar.in_progress}</span>
                    <span className="font-bold text-brand">Closed: {ar.closed}</span>
                  </div>
                  <div className="w-full h-2 bg-muted-bg mt-1">
                    <div className="h-full bg-brand" style={{ width: `${closedPct}%` }} />
                  </div>
                  <div className="text-[12px] text-ink-muted">{closedPct}% closed</div>
                </div>
              );
            })}
          </div>
        )}
      </Surface>

      {/* Bottom Row: Category Breakdown, Risk Distribution, Daily Trend */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Surface elevation="sm" className="p-4 sm:p-6 flex flex-col gap-4">
          <div>
            <Heading as="h2" size="lg">
              Hazards by Category
            </Heading>
            <Text size="sm" tone="muted">
              Most common unsafe condition types reported
            </Text>
          </div>
          {loading ? (
            <Skeleton className="h-44 w-full" />
          ) : byCategory.length === 0 ? (
            <div className="bg-canvas p-6 text-center text-[14px] text-ink-muted">No data yet.</div>
          ) : (
            <div className="flex flex-col gap-3">
              {byCategory.map((c) => {
                const pct = Math.max(6, Math.round((c.count / maxCat) * 100));
                return (
                  <div key={c.category} className="flex flex-col gap-1">
                    <div className="flex items-center justify-between text-[12px]">
                      <span className="font-bold text-ink truncate">
                        {CATEGORY_LABELS[c.category] || c.category}
                      </span>
                      <span className="font-bold text-brand shrink-0">{c.count}</span>
                    </div>
                    <div className="w-full h-2.5 bg-canvas">
                      <div className="h-full bg-sky" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Surface>

        <Surface elevation="sm" className="p-4 sm:p-6 flex flex-col gap-4">
          <div>
            <Heading as="h2" size="lg">
              Risk Level Breakdown
            </Heading>
            <Text size="sm" tone="muted">
              Severity distribution across reported hazards
            </Text>
          </div>
          {loading ? (
            <Skeleton className="h-44 w-full" />
          ) : (
            <div className="flex flex-col gap-2.5">
              {byRisk.map((r) => (
                <div
                  key={r.risk_level}
                  className="bg-canvas px-3.5 py-2.5 flex items-center justify-between gap-2"
                >
                  <Badge variant={getStatusBadgeVariant(r.risk_level)}>{r.risk_level}</Badge>
                  <Text as="span" size="lg" weight="bold" tone="primary">
                    {r.count}
                  </Text>
                </div>
              ))}
            </div>
          )}
        </Surface>

        <Surface elevation="sm" className="p-4 sm:p-6 flex flex-col gap-4">
          <div>
            <Heading as="h2" size="lg">
              Daily Reporting Trend
            </Heading>
            <Text size="sm" tone="muted">
              Reported vs Closed hazards per day
            </Text>
          </div>
          {loading ? (
            <Skeleton className="h-44 w-full" />
          ) : dailyTrend.length === 0 ? (
            <div className="bg-canvas p-6 text-center text-[14px] text-ink-muted">No recent activity.</div>
          ) : (
            <div className="flex flex-col gap-2.5">
              {dailyTrend.map((d) => (
                <div key={d.date} className="bg-canvas p-2.5 flex flex-col gap-1">
                  <div className="flex items-center justify-between text-[12px]">
                    <span className="font-bold text-ink">{d.date}</span>
                    <div className="flex gap-3">
                      <span className="font-bold text-sky-hover">New: {d.reported}</span>
                      <span className="font-bold text-brand">Closed: {d.closed}</span>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <div className="h-2 bg-surface">
                      <div
                        className="h-full bg-sky"
                        style={{ width: `${Math.round((d.reported / maxDaily) * 100)}%` }}
                      />
                    </div>
                    <div className="h-2 bg-surface">
                      <div
                        className="h-full bg-brand"
                        style={{ width: `${Math.round((d.closed / maxDaily) * 100)}%` }}
                      />
                    </div>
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
