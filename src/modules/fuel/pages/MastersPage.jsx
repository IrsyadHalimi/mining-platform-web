import { useCallback, useEffect, useState } from 'react';
import { Building2, Cog, Database, Layers, Plus, Truck } from 'lucide-react';
import { apiRequest } from '../api/client';
import {
  Badge,
  Button,
  DateInput,
  Heading,
  Icon,
  NumberInput,
  Surface,
  TextInput,
} from '@shared/components/atoms';
import { FormField, SearchableSelect } from '@shared/components/molecules';
import { useToast } from '@shared/context/ToastContext';
import {
  OPERATIONAL_STATUS_OPTIONS,
  SHIFT_OPTIONS,
  STOCK_TAKE_TYPE_OPTIONS,
  STORAGE_TYPE_LABELS,
  formatDateTime,
  formatMeter,
  formatQty,
  getStatusBadgeVariant,
  todayISO,
} from '../utils/format';

export function MastersPage() {
  const toast = useToast();
  const [subTab, setSubTab] = useState('storages');

  const [sites, setSites] = useState([]);
  const [fuelTypes, setFuelTypes] = useState([]);
  const [pitLocations, setPitLocations] = useState([]);
  const [storages, setStorages] = useState([]);
  const [models, setModels] = useState([]);
  const [units, setUnits] = useState([]);
  const [vendors, setVendors] = useState([]);
  const [stockTakes, setStockTakes] = useState([]);
  const [showForm, setShowForm] = useState(false);

  const [newStorage, setNewStorage] = useState({
    site_id: '',
    fuel_type_id: '',
    pit_location_id: '',
    storage_code: '',
    name: '',
    storage_type: 'PIT_TANK',
    station_code: 'GW01',
    capacity_liters: '50000',
    minimum_stock_liters: '5000',
    current_flow_meter: '0',
  });

  const [newModel, setNewModel] = useState({
    model_code: '',
    brand: 'KOMATSU',
    model_name: '',
    equipment_type: 'DUMP_TRUCK',
    fleet_category: 'PRODUCTION',
    tank_capacity_liters: '1000',
    budget_fuel_rate_l_per_hm: '65',
    max_liters_per_interval: '1200',
    refuel_interval_days: '1',
  });

  const [newUnit, setNewUnit] = useState({
    site_id: '',
    model_id: '',
    default_pit_location_id: '',
    sap_code: '',
    unit_code: '',
    technical_id: '',
    current_hour_meter: '0',
    operational_status: 'READY',
  });

  const [newVendor, setNewVendor] = useState({
    code: '',
    name: '',
    tax_id: '',
    contact_person: '',
    contact_phone: '',
  });

  const [newStockTake, setNewStockTake] = useState({
    storage_id: '',
    stock_take_type: 'SHIFT_SOUNDING',
    mining_date: todayISO(),
    shift: 'DAY',
    opening_quantity_liters: '0',
    physical_sounding_liters: '',
    sounding_mm: '',
    notes: '',
  });

  const loadAll = useCallback(async () => {
    try {
      const [si, ft, pl, st, em, un, vn, sk] = await Promise.all([
        apiRequest('/masters/sites', { params: { page_size: 50 } }),
        apiRequest('/masters/fuel-types'),
        apiRequest('/masters/pit-locations', { params: { page_size: 100 } }),
        apiRequest('/masters/storages', { params: { page_size: 100 } }),
        apiRequest('/masters/equipment-models', { params: { page_size: 100 } }),
        apiRequest('/masters/units', { params: { page_size: 200 } }),
        apiRequest('/masters/vendors', { params: { page_size: 100 } }),
        apiRequest('/masters/stock-takes', { params: { page_size: 100 } }),
      ]);
      const siteList = si.items || [];
      const ftList = Array.isArray(ft) ? ft : ft.items || [];
      const modelList = em.items || [];

      setSites(siteList);
      setFuelTypes(ftList);
      setPitLocations(pl.items || []);
      setStorages(st.items || []);
      setModels(modelList);
      setUnits(un.items || []);
      setVendors(vn.items || []);
      setStockTakes(sk.items || []);

      if (siteList[0]) {
        setNewStorage((p) => ({
          ...p,
          site_id: p.site_id || siteList[0].id,
          fuel_type_id: p.fuel_type_id || ftList[0]?.id || '',
        }));
        setNewUnit((p) => ({
          ...p,
          site_id: p.site_id || siteList[0].id,
          model_id: p.model_id || modelList[0]?.id || '',
        }));
      }
    } catch (err) {
      toast.error(err.message || 'Failed to load master data.');
    }
  }, [toast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleCreateStorage = async (e) => {
    e.preventDefault();
    try {
      await apiRequest('/masters/storages', {
        method: 'POST',
        body: {
          site_id: newStorage.site_id,
          fuel_type_id: newStorage.fuel_type_id,
          pit_location_id: newStorage.pit_location_id || null,
          storage_code: newStorage.storage_code,
          name: newStorage.name,
          storage_type: newStorage.storage_type,
          station_code: newStorage.station_code || 'GW01',
          capacity_liters: Number(newStorage.capacity_liters),
          minimum_stock_liters: Number(newStorage.minimum_stock_liters || 0),
          current_flow_meter: Number(newStorage.current_flow_meter || 0),
        },
      });
      toast.success(`Storage ${newStorage.storage_code.toUpperCase()} added.`);
      setShowForm(false);
      setNewStorage((p) => ({ ...p, storage_code: '', name: '' }));
      loadAll();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleCreateModel = async (e) => {
    e.preventDefault();
    try {
      await apiRequest('/masters/equipment-models', {
        method: 'POST',
        body: {
          ...newModel,
          tank_capacity_liters: Number(newModel.tank_capacity_liters),
          budget_fuel_rate_l_per_hm: Number(newModel.budget_fuel_rate_l_per_hm),
          max_liters_per_interval: Number(newModel.max_liters_per_interval),
          refuel_interval_days: Number(newModel.refuel_interval_days || 1),
        },
      });
      toast.success(`Equipment model ${newModel.model_code.toUpperCase()} added.`);
      setShowForm(false);
      setNewModel((p) => ({ ...p, model_code: '', model_name: '' }));
      loadAll();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleCreateUnit = async (e) => {
    e.preventDefault();
    try {
      await apiRequest('/masters/units', {
        method: 'POST',
        body: {
          site_id: newUnit.site_id,
          model_id: newUnit.model_id,
          default_pit_location_id: newUnit.default_pit_location_id || null,
          sap_code: newUnit.sap_code,
          unit_code: newUnit.unit_code,
          technical_id: newUnit.technical_id,
          current_hour_meter: Number(newUnit.current_hour_meter || 0),
          operational_status: newUnit.operational_status,
        },
      });
      toast.success(`Equipment unit ${newUnit.sap_code.toUpperCase()} added.`);
      setShowForm(false);
      setNewUnit((p) => ({ ...p, sap_code: '', unit_code: '', technical_id: '' }));
      loadAll();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleCreateVendor = async (e) => {
    e.preventDefault();
    try {
      await apiRequest('/masters/vendors', {
        method: 'POST',
        body: {
          code: newVendor.code,
          name: newVendor.name,
          tax_id: newVendor.tax_id || null,
          contact_person: newVendor.contact_person || null,
          contact_phone: newVendor.contact_phone || null,
        },
      });
      toast.success(`Vendor ${newVendor.name} added.`);
      setShowForm(false);
      setNewVendor({ code: '', name: '', tax_id: '', contact_person: '', contact_phone: '' });
      loadAll();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleCreateStockTake = async (e) => {
    e.preventDefault();
    try {
      await apiRequest('/masters/stock-takes', {
        method: 'POST',
        body: {
          storage_id: newStockTake.storage_id,
          stock_take_type: newStockTake.stock_take_type,
          mining_date: newStockTake.mining_date,
          shift: newStockTake.shift,
          opening_quantity_liters: Number(newStockTake.opening_quantity_liters || 0),
          physical_sounding_liters:
            newStockTake.physical_sounding_liters !== '' ? Number(newStockTake.physical_sounding_liters) : null,
          sounding_mm: newStockTake.sounding_mm !== '' ? Number(newStockTake.sounding_mm) : null,
          notes: newStockTake.notes || null,
        },
      });
      toast.success('Stock take / sounding snapshot recorded.');
      setShowForm(false);
      loadAll();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const siteOptions = sites.map((s) => ({ value: s.id, label: `${s.code} — ${s.name}` }));
  const fuelTypeOptions = fuelTypes.map((f) => ({ value: f.id, label: `${f.code} — ${f.name}` }));
  const pitOptions = pitLocations.map((p) => ({ value: p.id, label: `${p.code} — ${p.name}` }));
  const modelOptions = models.map((m) => ({
    value: m.id,
    label: `${m.model_code} — ${m.model_name}`,
    description: `${m.fleet_category} • ${m.budget_fuel_rate_l_per_hm} L/HM`,
  }));

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'storages', label: `Storages (${storages.length})`, icon: Database },
            { id: 'models', label: `Equipment Models (${models.length})`, icon: Cog },
            { id: 'units', label: `Equipment Units (${units.length})`, icon: Truck },
            { id: 'vendors', label: `Vendors (${vendors.length})`, icon: Building2 },
            { id: 'stocks', label: `Stock Takes (${stockTakes.length})`, icon: Layers },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setSubTab(t.id);
                setShowForm(false);
              }}
              className={`inline-flex items-center gap-2 px-4 py-2 text-[13px] font-bold cursor-pointer ${
                subTab === t.id ? 'bg-brand text-surface shadow-xs' : 'bg-surface text-ink shadow-xs hover:bg-sky-tint'
              }`}
            >
              <Icon as={t.icon} size="sm" />
              {t.label}
            </button>
          ))}
        </div>
        <Button variant="primary" onClick={() => setShowForm((v) => !v)}>
          <Icon as={Plus} size="sm" /> {showForm ? 'Close Form' : 'Add Record'}
        </Button>
      </div>

      {/* ADD STORAGE FORM */}
      {showForm && subTab === 'storages' && (
        <Surface elevation="md" className="p-5">
          <Heading as="h3" size="lg" className="mb-4">Add Fuel Storage Tank / Bowser</Heading>
          <form onSubmit={handleCreateStorage} className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
            <FormField label="Site" required>
              <SearchableSelect
                options={siteOptions}
                value={newStorage.site_id}
                onChange={(val) => setNewStorage((p) => ({ ...p, site_id: val }))}
              />
            </FormField>
            <FormField label="Fuel Type" required>
              <SearchableSelect
                options={fuelTypeOptions}
                value={newStorage.fuel_type_id}
                onChange={(val) => setNewStorage((p) => ({ ...p, fuel_type_id: val }))}
              />
            </FormField>
            <FormField label="Pit Location">
              <SearchableSelect
                options={pitOptions}
                value={newStorage.pit_location_id}
                onChange={(val) => setNewStorage((p) => ({ ...p, pit_location_id: val }))}
                placeholder="Optional area"
              />
            </FormField>
            <FormField label="Storage Code" required>
              <TextInput
                value={newStorage.storage_code}
                onChange={(e) => setNewStorage((p) => ({ ...p, storage_code: e.target.value }))}
                placeholder="PIT60"
                required
              />
            </FormField>
            <FormField label="Storage Name" required>
              <TextInput
                value={newStorage.name}
                onChange={(e) => setNewStorage((p) => ({ ...p, name: e.target.value }))}
                placeholder="Pit 60 Skid Tank"
                required
              />
            </FormField>
            <FormField label="Storage Type">
              <SearchableSelect
                options={Object.entries(STORAGE_TYPE_LABELS).map(([value, label]) => ({ value, label }))}
                value={newStorage.storage_type}
                onChange={(val) => setNewStorage((p) => ({ ...p, storage_type: val }))}
              />
            </FormField>
            <FormField label="Capacity (Liters)" required>
              <NumberInput
                value={newStorage.capacity_liters}
                onChange={(e) => setNewStorage((p) => ({ ...p, capacity_liters: e.target.value }))}
                required
              />
            </FormField>
            <FormField label="Initial Flowmeter">
              <NumberInput
                value={newStorage.current_flow_meter}
                onChange={(e) => setNewStorage((p) => ({ ...p, current_flow_meter: e.target.value }))}
              />
            </FormField>
            <Button type="submit" variant="primary">Save Storage</Button>
          </form>
        </Surface>
      )}

      {/* ADD EQUIPMENT MODEL FORM */}
      {showForm && subTab === 'models' && (
        <Surface elevation="md" className="p-5">
          <Heading as="h3" size="lg" className="mb-4">Add Equipment Model Specification</Heading>
          <form onSubmit={handleCreateModel} className="grid grid-cols-1 sm:grid-cols-4 gap-4 items-end">
            <FormField label="Model Code" required>
              <TextInput
                value={newModel.model_code}
                onChange={(e) => setNewModel((p) => ({ ...p, model_code: e.target.value }))}
                placeholder="HD465-7"
                required
              />
            </FormField>
            <FormField label="Brand" required>
              <TextInput
                value={newModel.brand}
                onChange={(e) => setNewModel((p) => ({ ...p, brand: e.target.value }))}
                required
              />
            </FormField>
            <FormField label="Model Name" required>
              <TextInput
                value={newModel.model_name}
                onChange={(e) => setNewModel((p) => ({ ...p, model_name: e.target.value }))}
                placeholder="Komatsu HD465-7"
                required
              />
            </FormField>
            <FormField label="Equipment Type" required>
              <TextInput
                value={newModel.equipment_type}
                onChange={(e) => setNewModel((p) => ({ ...p, equipment_type: e.target.value }))}
                placeholder="DUMP_TRUCK"
                required
              />
            </FormField>
            <FormField label="Fleet Category">
              <SearchableSelect
                options={[
                  { value: 'PRODUCTION', label: 'PRODUCTION' },
                  { value: 'NON_PRODUCTION', label: 'NON_PRODUCTION' },
                ]}
                value={newModel.fleet_category}
                onChange={(val) => setNewModel((p) => ({ ...p, fleet_category: val }))}
              />
            </FormField>
            <FormField label="Tank Capacity (L)" required>
              <NumberInput
                value={newModel.tank_capacity_liters}
                onChange={(e) => setNewModel((p) => ({ ...p, tank_capacity_liters: e.target.value }))}
                required
              />
            </FormField>
            <FormField label="Budget Rate (L/HM)" required>
              <NumberInput
                value={newModel.budget_fuel_rate_l_per_hm}
                onChange={(e) => setNewModel((p) => ({ ...p, budget_fuel_rate_l_per_hm: e.target.value }))}
                required
              />
            </FormField>
            <Button type="submit" variant="primary">Save Model</Button>
          </form>
        </Surface>
      )}

      {/* ADD EQUIPMENT UNIT FORM */}
      {showForm && subTab === 'units' && (
        <Surface elevation="md" className="p-5">
          <Heading as="h3" size="lg" className="mb-4">Add Equipment Unit</Heading>
          <form onSubmit={handleCreateUnit} className="grid grid-cols-1 sm:grid-cols-4 gap-4 items-end">
            <FormField label="Site" required>
              <SearchableSelect
                options={siteOptions}
                value={newUnit.site_id}
                onChange={(val) => setNewUnit((p) => ({ ...p, site_id: val }))}
              />
            </FormField>
            <FormField label="Equipment Model" required>
              <SearchableSelect
                options={modelOptions}
                value={newUnit.model_id}
                onChange={(val) => setNewUnit((p) => ({ ...p, model_id: val }))}
              />
            </FormField>
            <FormField label="SAP Code" required>
              <TextInput
                value={newUnit.sap_code}
                onChange={(e) => setNewUnit((p) => ({ ...p, sap_code: e.target.value }))}
                placeholder="HD785-05"
                required
              />
            </FormField>
            <FormField label="Unit Code" required>
              <TextInput
                value={newUnit.unit_code}
                onChange={(e) => setNewUnit((p) => ({ ...p, unit_code: e.target.value }))}
                placeholder="HD-05"
                required
              />
            </FormField>
            <FormField label="Default Pit Location">
              <SearchableSelect
                options={pitOptions}
                value={newUnit.default_pit_location_id}
                onChange={(val) => setNewUnit((p) => ({ ...p, default_pit_location_id: val }))}
                placeholder="Optional pit"
              />
            </FormField>
            <FormField label="Current Hour Meter">
              <NumberInput
                value={newUnit.current_hour_meter}
                onChange={(e) => setNewUnit((p) => ({ ...p, current_hour_meter: e.target.value }))}
              />
            </FormField>
            <FormField label="Operational Status">
              <SearchableSelect
                options={OPERATIONAL_STATUS_OPTIONS}
                value={newUnit.operational_status}
                onChange={(val) => setNewUnit((p) => ({ ...p, operational_status: val }))}
              />
            </FormField>
            <Button type="submit" variant="primary">Save Equipment Unit</Button>
          </form>
        </Surface>
      )}

      {/* ADD VENDOR FORM */}
      {showForm && subTab === 'vendors' && (
        <Surface elevation="md" className="p-5">
          <Heading as="h3" size="lg" className="mb-4">Add Approved Fuel Vendor</Heading>
          <form onSubmit={handleCreateVendor} className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
            <FormField label="Vendor Code" required>
              <TextInput
                value={newVendor.code}
                onChange={(e) => setNewVendor((p) => ({ ...p, code: e.target.value }))}
                placeholder="VND-SHELL"
                required
              />
            </FormField>
            <FormField label="Vendor Name" required>
              <TextInput
                value={newVendor.name}
                onChange={(e) => setNewVendor((p) => ({ ...p, name: e.target.value }))}
                placeholder="PT. Shell Indonesia"
                required
              />
            </FormField>
            <FormField label="Tax ID (NPWP)">
              <TextInput
                value={newVendor.tax_id}
                onChange={(e) => setNewVendor((p) => ({ ...p, tax_id: e.target.value }))}
              />
            </FormField>
            <FormField label="Contact Person">
              <TextInput
                value={newVendor.contact_person}
                onChange={(e) => setNewVendor((p) => ({ ...p, contact_person: e.target.value }))}
              />
            </FormField>
            <FormField label="Contact Phone">
              <TextInput
                value={newVendor.contact_phone}
                onChange={(e) => setNewVendor((p) => ({ ...p, contact_phone: e.target.value }))}
              />
            </FormField>
            <Button type="submit" variant="primary">Save Vendor</Button>
          </form>
        </Surface>
      )}

      {/* ADD STOCK TAKE FORM */}
      {showForm && subTab === 'stocks' && (
        <Surface elevation="md" className="p-5">
          <Heading as="h3" size="lg" className="mb-4">Record Opening Stock Cutoff / Tank Dipping Sounding</Heading>
          <form onSubmit={handleCreateStockTake} className="grid grid-cols-1 sm:grid-cols-4 gap-4 items-end">
            <FormField label="Storage Tank" required>
              <SearchableSelect
                options={storages.map((s) => ({ value: s.id, label: `${s.storage_code} — ${s.name}` }))}
                value={newStockTake.storage_id}
                onChange={(val) => setNewStockTake((p) => ({ ...p, storage_id: val }))}
                placeholder="Select Storage"
              />
            </FormField>
            <FormField label="Stock Take Type" required>
              <SearchableSelect
                options={STOCK_TAKE_TYPE_OPTIONS}
                value={newStockTake.stock_take_type}
                onChange={(val) => setNewStockTake((p) => ({ ...p, stock_take_type: val }))}
              />
            </FormField>
            <FormField label="Mining Date" required>
              <DateInput
                value={newStockTake.mining_date}
                onChange={(e) => setNewStockTake((p) => ({ ...p, mining_date: e.target.value }))}
                required
              />
            </FormField>
            <FormField label="Shift" required>
              <SearchableSelect
                options={SHIFT_OPTIONS.filter((o) => o.value)}
                value={newStockTake.shift}
                onChange={(val) => setNewStockTake((p) => ({ ...p, shift: val }))}
              />
            </FormField>
            <FormField label="Opening Stock (L)" required>
              <NumberInput
                value={newStockTake.opening_quantity_liters}
                onChange={(e) => setNewStockTake((p) => ({ ...p, opening_quantity_liters: e.target.value }))}
                required
              />
            </FormField>
            <FormField label="Physical Sounding (L)">
              <NumberInput
                value={newStockTake.physical_sounding_liters}
                onChange={(e) => setNewStockTake((p) => ({ ...p, physical_sounding_liters: e.target.value }))}
              />
            </FormField>
            <FormField label="Sounding Dip (mm)">
              <NumberInput
                value={newStockTake.sounding_mm}
                onChange={(e) => setNewStockTake((p) => ({ ...p, sounding_mm: e.target.value }))}
              />
            </FormField>
            <Button type="submit" variant="primary">Save Stock Take</Button>
          </form>
        </Surface>
      )}

      {/* DATA TABLES */}
      <Surface elevation="sm" className="overflow-x-auto">
        {subTab === 'storages' && (
          <table className="w-full text-left border-collapse text-[13px]">
            <thead>
              <tr className="bg-canvas text-ink-muted text-[11px] uppercase">
                <th className="p-3">Code</th>
                <th className="p-3">Storage Name</th>
                <th className="p-3">Type / Fuel</th>
                <th className="p-3">Area / Parent</th>
                <th className="p-3 text-right">Capacity (L)</th>
                <th className="p-3 text-right">Live Flowmeter</th>
                <th className="p-3">Station</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-canvas">
              {storages.map((s) => (
                <tr key={s.id} className="hover:bg-sky-tint/40">
                  <td className="p-3 font-bold text-ink">{s.storage_code}</td>
                  <td className="p-3">
                    <div className="font-semibold">{s.name}</div>
                    <div className="text-[11px] text-ink-muted">{s.display_code}</div>
                  </td>
                  <td className="p-3">
                    <Badge variant={getStatusBadgeVariant(s.storage_type)}>
                      {STORAGE_TYPE_LABELS[s.storage_type] || s.storage_type}
                    </Badge>
                    <div className="text-[11px] text-ink-muted mt-0.5">{s.fuel_type_code}</div>
                  </td>
                  <td className="p-3 text-[12px] text-ink-secondary">
                    <div>{s.pit_location_code || '—'}</div>
                    {s.parent_storage_code && (
                      <div className="text-[11px] text-ink-muted">Hub: {s.parent_storage_code}</div>
                    )}
                  </td>
                  <td className="p-3 text-right font-mono font-bold">{formatQty(s.capacity_liters, 'L')}</td>
                  <td className="p-3 text-right font-mono text-brand font-bold">{formatMeter(s.current_flow_meter)}</td>
                  <td className="p-3 font-mono">{s.station_code}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {subTab === 'models' && (
          <table className="w-full text-left border-collapse text-[13px]">
            <thead>
              <tr className="bg-canvas text-ink-muted text-[11px] uppercase">
                <th className="p-3">Model Code</th>
                <th className="p-3">Brand &amp; Model Name</th>
                <th className="p-3">Equipment Type</th>
                <th className="p-3">Category</th>
                <th className="p-3 text-right">Tank Cap (L)</th>
                <th className="p-3 text-right">Budget L/HM</th>
                <th className="p-3 text-right">Max / Interval</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-canvas">
              {models.map((m) => (
                <tr key={m.id} className="hover:bg-sky-tint/40">
                  <td className="p-3 font-mono font-bold text-ink">{m.model_code}</td>
                  <td className="p-3">
                    <div className="font-semibold">{m.model_name}</div>
                    <div className="text-[11px] text-ink-muted">{m.brand}</div>
                  </td>
                  <td className="p-3 font-mono text-[12px]">{m.equipment_type}</td>
                  <td className="p-3">
                    <Badge variant={getStatusBadgeVariant(m.fleet_category)}>{m.fleet_category}</Badge>
                  </td>
                  <td className="p-3 text-right font-mono">{formatQty(m.tank_capacity_liters, 'L')}</td>
                  <td className="p-3 text-right font-mono font-bold text-brand">{m.budget_fuel_rate_l_per_hm}</td>
                  <td className="p-3 text-right font-mono">
                    {formatQty(m.max_liters_per_interval, 'L')} / {m.refuel_interval_days}d
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {subTab === 'units' && (
          <table className="w-full text-left border-collapse text-[13px]">
            <thead>
              <tr className="bg-canvas text-ink-muted text-[11px] uppercase">
                <th className="p-3">SAP / Unit Code</th>
                <th className="p-3">Model / Brand</th>
                <th className="p-3">Category</th>
                <th className="p-3">Pit Area</th>
                <th className="p-3 text-right">Tank Cap (L)</th>
                <th className="p-3 text-right">Budget L/HM</th>
                <th className="p-3 text-right">Current HM</th>
                <th className="p-3">Operational Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-canvas">
              {units.map((u) => (
                <tr key={u.id} className="hover:bg-sky-tint/40">
                  <td className="p-3">
                    <div className="font-bold text-ink">{u.sap_code}</div>
                    <div className="text-[11px] text-ink-muted">{u.unit_code}</div>
                  </td>
                  <td className="p-3">
                    <div className="font-semibold">{u.model_name}</div>
                    <div className="text-[11px] text-ink-muted">{u.equipment_type} &bull; {u.brand}</div>
                  </td>
                  <td className="p-3">
                    <Badge variant={getStatusBadgeVariant(u.fleet_category)}>{u.fleet_category}</Badge>
                  </td>
                  <td className="p-3 font-mono text-[12px]">{u.default_pit_location_code || '—'}</td>
                  <td className="p-3 text-right font-mono">{formatQty(u.tank_capacity_liters, 'L')}</td>
                  <td className="p-3 text-right font-mono font-bold text-brand">{u.budget_fuel_rate_l_per_hm}</td>
                  <td className="p-3 text-right font-mono">{formatMeter(u.current_hour_meter)} h</td>
                  <td className="p-3">
                    <Badge variant={getStatusBadgeVariant(u.operational_status)}>{u.operational_status}</Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {subTab === 'vendors' && (
          <table className="w-full text-left border-collapse text-[13px]">
            <thead>
              <tr className="bg-canvas text-ink-muted text-[11px] uppercase">
                <th className="p-3">Vendor Code</th>
                <th className="p-3">Vendor Name</th>
                <th className="p-3">Tax ID</th>
                <th className="p-3">Contact</th>
                <th className="p-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-canvas">
              {vendors.map((v) => (
                <tr key={v.id} className="hover:bg-sky-tint/40">
                  <td className="p-3 font-mono font-bold text-ink">{v.code}</td>
                  <td className="p-3 font-semibold">{v.name}</td>
                  <td className="p-3 font-mono text-[12px] text-ink-secondary">{v.tax_id || '—'}</td>
                  <td className="p-3 text-[12px] text-ink-secondary">
                    {[v.contact_person, v.contact_phone].filter(Boolean).join(' • ') || '—'}
                  </td>
                  <td className="p-3">
                    <Badge variant={v.is_active ? 'blue' : 'danger'}>{v.is_active ? 'ACTIVE' : 'INACTIVE'}</Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {subTab === 'stocks' && (
          <table className="w-full text-left border-collapse text-[13px]">
            <thead>
              <tr className="bg-canvas text-ink-muted text-[11px] uppercase">
                <th className="p-3">Date / Shift</th>
                <th className="p-3">Type</th>
                <th className="p-3">Storage</th>
                <th className="p-3 text-right">Opening (L)</th>
                <th className="p-3 text-right">Physical Sounding (L)</th>
                <th className="p-3 text-right">Variance (L)</th>
                <th className="p-3">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-canvas">
              {stockTakes.map((st) => (
                <tr key={st.id} className="hover:bg-sky-tint/40">
                  <td className="p-3 font-mono">
                    <div className="font-bold">{st.mining_date} ({st.shift})</div>
                    <div className="text-[11px] text-ink-muted">{formatDateTime(st.recorded_at)}</div>
                  </td>
                  <td className="p-3"><Badge variant="sky">{st.stock_take_type}</Badge></td>
                  <td className="p-3 font-semibold">{st.storage_code} — {st.storage_name}</td>
                  <td className="p-3 text-right font-mono font-bold text-brand">
                    {formatQty(st.opening_quantity_liters, 'L')}
                  </td>
                  <td className="p-3 text-right font-mono">
                    {st.physical_sounding_liters !== null && st.physical_sounding_liters !== undefined
                      ? formatQty(st.physical_sounding_liters, 'L')
                      : '—'}
                  </td>
                  <td className="p-3 text-right font-mono">
                    {st.variance_liters !== null && st.variance_liters !== undefined ? (
                      <Badge variant={Math.abs(st.variance_liters) > 200 ? 'danger' : 'blue'}>
                        {st.variance_liters > 0 ? '+' : ''}
                        {formatQty(st.variance_liters, 'L')}
                      </Badge>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td className="p-3 text-ink-muted">{st.notes || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Surface>
    </div>
  );
}
