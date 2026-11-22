import React, { useState, useEffect } from 'react';
import { Card, CardHeader, CardTitle, CardDescription } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import {
  ShieldCheck,
  AlertTriangle,
  AlertOctagon,
  RefreshCw,
  CheckCircle2,
  Database,
  Layers,
  ArrowRight,
  TrendingUp,
  Package,
  ShoppingCart,
  Wrench,
  Users,
} from 'lucide-react';
import { get } from '../../lib/api';

interface HealthCheck {
  code: string;
  title: string;
  severity: 'ok' | 'warning' | 'critical';
  count: number;
  description: string;
}

interface DataHealthReport {
  status: 'healthy' | 'warning' | 'critical_attention_required';
  totalAnomalies: number;
  scanTimestamp: string;
  checks: HealthCheck[];
}

export const AdminDataHealthView: React.FC = () => {
  const [report, setReport] = useState<DataHealthReport | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'invariants' | 'oversight'>('invariants');
  const [oversightData, setOversightData] = useState<Record<string, any>>({});

  const fetchHealth = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await get<{ data: DataHealthReport }>('/admin/data-health');
      if (res?.data) {
        setReport(res.data);
      }
    } catch (err: any) {
      console.error('Failed to fetch data health report:', err);
      setError(err?.message || 'Failed to scan data health');
    } finally {
      setLoading(false);
    }
  };

  const fetchOversight = async () => {
    try {
      const roles = ['finance', 'store', 'sales', 'marketing', 'service', 'hr'];
      const results: Record<string, any> = {};
      await Promise.all(
        roles.map(async (r) => {
          try {
            const res = await get<{ data: any }>(`/admin/oversight/${r}`);
            if (res?.data) results[r] = res.data;
          } catch {
            // ignore non-critical oversight fetch errors
          }
        })
      );
      setOversightData(results);
    } catch (err) {
      console.error('Oversight fetch failed', err);
    }
  };

  useEffect(() => {
    fetchHealth();
    fetchOversight();
  }, []);

  return (
    <div className="space-y-6 p-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-neutral-900 flex items-center gap-2">
            <Database className="h-6 w-6 text-primary-600" />
            Admin Data Health & Invariant Audit
          </h1>
          <p className="text-sm text-neutral-500 mt-1">
            Automated cross-ledger orphan detection, referential consistency scans, and role metric parity engine.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              fetchHealth();
              fetchOversight();
            }}
            disabled={loading}
            className="flex items-center gap-1.5"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Run Integrity Scan
          </Button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-neutral-200 gap-4">
        <button
          onClick={() => setActiveTab('invariants')}
          className={`pb-2.5 text-sm font-semibold border-b-2 transition-colors ${
            activeTab === 'invariants'
              ? 'border-primary-600 text-primary-600'
              : 'border-transparent text-neutral-500 hover:text-neutral-700'
          }`}
        >
          Invariant Scans & Orphan Records
        </button>
        <button
          onClick={() => setActiveTab('oversight')}
          className={`pb-2.5 text-sm font-semibold border-b-2 transition-colors ${
            activeTab === 'oversight'
              ? 'border-primary-600 text-primary-600'
              : 'border-transparent text-neutral-500 hover:text-neutral-700'
          }`}
        >
          Unified Metric Oversight (All Roles)
        </button>
      </div>

      {error && (
        <div className="p-4 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm flex items-center gap-2">
          <AlertOctagon className="h-5 w-5 text-red-600 flex-shrink-0" />
          <span>Error loading data health: {error}</span>
        </div>
      )}

      {activeTab === 'invariants' && (
        <>
          {/* Status KPI Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Card className="p-4 border-l-4 border-l-emerald-500">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-neutral-500 uppercase">Overall State</p>
                  <p className="text-xl font-bold mt-1 text-neutral-900 capitalize">
                    {report?.status.replace(/_/g, ' ') || 'Scanning...'}
                  </p>
                </div>
                {report?.status === 'healthy' ? (
                  <CheckCircle2 className="h-8 w-8 text-emerald-500" />
                ) : (
                  <AlertTriangle className="h-8 w-8 text-amber-500" />
                )}
              </div>
            </Card>

            <Card className="p-4 border-l-4 border-l-amber-500">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-neutral-500 uppercase">Active Anomalies</p>
                  <p className="text-xl font-bold mt-1 text-neutral-900">
                    {report?.totalAnomalies ?? 0}
                  </p>
                </div>
                <AlertTriangle className="h-8 w-8 text-amber-500" />
              </div>
            </Card>

            <Card className="p-4 border-l-4 border-l-blue-500">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-neutral-500 uppercase">Last Scanned</p>
                  <p className="text-xs font-medium mt-2 text-neutral-700">
                    {report?.scanTimestamp ? new Date(report.scanTimestamp).toLocaleString() : 'Just now'}
                  </p>
                </div>
                <ShieldCheck className="h-8 w-8 text-blue-500" />
              </div>
            </Card>
          </div>

          {/* Checks Table */}
          <Card className="overflow-hidden">
            <CardHeader className="bg-neutral-50 border-b border-neutral-200">
              <CardTitle className="text-base font-semibold">Ledger Invariant Verification Checklist</CardTitle>
              <CardDescription>
                Audited against rules defined in <code className="text-xs bg-neutral-200 px-1 py-0.5 rounded">docs/METRIC_DICTIONARY.md</code>
              </CardDescription>
            </CardHeader>
            <div className="divide-y divide-neutral-200">
              {report?.checks && report.checks.length > 0 ? (
                report.checks.map((check) => (
                  <div key={check.code} className="p-4 flex items-center justify-between hover:bg-neutral-50 transition-colors">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-mono font-bold text-neutral-600 bg-neutral-100 px-1.5 py-0.5 rounded">
                          {check.code}
                        </span>
                        <h4 className="text-sm font-semibold text-neutral-900">{check.title}</h4>
                      </div>
                      <p className="text-xs text-neutral-500">{check.description}</p>
                    </div>
                    <div className="flex items-center gap-3">
                      {check.count === 0 ? (
                        <Badge variant="success" className="text-emerald-700 bg-emerald-50 border-emerald-200">
                          0 Violations (Clean)
                        </Badge>
                      ) : (
                        <Badge variant={check.severity === 'critical' ? 'danger' : 'warning'} className={check.severity === 'critical' ? 'text-red-700 bg-red-50 border-red-200' : 'text-amber-700 bg-amber-50 border-amber-200'}>
                          {check.count} Anomaly Detected
                        </Badge>
                      )}
                    </div>
                  </div>
                ))
              ) : (
                <div className="p-8 text-center text-neutral-500 text-sm">
                  {loading ? 'Running integrity scan...' : 'No checks returned.'}
                </div>
              )}
            </div>
          </Card>
        </>
      )}

      {activeTab === 'oversight' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {/* Finance Oversight */}
          <Card className="p-5 space-y-3">
            <div className="flex items-center justify-between border-b pb-2">
              <h3 className="font-semibold text-neutral-900 flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-emerald-600" /> Finance Oversight
              </h3>
              <Badge variant="neutral">1:1 Parity</Badge>
            </div>
            <div className="space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-neutral-500">Total Gross Invoiced:</span>
                <span className="font-medium text-neutral-900">₹{Number(oversightData.finance?.totalInvoicedGross || 0).toLocaleString()}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-500">Total Collected:</span>
                <span className="font-medium text-emerald-600">₹{Number(oversightData.finance?.totalCollectedAmount || 0).toLocaleString()}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-500">Outstanding Receivables:</span>
                <span className="font-medium text-amber-600">₹{Number(oversightData.finance?.outstandingReceivables || 0).toLocaleString()}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-500">Pending Payouts:</span>
                <span className="font-medium text-neutral-900">₹{Number(oversightData.finance?.pendingDisbursementsSum || 0).toLocaleString()}</span>
              </div>
            </div>
          </Card>

          {/* Store Keeper Oversight */}
          <Card className="p-5 space-y-3">
            <div className="flex items-center justify-between border-b pb-2">
              <h3 className="font-semibold text-neutral-900 flex items-center gap-2">
                <Package className="h-4 w-4 text-blue-600" /> Store Keeper Oversight
              </h3>
              <Badge variant="neutral">1:1 Parity</Badge>
            </div>
            <div className="space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-neutral-500">Active SKUs:</span>
                <span className="font-medium text-neutral-900">{oversightData.store?.activeSkuCount || 0}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-500">On-Hand Stock Units:</span>
                <span className="font-medium text-neutral-900">{oversightData.store?.onHandStockUnits || 0}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-500">Awaiting Picking:</span>
                <span className="font-medium text-amber-600">{oversightData.store?.pendingDispatchesCount || 0}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-500">Batches Expiring (90d):</span>
                <span className="font-medium text-neutral-900">{oversightData.store?.nearExpiryBatchesCount || 0}</span>
              </div>
            </div>
          </Card>

          {/* Sales Oversight */}
          <Card className="p-5 space-y-3">
            <div className="flex items-center justify-between border-b pb-2">
              <h3 className="font-semibold text-neutral-900 flex items-center gap-2">
                <ShoppingCart className="h-4 w-4 text-indigo-600" /> Sales Oversight
              </h3>
              <Badge variant="neutral">1:1 Parity</Badge>
            </div>
            <div className="space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-neutral-500">Bookings (MTD):</span>
                <span className="font-medium text-neutral-900">₹{Number(oversightData.sales?.grossBookingsMtd || 0).toLocaleString()}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-500">Orders (MTD):</span>
                <span className="font-medium text-neutral-900">{oversightData.sales?.totalOrdersMtd || 0}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-500">Credit-Held Orders:</span>
                <span className="font-medium text-red-600">{oversightData.sales?.creditHeldOrdersCount || 0}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-500">Active Quotations:</span>
                <span className="font-medium text-neutral-900">{oversightData.sales?.activeQuotationsCount || 0}</span>
              </div>
            </div>
          </Card>

          {/* Field Service Oversight */}
          <Card className="p-5 space-y-3">
            <div className="flex items-center justify-between border-b pb-2">
              <h3 className="font-semibold text-neutral-900 flex items-center gap-2">
                <Wrench className="h-4 w-4 text-orange-600" /> Field Service Oversight
              </h3>
              <Badge variant="neutral">1:1 Parity</Badge>
            </div>
            <div className="space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-neutral-500">Installed Machinery Base:</span>
                <span className="font-medium text-neutral-900">{oversightData.service?.activeMachineryBase || 0}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-500">Active AMC Contracts:</span>
                <span className="font-medium text-emerald-600">{oversightData.service?.activeAmcContracts || 0}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-500">Spares Requisitions (SPR):</span>
                <span className="font-medium text-neutral-900">{oversightData.service?.sparesRequisitionsOpen || 0}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-500">Pending Refunds:</span>
                <span className="font-medium text-amber-600">{oversightData.service?.pendingRefundsCount || 0}</span>
              </div>
            </div>
          </Card>

          {/* HR & Payroll Oversight */}
          <Card className="p-5 space-y-3">
            <div className="flex items-center justify-between border-b pb-2">
              <h3 className="font-semibold text-neutral-900 flex items-center gap-2">
                <Users className="h-4 w-4 text-teal-600" /> HR Oversight
              </h3>
              <Badge variant="neutral">1:1 Parity</Badge>
            </div>
            <div className="space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-neutral-500">Active Headcount:</span>
                <span className="font-medium text-neutral-900">{oversightData.hr?.activeHeadcount || 0}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-500">Pending Leave Requests:</span>
                <span className="font-medium text-neutral-900">{oversightData.hr?.pendingLeaveRequests || 0}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-500">Pending Payroll Payouts:</span>
                <span className="font-medium text-neutral-900">₹{Number(oversightData.hr?.pendingPayrollPayouts || 0).toLocaleString()}</span>
              </div>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
};
export default AdminDataHealthView;
