import { useCallback, useEffect, useState } from 'react';
import {
  LayoutGrid,
  Plus,
  UserCheck,
  Users,
  UserX,
} from 'lucide-react';
import { MODULES } from '@modules/registry';
import { GATEWAY_URL } from '@shared/api/createServiceClient';
import { usePlatformAuth } from '@shared/context/PlatformAuthContext';

export function PortalHubPage({ onNavigate }) {
  const { user, hasPermission } = usePlatformAuth();
  const isAdmin = hasPermission('rbac:manage');

  const [tab, setTab] = useState('apps');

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
    if (tab === 'directory' && isAdmin) loadDirectory();
  }, [tab, isAdmin, loadDirectory]);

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
      if (!res.ok) throw new Error(data?.detail || 'Failed to create user.');
      setDirMsg(`User "${data.full_name}" (${data.employee_code}) created successfully.`);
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

  return (
    <main className="max-w-[1280px] mx-auto px-5 sm:px-8 py-7 flex flex-col gap-6 page-enter">
      {isAdmin && (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setTab('apps')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-[13px] font-bold cursor-pointer transition-colors ${
              tab === 'apps' ? 'bg-brand text-surface shadow-xs' : 'bg-surface text-ink shadow-xs hover:bg-sky-tint'
            }`}
          >
            <LayoutGrid className="w-4 h-4" />
            Modules
          </button>
          <button
            type="button"
            onClick={() => setTab('directory')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-[13px] font-bold cursor-pointer transition-colors ${
              tab === 'directory' ? 'bg-brand text-surface shadow-xs' : 'bg-surface text-ink shadow-xs hover:bg-sky-tint'
            }`}
          >
            <Users className="w-4 h-4" />
            User Directory
          </button>
        </div>
      )}

      {tab === 'apps' && (
        <>
          <section className="bg-surface shadow-sm p-5 sm:p-6">
            <h1 className="text-[20px] font-extrabold text-ink">
              Welcome, {user?.full_name}
            </h1>
            <p className="text-[13px] text-ink-muted mt-1">
              Select a module below to open your workspace.
            </p>
          </section>

          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {MODULES.map((mod) => {
              const IconComp = mod.icon;
              return (
                <button
                  key={mod.slug}
                  type="button"
                  onClick={() => onNavigate(mod.path)}
                  className="bg-surface shadow-sm hover:shadow-md hover:bg-sky-tint/40 p-5 text-left flex flex-col gap-3.5 cursor-pointer transition-all group focus-shadow"
                >
                  <div className="w-11 h-11 bg-sky-tint text-brand group-hover:bg-brand group-hover:text-surface flex items-center justify-center shrink-0 transition-colors">
                    <IconComp className="w-5 h-5" />
                  </div>
                  <div className="flex flex-col gap-1">
                    <h2 className="text-[16px] font-extrabold text-ink group-hover:text-brand transition-colors">
                      {mod.brand}
                    </h2>
                    <p className="text-[13px] text-ink-muted leading-snug">
                      {mod.description}
                    </p>
                  </div>
                </button>
              );
            })}
          </section>
        </>
      )}

      {tab === 'directory' && isAdmin && (
        <section className="flex flex-col gap-5">
          <div className="bg-surface shadow-sm p-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-[18px] font-extrabold text-ink">User Directory</h2>
              <p className="text-[13px] text-ink-muted">
                Manage user accounts and role assignments across all modules.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowAddUser((v) => !v)}
              className="inline-flex items-center gap-1.5 bg-brand text-surface px-4 py-2 text-[13px] font-bold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              {showAddUser ? 'Close Form' : 'Add User'}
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
                Save User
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
