import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  CalendarRange,
  Database,
  Download,
  FileSpreadsheet,
  Layers,
  RefreshCw,
  Truck,
  Users,
  X,
} from 'lucide-react';
import { apiRequest, downloadCsv } from '../api/client';
import {
  Badge,
  Button,
  DateInput,
  Heading,
  Icon,
  Skeleton,
  Surface,
  Text,
} from '@shared/components/atoms';
import { FormField, ModalOverlay, SearchableSelect } from '@shared/components/molecules';
import { useToast } from '@shared/context/ToastContext';
import { usePersistedState } from '../hooks/usePersistedState';
import {
  SHIFT_OPTIONS,
  TRANSACTION_TYPE_SHORT,
  daysAgoISO,
  formatDateTime,
  formatMeter,
  formatQty,
  getStatusBadgeVariant,
  getTransactionSubject,
  todayISO,
} from '../utils/format';

const REPORT_TABS = [
  { id: 'multi_station_fuel_balance', label: '1. Fuel Summary', icon: FileSpreadsheet },
  { id: 'unit_consumption', label: '2. Consumption / Unit', icon: Truck },
  { id: 'station_distribution', label: '3. Station Distribution', icon: Layers },
  { id: 'vendor_inward_gr', label: '4. Vendor Receipts', icon: Database },
  { id: 'audit_anomaly', label: '5. Anomaly Audit', icon: AlertTriangle },
  { id: 'fuelman_shift', label: '6. Operator Shift', icon: Users },
  { id: 'daily_reconciliation', label: '7. Reconciliation', icon: CalendarRange },
  { id: 'unit_model_consumption', label: '8. Equipment Model', icon: BarChart3 },
];

