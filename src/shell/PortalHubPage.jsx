import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  KeyRound,
  Plus,
  RefreshCw,
  Server,
  UserCheck,
  Users,
  UserX,
} from 'lucide-react';
import { MODULE_BY_SLUG, MODULES } from '@modules/registry';
import { GATEWAY_URL } from '@shared/api/createServiceClient';
import { usePlatformAuth } from '@shared/context/PlatformAuthContext';

export function PortalHubPage({ onNavigate }) {
  const { user, hasPermission } = usePlatformAuth();
  const isAdmin = hasPermission('rbac:manage');

  const [tab, setTab] = useState('apps');
  const [health, setHealth] = useState(null);
  const [loadingHealth, setLoadingHealth] = useState(false);
  const [healthError, setHealthError] = useState('');
  const [lastChecked, setLastChecked] = useState('');

  const [eventData, setEventData] = useState({ redis_status: 'UNKNOWN', channels: [], items: [] });
  const [loadingEvents, setLoadingEvents] = useState(false);

  const [dirUsers, setDirUsers] = useState([]);
  const [dirMeta, setDirMeta] = useState({ sites: [], departments: [], roles: [] });
  const [dirMsg, setDirMsg] = useState('');
  const [showAddUser, setShowAddUser] = useState(false);
  const [newUser, setNewUser] = useState({
    employee_code: '',
    full_name: '',
    email: '',
    position_title: '',
    password: 'password123',
    site_id: '',
    department_id: '',
    role_id: '',
  });

  const loadHealth = useCallback(async () => {
    setLoadingHealth(true);
    setHealthError('');
    try {
      const res = await fetch(`${GATEWAY_URL}/gateway/health`, { credentials: 'include' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setHealth(await res.json());
      setLastChecked(new Date().toLocaleTimeString());
    } catch {
      setHealthError(`Cannot reach BFF API Gateway at ${GATEWAY_URL}. Run .\\start-all.cmd first.`);
    } finally {
      setLoadingHealth(false);
    }
  }, []);

  const loadEvents = useCallback(async () => {
    setLoadingEvents(true);
    try {
      const res = await fetch(`${GATEWAY_URL}/gateway/events?limit=30`, { credentials: 'include' });
      if (res.ok) setEventData(await res.json());
    } catch {
      // Ignore
    } finally {
      setLoadingEvents(false);
    }
  }, []);

  const loadDirectory = useCallback(async () => {
    if (!isAdmin) return;
    try {
      const [uRes, mRes] = await Promise.all([
        fetch(`${GATEWAY_URL}/svc/identity/api/v1/users`, { credentials: 'include' }),
        fetch(`${GATEWAY_URL}/svc/identity/api/v1/directory/meta`, { credentials: 'include' }),
      ]);
      if (uRes.ok) setDirUsers((await uRes.json()).items || []);
      if (mRes.ok) {
        const meta = await mRes.json();
        setDirMeta(meta);
        setNewUser((p) => ({
          ...p,
          site_id: p.site_id || meta.sites?.[0]?.id || '',
          department_id: p.department_id || meta.departments?.[0]?.id || '',
          role_id: p.role_id || meta.roles?.[0]?.id || '',
        }));
      }
    } catch {
      // Ignore
    }
  }, [isAdmin]);

  useEffect(() => {
    loadHealth();
  }, [loadHealth]);

  useEffect(() => {
    if (tab === 'events') loadEvents();
    if (tab === 'directory' && isAdmin) loadDirectory();
  }, [tab, isAdmin, loadEvents, loadDirectory]);

  const handleCreateUser = async (e) => {
    e.preventDefault();
    setDirMsg('');
    try {
      const res = await fetch(`${GATEWAY_URL}/svc/identity/api/v1/users`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          employee_code: newUser.employee_code,
          full_name: newUser.full_name,
          email: newUser.email,
          position_title: newUser.position_title,
          password: newUser.password,
          site_id: newUser.site_id || null,
          department_id: newUser.department_id || null,
          role_ids: newUser.role_id ? [newUser.role_id] : [],
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.detail || 'Failed to create SSO user.');
      setDirMsg(`SSO User "${data.full_name}" (${data.employee_code}) created — active across all 8 modules!`);
      setShowAddUser(false);
      setNewUser((p) => ({ ...p, employee_code: '', full_name: '', email: '', position_title: '' }));
      loadDirectory();
    } catch (err) {
      setDirMsg(`Error: ${err.message}`);
    }
  };

  const handleToggleActive = async (u) => {
    try {
      const res = await fetch(`${GATEWAY_URL}/svc/identity/api/v1/users/${u.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ is_active: !u.is_active }),
      });
      if (res.ok) {
        setDirMsg(`User ${u.full_name} is now ${!u.is_active ? 'ACTIVE' : 'DEACTIVATED'}.`);
        loadDirectory();
      }
    } catch {
      // Ignore
    }
  };

  const services =
    health?.services ||
    MODULES.map((m) => ({
      slug: m.slug,
      brand: m.brand,
      name: m.name,
      category: m.category,
      description: m.name,
      gateway_api_base: `${GATEWAY_URL}/svc/${m.slug}/api/v1`,
      status: 'UNKNOWN',
      latency_ms: 0,
    }));
  const idp = health?.identity_provider;

  return (
    <main className="max-w-[1280px] mx-auto px-5 sm:px-8 py-7 flex flex-col gap-6 page-enter">
      {/* Navigation Tabs & Live Platform Status */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setTab('apps')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-[13px] font-bold cursor-pointer ${
              tab === 'apps' ? 'bg-brand text-surface shadow-xs' : 'bg-surface text-ink shadow-xs'
            }`}
          >
            <Server className="w-4 h-4" />
            Modules &amp; Health ({health?.up_count ?? 0}/{health?.total_services ?? MODULES.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('events')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-[13px] font-bold cursor-pointer ${
              tab === 'events' ? 'bg-brand text-surface shadow-xs' : 'bg-surface text-ink shadow-xs'
            }`}
          >
            <Activity className="w-4 h-4" />
            Redis Event Bus ({health?.redis_event_bus?.events_logged ?? eventData.items.length})
          </button>
          {isAdmin && (
            <button
              type="button"
              onClick={() => setTab('directory')}
              className={`inline-flex items-center gap-2 px-4 py-2 text-[13px] font-bold cursor-pointer ${
                tab === 'directory' ? 'bg-brand text-surface shadow-xs' : 'bg-surface text-ink shadow-xs'
              }`}
            >
              <Users className="w-4 h-4" />
              Centralized Identity Directory
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {health?.redis_event_bus && (
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-bold ${
                health.redis_event_bus.status === 'UP' ? 'bg-sky-tint text-brand' : 'bg-danger-soft text-danger'
              }`}
            >
              <Activity className="w-3.5 h-3.5" />
              Redis: {health.redis_event_bus.status}
            </span>
          )}
          {idp && (
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-bold ${
                idp.status === 'UP' ? 'bg-sky-tint text-brand' : 'bg-danger-soft text-danger'
              }`}
            >
              <KeyRound className="w-3.5 h-3.5" />
              Identity RS256: {idp.status} ({idp.latency_ms}ms)
            </span>
          )}
          <button
            type="button"
            onClick={loadHealth}
            disabled={loadingHealth}
            className="inline-flex items-center gap-1.5 bg-surface shadow-xs px-3 py-1.5 text-[12px] font-bold text-brand hover:bg-sky-tint cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingHealth ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {healthError && (
        <div className="bg-surface shadow-sm p-4 border-l-4 border-danger text-danger text-[13px] font-bold">
          {healthError}
        </div>
      )}

      {tab === 'apps' && (
        <>
          <section className="bg-surface shadow-sm p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase text-brand bg-sky-tint px-2.5 py-1 mb-1.5">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Unified Modular Monolith SPA &bull; Single Sign-On Active
              </div>
              <h1 className="text-[20px] font-extrabold text-ink">
                Welcome, {user?.full_name} — Select any operational module below
              </h1>
              <p className="text-[13px] text-ink-muted mt-0.5">
                All 8 mining modules run inside this single Clarity Grid workspace with lazy-loaded code splitting and isolated backend microservices.
              </p>
            </div>
            {lastChecked && (
              <div className="text-[12px] text-ink-muted">
                Last checked: <strong className="text-ink">{lastChecked}</strong>
              </div>
            )}
          </section>

          <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {services.map((svc) => {
              const mod = MODULE_BY_SLUG[svc.slug];
              const IconComp = mod?.icon || Server;
              const isUp = svc.status === 'UP';
              return (
                <div key={svc.slug} className="bg-surface shadow-sm p-5 flex flex-col gap-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-sky-tint text-brand flex items-center justify-center shrink-0">
                        <IconComp className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="text-[11px] font-bold uppercase text-ink-muted">{svc.category}</div>
                        <h2 className="text-[16px] font-extrabold text-ink">{svc.brand}</h2>
                      </div>
                    </div>
                    <span
                      className={`px-2.5 py-1 text-[11px] font-extrabold ${
                        isUp ? 'bg-sky-tint text-brand' : 'bg-canvas text-ink-muted'
                      }`}
                    >
                      {isUp ? `ONLINE • ${svc.latency_ms}ms` : 'OFFLINE'}
                    </span>
                  </div>

                  <div>
                    <div className="font-bold text-[14px] text-ink">{svc.name}</div>
                    <p className="text-[13px] text-ink-muted mt-1 leading-relaxed">{svc.description}</p>
                  </div>

                  <div className="bg-canvas p-2.5 text-[11px] font-mono text-ink-secondary">
                    <div>{svc.gateway_api_base}</div>
                    {svc.backend_port && (
                      <div className="text-ink-muted">
                        Backend :{svc.backend_port} &bull; Route /{svc.slug} &bull; DB {svc.database}
                      </div>
                    )}
                  </div>

                  <div className="mt-auto flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => onNavigate(`/${svc.slug}`)}
                      className="inline-flex items-center justify-center gap-1.5 flex-1 bg-brand text-surface px-3.5 py-2 text-[13px] font-bold hover:bg-brand-hover cursor-pointer"
                    >
                      Open {svc.brand}
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                    <a
                      href={`${GATEWAY_URL}/svc/${svc.slug}/docs`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 bg-canvas text-brand px-3 py-2 text-[12px] font-bold hover:bg-sky-tint"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      API
                    </a>
                  </div>
                </div>
              );
            })}
          </section>
        </>
      )}

      {tab === 'events' && (
        <section className="flex flex-col gap-5">
          <div className="bg-surface shadow-sm p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-[18px] font-extrabold text-ink">
                Redis Pub/Sub Cross-Service Event Bus ({eventData.redis_status})
              </h2>
              <p className="text-[13px] text-ink-muted mt-0.5">
                Real-time automated synchronization between Identity, Recruitment, Leave, Fit-To-Work, Camp, and Permit Cards.
              </p>
            </div>
            <button
              type="button"
              onClick={loadEvents}
              disabled={loadingEvents}
              className="inline-flex items-center gap-1.5 bg-brand text-surface px-4 py-2 text-[12px] font-bold cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingEvents ? 'animate-spin' : ''}`} />
              Refresh Feed
            </button>
          </div>
          <div className="bg-surface shadow-sm overflow-x-auto">
            {eventData.items.length === 0 ? (
              <div className="p-6 text-[13px] text-ink-muted">No cross-service events recorded yet.</div>
            ) : (
              <table className="w-full text-left border-collapse text-[12px]">
                <thead className="bg-canvas text-ink-muted uppercase text-[11px]">
                  <tr>
                    <th className="p-3">Time (UTC)</th>
                    <th className="p-3">Event Type</th>
                    <th className="p-3">Source Service</th>
                    <th className="p-3">Payload</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-canvas">
                  {eventData.items.map((ev) => (
                    <tr key={ev.event_id}>
                      <td className="p-3 font-mono">{ev.timestamp}</td>
                      <td className="p-3 font-bold text-brand">{ev.event_type}</td>
                      <td className="p-3">{ev.source}</td>
                      <td className="p-3 font-mono text-[11px]">{JSON.stringify(ev.payload)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </section>
      )}

      {tab === 'directory' && isAdmin && (
        <section className="flex flex-col gap-5">
          <div className="bg-surface shadow-sm p-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-[18px] font-extrabold text-ink">Centralized Identity Directory</h2>
              <p className="text-[13px] text-ink-muted">
                Single source of truth (`mining_identity_db`) — changes apply instantly across all 8 modules.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowAddUser((v) => !v)}
              className="inline-flex items-center gap-1.5 bg-brand text-surface px-4 py-2 text-[13px] font-bold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              {showAddUser ? 'Close Form' : 'Add SSO User'}
            </button>
          </div>

          {dirMsg && <div className="bg-sky-tint text-brand p-3.5 text-[13px] font-bold">{dirMsg}</div>}

          {showAddUser && (
            <form onSubmit={handleCreateUser} className="bg-surface shadow-md p-5 grid grid-cols-1 md:grid-cols-4 gap-3.5 items-end">
              <div>
                <label className="block text-[12px] font-bold mb-1">Employee ID</label>
                <input value={newUser.employee_code} onChange={(e) => setNewUser((p) => ({ ...p, employee_code: e.target.value }))} placeholder="EMP-099" required className="w-full bg-canvas px-3 py-2 text-[13px]" />
              </div>
              <div>
                <label className="block text-[12px] font-bold mb-1">Full Name</label>
                <input value={newUser.full_name} onChange={(e) => setNewUser((p) => ({ ...p, full_name: e.target.value }))} placeholder="Andi Saputra" required className="w-full bg-canvas px-3 py-2 text-[13px]" />
              </div>
              <div>
                <label className="block text-[12px] font-bold mb-1">Work Email</label>
                <input type="email" value={newUser.email} onChange={(e) => setNewUser((p) => ({ ...p, email: e.target.value }))} placeholder="andi@mining.co.id" required className="w-full bg-canvas px-3 py-2 text-[13px]" />
              </div>
              <div>
                <label className="block text-[12px] font-bold mb-1">Password</label>
                <input type="password" value={newUser.password} onChange={(e) => setNewUser((p) => ({ ...p, password: e.target.value }))} required className="w-full bg-canvas px-3 py-2 text-[13px]" />
              </div>
              <div>
                <label className="block text-[12px] font-bold mb-1">Site</label>
                <select value={newUser.site_id} onChange={(e) => setNewUser((p) => ({ ...p, site_id: e.target.value }))} className="w-full bg-canvas px-3 py-2 text-[13px]">
                  {dirMeta.sites.map((s) => <option key={s.id} value={s.id}>{s.code} — {s.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-[12px] font-bold mb-1">Department</label>
                <select value={newUser.department_id} onChange={(e) => setNewUser((p) => ({ ...p, department_id: e.target.value }))} className="w-full bg-canvas px-3 py-2 text-[13px]">
                  {dirMeta.departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-[12px] font-bold mb-1">Role</label>
                <select value={newUser.role_id} onChange={(e) => setNewUser((p) => ({ ...p, role_id: e.target.value }))} className="w-full bg-canvas px-3 py-2 text-[13px]">
                  {dirMeta.roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
                </select>
              </div>
              <button type="submit" className="bg-brand text-surface py-2 px-4 font-bold text-[13px] cursor-pointer">
                Save SSO User
              </button>
            </form>
          )}

          <div className="bg-surface shadow-sm overflow-x-auto">
            <table className="w-full text-left border-collapse text-[13px]">
              <thead>
                <tr className="bg-canvas text-ink-muted text-[11px] uppercase">
                  <th className="p-3.5">NIK / Name</th>
                  <th className="p-3.5">Email</th>
                  <th className="p-3.5">Roles</th>
                  <th className="p-3.5">Status</th>
                  <th className="p-3.5">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-canvas">
                {dirUsers.map((u) => (
                  <tr key={u.id}>
                    <td className="p-3.5">
                      <div className="font-bold text-ink">{u.full_name}</div>
                      <div className="text-[11px] text-ink-muted">{u.employee_code}</div>
                    </td>
                    <td className="p-3.5">{u.email}</td>
                    <td className="p-3.5">
                      <div className="flex flex-wrap gap-1">
                        {(u.roles || []).map((r) => (
                          <span key={r.id} className="bg-sky-tint text-brand px-2 py-0.5 text-[11px] font-bold">{r.name}</span>
                        ))}
                      </div>
                    </td>
                    <td className="p-3.5">
                      <span className={`px-2 py-0.5 text-[11px] font-bold ${u.is_active ? 'bg-sky-tint text-brand' : 'bg-danger-soft text-danger'}`}>
                        {u.is_active ? 'ACTIVE' : 'INACTIVE'}
                      </span>
                    </td>
                    <td className="p-3.5">
                      <button type="button" onClick={() => handleToggleActive(u)} className="inline-flex items-center gap-1 bg-canvas px-2.5 py-1 text-[12px] font-bold text-ink hover:bg-sky-tint cursor-pointer">
                        {u.is_active ? <UserX className="w-3.5 h-3.5 text-danger" /> : <UserCheck className="w-3.5 h-3.5 text-brand" />}
                        {u.is_active ? 'Deactivate' : 'Activate'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </main>
  );
}
