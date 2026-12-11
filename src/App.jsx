import { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { MODULE_BY_SLUG } from '@modules/registry';
import { ErrorBoundary } from '@shared/components/ErrorBoundary';
import { Skeleton } from '@shared/components/atoms';
import { ConfirmProvider } from '@shared/context/ConfirmContext';
import { PlatformAuthProvider, usePlatformAuth } from '@shared/context/PlatformAuthContext';
import { ToastProvider } from '@shared/context/ToastContext';
import { PlatformSidebarRail } from '@shell/PlatformSidebarRail';
import { PortalHubPage } from '@shell/PortalHubPage';
import { UnifiedLoginPage } from '@shell/UnifiedLoginPage';

// Lazy-loaded operational modules (separate code-split chunks)
const MODULE_LOADERS = {
  oil: lazy(() => import('@modules/oil/ModuleApp')),
  leave: lazy(() => import('@modules/leave/ModuleApp')),
  hazard: lazy(() => import('@modules/hazard/ModuleApp')),
  camp: lazy(() => import('@modules/camp/ModuleApp')),
  recruitment: lazy(() => import('@modules/recruitment/ModuleApp')),
  ftw: lazy(() => import('@modules/ftw/ModuleApp')),
  permit: lazy(() => import('@modules/permit/ModuleApp')),
  fuel: lazy(() => import('@modules/fuel/ModuleApp')),
};

function parseSlugFromPath(pathname) {
  const seg = (pathname || '/').replace(/^\/+|\/+$/g, '').split('/')[0].toLowerCase();
  return MODULE_BY_SLUG[seg] ? seg : '';
}

function ModuleLoadingFallback({ brand }) {
  return (
    <div className="p-8 max-w-[960px] mx-auto flex flex-col gap-4">
      <div className="bg-surface shadow-sm p-6 flex flex-col gap-3">
        <div className="text-[14px] font-bold text-brand">Loading {brand || 'Module'} workspace...</div>
        <Skeleton className="h-6 w-52" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-3/4" />
      </div>
    </div>
  );
}

function PlatformRouter() {
  const { isAuthenticated, checking } = usePlatformAuth();
  const [activeSlug, setActiveSlug] = useState(() => parseSlugFromPath(window.location.pathname));

  useEffect(() => {
    const onPop = () => setActiveSlug(parseSlugFromPath(window.location.pathname));
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const navigate = useCallback((path) => {
    const nextPath = path.startsWith('/') ? path : `/${path}`;
    if (window.location.pathname !== nextPath) {
      window.history.pushState(null, '', nextPath);
    }
    setActiveSlug(parseSlugFromPath(nextPath));
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, []);

  useEffect(() => {
    const mod = MODULE_BY_SLUG[activeSlug];
    document.title = mod
      ? `${mod.brand} — Mining Operations Platform`
      : 'Mining Operations Platform — Unified Suite';
  }, [activeSlug]);

  if (checking) {
    return (
      <div className="min-h-screen bg-canvas flex items-center justify-center p-6">
        <div className="w-full max-w-[380px] bg-surface shadow-sm p-6 flex flex-col gap-3">
          <div className="text-[14px] font-bold text-brand">Verifying OIDC RS256 SSO session...</div>
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-2/3" />
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <UnifiedLoginPage />;
  }

  const ActiveModuleComponent = activeSlug ? MODULE_LOADERS[activeSlug] : null;
  const activeModMeta = MODULE_BY_SLUG[activeSlug];

  return (
    <div className="min-h-screen bg-canvas flex">
      <PlatformSidebarRail activeSlug={activeSlug} onNavigate={navigate} />
      <div className="flex-1 min-w-0 lg:pl-[56px]">
        {ActiveModuleComponent ? (
          <ErrorBoundary key={activeSlug}>
            <Suspense fallback={<ModuleLoadingFallback brand={activeModMeta?.brand} />}>
              <ActiveModuleComponent onBackToPortal={() => navigate('/')} />
            </Suspense>
          </ErrorBoundary>
        ) : (
          <PortalHubPage onNavigate={navigate} />
        )}
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ToastProvider>
        <PlatformAuthProvider>
          <ConfirmProvider>
            <PlatformRouter />
          </ConfirmProvider>
        </PlatformAuthProvider>
      </ToastProvider>
    </ErrorBoundary>
  );
}
