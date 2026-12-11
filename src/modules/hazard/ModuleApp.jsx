import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Database,
  LayoutDashboard,
  LogOut,
  Settings,
} from 'lucide-react';
import { Heading, Skeleton, Text } from '@shared/components/atoms';
import { GlobalSearch } from './components/GlobalSearch';
import { AdminSidebar, AdminTopbar } from '@shared/components/organisms';
import { AdminTemplate } from '@shared/components/templates';
import { ErrorBoundary } from '@shared/components/ErrorBoundary';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ConfirmProvider, useConfirm } from '@shared/context/ConfirmContext';
import { ToastProvider } from '@shared/context/ToastContext';
import { usePersistedState } from './hooks/usePersistedState';
import { AdminSettingsPage } from './pages/AdminSettingsPage';
import { DashboardPage } from './pages/DashboardPage';
import { HazardsPage } from './pages/HazardsPage';
import { LoginPage } from './pages/LoginPage';
import { MastersPage } from './pages/MastersPage';
import { getInitials } from './utils/format';

const PAGE_TITLES = {
  dashboard: {
    title: 'HSE Hazard Analytics Dashboard',
    subtitle: 'Monitor open unsafe conditions, high-risk alerts, and closure progress by area',
  },
  hazards: {
    title: 'Unsafe Condition & Hazard Reports',
    subtitle: 'Report unsafe conditions with gallery photos, track Area PIC actions, and verify closures',
  },
  masters: {
    title: 'Sites, Areas & Area PICs',
    subtitle: 'Manage operational zones, assign Area PICs, and maintain site/department master data',
  },
  settings: {
    title: 'Users, Passwords & Dynamic Roles',
    subtitle: 'Manage employee accounts, reset passwords, and configure RBAC permission matrices',
  },
};

function AuthenticatedShell() {
  const { user, logout, hasPermission } = useAuth();
  const confirm = useConfirm();

  const canDashboard = hasPermission('dashboard:view');
  const canHazards =
    hasPermission('hazard:view_all') ||
    hasPermission('hazard:view_area') ||
    hasPermission('hazard:view_own') ||
    hasPermission('hazard:create');
  const canMasters = hasPermission('master:manage');
  const canSettings = hasPermission('rbac:manage');

  // Employees and Area PICs land directly on Hazard Reports; HSE/HRGA Managers & Admins land on Dashboard
  const isExecutive = hasPermission('hazard:view_all');
  const defaultTab = isExecutive && canDashboard ? 'dashboard' : 'hazards';

  const [activeTab, setActiveTab] = usePersistedState('active_tab', defaultTab, 'tab');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [jumpSearch, setJumpSearch] = useState({ tab: '', term: '', nonce: 0 });
  const [openCreateNonce, setOpenCreateNonce] = useState(0);

  useEffect(() => {
    const allowed = new Set();
    if (canDashboard) allowed.add('dashboard');
    if (canHazards) allowed.add('hazards');
    if (canMasters) allowed.add('masters');
    if (canSettings) allowed.add('settings');

    if (allowed.size > 0 && !allowed.has(activeTab)) {
      setActiveTab(defaultTab);
    }
  }, [activeTab, canDashboard, canHazards, canMasters, canSettings, defaultTab, setActiveTab]);

  const handleGlobalSearchSelect = (targetTab, searchTerm) => {
    setActiveTab(targetTab);
    setJumpSearch({ tab: targetTab, term: searchTerm, nonce: Date.now() });
  };

  const handleQuickReport = () => {
    setActiveTab('hazards');
    setOpenCreateNonce(Date.now());
  };

  const handleLogout = async () => {
    const ok = await confirm({
      title: 'Sign Out of Workspace?',
      message: 'Are you sure you want to sign out of your HazardFlow account?',
      confirmLabel: 'Sign Out',
      variant: 'danger',
    });
    if (ok) logout();
  };

  const sidebarGroups = useMemo(() => {
    const opsItems = [];
    if (canDashboard) opsItems.push({ key: 'dashboard', label: 'HSE Dashboard', icon: LayoutDashboard });
    if (canHazards) opsItems.push({ key: 'hazards', label: 'Hazard Reports', icon: AlertTriangle });

    const sysItems = [];
    if (canMasters) sysItems.push({ key: 'masters', label: 'Areas & PICs', icon: Database });
    if (canSettings) sysItems.push({ key: 'settings', label: 'Users & Roles', icon: Settings });
    sysItems.push({ key: 'logout', label: 'Sign Out', icon: LogOut });

    return [
      { title: 'HSE Operations', items: opsItems },
      { title: 'System & Masters', items: sysItems },
    ];
  }, [canDashboard, canHazards, canMasters, canSettings]);

  const handleNavSelect = (key) => {
    if (key === 'logout') {
      handleLogout();
      return;
    }
    setActiveTab(key);
  };

  const meta = PAGE_TITLES[activeTab] || PAGE_TITLES.hazards;

  return (
    <AdminTemplate
      sidebar={
        <AdminSidebar
          brandName="HazardFlow"
          groups={sidebarGroups}
          activeKey={activeTab}
          onSelect={handleNavSelect}
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
          user={{
            initials: getInitials(user.full_name),
            name: user.full_name,
            role: (user.roles || []).map((r) => r.name).join(', ') || 'Employee',
          }}
        />
      }
      topbar={
        <AdminTopbar
          searchSlot={<GlobalSearch onSelectResult={handleGlobalSearchSelect} />}
          primaryActionLabel="Report Hazard"
          onPrimaryAction={handleQuickReport}
          onNotificationClick={() => setActiveTab('hazards')}
          hasUnreadNotifications={false}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
        />
      }
      pageHeader={
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <Heading as="h1" size="lg">
              {meta.title}
            </Heading>
            <Text size="sm" tone="muted" className="mt-0.5">
              {meta.subtitle}
            </Text>
          </div>
        </div>
      }
    >
      <div key={activeTab} className="page-enter">
        {activeTab === 'dashboard' && (
          <DashboardPage
            onNavigate={setActiveTab}
            onOpenReport={(reportNumber) => handleGlobalSearchSelect('hazards', reportNumber)}
          />
        )}
        {activeTab === 'hazards' && (
          <HazardsPage
            initialSearch={jumpSearch.tab === 'hazards' ? jumpSearch.term : ''}
            searchNonce={jumpSearch.tab === 'hazards' ? jumpSearch.nonce : 0}
            openCreateNonce={openCreateNonce}
          />
        )}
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
