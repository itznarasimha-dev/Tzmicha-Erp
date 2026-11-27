import React, { useState } from 'react';
import {
  Button,
  Input,
  Select,
  Textarea,
  SearchInput,
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  StatCard,
  Badge,
  StatusPill,
  Table,
  Tabs,
  EmptyState,
  ErrorState,
  Skeleton,
  Breadcrumb,
  ChartWrapper,
  Modal,
  Drawer,
} from '../../components/ui';
import {
  DollarSign,
  TrendingUp,
  Package,
  Layers,
  Users,
  CheckCircle2,
  AlertTriangle,
  FileText,
  Sliders,
  Sun,
  Moon,
} from 'lucide-react';

export const DesignSystemShowcase: React.FC = () => {
  const [activeTab, setActiveTab] = useState('components');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [searchValue, setSearchValue] = useState('');
  const [sortKey, setSortKey] = useState('id');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');

  const toggleDarkMode = () => {
    document.documentElement.classList.toggle('dark');
  };

  const sampleTableData = [
    { id: 'SO-2026-00001', customer: 'Industrial Polychem Ltd', amount: '₹1,24,500', status: 'approved', date: '2026-11-27' },
    { id: 'SO-2026-00002', customer: 'Apex Surface Coatings', amount: '₹84,200', status: 'pending', date: '2026-11-26' },
    { id: 'SO-2026-00003', customer: 'Metro Infrastructure Corp', amount: '₹3,45,000', status: 'paid', date: '2026-11-25' },
    { id: 'SO-2026-00004', customer: 'Standard Resins Pvt', amount: '₹56,000', status: 'overdue', date: '2026-11-24' },
    { id: 'SO-2026-00005', customer: 'National Paintworks', amount: '₹12,400', status: 'cancelled', date: '2026-11-23' },
  ];

  const tableColumns = [
    { key: 'id', header: 'Order ID', sortable: true, isNumeric: true },
    { key: 'customer', header: 'Customer / Dealer', sortable: true },
    {
      key: 'amount',
      header: 'Value (INR)',
      sortable: true,
      align: 'right' as const,
      isNumeric: true,
      render: (row: any) => <span className="font-semibold">{row.amount}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (row: any) => <StatusPill status={row.status} size="sm" />,
    },
    { key: 'date', header: 'Date', isNumeric: true },
  ];

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)] p-6 sm:p-10 space-y-8 font-sans">
      {/* Header bar */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-6 border-b border-[var(--border)]">
        <div>
          <Breadcrumb
            items={[
              { label: 'System', href: '/' },
              { label: 'Developer Tools', href: '/dev/design-system' },
              { label: 'Design System Showcase' },
            ]}
          />
          <h1 className="text-2xl font-bold tracking-tight mt-2 text-[var(--text)]">
            ApexFlow Enterprise Design System
          </h1>
          <p className="text-sm text-[var(--text-muted)] mt-1">
            Standardized UI components, tokens, and WCAG AA contrast rules across all 8 roles.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" size="sm" onClick={toggleDarkMode} icon={<Sun className="w-4 h-4 dark:hidden" />}>
            <span className="hidden dark:inline">Light Mode</span>
            <span className="dark:hidden">Dark Mode</span>
          </Button>
          <Button variant="primary" size="sm" onClick={() => setIsModalOpen(true)}>
            Open Sample Modal
          </Button>
          <Button variant="outline" size="sm" onClick={() => setIsDrawerOpen(true)}>
            Open Drawer
          </Button>
        </div>
      </div>

      <Tabs
        activeTab={activeTab}
        onChange={setActiveTab}
        tabs={[
          { id: 'components', label: 'Component Gallery', badge: 14 },
          { id: 'tokens', label: 'Color Tokens & Contrast', badge: 'AA' },
          { id: 'data', label: 'Data Table & Cards' },
        ]}
      />

      {activeTab === 'components' && (
        <div className="space-y-8">
          {/* Buttons Section */}
          <Card>
            <CardHeader>
              <div>
                <CardTitle>Buttons & Action Controls</CardTitle>
                <CardDescription>
                  36px default height (44px touch targets on mobile), 8px border radius, clear hover/focus states.
                </CardDescription>
              </div>
            </CardHeader>
            <div className="flex flex-wrap items-center gap-3">
              <Button variant="primary">Primary Action</Button>
              <Button variant="secondary">Secondary Action</Button>
              <Button variant="outline">Outline Action</Button>
              <Button variant="ghost">Ghost Button</Button>
              <Button variant="danger">Danger Action</Button>
              <Button variant="success">Success Action</Button>
              <Button variant="glass">Glass Button</Button>
              <Button variant="primary" loading>Loading Button</Button>
              <Button variant="secondary" disabled>Disabled State</Button>
            </div>
          </Card>

          {/* Form Controls */}
          <Card>
            <CardHeader>
              <div>
                <CardTitle>Form Controls & Text Inputs</CardTitle>
                <CardDescription>
                  Solid surface, refined focus rings, 8px radius, and standard typography.
                </CardDescription>
              </div>
            </CardHeader>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Input label="Customer Name" placeholder="e.g. Acme Polymers" hint="Official trade name" />
              <Input label="Tax Identifier" placeholder="GSTIN / VAT ID" error="Invalid format" />
              <Select
                label="Role Category"
                options={[
                  { label: 'Store Manager', value: 'store_manager' },
                  { label: 'Finance Controller', value: 'finance' },
                  { label: 'General Ledger Accountant', value: 'accountant' },
                ]}
              />
              <div className="sm:col-span-3">
                <Textarea label="Order Notes & Special Instructions" placeholder="Enter delivery terms or shipping dock specifications..." rows={2} />
              </div>
              <div className="sm:col-span-3">
                <SearchInput value={searchValue} onChange={setSearchValue} placeholder="Live search across inventory batches..." />
              </div>
            </div>
          </Card>

          {/* Badges & Status Pills */}
          <Card>
            <CardHeader>
              <div>
                <CardTitle>Status Pills & Badges</CardTitle>
                <CardDescription>
                  Never color alone: every status indicator displays text and a semantic icon.
                </CardDescription>
              </div>
            </CardHeader>
            <div className="flex flex-wrap items-center gap-3">
              <StatusPill status="approved" />
              <StatusPill status="pending" />
              <StatusPill status="discrepancy" />
              <StatusPill status="overdue" />
              <StatusPill status="rejected" />
              <StatusPill status="paid" />
              <StatusPill status="quarantine" />
              <Badge variant="primary" dot>Primary Tag</Badge>
              <Badge variant="neutral">Neutral Ref</Badge>
              <Badge variant="purple">Operations</Badge>
            </div>
          </Card>
        </div>
      )}

      {activeTab === 'tokens' && (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <div>
                <CardTitle>Design Token Semantic Palette</CardTitle>
                <CardDescription>
                  Defined in CSS variables for immediate dynamic theming and WCAG AA contrast compliance.
                </CardDescription>
              </div>
            </CardHeader>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div className="p-4 rounded-lg bg-[var(--surface-2)] border border-[var(--border)]">
                <div className="w-full h-10 rounded bg-[var(--accent)] mb-2" />
                <p className="text-xs font-semibold">Primary Accent</p>
                <p className="text-[11px] text-[var(--text-muted)] font-mono">--accent</p>
              </div>
              <div className="p-4 rounded-lg bg-[var(--surface-2)] border border-[var(--border)]">
                <div className="w-full h-10 rounded bg-[var(--success)] mb-2" />
                <p className="text-xs font-semibold">Success</p>
                <p className="text-[11px] text-[var(--text-muted)] font-mono">--success</p>
              </div>
              <div className="p-4 rounded-lg bg-[var(--surface-2)] border border-[var(--border)]">
                <div className="w-full h-10 rounded bg-[var(--warning)] mb-2" />
                <p className="text-xs font-semibold">Warning</p>
                <p className="text-[11px] text-[var(--text-muted)] font-mono">--warning</p>
              </div>
              <div className="p-4 rounded-lg bg-[var(--surface-2)] border border-[var(--border)]">
                <div className="w-full h-10 rounded bg-[var(--danger)] mb-2" />
                <p className="text-xs font-semibold">Danger</p>
                <p className="text-[11px] text-[var(--text-muted)] font-mono">--danger</p>
              </div>
            </div>
          </Card>
        </div>
      )}

      {activeTab === 'data' && (
        <div className="space-y-6">
          {/* KPI Stat Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <StatCard
              title="Sales Revenue"
              value="₹48,20,500"
              subtitle="Current month"
              icon={<DollarSign className="w-4 h-4 text-[var(--accent)]" />}
              change={{ value: '+14.2%', isPositive: true }}
            />
            <StatCard
              title="Active Inventory"
              value="1,420 Units"
              subtitle="6 depots verified"
              icon={<Package className="w-4 h-4 text-emerald-600" />}
              progress={{ current: 82, total: 100 }}
            />
            <StatCard
              title="Pending Inward GRN"
              value="3 Consignments"
              subtitle="Awaiting dock QC"
              icon={<Layers className="w-4 h-4 text-amber-600" />}
              change={{ value: 'Review', isNeutral: true }}
            />
            <StatCard
              title="Overdue Accounts"
              value="₹2,15,000"
              subtitle="4 customer accounts"
              icon={<AlertTriangle className="w-4 h-4 text-[var(--danger)]" />}
              change={{ value: 'Action req', isPositive: false }}
            />
          </div>

          {/* Interactive Data Table */}
          <Card>
            <CardHeader>
              <div>
                <CardTitle>Standardized Table Component</CardTitle>
                <CardDescription>
                  Sticky headers, sortable columns, tabular currency alignment, and subtle hover borders.
                </CardDescription>
              </div>
            </CardHeader>
            <Table
              columns={tableColumns}
              data={sampleTableData}
              sortKey={sortKey}
              sortDirection={sortDirection}
              onSort={(key) => {
                if (sortKey === key) {
                  setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
                } else {
                  setSortKey(key);
                  setSortDirection('asc');
                }
              }}
            />
          </Card>

          {/* Empty and Error states */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <EmptyState
              title="No Pending Return Claims"
              description="All return-to-vendor dispatches and customer return claims are up to date."
              actionLabel="Create Return Case"
              onAction={() => alert('New claim action triggered')}
            />
            <ErrorState
              title="Telemetry Sync Paused"
              message="Failed to contact live stream server. Check your enterprise connection and retry."
              onRetry={() => alert('Retrying sync...')}
            />
          </div>
        </div>
      )}

      {/* Modal Dialog */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Standardized Modal Dialog"
        description="Centered 16px radius modal with frosted backdrop and clean keyboard escape handling."
      >
        <div className="space-y-4">
          <p className="text-sm text-[var(--text-secondary)]">
            This dialog uses <code className="bg-[var(--surface-2)] px-1.5 py-0.5 rounded text-xs font-mono">Modal</code> from the Enterprise Design System. It automatically handles backdrop clicks, escape key dismissals, and body scroll locks.
          </p>
          <Input label="Confirmation Code" placeholder="Enter OTP or authorization passphrase" />
          <div className="flex justify-end gap-2 pt-4 border-t border-[var(--border)]">
            <Button variant="secondary" onClick={() => setIsModalOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={() => setIsModalOpen(false)}>Confirm Action</Button>
          </div>
        </div>
      </Modal>

      {/* Slide-out Drawer */}
      <Drawer
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        title="Side Navigation Drawer"
        description="Used for detail panels, mobile menus, and contextual inspections."
      >
        <div className="space-y-4">
          <p className="text-sm text-[var(--text-secondary)]">
            Drawers provide secondary workflows without leaving the current dashboard view.
          </p>
          <Button variant="secondary" className="w-full" onClick={() => setIsDrawerOpen(false)}>
            Close Drawer
          </Button>
        </div>
      </Drawer>
    </div>
  );
};
