import React, { useMemo, useState } from 'react';
import {
  Plus,
  Search,
  Edit3,
  Trash2,
  Power,
  Package,
  FlaskConical,
  RefreshCw,
} from 'lucide-react';
import { toast } from 'sonner';
import { labApi } from '../services/labApi';

interface LabTestItem {
  _id: string;
  code: string;
  name: string;
  category?: string;
  sampleType?: string;
  turnaroundHours?: number;
  fastingRequired?: boolean;
  pricePaise: number;
  mrpPaise?: number;
  isActive?: boolean;
}

interface LabPackageItem {
  _id: string;
  name: string;
  category?: string;
  parameterCount: number;
  testsIncluded?: string[];
  pricePaise: number;
  mrpPaise?: number;
  isActive?: boolean;
}

interface LabCataloguePageProps {
  tests: LabTestItem[];
  packages: LabPackageItem[];
  loading: boolean;
  onRefresh: () => void;
}

export const LabCataloguePage: React.FC<LabCataloguePageProps> = ({
  tests,
  packages,
  loading,
  onRefresh,
}) => {
  const [tab, setTab] = useState<'tests' | 'packages'>('tests');
  const [search, setSearch] = useState('');
  const [testModal, setTestModal] = useState<Partial<LabTestItem> | null>(null);
  const [pkgModal, setPkgModal] = useState<boolean>(false);
  const [saving, setSaving] = useState(false);

  // Package form state
  const [pkgName, setPkgName] = useState('');
  const [pkgCategory, setPkgCategory] = useState('Full Body Checkup');
  const [pkgParams, setPkgParams] = useState('45');
  const [pkgPrice, setPkgPrice] = useState('1499');

  const filteredTests = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return tests;
    return tests.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        t.code.toLowerCase().includes(q) ||
        (t.category ?? '').toLowerCase().includes(q),
    );
  }, [tests, search]);

  const filteredPackages = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return packages;
    return packages.filter((p) => p.name.toLowerCase().includes(q));
  }, [packages, search]);

  const handleSaveTest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!testModal?.name || !testModal?.code || !testModal?.pricePaise) return;
    setSaving(true);
    try {
      if (testModal._id) {
        await labApi.updateTest(testModal._id, {
          name: testModal.name,
          category: testModal.category ?? 'Blood Health',
          sampleType: testModal.sampleType ?? 'Blood (EDTA)',
          turnaroundHours: Number(testModal.turnaroundHours ?? 24),
          fastingRequired: Boolean(testModal.fastingRequired),
          pricePaise: Number(testModal.pricePaise),
        });
        toast.success('Diagnostic test updated');
      } else {
        await labApi.createTest({
          name: testModal.name,
          code: testModal.code,
          category: testModal.category ?? 'Blood Health',
          sampleType: testModal.sampleType ?? 'Blood (EDTA)',
          turnaroundHours: Number(testModal.turnaroundHours ?? 24),
          fastingRequired: Boolean(testModal.fastingRequired),
          pricePaise: Number(testModal.pricePaise),
        });
        toast.success('Diagnostic test created and synced');
      }
      setTestModal(null);
      onRefresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save test');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleTest = async (t: LabTestItem) => {
    try {
      await labApi.updateTest(t._id, { isActive: t.isActive === false });
      toast.success(t.isActive === false ? 'Test activated' : 'Test paused');
      onRefresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Update failed');
    }
  };

  const handleDeleteTest = async (t: LabTestItem) => {
    if (!window.confirm(`Delete "${t.name}" from your catalogue?`)) return;
    try {
      await labApi.deleteTest(t._id);
      toast.success('Test deleted');
      onRefresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Delete failed');
    }
  };

  const handleCreatePackage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pkgName.trim()) return;
    setSaving(true);
    try {
      await labApi.createPackage({
        name: pkgName.trim(),
        category: pkgCategory,
        parameterCount: Number(pkgParams) || 30,
        testsIncluded: tests.slice(0, 3).map((t) => t.name),
        turnaroundHours: 24,
        pricePaise: Math.round(Number(pkgPrice) * 100),
      });
      toast.success('Health package created');
      setPkgModal(false);
      setPkgName('');
      onRefresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create package');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold text-[#101828]">Manage Your Diagnostic Catalogue</h2>
          <p className="text-xs text-[#667085]">
            Create, update and manage the diagnostic tests and health packages available to Pathline customers.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() =>
              setTestModal({
                name: '',
                code: '',
                category: 'Blood Health',
                sampleType: 'Blood (EDTA)',
                turnaroundHours: 24,
                fastingRequired: false,
                pricePaise: 49900,
              })
            }
            className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#FFC700] px-4 text-xs font-bold text-[#101828] hover:bg-[#EAB308]"
          >
            <Plus className="h-4 w-4" />
            Add New Test
          </button>
          <button
            type="button"
            onClick={() => setPkgModal(true)}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#E4E7EC] bg-white px-4 text-xs font-bold text-[#101828] hover:bg-[#F7F8FA]"
          >
            <Package className="h-4 w-4" />
            Create Health Package
          </button>
        </div>
      </div>

      {/* Catalogue Stats */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: 'Total Diagnostic Tests', val: tests.length },
          { label: 'Active Tests', val: tests.filter((t) => t.isActive !== false).length },
          { label: 'Total Health Packages', val: packages.length },
          { label: 'Active Packages', val: packages.filter((p) => p.isActive !== false).length },
        ].map((s) => (
          <div key={s.label} className="rounded-2xl border border-[#E4E7EC] bg-white p-4">
            <p className="text-xs font-medium text-[#667085]">{s.label}</p>
            <p className="mt-1 text-2xl font-bold text-[#101828]">{s.val}</p>
          </div>
        ))}
      </div>

      {/* Tabs & Search */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setTab('tests')}
            className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
              tab === 'tests' ? 'bg-[#101828] text-white' : 'border border-[#E4E7EC] bg-white text-[#667085]'
            }`}
          >
            Diagnostic Tests ({tests.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('packages')}
            className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
              tab === 'packages' ? 'bg-[#101828] text-white' : 'border border-[#E4E7EC] bg-white text-[#667085]'
            }`}
          >
            Health Packages ({packages.length})
          </button>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex-1 sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#667085]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search test, code, category..."
              className="h-10 w-full rounded-xl border border-[#E4E7EC] bg-white pl-9 pr-3 text-sm outline-none focus:border-[#FFC700]"
            />
          </div>
          <button
            type="button"
            onClick={onRefresh}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#E4E7EC] bg-white text-[#101828]"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Tests List */}
      {tab === 'tests' &&
        (filteredTests.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#E4E7EC] bg-white p-8 text-center">
            <FlaskConical className="mx-auto h-8 w-8 text-[#A16207]" />
            <p className="mt-2 text-base font-bold text-[#101828]">Build Your Diagnostic Catalogue</p>
            <p className="mt-1 text-xs text-[#667085]">
              Add your first diagnostic test to make your laboratory&apos;s services available to eligible Pathline customers.
            </p>
          </div>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {filteredTests.map((t) => (
              <div key={t._id} className="rounded-2xl border border-[#E4E7EC] bg-white p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[11px] font-bold text-[#667085]">
                      {t.code} • {t.category ?? 'Diagnostic Test'}
                    </span>
                    <h3 className="mt-1 text-base font-bold text-[#101828]">{t.name}</h3>
                    <p className="mt-0.5 text-xs text-[#667085]">
                      {t.sampleType ?? 'Blood'} • Reports in {t.turnaroundHours ?? 24} hrs
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-base font-extrabold text-[#101828]">₹{Math.round(t.pricePaise / 100)}</p>
                    <span
                      className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        t.isActive === false ? 'bg-amber-50 text-[#D97706]' : 'bg-emerald-50 text-[#059669]'
                      }`}
                    >
                      {t.isActive === false ? 'Paused' : 'Active'}
                    </span>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap gap-2 border-t border-[#E4E7EC] pt-3">
                  <button
                    type="button"
                    onClick={() => setTestModal(t)}
                    className="inline-flex h-9 items-center gap-1 rounded-xl border border-[#E4E7EC] px-3 text-xs font-semibold text-[#101828] hover:bg-[#F7F8FA]"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleTest(t)}
                    className="inline-flex h-9 items-center gap-1 rounded-xl border border-[#E4E7EC] px-3 text-xs font-semibold text-[#101828] hover:bg-[#F7F8FA]"
                  >
                    <Power className="h-3.5 w-3.5" />
                    {t.isActive === false ? 'Activate' : 'Pause'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteTest(t)}
                    className="inline-flex h-9 items-center gap-1 rounded-xl border border-red-200 px-3 text-xs font-semibold text-[#DC2626] hover:bg-red-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        ))}

      {/* Packages List */}
      {tab === 'packages' &&
        (filteredPackages.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#E4E7EC] bg-white p-8 text-center">
            <Package className="mx-auto h-8 w-8 text-[#A16207]" />
            <p className="mt-2 text-base font-bold text-[#101828]">Create Your First Health Package</p>
            <p className="mt-1 text-xs text-[#667085]">
              Combine your diagnostic tests into meaningful health checkup packages.
            </p>
          </div>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {filteredPackages.map((p) => (
              <div key={p._id} className="rounded-2xl border border-[#E4E7EC] bg-white p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[11px] font-bold text-[#667085]">
                      {p.category ?? 'Health Package'} • {p.parameterCount} parameters
                    </span>
                    <h3 className="mt-1 text-base font-bold text-[#101828]">{p.name}</h3>
                  </div>
                  <p className="text-base font-extrabold text-[#101828]">₹{Math.round(p.pricePaise / 100)}</p>
                </div>
              </div>
            ))}
          </div>
        ))}

      {/* Add / Edit Test Modal */}
      {testModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form onSubmit={handleSaveTest} className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="text-base font-bold text-[#101828]">
              {testModal._id ? 'Edit Diagnostic Test' : 'Add New Diagnostic Test'}
            </h3>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <input
                type="text"
                required
                value={testModal.name ?? ''}
                onChange={(e) => setTestModal({ ...testModal, name: e.target.value })}
                placeholder="Test Name (e.g. Complete Blood Count)"
                className="h-11 rounded-xl border border-[#E4E7EC] px-3.5 text-sm sm:col-span-2"
              />
              <input
                type="text"
                required
                disabled={Boolean(testModal._id)}
                value={testModal.code ?? ''}
                onChange={(e) => setTestModal({ ...testModal, code: e.target.value })}
                placeholder="Test Code (e.g. CBC-01)"
                className="h-11 rounded-xl border border-[#E4E7EC] px-3.5 text-sm disabled:bg-[#F7F8FA]"
              />
              <input
                type="text"
                value={testModal.category ?? ''}
                onChange={(e) => setTestModal({ ...testModal, category: e.target.value })}
                placeholder="Category"
                className="h-11 rounded-xl border border-[#E4E7EC] px-3.5 text-sm"
              />
              <input
                type="text"
                value={testModal.sampleType ?? ''}
                onChange={(e) => setTestModal({ ...testModal, sampleType: e.target.value })}
                placeholder="Specimen Type"
                className="h-11 rounded-xl border border-[#E4E7EC] px-3.5 text-sm"
              />
              <input
                type="number"
                required
                min={1}
                value={Math.round((testModal.pricePaise ?? 49900) / 100)}
                onChange={(e) => setTestModal({ ...testModal, pricePaise: Number(e.target.value) * 100 })}
                placeholder="Selling Price (₹)"
                className="h-11 rounded-xl border border-[#E4E7EC] px-3.5 text-sm"
              />
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setTestModal(null)}
                className="h-10 rounded-xl border border-[#E4E7EC] px-4 text-xs font-semibold text-[#667085]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="h-10 rounded-xl bg-[#FFC700] px-5 text-xs font-bold text-[#101828]"
              >
                {saving ? 'Saving...' : 'Save & Publish'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Create Package Modal */}
      {pkgModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form onSubmit={handleCreatePackage} className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="text-base font-bold text-[#101828]">Create Health Package</h3>
            <div className="mt-4 space-y-3">
              <input
                type="text"
                required
                value={pkgName}
                onChange={(e) => setPkgName(e.target.value)}
                placeholder="Package Name"
                className="h-11 w-full rounded-xl border border-[#E4E7EC] px-3.5 text-sm"
              />
              <input
                type="text"
                value={pkgCategory}
                onChange={(e) => setPkgCategory(e.target.value)}
                placeholder="Category"
                className="h-11 w-full rounded-xl border border-[#E4E7EC] px-3.5 text-sm"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="number"
                  value={pkgParams}
                  onChange={(e) => setPkgParams(e.target.value)}
                  placeholder="Parameters"
                  className="h-11 rounded-xl border border-[#E4E7EC] px-3.5 text-sm"
                />
                <input
                  type="number"
                  value={pkgPrice}
                  onChange={(e) => setPkgPrice(e.target.value)}
                  placeholder="Price (₹)"
                  className="h-11 rounded-xl border border-[#E4E7EC] px-3.5 text-sm"
                />
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPkgModal(false)}
                className="h-10 rounded-xl border border-[#E4E7EC] px-4 text-xs font-semibold text-[#667085]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="h-10 rounded-xl bg-[#FFC700] px-5 text-xs font-bold text-[#101828]"
              >
                {saving ? 'Creating...' : 'Create Package'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
