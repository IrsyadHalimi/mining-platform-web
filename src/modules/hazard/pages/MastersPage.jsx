import { useEffect, useState } from 'react';
import { Building2, Layers, MapPin, Pencil, Plus, Save, X } from 'lucide-react';
import { apiRequest } from '../api/client';
import { Badge, Button, Heading, Icon, Surface, TextInput } from '@shared/components/atoms';
import { FormField, Pagination, SearchableSelect } from '@shared/components/molecules';
import { DataTable } from '@shared/components/organisms';
import { useToast } from '@shared/context/ToastContext';
import { usePaginatedQuery } from '../hooks/usePaginatedQuery';
import { usePersistedState } from '../hooks/usePersistedState';

export function MastersPage() {
  const toast = useToast();
  const [tab, setTab] = usePersistedState('masters_subtab', 'areas');
  const [sites, setSites] = useState([]);
  const [users, setUsers] = useState([]);
  const [saving, setSaving] = useState(false);

  const reloadDropdowns = () => {
    Promise.all([
      apiRequest('/masters/sites', { params: { page_size: 100 } }),
      apiRequest('/users', { params: { page_size: 100 } }),
    ])
      .then(([s, u]) => {
        setSites(s.items || []);
        setUsers(u.items || []);
      })
      .catch((err) => toast.error(err.message || 'Failed to load master dropdowns.'));
  };

  useEffect(() => {
    reloadDropdowns();
  }, []);

  const areasQ = usePaginatedQuery('/masters/areas', { pageSize: 10, enabled: tab === 'areas' });
  const sitesQ = usePaginatedQuery('/masters/sites', { pageSize: 10, enabled: tab === 'sites' });
  const deptsQ = usePaginatedQuery('/masters/departments', { pageSize: 10, enabled: tab === 'departments' });

  // Area form (Create & Edit PIC)
  const [editingArea, setEditingArea] = useState(null);
  const [areaForm, setAreaForm] = useState({ code: '', name: '', site_id: '', pic_user_id: '', description: '' });
  const [siteForm, setSiteForm] = useState({ code: '', name: '', region: '' });
  const [deptForm, setDeptForm] = useState({ code: '', name: '' });

  const handleSaveArea = async (e) => {
    e.preventDefault();
    if (!areaForm.site_id) {
      toast.warning('Please select a Site first.');
      return;
    }
    setSaving(true);
    try {
      if (editingArea) {
        await apiRequest(`/masters/areas/${editingArea.id}`, {
          method: 'PATCH',
          body: {
            name: areaForm.name.trim(),
            site_id: areaForm.site_id,
            pic_user_id: areaForm.pic_user_id || null,
            description: areaForm.description || null,
          },
        });
        toast.success(`Area ${areaForm.name} updated successfully.`);
        setEditingArea(null);
      } else {
        await apiRequest('/masters/areas', {
          method: 'POST',
          body: {
            code: areaForm.code.trim(),
            name: areaForm.name.trim(),
            site_id: areaForm.site_id,
            pic_user_id: areaForm.pic_user_id || null,
            description: areaForm.description || null,
          },
        });
        toast.success(`Area ${areaForm.name} added successfully.`);
      }
      setAreaForm({ code: '', name: '', site_id: areaForm.site_id, pic_user_id: '', description: '' });
      areasQ.refetch();
    } catch (err) {
      toast.error(err.message || 'Failed to save area.');
    } finally {
      setSaving(false);
    }
  };

  const startEditArea = (row) => {
    setEditingArea(row);
    setAreaForm({
      code: row.code,
      name: row.name,
      site_id: row.site_id || '',
      pic_user_id: row.pic_user_id || '',
      description: row.description || '',
    });
  };

  const submitSimple = async (e, endpoint, body, onSuccess, label) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiRequest(endpoint, { method: 'POST', body });
      onSuccess();
      toast.success(`${label} added successfully.`);
      reloadDropdowns();
    } catch (err) {
      toast.error(err.message || `Failed to save ${label.toLowerCase()}.`);
    } finally {
      setSaving(false);
    }
  };

  const siteOpts = sites.map((s) => ({ value: s.id, label: `${s.code} — ${s.name}` }));
  const userOpts = users.map((u) => ({
    value: u.id,
    label: u.full_name,
    description: `${u.employee_code} • ${(u.roles || []).map((r) => r.name).join(', ')}`,
  }));

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap gap-2">
        {[
          { key: 'areas', label: 'Areas & Area PICs', icon: MapPin },
          { key: 'sites', label: 'Sites', icon: Building2 },
          { key: 'departments', label: 'Departments', icon: Layers },
        ].map((t) => (
          <Button
            key={t.key}
            variant={tab === t.key ? 'primary' : 'white'}
            onClick={() => setTab(t.key)}
            leftIcon={<Icon as={t.icon} size="sm" />}
          >
            {t.label}
          </Button>
        ))}
      </div>

      {/* 1. AREAS & AREA PICs */}
      {tab === 'areas' && (
        <>
          <Surface elevation="sm" className="p-5 flex flex-col gap-4 relative z-20">
            <div className="flex items-center justify-between gap-2">
              <Heading as="h2" size="lg">
                {editingArea ? `Edit Area & PIC — ${editingArea.code}` : 'Add Operational Area & Assign Area PIC'}
              </Heading>
              {editingArea && (
                <Button
                  variant="ghost"
                  size="sm"
                  leftIcon={<Icon as={X} size={14} />}
                  onClick={() => {
                    setEditingArea(null);
                    setAreaForm({ code: '', name: '', site_id: '', pic_user_id: '', description: '' });
                  }}
                >
                  Cancel Edit
                </Button>
              )}
            </div>
            <form onSubmit={handleSaveArea} className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-3 items-end">
              <FormField label="Area Code" required>
                <TextInput
                  value={areaForm.code}
                  onChange={(e) => setAreaForm((p) => ({ ...p, code: e.target.value }))}
                  placeholder="AREA-WH01"
                  disabled={Boolean(editingArea)}
                  required
                />
              </FormField>
              <FormField label="Area Name" required>
                <TextInput
                  value={areaForm.name}
                  onChange={(e) => setAreaForm((p) => ({ ...p, name: e.target.value }))}
                  placeholder="Main Warehouse Yard"
                  required
                />
              </FormField>
              <FormField label="Site" required>
                <SearchableSelect
                  options={siteOpts}
                  value={areaForm.site_id}
                  onChange={(v) => setAreaForm((p) => ({ ...p, site_id: v }))}
                  placeholder="Select Site"
                />
              </FormField>
              <FormField label="Area PIC (Person in Charge)">
                <SearchableSelect
                  options={userOpts}
                  value={areaForm.pic_user_id}
                  onChange={(v) => setAreaForm((p) => ({ ...p, pic_user_id: v }))}
                  placeholder="Select Area PIC"
                />
              </FormField>
              <FormField label="Description">
                <TextInput
                  value={areaForm.description}
                  onChange={(e) => setAreaForm((p) => ({ ...p, description: e.target.value }))}
                  placeholder="Area scope / zone notes"
                />
              </FormField>
              <Button
                type="submit"
                variant="primary"
                disabled={saving}
                leftIcon={<Icon as={editingArea ? Save : Plus} size="sm" />}
              >
                {editingArea ? 'Update' : 'Save Area'}
              </Button>
            </form>
          </Surface>

          <DataTable
            title={`Operational Areas (${areasQ.total})`}
            loading={areasQ.loading}
            data={areasQ.items}
            columns={[
              { key: 'code', label: 'Code', render: (v) => <span className="font-bold text-brand">{v}</span> },
              { key: 'name', label: 'Area Name' },
              { key: 'site_name', label: 'Site' },
              {
                key: 'pic_name',
                label: 'Area PIC',
                render: (v, r) =>
                  v ? (
                    <div>
                      <div className="font-bold text-ink">{v}</div>
                      <div className="text-[12px] text-ink-muted">{r.pic_email}</div>
                    </div>
                  ) : (
                    <Badge variant="muted">Unassigned</Badge>
                  ),
              },
              { key: 'description', label: 'Description', render: (v) => v || '-' },
              {
                key: 'actions',
                label: 'Actions',
                render: (_, r) => (
                  <Button
                    variant="white"
                    size="sm"
                    leftIcon={<Icon as={Pencil} size={13} />}
                    onClick={() => startEditArea(r)}
                  >
                    Edit PIC
                  </Button>
                ),
              },
            ]}
            footer={
              <Pagination
                page={areasQ.page}
                totalPages={areasQ.totalPages}
                total={areasQ.total}
                pageSize={areasQ.pageSize}
                onPageChange={areasQ.setPage}
              />
            }
          />
        </>
      )}

      {/* 2. SITES */}
      {tab === 'sites' && (
        <>
          <Surface elevation="sm" className="p-5 flex flex-col gap-4">
            <Heading as="h2" size="lg">Add Site</Heading>
            <form
              onSubmit={(e) =>
                submitSimple(
                  e,
                  '/masters/sites',
                  siteForm,
                  () => {
                    setSiteForm({ code: '', name: '', region: '' });
                    sitesQ.refetch();
                  },
                  'Site'
                )
              }
              className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end"
            >
              <FormField label="Site Code" required>
                <TextInput value={siteForm.code} onChange={(e) => setSiteForm((p) => ({ ...p, code: e.target.value }))} placeholder="SITE-BTM" required />
              </FormField>
              <FormField label="Site Name" required>
                <TextInput value={siteForm.name} onChange={(e) => setSiteForm((p) => ({ ...p, name: e.target.value }))} placeholder="Pit Bontang" required />
              </FormField>
              <FormField label="Region">
                <TextInput value={siteForm.region} onChange={(e) => setSiteForm((p) => ({ ...p, region: e.target.value }))} placeholder="East Kalimantan" />
              </FormField>
              <Button type="submit" variant="primary" disabled={saving} leftIcon={<Icon as={Plus} size="sm" />}>
                Save Site
              </Button>
            </form>
          </Surface>
          <DataTable
            title={`Sites (${sitesQ.total})`}
            loading={sitesQ.loading}
            data={sitesQ.items}
            columns={[
              { key: 'code', label: 'Code', render: (v) => <span className="font-bold text-brand">{v}</span> },
              { key: 'name', label: 'Site Name' },
              { key: 'region', label: 'Region', render: (v) => v || '-' },
              { key: 'is_active', label: 'Status', render: (v) => <Badge variant={v ? 'blue' : 'muted'}>{v ? 'Active' : 'Inactive'}</Badge> },
            ]}
            footer={<Pagination page={sitesQ.page} totalPages={sitesQ.totalPages} total={sitesQ.total} pageSize={sitesQ.pageSize} onPageChange={sitesQ.setPage} />}
          />
        </>
      )}

      {/* 3. DEPARTMENTS */}
      {tab === 'departments' && (
        <>
          <Surface elevation="sm" className="p-5 flex flex-col gap-4">
            <Heading as="h2" size="lg">Add Department</Heading>
            <form
              onSubmit={(e) =>
                submitSimple(
                  e,
                  '/masters/departments',
                  deptForm,
                  () => {
                    setDeptForm({ code: '', name: '' });
                    deptsQ.refetch();
                  },
                  'Department'
                )
              }
              className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end"
            >
              <FormField label="Department Code" required>
                <TextInput value={deptForm.code} onChange={(e) => setDeptForm((p) => ({ ...p, code: e.target.value }))} placeholder="LOG" required />
              </FormField>
              <FormField label="Department Name" required>
                <TextInput value={deptForm.name} onChange={(e) => setDeptForm((p) => ({ ...p, name: e.target.value }))} placeholder="Logistics & Supply" required />
              </FormField>
              <Button type="submit" variant="primary" disabled={saving} leftIcon={<Icon as={Plus} size="sm" />}>
                Save Department
              </Button>
            </form>
          </Surface>
          <DataTable
            title={`Departments (${deptsQ.total})`}
            loading={deptsQ.loading}
            data={deptsQ.items}
            columns={[
              { key: 'code', label: 'Code', render: (v) => <span className="font-bold text-brand">{v}</span> },
              { key: 'name', label: 'Department Name' },
              { key: 'is_active', label: 'Status', render: (v) => <Badge variant={v ? 'blue' : 'muted'}>{v ? 'Active' : 'Inactive'}</Badge> },
            ]}
            footer={<Pagination page={deptsQ.page} totalPages={deptsQ.totalPages} total={deptsQ.total} pageSize={deptsQ.pageSize} onPageChange={deptsQ.setPage} />}
          />
        </>
      )}
    </div>
  );
}
