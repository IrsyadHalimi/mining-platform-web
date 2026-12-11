import { Layers, LayoutGrid, LogOut } from 'lucide-react';
import { MODULES } from '@modules/registry';
import { usePlatformAuth } from '@shared/context/PlatformAuthContext';

export function PlatformTopBar({ activeSlug, onNavigate }) {
  const { user, logout } = usePlatformAuth();

  return (
    <div className="h-[44px] bg-ink text-surface sticky top-0 z-40 px-3 sm:px-5 flex items-center justify-between gap-3 shrink-0">
      <div className="flex items-center gap-1 min-w-0 overflow-x-auto scrollbar-compact">
        <button
          type="button"
          onClick={() => onNavigate('/')}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[12px] font-extrabold shrink-0 cursor-pointer transition-colors ${
            !activeSlug ? 'bg-sky text-surface' : 'text-surface/90 hover:bg-surface/10'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          <span className="hidden md:inline">Mining Platform</span>
          <LayoutGrid className="w-3.5 h-3.5 md:hidden" />
        </button>

        <span className="w-[1px] h-4 bg-surface/20 mx-1 shrink-0" />

        {MODULES.map((m) => {
          const IconComp = m.icon;
          const isActive = activeSlug === m.slug;
          return (
            <button
              key={m.slug}
              type="button"
              onClick={() => onNavigate(m.path)}
              title={`${m.brand} — ${m.name}`}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[12px] font-bold shrink-0 cursor-pointer transition-colors ${
                isActive ? 'bg-brand text-surface' : 'text-surface/75 hover:text-surface hover:bg-surface/10'
              }`}
            >
              <IconComp className="w-3.5 h-3.5" />
              <span>{m.brand}</span>
            </button>
          );
        })}
      </div>

      {user && (
        <div className="flex items-center gap-2.5 shrink-0">
          <span className="hidden xl:inline text-[12px] text-surface/80 font-semibold">
            {user.full_name} ({user.employee_code})
          </span>
          <button
            type="button"
            onClick={logout}
            title="Single Logout across all 8 modules"
            className="inline-flex items-center gap-1 bg-surface/10 hover:bg-danger text-surface px-2.5 py-1 text-[11px] font-bold cursor-pointer transition-colors"
          >
            <LogOut className="w-3 h-3" />
            <span className="hidden sm:inline">Logout</span>
          </button>
        </div>
      )}
    </div>
  );
}
