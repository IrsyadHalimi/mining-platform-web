import { useEffect, useMemo, useState } from 'react';
import {
  Briefcase,
  Database,
  FileCheck2,
  LayoutDashboard,
  LogOut,
  Settings,
  Users,
} from 'lucide-react';
import { Heading, Skeleton, Text } from '@shared/components/atoms';
import { ErrorBoundary } from '@shared/components/ErrorBoundary';
import { GlobalSearch } from './components/GlobalSearch';
import { AdminSidebar, AdminTopbar } from '@shared/components/organisms';
import { AdminTemplate } from '@shared/components/templates';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ConfirmProvider, useConfirm } from '@shared/context/ConfirmContext';
import { ToastProvider } from '@shared/context/ToastContext';
import { usePersistedState } from './hooks/usePersistedState';
import { AdminSettingsPage } from './pages/AdminSettingsPage';
import { CandidatesPage } from './pages/CandidatesPage';
import { DashboardPage } from './pages/DashboardPage';
import { LoginPage } from './pages/LoginPage';
import { MastersPage } from './pages/MastersPage';
import { MprPage } from './pages/MprPage';
import { OffersPage } from './pages/OffersPage';
import { getInitials } from './utils/format';

const PAGE_TITLES = {
  dashboard: {
    title: 'Recruitment & Talent Pipeline Dashboard',
    subtitle: 'Monitor open manpower requests, bilingual CV OCR match rates, and hiring funnel conversion',
  },
  mpr: {
    title: 'Manpower Requests (MPR)',
    subtitle: 'Department hiring requests with required skills, certifications, experience, and HRGA approval',
  },
  candidates: {
    title: 'Bulk CV OCR & Candidate Pipeline',
    subtitle: 'Upload multiple English or Indonesian CVs, review automatic match % breakdown, and advance stages',
  },
  offers: {
    title: 'Offering Letters & Onboarding',
    subtitle: 'Draft bilingual offering letters, preview printable documents, and record candidate acceptance',
  },
  masters: {
    title: 'Sites, Departments & Job Levels',
    subtitle: 'Manage company operational sites, requesting departments, and standardized job grades',
  },
  settings: {
    title: 'Users, Passwords & Dynamic Roles',
    subtitle: 'Manage employee accounts, reset passwords, and configure dynamic RBAC permissions',
  },
};

