import { useEffect, useMemo, useState } from 'react';
import {
  Database,
  FileSpreadsheet,
  Fuel,
  LayoutDashboard,
  Settings,
} from 'lucide-react';
import { MODULE_BY_SLUG } from '@modules/registry';
import { Heading, Skeleton, Text } from '@shared/components/atoms';
import { GlobalSearch } from './components/GlobalSearch';
import { AdminSidebar, AdminTopbar } from '@shared/components/organisms';
import { AdminTemplate } from '@shared/components/templates';
import { AuthProvider, useAuth } from './context/AuthContext';
import { usePersistedState } from './hooks/usePersistedState';
import { AdminSettingsPage } from './pages/AdminSettingsPage';
import { KpiSummaryPage } from './pages/KpiSummaryPage';
import { LoginPage } from './pages/LoginPage';
import { MastersPage } from './pages/MastersPage';
import { ReportsPage } from './pages/ReportsPage';
import { TransactionsPage } from './pages/TransactionsPage';

const PAGE_TITLES = {
  kpi: {
    title: 'FIMCS KPI Summary & Fuel Command Center',
    subtitle: 'Operational fuel dispensing, storage SOH monitoring, shift analytics, fuel rate (L/HM) & anomaly alerts',
  },
  transactions: {
    title: 'Fuel Transactions & AI Meter Screening',
    subtitle: 'Record ISSUE, RECEIPT, TRANSFER & ADJUSTMENT movements with immutable stock ledger and YOLOv8 + CRNN OCR validation',
  },
  reports: {
    title: 'FIMCS Fuel Management Reports',
    subtitle: 'Multi-station daily balance matrix, unit & model consumption, station distribution, vendor receipts, anomaly audit & CSV exports',
  },
  masters: {
    title: 'Fuel Master Data',
    subtitle: 'Manage storage tanks, equipment models & units, approved vendors & physical tank stock takes',
  },
  settings: {
    title: 'Roles, Permissions & Operators',
    subtitle: 'Configure dynamic RBAC permissions and fuel operator assignments',
  },
};

function AuthenticatedShell() {
  const { hasPermission } = useAuth();

  const canKpi = hasPermission('dashboard:view');
  const canFuel = hasPermission('fuel:view');
  const canReports = hasPermission('fuel:report');
  const canMasters = hasPermission('master:manage');
  const canSettings = hasPermission('rbac:manage');

  const isFieldFuelman = hasPermission('fuel:create') && !canReports && !canSettings;
  const defaultTab = isFieldFuelman
    ? 'transactions'
    : canKpi
      ? 'kpi'
      : canFuel
        ? 'transactions'
        : 'reports';

  const [activeTab, setActiveTab] = usePersistedState('fuel_active_tab', defaultTab, 'tab');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [jumpSearch, setJumpSearch] = useState({ tab: '', term: '', nonce: 0 });

  useEffect(() => {
    const allowed = new Set();
    if (canKpi) allowed.add('kpi');
    if (canFuel) allowed.add('transactions');
    if (canReports) allowed.add('reports');
    if (canMasters) allowed.add('masters');
    if (canSettings) allowed.add('settings');
    if (allowed.size > 0 && !allowed.has(activeTab)) {
      setActiveTab(defaultTab);
    }
  }, [activeTab, canKpi, canFuel, canReports, canMasters, canSettings, defaultTab, setActiveTab]);

  const handleGlobalSearchSelect = (targetTab, searchTerm) => {
    setActiveTab(targetTab);
    setJumpSearch({ tab: targetTab, term: searchTerm, nonce: Date.now() });
  };

  const sidebarGroups = useMemo(() => {
    const opsItems = [];
    if (canKpi) opsItems.push({ key: 'kpi', label: 'KPI Summary', icon: LayoutDashboard });
    if (canFuel) opsItems.push({ key: 'transactions', label: 'Fuel Transactions', icon: Fuel });
    if (canReports) opsItems.push({ key: 'reports', label: 'Fuel Reports', icon: FileSpreadsheet });

    const sysItems = [];
    if (canMasters) sysItems.push({ key: 'masters', label: 'Master Data', icon: Database });
    if (canSettings) sysItems.push({ key: 'settings', label: 'Roles & Operators', icon: Settings });

    return [
      { title: 'FIMCS Fuel Operations', items: opsItems },
      { title: 'System & Masters', items: sysItems },
    ];
  }, [canKpi, canFuel, canReports, canMasters, canSettings]);

  const primaryAction = hasPermission('fuel:create')
    ? { label: 'New Fuel Trx', target: 'transactions' }
    : { label: 'Fuel Reports', target: 'reports' };

  const meta = PAGE_TITLES[activeTab] || PAGE_TITLES.kpi;

  return (
    <AdminTemplate
      sidebar={
        <AdminSidebar
          brandName={MODULE_BY_SLUG.fuel.brand}
          brandIcon={MODULE_BY_SLUG.fuel.icon}
          groups={sidebarGroups}
          activeKey={activeTab}
          onSelect={setActiveTab}
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
        />
      }
      topbar={
        <AdminTopbar
          searchSlot={<GlobalSearch onSelectResult={handleGlobalSearchSelect} />}
          primaryActionLabel={primaryAction.label}
          onPrimaryAction={() => setActiveTab(primaryAction.target)}
          onNotificationClick={() => setActiveTab('kpi')}
          hasUnreadNotifications={false}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
        />
      }
      pageHeader={
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <Heading as="h1" size="lg">{meta.title}</Heading>
            <Text size="sm" tone="muted" className="mt-0.5">{meta.subtitle}</Text>
          </div>
        </div>
      }
    >
      <div key={activeTab} className="page-enter">
        {activeTab === 'kpi' && <KpiSummaryPage onNavigate={setActiveTab} />}
        {activeTab === 'transactions' && (
          <TransactionsPage
            initialSearch={jumpSearch.tab === 'transactions' ? jumpSearch.term : ''}
            searchNonce={jumpSearch.tab === 'transactions' ? jumpSearch.nonce : 0}
          />
        )}
        {activeTab === 'reports' && <ReportsPage />}
        {activeTab === 'masters' && <MastersPage />}
        {activeTab === 'settings' && <AdminSettingsPage />}
      </div>
    </AdminTemplate>
  );
}

function AppGate() {
  const { isAuthenticated, initializing } = useAuth();
  if (initializing) {
    return (
      <div className="min-h-screen bg-canvas flex items-center justify-center p-6">
        <div className="w-full max-w-[360px] bg-surface shadow-sm p-6 flex flex-col gap-3">
          <Skeleton className="h-6 w-36" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-2/3" />
        </div>
      </div>
    );
  }
  return isAuthenticated ? <AuthenticatedShell /> : <LoginPage />;
}

export default function ModuleApp() {
  return (
    <AuthProvider>
      <AppGate />
    </AuthProvider>
  );
}