export function ReportsPage() {
  const toast = useToast();
  const [activeReport, setActiveReport] = usePersistedState('fuel_active_report', 'multi_station_fuel_balance');
  const [filters, setFilters] = usePersistedState('fuel_report_filters', {
    start_date: daysAgoISO(6),
    end_date: todayISO(),
    shift: '',
    storage_id: '',
  });
  const [storages, setStorages] = useState([]);
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);

  // Drill-down detail modal for Multi-Station Daily Balance
  const [drilldown, setDrilldown] = useState(null);
  const [drillLoading, setDrillLoading] = useState(false);

  useEffect(() => {
    apiRequest('/masters/storages', { params: { page_size: 100, active_only: true } })
      .then((res) =>
        setStorages((res.items || []).map((s) => ({ value: s.id, label: `${s.storage_code} — ${s.name}` })))
      )
      .catch(() => {});
  }, []);

  const loadReport = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest(`/reports/${activeReport}`, { params: filters });
      setReport(res);
    } catch (err) {
      setReport(null);
      toast.error(err.message || 'Failed to load fuel report.');
    } finally {
      setLoading(false);
    }
  }, [activeReport, filters, toast]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  const openDrilldown = async (targetDate, storageId, storageCode, transactionType = 'ALL', label = 'ALL') => {
    setDrillLoading(true);
    setDrilldown({ date: targetDate, storageCode, label, items: [] });
    try {
      const res = await apiRequest('/reports/balance/detail', {
        params: { target_date: targetDate, storage_id: storageId, transaction_type: transactionType },
      });
      setDrilldown({ date: targetDate, storageCode, label, items: res.items || [] });
    } catch (err) {
      toast.error(err.message || 'Failed to load cell drill-down.');
      setDrilldown(null);
    } finally {
      setDrillLoading(false);
    }
  };

  const rows = report?.rows || [];
  const stationsMeta = report?.stations_meta || [];

  return (
    <div className="flex flex-col gap-5">
      {/* Shared Filter Bar */}
      <Surface
        elevation="sm"
        className="p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 items-end relative z-20"
      >
        <FormField label="From Date">
          <DateInput
            value={filters.start_date}
            onChange={(e) => setFilters((p) => ({ ...p, start_date: e.target.value }))}
          />
        </FormField>
        <FormField label="To Date">
          <DateInput
            value={filters.end_date}
            onChange={(e) => setFilters((p) => ({ ...p, end_date: e.target.value }))}
          />
        </FormField>
        <FormField label="Operational Shift">
          <SearchableSelect
            options={SHIFT_OPTIONS}
            value={filters.shift}
            onChange={(val) => setFilters((p) => ({ ...p, shift: val }))}
            placeholder="All Shifts"
          />
        </FormField>
        <FormField label="Storage Tank">
          <SearchableSelect
            options={storages}
            value={filters.storage_id}
            onChange={(val) => setFilters((p) => ({ ...p, storage_id: val }))}
            placeholder="All Storages"
          />
        </FormField>
        <div className="flex items-center gap-2">
          <Button
            variant="primary"
            fullWidth
            onClick={() =>
              downloadCsv(`/reports/${activeReport}/export/csv`, {
                params: filters,
                filename: `fimcs_${activeReport}_${filters.start_date}_${filters.end_date}.csv`,
              }).catch((err) => toast.error(err.message))
            }
          >
            <Icon as={Download} size="sm" /> Export CSV
          </Button>
          <Button variant="white" size="icon" onClick={loadReport} aria-label="Reload Report">
            <Icon as={RefreshCw} size="sm" />
          </Button>
        </div>
      </Surface>

      {/* FIMCS Horizontal Report Tabs */}
      <div className="flex flex-wrap gap-2">
        {REPORT_TABS.map((t) => {
          const isActive = activeReport === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveReport(t.id)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 text-[12px] font-bold cursor-pointer ${
                isActive
                  ? 'bg-brand text-surface shadow-xs'
                  : 'bg-surface text-ink-secondary shadow-xs hover:bg-sky-tint hover:text-brand'
              }`}
            >
              <Icon as={t.icon} size={14} />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* Report Content Surface */}
      <Surface elevation="sm" className="p-5 flex flex-col gap-4 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <Heading as="h2" size="lg">{report?.title || 'FIMCS Fuel Report'}</Heading>
            <Text size="sm" tone="muted">
              Period {filters.start_date} to {filters.end_date} &bull; {rows.length} row(s)
              {activeReport === 'multi_station_fuel_balance' &&
                ' • Click any Receipt/Issue/Transfer cell to inspect underlying transactions'}
            </Text>
          </div>
          {report?.summary && (
            <div className="flex flex-wrap gap-2">
              {Object.entries(report.summary).map(([k, v]) => (
                <Badge key={k} variant="sky">
                  {k.replace(/_/g, ' ')}: {typeof v === 'number' ? formatQty(v) : v}
                </Badge>
              ))}
            </div>
          )}
        </div>

        {loading ? (
          <div className="flex flex-col gap-3">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : rows.length === 0 ? (
          <div className="p-8 text-center bg-canvas text-ink-muted text-[14px]">
            No data available for the selected date range and filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            {/* 1. MULTI-STATION FUEL BALANCE MATRIX */}
            {activeReport === 'multi_station_fuel_balance' && (
              <table className="w-full text-left border-collapse text-[12px]">
                <thead>
                  <tr className="bg-canvas text-ink-muted uppercase text-[11px]">
                    <th className="p-2.5 sticky left-0 bg-canvas">Date</th>
                    {stationsMeta.map((st) => (
                      <th key={st.id} colSpan={4} className="p-2.5 text-center border-l-2 border-surface">
                        <div className="font-extrabold text-brand">{st.storage_code}</div>
                        <div className="text-[10px] font-normal">Rec / Iss / TFO / Close (L)</div>
                      </th>
                    ))}
                    <th className="p-2.5 text-right border-l-2 border-surface text-brand">Site Closing SOH</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-canvas">
                  {rows.map((r) => (
                    <tr key={r.date} className="hover:bg-sky-tint/40">
                      <td className="p-2.5 font-mono font-bold sticky left-0 bg-surface">{r.date}</td>
                      {stationsMeta.map((st) => {
                        const cell = r.stations?.[st.storage_code] || {};
                        return (
                          <td key={st.id} colSpan={4} className="p-2 border-l-2 border-canvas">
                            <div className="grid grid-cols-4 gap-1 font-mono tabular-nums text-right">
                              <button
                                type="button"
                                onClick={() =>
                                  openDrilldown(r.date, st.id, st.storage_code, 'RECEIPT_ALL', 'RECEIPT / TFI')
                                }
                                className="text-brand hover:underline cursor-pointer"
                                title="View Receipts & Transfers In"
                              >
                                {cell.receipt ? `+${formatQty(cell.receipt)}` : '0'}
                              </button>
                              <button
                                type="button"
                                onClick={() => openDrilldown(r.date, st.id, st.storage_code, 'ISSUE', 'ISSUE')}
                                className="text-sky-hover hover:underline cursor-pointer"
                                title="View Equipment Issues"
                              >
                                {cell.issue ? `-${formatQty(cell.issue)}` : '0'}
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  openDrilldown(r.date, st.id, st.storage_code, 'TRANSFER_OUT', 'TRANSFER OUT')
                                }
                                className="text-ink-muted hover:underline cursor-pointer"
                                title="View Transfer Out"
                              >
                                {cell.transfer ? formatQty(cell.transfer) : '0'}
                              </button>
                              <span className="font-bold text-ink">{formatQty(cell.closing)}</span>
                            </div>
                          </td>
                        );
                      })}
                      <td className="p-2.5 text-right font-mono font-extrabold text-brand tabular-nums border-l-2 border-canvas">
                        {formatQty(r.total_stock, 'L')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {/* 2. CONSUMPTION PER UNIT */}
            {activeReport === 'unit_consumption' && (
              <table className="w-full text-left border-collapse text-[13px]">
                <thead>
                  <tr className="bg-canvas text-ink-muted text-[11px] uppercase">
                    <th className="p-3">SAP Code</th>
                    <th className="p-3">Model / Type</th>
                    <th className="p-3">Category</th>
                    <th className="p-3 text-right">Refuels</th>
                    <th className="p-3 text-right">Total Liters</th>
                    <th className="p-3 text-right">HM Delta</th>
                    <th className="p-3 text-right">Actual L/HM</th>
                    <th className="p-3 text-right">Budget L/HM</th>
                    <th className="p-3">Variance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-canvas">
                  {rows.map((r) => (
                    <tr key={r.equipment_unit_id || r.sap_code} className="hover:bg-sky-tint/40">
                      <td className="p-3 font-bold text-ink">{r.sap_code}</td>
                      <td className="p-3">
                        <div>{r.model_name}</div>
                        <div className="text-[11px] text-ink-muted">{r.equipment_type}</div>
                      </td>
                      <td className="p-3">
                        <Badge variant={getStatusBadgeVariant(r.fleet_category)}>{r.fleet_category}</Badge>
                      </td>
                      <td className="p-3 text-right font-mono tabular-nums">{r.refuel_count}</td>
                      <td className="p-3 text-right font-mono font-bold tabular-nums text-brand">
                        {formatQty(r.total_liters, 'L')}
                      </td>
                      <td className="p-3 text-right font-mono tabular-nums">{r.hour_meter_delta} h</td>
                      <td className="p-3 text-right font-mono font-bold tabular-nums">
                        {r.fuel_rate_l_per_hm ?? '—'}
                      </td>
                      <td className="p-3 text-right font-mono tabular-nums text-ink-muted">{r.budget_fuel_rate}</td>
                      <td className="p-3">
                        {r.variance_percentage !== null && r.variance_percentage !== undefined ? (
                          <Badge variant={r.variance_percentage > 20 ? 'danger' : r.variance_percentage < -10 ? 'blue' : 'sky'}>
                            {r.variance_percentage > 0 ? '+' : ''}
                            {r.variance_percentage}%
                          </Badge>
                        ) : (
                          '—'
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {/* 3. STATION DISTRIBUTION */}
            {activeReport === 'station_distribution' && (
              <table className="w-full text-left border-collapse text-[13px]">
                <thead>
                  <tr className="bg-canvas text-ink-muted text-[11px] uppercase">
                    <th className="p-3">Storage Station</th>
                    <th className="p-3">Type</th>
                    <th className="p-3 text-right">Receipt (L)</th>
                    <th className="p-3 text-right">Dispensed Issue (L)</th>
                    <th className="p-3 text-right">Transfer Out (L)</th>
                    <th className="p-3 text-right">Net Flow (L)</th>
                    <th className="p-3">Dispensing Share</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-canvas">
                  {rows.map((r) => (
                    <tr key={r.storage_id || r.storage_code} className="hover:bg-sky-tint/40">
                      <td className="p-3">
                        <div className="font-bold text-ink">{r.storage_code}</div>
                        <div className="text-[11px] text-ink-muted">{r.name}</div>
                      </td>
                      <td className="p-3"><Badge variant="sky">{r.storage_type}</Badge></td>
                      <td className="p-3 text-right font-mono tabular-nums text-brand">+{formatQty(r.receipt_liters)}</td>
                      <td className="p-3 text-right font-mono font-bold tabular-nums">{formatQty(r.issue_liters)}</td>
                      <td className="p-3 text-right font-mono tabular-nums text-ink-secondary">{formatQty(r.transfer_out_liters)}</td>
                      <td className="p-3 text-right font-mono tabular-nums">{formatQty(r.net_flow_liters)}</td>
                      <td className="p-3 min-w-[160px]">
                        <div className="flex items-center gap-2">
                          <div className="flex-1 h-2.5 bg-canvas">
                            <div
                              className="h-2.5 bg-sky"
                              style={{ width: `${Math.min(100, r.issue_share_percentage || 0)}%` }}
                            />
                          </div>
                          <span className="font-mono font-bold text-[12px] w-12 text-right">
                            {r.issue_share_percentage}%
                          </span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {/* 4. VENDOR RECEIPTS */}
            {activeReport === 'vendor_inward_gr' && (
              <table className="w-full text-left border-collapse text-[13px]">
                <thead>
                  <tr className="bg-canvas text-ink-muted text-[11px] uppercase">
                    <th className="p-3">Code</th>
                    <th className="p-3">Timestamp / Shift</th>
                    <th className="p-3">PO / Delivery Order</th>
                    <th className="p-3">Vendor</th>
                    <th className="p-3">Target Hub</th>
                    <th className="p-3 text-right">BOL Qty (L)</th>
                    <th className="p-3 text-right">Received (L)</th>
                    <th className="p-3 text-right">Variance (L)</th>
                    <th className="p-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-canvas">
                  {rows.map((r) => (
                    <tr key={r.id} className="hover:bg-sky-tint/40">
                      <td className="p-3 font-mono font-bold text-[12px]">{r.transaction_code}</td>
                      <td className="p-3">{formatDateTime(r.transaction_at)} ({r.shift})</td>
                      <td className="p-3 font-mono">
                        <div className="font-bold">{r.purchase_order_number}</div>
                        <div className="text-[11px] text-ink-muted">{r.delivery_order_number} &bull; {r.transport_mode}</div>
                      </td>
                      <td className="p-3 font-semibold text-ink">{r.vendor_name}</td>
                      <td className="p-3"><Badge variant="blue">{r.storage_code}</Badge></td>
                      <td className="p-3 text-right font-mono">{r.bill_of_lading_liters !== null ? formatQty(r.bill_of_lading_liters) : '—'}</td>
                      <td className="p-3 text-right font-mono font-extrabold text-brand">{formatQty(r.quantity_liters, 'L')}</td>
                      <td className="p-3 text-right font-mono">
                        {r.delivery_variance_liters !== null && r.delivery_variance_liters !== undefined ? (
                          <Badge variant={Math.abs(r.delivery_variance_liters) > 200 ? 'danger' : 'sky'}>
                            {r.delivery_variance_liters > 0 ? '+' : ''}
                            {formatQty(r.delivery_variance_liters)}
                          </Badge>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="p-3"><Badge variant={getStatusBadgeVariant(r.validation_status)}>{r.validation_status}</Badge></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {/* 5. ANOMALY AUDIT */}
            {activeReport === 'audit_anomaly' && (
              <table className="w-full text-left border-collapse text-[13px]">
                <thead>
                  <tr className="bg-canvas text-ink-muted text-[11px] uppercase">
                    <th className="p-3">Transaction / Timestamp</th>
                    <th className="p-3">Unit / Storage</th>
                    <th className="p-3 text-right">Qty (L)</th>
                    <th className="p-3 text-right">HM / Rate</th>
                    <th className="p-3">Severity</th>
                    <th className="p-3">Detected Anomaly Reasons</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-canvas">
                  {rows.map((r) => (
                    <tr key={r.id} className="hover:bg-danger-soft/30">
                      <td className="p-3">
                        <div className="font-mono font-bold text-[12px]">{r.transaction_code}</div>
                        <div className="text-[11px] text-ink-muted">{formatDateTime(r.transaction_at)} ({r.shift})</div>
                      </td>
                      <td className="p-3">
                        <div className="font-bold">{r.equipment_sap_code || r.transaction_type}</div>
                        <div className="text-[11px] text-ink-muted">{r.storage_code}</div>
                      </td>
                      <td className="p-3 text-right font-mono font-bold">{formatQty(r.quantity_liters)}</td>
                      <td className="p-3 text-right font-mono text-[12px]">
                        <div>HM: {formatMeter(r.current_hour_meter)}</div>
                        <div>{r.fuel_rate_l_per_hm ? `${r.fuel_rate_l_per_hm} L/HM` : '—'}</div>
                      </td>
                      <td className="p-3">
                        <Badge variant={r.severity === 'CRITICAL' ? 'danger' : 'sky'}>{r.severity}</Badge>
                      </td>
                      <td className="p-3">
                        <ul className="list-disc pl-4 text-[12px] text-danger font-semibold">
                          {(r.reasons || []).map((reason, i) => (
                            <li key={i}>{reason}</li>
                          ))}
                        </ul>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {/* 6. OPERATOR SHIFT PERFORMANCE */}
            {activeReport === 'fuelman_shift' && (
              <table className="w-full text-left border-collapse text-[13px]">
                <thead>
                  <tr className="bg-canvas text-ink-muted text-[11px] uppercase">
                    <th className="p-3">Fuel Operator</th>
                    <th className="p-3">Shift</th>
                    <th className="p-3 text-right">Trips</th>
                    <th className="p-3 text-right">Total Liters Served</th>
                    <th className="p-3 text-right">Attachment Compliance</th>
                    <th className="p-3 text-right">AI Match Rate</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-canvas">
                  {rows.map((r, idx) => (
                    <tr key={`${r.operator_name}-${r.shift}-${idx}`} className="hover:bg-sky-tint/40">
                      <td className="p-3 font-bold text-ink">{r.operator_name}</td>
                      <td className="p-3"><Badge variant={getStatusBadgeVariant(r.shift)}>{r.shift}</Badge></td>
                      <td className="p-3 text-right font-mono font-bold">{r.trips}</td>
                      <td className="p-3 text-right font-mono font-bold text-brand">{formatQty(r.total_liters, 'L')}</td>
                      <td className="p-3 text-right font-mono">{r.attachment_compliance_percentage}%</td>
                      <td className="p-3 text-right">
                        <Badge variant={r.ai_match_percentage < 85 ? 'danger' : 'blue'}>{r.ai_match_percentage}%</Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {/* 7. DAILY RECONCILIATION & STOCK DEVIATION */}
            {activeReport === 'daily_reconciliation' && (
              <table className="w-full text-left border-collapse text-[13px]">
                <thead>
                  <tr className="bg-canvas text-ink-muted text-[11px] uppercase">
                    <th className="p-3">Mining Date</th>
                    <th className="p-3 text-right">Opening (L)</th>
                    <th className="p-3 text-right">+ Receipt Inflow</th>
                    <th className="p-3 text-right">- Issue Outflow</th>
                    <th className="p-3 text-right">System Closing</th>
                    <th className="p-3 text-right">Physical Sounding</th>
                    <th className="p-3 text-right">Deviation (L)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-canvas">
                  {rows.map((r) => (
                    <tr key={r.date} className="hover:bg-sky-tint/40">
                      <td className="p-3 font-mono font-bold">{r.date}</td>
                      <td className="p-3 text-right font-mono">{formatQty(r.opening_stock_liters)}</td>
                      <td className="p-3 text-right font-mono text-brand">+{formatQty(r.receipt_inflow_liters)}</td>
                      <td className="p-3 text-right font-mono text-sky-hover">-{formatQty(r.issue_outflow_liters)}</td>
                      <td className="p-3 text-right font-mono font-bold">{formatQty(r.system_closing_liters)}</td>
                      <td className="p-3 text-right font-mono">
                        {r.physical_sounding_liters !== null && r.physical_sounding_liters !== undefined
                          ? formatQty(r.physical_sounding_liters)
                          : '—'}
                      </td>
                      <td className="p-3 text-right font-mono font-bold">
                        {r.deviation_liters !== null && r.deviation_liters !== undefined ? (
                          <Badge variant={Math.abs(r.deviation_liters) > 200 ? 'danger' : 'blue'}>
                            {r.deviation_liters > 0 ? '+' : ''}
                            {formatQty(r.deviation_liters, 'L')}
                          </Badge>
                        ) : (
                          '—'
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {/* 8. EQUIPMENT MODEL CONSUMPTION */}
            {activeReport === 'unit_model_consumption' && (
              <table className="w-full text-left border-collapse text-[13px]">
                <thead>
                  <tr className="bg-canvas text-ink-muted text-[11px] uppercase">
                    <th className="p-3">Equipment Model</th>
                    <th className="p-3">Type</th>
                    <th className="p-3">Category</th>
                    <th className="p-3 text-right">Active Units</th>
                    <th className="p-3 text-right">Refuels</th>
                    <th className="p-3 text-right">Total Liters</th>
                    <th className="p-3 text-right">HM Delta</th>
                    <th className="p-3 text-right">Avg L/HM</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-canvas">
                  {rows.map((r) => (
                    <tr key={r.equipment_model_id || r.model_name} className="hover:bg-sky-tint/40">
                      <td className="p-3">
                        <div className="font-bold text-ink">{r.model_name}</div>
                        <div className="text-[11px] text-ink-muted">{r.brand} &bull; {r.model_code}</div>
                      </td>
                      <td className="p-3 text-ink-secondary">{r.equipment_type}</td>
                      <td className="p-3"><Badge variant={getStatusBadgeVariant(r.fleet_category)}>{r.fleet_category}</Badge></td>
                      <td className="p-3 text-right font-mono">{r.unit_count}</td>
                      <td className="p-3 text-right font-mono">{r.refuel_count}</td>
                      <td className="p-3 text-right font-mono font-bold text-brand">{formatQty(r.total_liters, 'L')}</td>
                      <td className="p-3 text-right font-mono">{r.hour_meter_delta} h</td>
                      <td className="p-3 text-right font-mono font-bold">{r.average_fuel_rate_l_per_hm ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}
      </Surface>

      {/* BALANCE DRILL-DOWN MODAL */}
      {drilldown && (
        <ModalOverlay onClose={() => setDrilldown(null)}>
          <Surface elevation="lg" className="w-full max-w-[780px] max-h-[85vh] overflow-y-auto p-6 flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <div>
                <Heading as="h3" size="lg">
                  {drilldown.storageCode} — {drilldown.date} ({drilldown.label})
                </Heading>
                <Text size="sm" tone="muted">Underlying posted fuel transactions contributing to this balance cell</Text>
              </div>
              <Button variant="white" size="icon" onClick={() => setDrilldown(null)}>
                <Icon as={X} size="sm" />
              </Button>
            </div>
            {drillLoading ? (
              <Skeleton className="h-24 w-full" />
            ) : drilldown.items.length === 0 ? (
              <div className="p-6 text-center bg-canvas text-ink-muted">No transactions in this cell.</div>
            ) : (
              <table className="w-full text-left border-collapse text-[12px]">
                <thead>
                  <tr className="bg-canvas text-ink-muted uppercase text-[11px]">
                    <th className="p-2.5">Code / Timestamp</th>
                    <th className="p-2.5">Type</th>
                    <th className="p-2.5">Unit / Vendor / Counterparty</th>
                    <th className="p-2.5 text-right">Qty (L)</th>
                    <th className="p-2.5">Operator</th>
                    <th className="p-2.5">Validation</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-canvas">
                  {drilldown.items.map((item) => (
                    <tr key={item.id}>
                      <td className="p-2.5 font-mono font-bold">
                        {item.transaction_code} ({formatDateTime(item.transaction_at).slice(11)})
                      </td>
                      <td className="p-2.5">
                        <Badge variant={getStatusBadgeVariant(item.transaction_type)}>
                          {TRANSACTION_TYPE_SHORT[item.transaction_type] || item.transaction_type}
                        </Badge>
                      </td>
                      <td className="p-2.5">{getTransactionSubject(item)}</td>
                      <td className="p-2.5 text-right font-mono font-bold text-brand">{formatQty(item.quantity_liters)}</td>
                      <td className="p-2.5">{item.operator_name}</td>
                      <td className="p-2.5">
                        <Badge variant={getStatusBadgeVariant(item.validation_status)}>{item.validation_status}</Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Surface>
        </ModalOverlay>
      )}
    </div>
  );
}
