import { useEffect, useState } from 'react';
import { Layers, LayoutGrid, LogOut, X } from 'lucide-react';
import { MODULES } from '@modules/registry';
import { Avatar, Text } from '@shared/components/atoms';
import { useConfirm } from '@shared/context/ConfirmContext';
import { usePlatformAuth } from '@shared/context/PlatformAuthContext';

function getInitials(name = '') {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() || '')
      .join('') || 'U'
  );
}

function getUserRoleLabel(user) {
  if (!user) return '';
  if (Array.isArray(user.roles) && user.roles.length > 0) {
    return user.roles
      .map((r) => (typeof r === 'string' ? r : r?.name))
      .filter(Boolean)
      .join(', ');
  }
  return user.position_title || user.employee_code || 'Employee';
}

/**
 * PlatformSidebarRail — Leftmost Module Navigation Rail (Clarity Grid)
 * - Desktop (lg+): Compact 56px icon rail that auto-expands smoothly to 224px
 *   as a floating overlay on hover/focus without shifting page layout.
 * - Mobile/Tablet (<lg): Slide-over drawer triggered by a compact bottom-left button.
 * - Vertically aligned pixel-for-pixel with AdminSidebar (68px header, 20px top gap,
 *   18px+8px section label row, 40px nav items with 4px gap).
 */
