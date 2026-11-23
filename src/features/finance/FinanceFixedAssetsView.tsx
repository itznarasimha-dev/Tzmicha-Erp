import React, { useState, useMemo } from 'react';
import { useErpStore } from '../../store/useErpStore';
import { Card, CardHeader, CardTitle, CardDescription } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { SearchInput } from '../../components/ui/Input';
import {
  Boxes,
  Building2,
  Calendar,
  DollarSign,
  Plus,
  Search,
  Filter,
  CheckCircle2,
  AlertCircle,
  Truck,
  Wrench,
  Layers,
  ArrowRight,
  TrendingDown,
  Warehouse,
  FileSpreadsheet,
  Download,
} from 'lucide-react';
import { formatINR } from '../../services/formatters';

export interface FixedAsset {
  id: string;
  code: string;
  name: string;
  category: 'Plant & Machinery' | 'Vehicles & Transport' | 'IT & Office Equipment' | 'Furniture & Fixtures' | 'Buildings & Land';
  purchaseDate: string;
  purchaseCost: number;
  residualValue: number;
  usefulLifeYears: number;
  depreciationMethod: 'Straight Line' | 'Written Down Value';
  accumulatedDepreciation: number;
  warehouseId?: string;
  locationName: string;
  custodianName: string;
  status: 'Active' | 'Under Maintenance' | 'Written Off' | 'Disposed';
}

const INITIAL_FIXED_ASSETS: FixedAsset[] = [
  {
    id: 'ast-1',
    code: 'AST-2026-00001',
    name: 'Industrial High-Pressure Airless Spray Rig #01',
    category: 'Plant & Machinery',
    purchaseDate: '2024-04-15',
    purchaseCost: 450000,
    residualValue: 45000,
    usefulLifeYears: 5,
    depreciationMethod: 'Straight Line',
    accumulatedDepreciation: 162000,
    locationName: 'Main Production Warehouse (Depot 1)',
    custodianName: 'Karan Patel',
    status: 'Active',
  },
  {
    id: 'ast-2',
    code: 'AST-2026-00002',
    name: 'Heavy Duty Forklift 3.0T (Battery Electric)',
    category: 'Vehicles & Transport',
    purchaseDate: '2023-08-10',
    purchaseCost: 1200000,
    residualValue: 120000,
    usefulLifeYears: 8,
    depreciationMethod: 'Straight Line',
    accumulatedDepreciation: 337500,
    locationName: 'Central Logistics Yard',
    custodianName: 'Arjun Mehta',
    status: 'Active',
  },
  {
    id: 'ast-3',
    code: 'AST-2026-00003',
    name: 'Polymer Dispersion Agitator Tank 5000L',
    category: 'Plant & Machinery',
    purchaseDate: '2025-01-20',
    purchaseCost: 850000,
    residualValue: 85000,
    usefulLifeYears: 10,
    depreciationMethod: 'Straight Line',
    accumulatedDepreciation: 85000,
    locationName: 'Chemical Mixing Hall B',
    custodianName: 'Sunil Rao',
    status: 'Active',
  },
  {
    id: 'ast-4',
    code: 'AST-2026-00004',
    name: 'Enterprise Logistics Delivery Van (Eicher 14ft)',
    category: 'Vehicles & Transport',
    purchaseDate: '2022-11-05',
    purchaseCost: 950000,
    residualValue: 95000,
    usefulLifeYears: 6,
    depreciationMethod: 'Written Down Value',
    accumulatedDepreciation: 480000,
    locationName: 'Hyderabad Regional Hub',
    custodianName: 'Ramesh Verma',
    status: 'Under Maintenance',
  },
  {
    id: 'ast-5',
    code: 'AST-2026-00005',
    name: 'Spectrophotometer Color Matching Rig (Lab)',
    category: 'IT & Office Equipment',
    purchaseDate: '2024-09-12',
    purchaseCost: 320000,
    residualValue: 20000,
    usefulLifeYears: 4,
    depreciationMethod: 'Straight Line',
    accumulatedDepreciation: 75000,
    locationName: 'Quality Control Laboratory',
    custodianName: 'Dr. Anita Joshi',
    status: 'Active',
  },
];