function AuthenticatedShell() {
  const { user, logout, hasPermission } = useAuth();
  const confirm = useConfirm();

  const canDashboard = hasPermission('dashboard:view');
  const canMpr =
    hasPermission('mpr:create') || hasPermission('mpr:view_all') || hasPermission('mpr:approve');
  const canCandidates =
    hasPermission('cv:upload') ||
    hasPermission('cv:view_all') ||
    hasPermission('pipeline:manage') ||
    hasPermission('interview:evaluate') ||
    hasPermission('mpr:create');
  const canOffers =
    hasPermission('offer:manage') || hasPermission('mpr:view_all') || hasPermission('dashboard:view');
  const canMasters = hasPermission('master:manage');
  const canSettings = hasPermission('rbac:manage');

  const defaultTab = canDashboard ? 'dashboard' : 'mpr';

  const [activeTab, setActiveTab] = usePersistedState('active_tab', defaultTab, 'tab');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [jumpSearch, setJumpSearch] = useState({ tab: '', term: '', nonce: 0 });
  const [jumpMprId, setJumpMprId] = useState({ mprId: '', nonce: 0 });
  const [jumpOfferCandidate, setJumpOfferCandidate] = useState({ candidateId: '', nonce: 0 });

  useEffect(() => {
    const allowed = new Set();
    if (canDashboard) allowed.add('dashboard');
    if (canMpr) allowed.add('mpr');
    if (canCandidates) allowed.add('candidates');
    if (canOffers) allowed.add('offers');
    if (canMasters) allowed.add('masters');
    if (canSettings) allowed.add('settings');

    if (allowed.size > 0 && !allowed.has(activeTab)) {
      setActiveTab(defaultTab);
    }
  }, [activeTab, canDashboard, canMpr, canCandidates, canOffers, canMasters, canSettings, defaultTab, setActiveTab]);

  const handleGlobalSearchSelect = (targetTab, searchTerm) => {
    setActiveTab(targetTab);
    setJumpSearch({ tab: targetTab, term: searchTerm, nonce: Date.now() });
  };

  const handleOpenMprCandidates = (mprId) => {
    setActiveTab('candidates');
    setJumpMprId({ mprId, nonce: Date.now() });
  };

  const handleDraftOfferForCandidate = (candidateId) => {
    setActiveTab('offers');
    setJumpOfferCandidate({ candidateId, nonce: Date.now() });
  };

  const handleLogout = async () => {
    const ok = await confirm({
      title: 'Sign Out of Workspace?',
      message: 'Are you sure you want to sign out of your TalentFlow account?',
      confirmLabel: 'Sign Out',
      variant: 'danger',
    });
    if (ok) logout();
  };

  const sidebarGroups = useMemo(() => {
    const recItems = [];
    if (canDashboard) recItems.push({ key: 'dashboard', label: 'Recruitment Dashboard', icon: LayoutDashboard });
    if (canMpr) recItems.push({ key: 'mpr', label: 'Manpower Requests', icon: Briefcase });
    if (canCandidates) recItems.push({ key: 'candidates', label: 'CV OCR & Pipeline', icon: Users });
    if (canOffers) recItems.push({ key: 'offers', label: 'Offering Letters', icon: FileCheck2 });

    const sysItems = [];
    if (canMasters) sysItems.push({ key: 'masters', label: 'Sites & Job Levels', icon: Database });
    if (canSettings) sysItems.push({ key: 'settings', label: 'Users & Roles', icon: Settings });
    sysItems.push({ key: 'logout', label: 'Sign Out', icon: LogOut });

    return [
      { title: 'Talent Acquisition', items: recItems },
      { title: 'System & Masters', items: sysItems },
    ];
  }, [canDashboard, canMpr, canCandidates, canOffers, canMasters, canSettings]);

  const handleNavSelect = (key) => {
    if (key === 'logout') {
      handleLogout();
      return;
    }
    setActiveTab(key);
  };

  const meta = PAGE_TITLES[activeTab] || PAGE_TITLES.mpr;
  const primaryLabel = hasPermission('cv:upload') ? 'Bulk Upload CVs' : 'New Manpower Request';
  const primaryTarget = hasPermission('cv:upload') ? 'candidates' : 'mpr';

  return (
    <AdminTemplate
      sidebar={
        <AdminSidebar
          brandName="TalentFlow"
          groups={sidebarGroups}
          activeKey={activeTab}
          onSelect={handleNavSelect}
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
          user={{
            initials: getInitials(user.full_name),
            name: user.full_name,
            role: (user.roles || []).map((r) => r.name).join(', ') || 'User',
          }}
        />
      }
      topbar={
        <AdminTopbar
          searchSlot={<GlobalSearch onSelectResult={handleGlobalSearchSelect} />}
          primaryActionLabel={primaryLabel}
          onPrimaryAction={() => setActiveTab(primaryTarget)}
          onNotificationClick={() => setActiveTab('mpr')}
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
            onOpenMprCandidates={handleOpenMprCandidates}
          />
        )}
        {activeTab === 'mpr' && (
          <MprPage
            initialSearch={jumpSearch.tab === 'mpr' ? jumpSearch.term : ''}
            searchNonce={jumpSearch.tab === 'mpr' ? jumpSearch.nonce : 0}
            onOpenCandidates={handleOpenMprCandidates}
          />
        )}
        {activeTab === 'candidates' && (
          <CandidatesPage
            initialSearch={jumpSearch.tab === 'candidates' ? jumpSearch.term : ''}
            searchNonce={jumpSearch.tab === 'candidates' ? jumpSearch.nonce : 0}
            initialMprId={jumpMprId.mprId}
            mprNonce={jumpMprId.nonce}
            onDraftOffer={handleDraftOfferForCandidate}
          />
        )}
        {activeTab === 'offers' && (
          <OffersPage
            initialSearch={jumpSearch.tab === 'offers' ? jumpSearch.term : ''}
            searchNonce={jumpSearch.tab === 'offers' ? jumpSearch.nonce : 0}
            initialCandidateId={jumpOfferCandidate.candidateId}
            candidateNonce={jumpOfferCandidate.nonce}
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