export function PlatformSidebarRail({ activeSlug, onNavigate }) {
  const { user, logout } = usePlatformAuth();
  const confirm = useConfirm();
  const [expanded, setExpanded] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (!mobileOpen) return;
    const handleKey = (e) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [mobileOpen]);

  const handleSelect = (path) => {
    onNavigate(path);
    setExpanded(false);
    setMobileOpen(false);
  };

  const handleLogout = async () => {
    setExpanded(false);
    setMobileOpen(false);
    const ok = await confirm({
      title: 'Sign Out of Mining Platform?',
      message: 'Are you sure you want to sign out of your current session?',
      confirmLabel: 'Sign Out',
      variant: 'danger',
    });
    if (ok) logout();
  };

  const isExpanded = expanded || mobileOpen;
  const userInitials = getInitials(user?.full_name);
  const userRole = getUserRoleLabel(user);

  return (
    <>
      {/* Mobile/Tablet Floating Module Switcher Trigger */}
      <button
        type="button"
        onClick={() => setMobileOpen(true)}
        aria-label="Open module navigation"
        title="Switch Module"
        className="lg:hidden fixed bottom-4 left-4 z-40 w-11 h-11 bg-ink text-surface shadow-lg flex items-center justify-center cursor-pointer hover:bg-brand transition-colors"
      >
        <LayoutGrid className="w-5 h-5" />
      </button>

      {/* Mobile/Tablet Drawer Backdrop */}
      {mobileOpen && (
        <div
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 bg-ink/40 z-[45] lg:hidden"
          aria-hidden="true"
        />
      )}

      {/* Left Module Rail (Desktop auto-expand overlay / Mobile slide-over) */}
      <aside
        aria-label="Main module navigation"
        onMouseEnter={() => setExpanded(true)}
        onMouseLeave={() => setExpanded(false)}
        onFocus={() => setExpanded(true)}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) {
            setExpanded(false);
          }
        }}
        className={[
          'fixed inset-y-0 left-0 bg-ink text-surface flex flex-col justify-between overflow-hidden select-none',
          'transition-[width,transform,box-shadow] duration-200 ease-out',
          mobileOpen
            ? 'translate-x-0 w-[228px] z-50 shadow-lg'
            : '-translate-x-full w-[228px] z-50',
          'lg:translate-x-0 lg:z-40',
          expanded ? 'lg:w-[228px] lg:shadow-lg' : 'lg:w-[56px] lg:shadow-xs',
        ].join(' ')}
      >
        {/* Top Brand / Portal Home (68px — aligned with AdminSidebar & AdminTopbar) */}
        <div className="flex flex-col min-h-0 flex-1">
          <div className="h-[68px] shrink-0 relative flex items-center justify-between">
            <button
              type="button"
              onClick={() => handleSelect('/')}
              title="Mining Platform Home"
              className={[
                'h-full flex-1 min-w-0 flex items-center cursor-pointer transition-colors relative',
                !activeSlug ? 'text-surface bg-surface/10' : 'text-surface/90 hover:bg-surface/10',
              ].join(' ')}
            >
              {!activeSlug && (
                <span className="absolute left-0 top-0 bottom-0 w-[3px] bg-sky" aria-hidden="true" />
              )}
              <span className="w-[56px] shrink-0 flex items-center justify-center">
                <span
                  className={[
                    'w-8 h-8 flex items-center justify-center transition-colors',
                    !activeSlug ? 'bg-sky text-surface' : 'bg-brand text-surface',
                  ].join(' ')}
                >
                  <Layers className="w-4 h-4" />
                </span>
              </span>
              <span
                className={[
                  'text-[14px] font-bold tracking-tight whitespace-nowrap pr-3 transition-opacity duration-150',
                  isExpanded ? 'opacity-100' : 'opacity-0 pointer-events-none',
                ].join(' ')}
              >
                Mining Platform
              </span>
            </button>

            {mobileOpen && (
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close module navigation"
                className="lg:hidden w-10 h-10 mr-1.5 flex items-center justify-center text-surface/75 hover:text-surface hover:bg-surface/10 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            )}

            <span className="h-[1px] bg-surface/10 absolute bottom-0 left-3 right-3 pointer-events-none" aria-hidden="true" />
          </div>

          {/* Module List (aligned with AdminSidebar: pt-5 + 18px/mb-2 label + 40px rows / gap-1) */}
          <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden scrollbar-compact pt-5 pb-2">
            <div className="h-[18px] mb-2 flex items-center">
              {isExpanded ? (
                <span className="pl-[18px] text-[12px] font-semibold uppercase tracking-[0.05em] text-surface/50 leading-[18px] whitespace-nowrap">
                  Modules
                </span>
              ) : (
                <span className="w-5 h-[1px] bg-surface/20 mx-auto block" aria-hidden="true" />
              )}
            </div>

            <nav className="flex flex-col gap-1">
              {MODULES.map((m) => {
                const IconComp = m.icon;
                const isActive = activeSlug === m.slug;
                return (
                  <button
                    key={m.slug}
                    type="button"
                    onClick={() => handleSelect(m.path)}
                    title={m.brand}
                    aria-current={isActive ? 'page' : undefined}
                    className={[
                      'h-10 w-full shrink-0 flex items-center relative cursor-pointer transition-colors',
                      isActive
                        ? 'bg-brand text-surface'
                        : 'text-surface/75 hover:text-surface hover:bg-surface/10',
                    ].join(' ')}
                  >
                    {isActive && (
                      <span className="absolute left-0 top-0 bottom-0 w-[3px] bg-sky" aria-hidden="true" />
                    )}
                    <span className="w-[56px] shrink-0 flex items-center justify-center">
                      <IconComp className="w-[18px] h-[18px]" />
                    </span>
                    <span
                      className={[
                        'text-[14px] font-medium whitespace-nowrap pr-4 transition-opacity duration-150',
                        isActive ? 'font-semibold' : '',
                        isExpanded ? 'opacity-100' : 'opacity-0 pointer-events-none',
                      ].join(' ')}
                    >
                      {m.brand}
                    </span>
                  </button>
                );
              })}
            </nav>
          </div>
        </div>

        {/* Bottom Profile Card (same design as module UserProfileCard) & Sign Out */}
        {user && (
          <div className="shrink-0 flex flex-col gap-2 pt-2 pb-3">
            <div className="h-[1px] bg-surface/10 mx-3" />

            <div className={isExpanded ? 'px-3 pt-1' : 'px-2.5 pt-1'} title={`${user.full_name} — ${userRole}`}>
              <div
                className={[
                  'flex items-center overflow-hidden transition-colors duration-150',
                  isExpanded ? 'bg-canvas p-3 gap-3 shadow-xs' : 'justify-center p-0',
                ].join(' ')}
              >
                <Avatar initials={userInitials} size="md" tone="brand" />
                {isExpanded && (
                  <div className="min-w-0">
                    <Text as="div" size="md" weight="semibold" tone="primary" className="truncate">
                      {user.full_name}
                    </Text>
                    <Text as="div" size="sm" tone="muted" className="truncate">
                      {userRole}
                    </Text>
                  </div>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              title="Sign Out"
              className="h-10 w-full flex items-center text-surface/75 hover:bg-danger hover:text-surface cursor-pointer transition-colors"
            >
              <span className="w-[56px] shrink-0 flex items-center justify-center">
                <LogOut className="w-[17px] h-[17px]" />
              </span>
              <span
                className={[
                  'text-[14px] font-medium whitespace-nowrap pr-4 transition-opacity duration-150',
                  isExpanded ? 'opacity-100' : 'opacity-0 pointer-events-none',
                ].join(' ')}
              >
                Sign Out
              </span>
            </button>
          </div>
        )}
      </aside>
    </>
  );
}