export const FinanceFixedAssetsView: React.FC = () => {
  const { warehouses, currentUser } = useErpStore();
  const [assets, setAssets] = useState<FixedAsset[]>(INITIAL_FIXED_ASSETS);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);

  // Form State
  const [assetName, setAssetName] = useState('');
  const [category, setCategory] = useState<FixedAsset['category']>('Plant & Machinery');
  const [cost, setCost] = useState('');
  const [residual, setResidual] = useState('');
  const [lifeYears, setLifeYears] = useState('5');
  const [depMethod, setDepMethod] = useState<'Straight Line' | 'Written Down Value'>('Straight Line');
  const [locationName, setLocationName] = useState('Central Warehouse');
  const [custodian, setCustodian] = useState('');

  const filteredAssets = useMemo(() => {
    return assets.filter((ast) => {
      const matchSearch =
        ast.code.toLowerCase().includes(searchTerm.toLowerCase()) ||
        ast.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        ast.custodianName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        ast.locationName.toLowerCase().includes(searchTerm.toLowerCase());
      const matchCategory = selectedCategory === 'all' || ast.category === selectedCategory;
      const matchStatus = selectedStatus === 'all' || ast.status === selectedStatus;
      return matchSearch && matchCategory && matchStatus;
    });
  }, [assets, searchTerm, selectedCategory, selectedStatus]);

  // Financial Metrics
  const totalCost = useMemo(() => assets.reduce((s, a) => s + a.purchaseCost, 0), [assets]);
  const totalDepreciation = useMemo(() => assets.reduce((s, a) => s + a.accumulatedDepreciation, 0), [assets]);
  const netBookValue = totalCost - totalDepreciation;
  const activeCount = assets.filter((a) => a.status === 'Active').length;

  const handleAddAsset = (e: React.FormEvent) => {
    e.preventDefault();
    if (!assetName.trim() || !cost) return;

    const newCode = `AST-2026-${String(assets.length + 1).padStart(5, '0')}`;
    const newAsset: FixedAsset = {
      id: `ast-${Date.now()}`,
      code: newCode,
      name: assetName.trim(),
      category,
      purchaseDate: new Date().toISOString().split('T')[0],
      purchaseCost: Number(cost),
      residualValue: Number(residual) || Math.round(Number(cost) * 0.1),
      usefulLifeYears: Number(lifeYears) || 5,
      depreciationMethod: depMethod,
      accumulatedDepreciation: 0,
      locationName: locationName || 'Main Facility',
      custodianName: custodian.trim() || currentUser?.name || 'Operations Lead',
      status: 'Active',
    };

    setAssets([newAsset, ...assets]);
    setIsAddModalOpen(false);
    setAssetName('');
    setCost('');
    setResidual('');
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-indigo-600 bg-indigo-50 px-2.5 py-0.5 rounded-full border border-indigo-200">
              Finance &amp; Statutory Accounts
            </span>
            <span className="text-xs text-slate-400">• Capital Asset Registry</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight mt-1">
            Fixed Assets &amp; Depreciation Register
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Track capital expenditure, machinery plant assets, vehicles, useful life schedules, and monthly statutory depreciation.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Button
            variant="primary"
            onClick={() => setIsAddModalOpen(true)}
            className="flex items-center gap-1.5 shadow-sm"
          >
            <Plus className="w-4 h-4" />
            <span>Capitalize Asset</span>
          </Button>
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-5 border-slate-200/80 bg-white">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
            <span className="font-medium uppercase tracking-wider">Gross Asset Value</span>
            <Building2 className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 tracking-tight">
            ₹{totalCost.toLocaleString('en-IN')}
          </div>
          <div className="mt-2 text-xs text-slate-500">
            {assets.length} capitalized assets
          </div>
        </Card>

        <Card className="p-5 border-slate-200/80 bg-white">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
            <span className="font-medium uppercase tracking-wider">Accumulated Depreciation</span>
            <TrendingDown className="w-4 h-4 text-rose-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 tracking-tight">
            ₹{totalDepreciation.toLocaleString('en-IN')}
          </div>
          <div className="mt-2 text-xs text-rose-600 font-medium">
            {Math.round((totalDepreciation / (totalCost || 1)) * 100)}% amortized
          </div>
        </Card>

        <Card className="p-5 border-slate-200/80 bg-white">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
            <span className="font-medium uppercase tracking-wider">Net Book Value (NBV)</span>
            <DollarSign className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 tracking-tight text-emerald-700">
            ₹{netBookValue.toLocaleString('en-IN')}
          </div>
          <div className="mt-2 text-xs text-slate-500">
            Carrying value on Balance Sheet
          </div>
        </Card>

        <Card className="p-5 border-slate-200/80 bg-white">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
            <span className="font-medium uppercase tracking-wider">Active Operational Base</span>
            <CheckCircle2 className="w-4 h-4 text-teal-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 tracking-tight">
            {activeCount} / {assets.length}
          </div>
          <div className="mt-2 text-xs text-slate-500">
            {assets.length - activeCount} under service / maintenance
          </div>
        </Card>
      </div>

      {/* Filter and Table Card */}
      <Card className="border-slate-200/80 bg-white shadow-sm overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 flex-1 max-w-lg">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
              <input
                type="text"
                placeholder="Search asset code, machine name, custodian..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-xl outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
              />
            </div>
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="text-xs border border-slate-200 rounded-xl px-3 py-2 bg-slate-50 text-slate-700 outline-none"
            >
              <option value="all">All Categories</option>
              <option value="Plant & Machinery">Plant &amp; Machinery</option>
              <option value="Vehicles & Transport">Vehicles &amp; Transport</option>
              <option value="IT & Office Equipment">IT &amp; Office Equipment</option>
              <option value="Furniture & Fixtures">Furniture &amp; Fixtures</option>
            </select>
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="text-xs border border-slate-200 rounded-xl px-3 py-2 bg-slate-50 text-slate-700 outline-none"
            >
              <option value="all">All Statuses</option>
              <option value="Active">Active</option>
              <option value="Under Maintenance">Under Maintenance</option>
              <option value="Written Off">Written Off</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-400 font-mono">
              Showing {filteredAssets.length} of {assets.length} assets
            </span>
          </div>
        </div>

        {/* Responsive Table Container */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-200/80 text-slate-500 uppercase tracking-wider text-[10px]">
                <th className="py-3.5 px-4 font-semibold">Asset Code &amp; Name</th>
                <th className="py-3.5 px-4 font-semibold">Category</th>
                <th className="py-3.5 px-4 font-semibold">Purchase Date</th>
                <th className="py-3.5 px-4 font-semibold text-right">Cost (Gross)</th>
                <th className="py-3.5 px-4 font-semibold text-right">Accum. Depr.</th>
                <th className="py-3.5 px-4 font-semibold text-right">Net Book Value</th>
                <th className="py-3.5 px-4 font-semibold">Location / Custodian</th>
                <th className="py-3.5 px-4 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredAssets.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    No fixed assets found matching the criteria.
                  </td>
                </tr>
              ) : (
                filteredAssets.map((asset) => {
                  const nbv = asset.purchaseCost - asset.accumulatedDepreciation;
                  return (
                    <tr key={asset.id} className="hover:bg-slate-50/60 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="font-mono font-bold text-indigo-600">{asset.code}</div>
                        <div className="font-semibold text-slate-900 mt-0.5">{asset.name}</div>
                      </td>
                      <td className="py-3.5 px-4 text-slate-600">
                        {asset.category}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-slate-600">
                        {asset.purchaseDate}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-medium text-slate-900">
                        ₹{asset.purchaseCost.toLocaleString('en-IN')}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono text-rose-600">
                        -₹{asset.accumulatedDepreciation.toLocaleString('en-IN')}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-bold text-emerald-700">
                        ₹{nbv.toLocaleString('en-IN')}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="text-slate-800 font-medium">{asset.locationName}</div>
                        <div className="text-[11px] text-slate-400 mt-0.5">Resp: {asset.custodianName}</div>
                      </td>
                      <td className="py-3.5 px-4">
                        <Badge
                          variant={
                            asset.status === 'Active'
                              ? 'success'
                              : asset.status === 'Under Maintenance'
                              ? 'warning'
                              : 'neutral'
                          }
                        >
                          {asset.status}
                        </Badge>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Add Asset Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs">
          <div className="bg-white rounded-3xl border border-slate-200/80 shadow-2xl w-full max-w-lg p-6 space-y-5 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h3 className="font-bold text-slate-900 text-lg">Capitalize Fixed Asset</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Record new plant machinery, logistics vehicle, or office equipment into the balance sheet ledger.
                </p>
              </div>
              <button
                onClick={() => setIsAddModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleAddAsset} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Asset Title / Machine Model <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Ultrasonic Clean Tank 200L"
                  value={assetName}
                  onChange={(e) => setAssetName(e.target.value)}
                  className="w-full text-xs border border-slate-200 rounded-xl px-3 py-2 outline-none focus:border-indigo-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Asset Category
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as any)}
                    className="w-full text-xs border border-slate-200 rounded-xl px-3 py-2 outline-none"
                  >
                    <option value="Plant & Machinery">Plant &amp; Machinery</option>
                    <option value="Vehicles & Transport">Vehicles &amp; Transport</option>
                    <option value="IT & Office Equipment">IT &amp; Office Equipment</option>
                    <option value="Furniture & Fixtures">Furniture &amp; Fixtures</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Gross Purchase Cost (₹) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="number"
                    required
                    min="1"
                    placeholder="e.g. 350000"
                    value={cost}
                    onChange={(e) => setCost(e.target.value)}
                    className="w-full text-xs border border-slate-200 rounded-xl px-3 py-2 outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Useful Life (Years)
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="50"
                    value={lifeYears}
                    onChange={(e) => setLifeYears(e.target.value)}
                    className="w-full text-xs border border-slate-200 rounded-xl px-3 py-2 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Residual / Salvage Value (₹)
                  </label>
                  <input
                    type="number"
                    placeholder="e.g. 35000"
                    value={residual}
                    onChange={(e) => setResidual(e.target.value)}
                    className="w-full text-xs border border-slate-200 rounded-xl px-3 py-2 outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Location / Hub Depot
                  </label>
                  <input
                    type="text"
                    value={locationName}
                    onChange={(e) => setLocationName(e.target.value)}
                    className="w-full text-xs border border-slate-200 rounded-xl px-3 py-2 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Custodian / Person In-Charge
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Sunil Rao"
                    value={custodian}
                    onChange={(e) => setCustodian(e.target.value)}
                    className="w-full text-xs border border-slate-200 rounded-xl px-3 py-2 outline-none"
                  />
                </div>
              </div>

              {/* Sticky Modal Action Footer */}
              <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2.5 sticky bottom-0 bg-white">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsAddModalOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                >
                  Capitalize Asset
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
export default FinanceFixedAssetsView;
