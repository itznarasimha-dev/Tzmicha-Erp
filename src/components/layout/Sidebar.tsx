import React from 'react';
import { NavLink, Link, useLocation } from 'react-router-dom';
import { useErpStore } from '../../store/useErpStore';
import {
  LayoutDashboard,
  Boxes,
  Users,
  ShieldCheck,
  TrendingUp,
  Truck,
  CheckSquare,
  DollarSign,
  Compass,
  History,
  ShoppingBag,
  Warehouse,
  Tag,
  Clock,
  ChevronLeft,
  ChevronRight,
  Shield,
  Sparkles,
  Briefcase,
  MapPin,
  Percent,
  Receipt,
  Target,
  Activity,
  FileText,
  Landmark,
  PackageCheck,
  ArrowRightLeft,
  CreditCard,
  Award,
  Zap,
  Building2,
  Factory,
  Package,
  CalendarCheck,
  MessageSquare,
  FileSpreadsheet,
  RotateCcw,
  UserPlus,
  Calendar,
  UserMinus,
  CalendarDays,
  FileSignature,
  Coins,
  MessageSquareText,
  Columns3,
  Send,
  Megaphone,
  UsersRound,
  Lightbulb,
  BadgeCheck,
  FileBarChart,
  Rocket,
  CalendarClock,
  LineChart,
  Wrench,
  UserCheck,
  ClipboardList,
  LayoutGrid,
  X,
} from 'lucide-react';
import clsx from 'clsx';
import { Badge } from '../ui/Badge';

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}) => {
  const {
    currentUser,
    currentRole,
    salesOrders,
    expenseClaims,
    stockAdjustments,
    quotations,
    salesRemittances,
    inwardReceipts,
    customers,
    suppliers,
    leaveRequests,
    roleQueries,
    invoices,
    financeClaims,
    budgetRequests,
    batches,
    purchaseOrders,
    customerReturns,
    storeTasks,
  } = useErpStore();

  const location = useLocation();

  let activeRole = currentRole || currentUser.role;
  if (currentUser.role === 'admin') {
    if (location.pathname.startsWith('/sales')) {
      activeRole = 'sales';
    } else if (location.pathname.startsWith('/store-manager') || location.pathname.startsWith('/store')) {
      activeRole = 'store_manager';
    } else if (location.pathname.startsWith('/marketing')) {
      activeRole = 'marketing';
    } else if (location.pathname.startsWith('/finance')) {
      activeRole = 'finance';
    } else if (location.pathname.startsWith('/service')) {
      activeRole = 'service';
    } else if (location.pathname.startsWith('/hr')) {
      activeRole = 'hr';
    }
  }

  const pendingDiscountApprovals = salesOrders.filter((o) => o.status === 'pending_discount_approval').length;
  const pendingExpenses = expenseClaims.filter((e) => e.status === 'submitted').length;
  const pendingAdjustments = stockAdjustments.filter((a) => a.status === 'pending_approval').length;
  const totalPendingApprovals = pendingDiscountApprovals + pendingExpenses + pendingAdjustments;
  const unassignedQuotes = (quotations || []).filter((q) => !q.assignedSalesUserId || q.status === 'Unassigned').length;
  const pendingRemittances = (salesRemittances || []).filter((r) => r.status === 'pending_verification').length;
  const pendingInwards = (inwardReceipts || []).filter((r) => r.status === 'received').length;
  const overLimitCredit = (customers || []).filter((c) => c.creditLimit > 0 && c.currentOutstanding >= c.creditLimit).length;
  const pendingLeaves = (leaveRequests || []).filter((l) => l.status === 'pending').length;
  const openQueriesCount = (roleQueries || []).filter((q) => q.status === 'open').length;
  const unpaidInvoicesCount = (invoices || []).filter((i) => i.outstandingBalance > 0).length;

  type NavEntry =
    | { group: string }
    | {
        name: string;
        path: string;
        icon: React.ReactNode;
        badge?: string | number;
        badgeVariant?: 'primary' | 'warning' | 'purple' | 'neutral' | 'success' | 'danger';
        isComingSoon?: boolean;
      };

  // 1. Sales Role Nav Items (Strict Sub-Role Scoped Navigation)
  const salesSubRole = currentUser?.salesSubRole || 'sales_rep';
  const isManagerOrCoord = salesSubRole === 'sales_manager' || salesSubRole === 'sales_coordinator';
  const canAccessLeads = salesSubRole !== 'junior_sales';
  const canAccessReturns = isManagerOrCoord;
  const scheduleTitle = isManagerOrCoord ? 'Team Schedule' : 'My Schedule';

  const salesNavItems: NavEntry[] = [
    { group: 'Sales Overview' },
    {
      name: isManagerOrCoord ? 'Executive Sales Desk' : 'My Sales Dashboard',
      path: '/sales/dashboard',
      icon: <LayoutDashboard className="w-4 h-4" />,
    },
    { group: 'Catalog & Accounts' },
    {
      name: 'Products & Stock Availability',
      path: '/sales/products',
      icon: <Boxes className="w-4 h-4" />,
    },
    {
      name: 'Sales Customers',
      path: '/sales/customers',
      icon: <Users className="w-4 h-4" />,
    },
    ...(canAccessLeads
      ? [
          {
            name: 'Marketing Inbound Leads',
            path: '/sales/marketing-leads',
            icon: <UserPlus className="w-4 h-4" />,
            badge: 3,
            badgeVariant: 'primary' as const,
          },
        ]
      : []),
    { group: 'Commercial Deals' },
    {
      name: 'Quotations & RFQs',
      path: '/sales/quotations',
      icon: <FileText className="w-4 h-4" />,
      badge: unassignedQuotes > 0 ? unassignedQuotes : undefined,
    },
    {
      name: 'Sales Orders',
      path: '/sales/orders',
      icon: <ShoppingBag className="w-4 h-4" />,
      badge: 9,
    },
    {
      name: 'Sales Pipeline Stages',
      path: '/sales/pipeline',
      icon: <TrendingUp className="w-4 h-4" />,
    },
    { group: 'Fulfillment & Invoices' },
    {
      name: 'Dispatch & Delivery Tracking',
      path: '/sales/dispatch',
      icon: <Truck className="w-4 h-4" />,
      badge: 4,
    },
    {
      name: 'Invoices & Payments',
      path: '/sales/invoices',
      icon: <CreditCard className="w-4 h-4" />,
    },
    ...(canAccessReturns
      ? [
          {
            name: 'Returns & Cancellations',
            path: '/sales/returns',
            icon: <ArrowRightLeft className="w-4 h-4" />,
            badge: 2,
            badgeVariant: 'warning' as const,
          },
        ]
      : []),
    { group: 'Field Activities & HR' },
    {
      name: scheduleTitle,
      path: '/sales/schedule',
      icon: <Calendar className="w-4 h-4" />,
      badge: 3,
    },
    {
      name: 'Attendance & Leaves',
      path: '/sales/attendance',
      icon: <Clock className="w-4 h-4" />,
    },
    {
      name: 'Daily Work Updates',
      path: '/sales/work-updates',
      icon: <FileText className="w-4 h-4" />,
    },
    {
      name: 'Sales Performance & Reports',
      path: '/sales/targets',
      icon: <Target className="w-4 h-4" />,
    },
    {
      name: 'Expenses & Claims',
      path: '/sales/expenses',
      icon: <Receipt className="w-4 h-4" />,
      badge: pendingExpenses > 0 ? pendingExpenses : undefined,
    },
    { group: 'Support & Queries' },
    {
      name: 'Internal Chat & Queries',
      path: '/sales/queries',
      icon: <MessageSquare className="w-4 h-4" />,
      badge: (roleQueries || []).filter((q) => (q.requesterRole === 'sales' || q.requesterId === currentUser?.id) && q.status === 'open').length || undefined,
      badgeVariant: 'warning',
    },
  ];

  // 2. Store Keeper Role Nav Items (Regional & Real-time Database Driven)
  const userRegion = currentUser.assignedRegionId || 'all';
  const pendingDamageClaimsCount = inwardReceipts.filter(
    (r) =>
      (userRegion === 'all' || r.regionId === userRegion) &&
      (r.status === 'pending_admin_approval' || (r.damagedQuantity && r.damagedQuantity > 0))
  ).length;

  const pendingReturnsCount = (customerReturns || []).filter(
    (ret) =>
      (userRegion === 'all' || !ret.restockedRegionId || ret.restockedRegionId === userRegion) &&
      ret.status === 'admin_approved_awaiting_store'
  ).length;

  const incomingPosCount = (purchaseOrders || []).filter(
    (po) =>
      (userRegion === 'all' || !po.destinationRegionId || po.destinationRegionId === userRegion) &&
      (po.status === 'approved' || po.status === 'sent_to_supplier')
  ).length;

  const regionalBatchesCount = (batches || []).filter(
    (b) => userRegion === 'all' || !b.regionId || b.regionId === userRegion
  ).length;

  const openStoreQueries = (roleQueries || []).filter(
    (q) => (q.requesterRole === 'store_manager' || q.requesterId === currentUser?.id) && q.status === 'open'
  ).length;

  const pendingStoreTasksCount = (storeTasks || []).filter(
    (t) => (userRegion === 'all' || !t.regionId || t.regionId === userRegion) && t.status === 'pending'
  ).length;

  const storeKeeperNavItems: NavEntry[] = [
    { group: 'Regional Store Hub' },
    {
      name: 'Regional Overview Command',
      path: '/store-manager/overview',
      icon: <LayoutDashboard className="w-4 h-4" />,
    },
    {
      name: 'Store Tasks & Admin Rulings',
      path: '/store-manager/tasks',
      icon: <ClipboardList className="w-4 h-4" />,
      badge: pendingStoreTasksCount > 0 ? `${pendingStoreTasksCount} Tasks` : undefined,
      badgeVariant: 'warning',
    },
    { group: 'Inward Receiving & QC (4 Tabs)' },
    {
      name: 'Dock Inward & Inspection',
      path: '/store-manager/inward-receipts',
      icon: <PackageCheck className="w-4 h-4" />,
      badge: pendingDamageClaimsCount > 0 ? `${pendingDamageClaimsCount} Damage` : undefined,
      badgeVariant: 'danger',
    },
    {
      name: 'Suppliers & Incoming POs',
      path: '/store-manager/suppliers-pos',
      icon: <Truck className="w-4 h-4" />,
      badge: incomingPosCount > 0 ? `${incomingPosCount} POs` : undefined,
      badgeVariant: 'warning',
    },
    { group: 'Returns & Recovery' },
    {
      name: 'Customer Returns Receiving Desk',
      path: '/store-manager/customer-returns',
      icon: <RotateCcw className="w-4 h-4" />,
      badge: pendingReturnsCount > 0 ? `${pendingReturnsCount} Ready` : undefined,
      badgeVariant: 'purple',
    },
    { group: 'Stock & Category Traceability' },
    {
      name: 'Regional Stock & Categories',
      path: '/store-manager/inventory',
      icon: <Boxes className="w-4 h-4" />,
      badge: `${regionalBatchesCount} Lots`,
      badgeVariant: 'neutral',
    },
    {
      name: 'Inter-Region Transfers',
      path: '/store-manager/transfers',
      icon: <ArrowRightLeft className="w-4 h-4" />,
    },
    { group: 'Claims & Support' },
    {
      name: 'Store & Freight Expenses',
      path: '/store-manager/expenses',
      icon: <Receipt className="w-4 h-4" />,
    },
    {
      name: 'Store Helpdesk & Chat',
      path: '/store-manager/queries',
      icon: <MessageSquare className="w-4 h-4" />,
      badge: openStoreQueries || undefined,
      badgeVariant: 'warning',
    },
  ];

  // 3. Marketing Role Nav Items (Strict Sub-Role Scoped Navigation)
  const marketingSubRole = currentUser?.marketingSubRole || 'marketing_manager';
  const openMarketingQueries =
    (roleQueries || []).filter(
      (q) => (q.requesterRole === 'marketing' || q.requesterId === currentUser?.id) && q.status === 'open'
    ).length || undefined;

  let marketingNavItems: NavEntry[] = [];

  if (marketingSubRole === 'marketing_manager') {
    marketingNavItems = [
      { group: 'Department Command' },
      {
        name: 'Manager Dashboard',
        path: '/marketing/workspace/dashboard',
        icon: <LayoutDashboard className="w-4 h-4" />,
      },
      {
        name: 'Marketing Department',
        path: '/marketing/workspace/department',
        icon: <LayoutGrid className="w-4 h-4" />,
      },
      {
        name: 'Strategic Planning',
        path: '/marketing/workspace/planning',
        icon: <Compass className="w-4 h-4" />,
      },
      {
        name: 'Work Assignment Center',
        path: '/marketing/workspace/assignment',
        icon: <Columns3 className="w-4 h-4" />,
      },
      {
        name: 'Budget Management',
        path: '/marketing/workspace/budgets',
        icon: <Coins className="w-4 h-4" />,
      },
      { group: 'Pipeline & Handover' },
      {
        name: 'Lead Pipeline',
        path: '/marketing/workspace/pipeline',
        icon: <Target className="w-4 h-4" />,
      },
      {
        name: 'Sales Handover',
        path: '/marketing/workspace/handovers',
        icon: <Send className="w-4 h-4" />,
      },
      {
        name: 'Campaign Management',
        path: '/marketing/workspace/campaigns',
        icon: <Megaphone className="w-4 h-4" />,
      },
      { group: 'Governance & Approvals' },
      {
        name: 'Team Performance',
        path: '/marketing/workspace/performance',
        icon: <UsersRound className="w-4 h-4" />,
      },
      {
        name: 'Expense Approvals',
        path: '/marketing/workspace/expenses',
        icon: <Receipt className="w-4 h-4" />,
      },
      {
        name: 'Ideas & Recommendations',
        path: '/marketing/workspace/ideas',
        icon: <Lightbulb className="w-4 h-4" />,
      },
      {
        name: 'Approval Center',
        path: '/marketing/workspace/approvals',
        icon: <BadgeCheck className="w-4 h-4" />,
      },
      {
        name: 'Executive Reports',
        path: '/marketing/workspace/reports',
        icon: <FileBarChart className="w-4 h-4" />,
      },
      { group: 'Support & Queries' },
      {
        name: 'Helpdesk & Queries Chat',
        path: '/marketing/queries',
        icon: <MessageSquare className="w-4 h-4" />,
        badge: openMarketingQueries,
        badgeVariant: 'warning',
      },
    ];
  } else if (marketingSubRole === 'marketing_senior') {
    marketingNavItems = [
      { group: 'Sector Command' },
      {
        name: 'Senior Desk Dashboard',
        path: '/marketing/workspace/dashboard',
        icon: <LayoutDashboard className="w-4 h-4" />,
      },
      {
        name: 'Sector Planning',
        path: '/marketing/workspace/planning',
        icon: <Compass className="w-4 h-4" />,
      },
      {
        name: 'My Sector Operations',
        path: '/marketing/workspace/sector',
        icon: <Briefcase className="w-4 h-4" />,
      },
      {
        name: 'Junior Team Management',
        path: '/marketing/workspace/team',
        icon: <Users className="w-4 h-4" />,
      },
      { group: 'Work & Execution' },
      {
        name: 'Work Assignment',
        path: '/marketing/workspace/assignment',
        icon: <Columns3 className="w-4 h-4" />,
      },
      {
        name: 'My Assigned Tasks',
        path: '/marketing/workspace/tasks',
        icon: <ClipboardList className="w-4 h-4" />,
      },
      { group: 'Leads & Campaigns' },
      {
        name: 'Lead Generation',
        path: '/marketing/workspace/lead-generation',
        icon: <Target className="w-4 h-4" />,
      },
      {
        name: 'Lead Pipeline',
        path: '/marketing/workspace/pipeline',
        icon: <LineChart className="w-4 h-4" />,
      },
      {
        name: 'Customer Follow-ups',
        path: '/marketing/workspace/follow-ups',
        icon: <CalendarClock className="w-4 h-4" />,
      },
      {
        name: 'Campaign Activities',
        path: '/marketing/workspace/campaigns',
        icon: <Rocket className="w-4 h-4" />,
      },
      { group: 'Reviews & Approvals' },
      {
        name: 'Team Performance',
        path: '/marketing/workspace/performance',
        icon: <TrendingUp className="w-4 h-4" />,
      },
      {
        name: 'Expense Review',
        path: '/marketing/workspace/expenses',
        icon: <Receipt className="w-4 h-4" />,
      },
      {
        name: 'Recommendations & Ideas',
        path: '/marketing/workspace/ideas',
        icon: <Lightbulb className="w-4 h-4" />,
      },
      { group: 'Support & Queries' },
      {
        name: 'Helpdesk & Queries Chat',
        path: '/marketing/queries',
        icon: <MessageSquare className="w-4 h-4" />,
        badge: openMarketingQueries,
        badgeVariant: 'warning',
      },
    ];
  } else {
    // Junior Marketing Executive
    marketingNavItems = [
      { group: 'Daily Work' },
      {
        name: 'My Priorities Dashboard',
        path: '/marketing/workspace/dashboard',
        icon: <LayoutDashboard className="w-4 h-4" />,
      },
      {
        name: 'Activity Planning',
        path: '/marketing/workspace/planning',
        icon: <Compass className="w-4 h-4" />,
      },
      {
        name: 'My Tasks Queue',
        path: '/marketing/workspace/tasks',
        icon: <CheckSquare className="w-4 h-4" />,
      },
      { group: 'Lead Prospecting' },
      {
        name: 'Lead Capture',
        path: '/marketing/workspace/lead-generation',
        icon: <Target className="w-4 h-4" />,
      },
      {
        name: 'Scheduled Follow-ups',
        path: '/marketing/workspace/follow-ups',
        icon: <CalendarClock className="w-4 h-4" />,
      },
      {
        name: 'My Lead Pipeline',
        path: '/marketing/workspace/pipeline',
        icon: <Columns3 className="w-4 h-4" />,
      },
      {
        name: 'Daily Activity Log',
        path: '/marketing/workspace/activities',
        icon: <Activity className="w-4 h-4" />,
      },
      {
        name: 'Campaign Tasks',
        path: '/marketing/workspace/campaigns',
        icon: <Rocket className="w-4 h-4" />,
      },
      { group: 'Field Utilities' },
      {
        name: 'Dealer Visit Planner',
        path: '/marketing/visits',
        icon: <MapPin className="w-4 h-4" />,
      },
      {
        name: 'Market Price Surveys',
        path: '/marketing/surveys',
        icon: <FileText className="w-4 h-4" />,
      },
      {
        name: 'Dealer Directory',
        path: '/marketing/dealers',
        icon: <Building2 className="w-4 h-4" />,
      },
      { group: 'Claims & Output' },
      {
        name: 'Submit Expenses',
        path: '/marketing/workspace/expenses',
        icon: <Receipt className="w-4 h-4" />,
      },
      {
        name: 'Submit Ideas',
        path: '/marketing/workspace/ideas',
        icon: <Lightbulb className="w-4 h-4" />,
      },
      {
        name: 'My Performance',
        path: '/marketing/workspace/performance',
        icon: <UserCheck className="w-4 h-4" />,
      },
      { group: 'Support & Queries' },
      {
        name: 'Helpdesk & Queries Chat',
        path: '/marketing/queries',
        icon: <MessageSquare className="w-4 h-4" />,
        badge: openMarketingQueries,
        badgeVariant: 'warning',
      },
    ];
  }

  // 4. Admin Role Nav Items
  const adminNavItems: NavEntry[] = [
    { group: 'Overview' },
    {
      name: 'Executive Dashboard',
      path: '/admin/dashboard',
      icon: <LayoutDashboard className="w-4 h-4" />,
    },
    { group: 'Store & Inventory Operations' },
    {
      name: 'Regional Stock & Batches',
      path: '/admin/stock',
      icon: <Warehouse className="w-4 h-4" />,
    },
    {
      name: 'Inward Consignments & GRN',
      path: '/admin/inward-receipts',
      icon: <PackageCheck className="w-4 h-4" />,
      badge: pendingInwards > 0 ? `${pendingInwards} QC` : undefined,
      badgeVariant: 'warning',
    },
    {
      name: 'Inter-Region Transfers & Stock Audits',
      path: '/admin/transfers-audits',
      icon: <ArrowRightLeft className="w-4 h-4" />,
      badge: pendingAdjustments > 0 ? `${pendingAdjustments} Audits` : undefined,
      badgeVariant: 'purple',
    },
    { group: 'Sales & Customer Governance' },
    {
      name: 'Customers & Dealers',
      path: '/admin/customers',
      icon: <Users className="w-4 h-4" />,
      badge: customers.length,
      badgeVariant: 'neutral',
    },
    {
      name: 'Orders & Dispatches (SO & PO)',
      path: '/admin/orders',
      icon: <Truck className="w-4 h-4" />,
    },
    {
      name: 'Quotations & RFQs',
      path: '/admin/quotations',
      icon: <FileText className="w-4 h-4" />,
      badge: unassignedQuotes > 0 ? `${unassignedQuotes} Assign` : undefined,
      badgeVariant: 'warning',
    },
    {
      name: 'Sales Collections & Remittances',
      path: '/admin/sales-ledger',
      icon: <Landmark className="w-4 h-4" />,
      badge: pendingRemittances > 0 ? `${pendingRemittances} Proofs` : undefined,
      badgeVariant: 'purple',
    },
    {
      name: 'Customer Credit & A/R Ledger',
      path: '/admin/customer-credit',
      icon: <CreditCard className="w-4 h-4" />,
      badge: overLimitCredit > 0 ? `${overLimitCredit} Over` : undefined,
      badgeVariant: 'danger',
    },
    {
      name: 'Invoices & Billing Register',
      path: '/admin/invoices',
      icon: <Receipt className="w-4 h-4" />,
      badge: unpaidInvoicesCount > 0 ? `${unpaidInvoicesCount} Due` : undefined,
      badgeVariant: 'warning',
    },
    {
      name: 'Team Performance & Commissions',
      path: '/admin/sales-performance',
      icon: <Award className="w-4 h-4" />,
      badge: 'Payouts',
      badgeVariant: 'success',
    },
    {
      name: 'Discounts',
      path: '/admin/discounts',
      icon: <Percent className="w-4 h-4" />,
    },
    {
      name: 'Approvals & Requests',
      path: '/admin/approvals',
      icon: <CheckSquare className="w-4 h-4" />,
      badge: totalPendingApprovals > 0 ? totalPendingApprovals : undefined,
      badgeVariant: 'warning',
    },
    {
      name: 'Expenses & Claims Management',
      path: '/admin/expenses',
      icon: <Receipt className="w-4 h-4" />,
      badge: pendingExpenses > 0 ? pendingExpenses : undefined,
      badgeVariant: 'warning',
    },
    {
      name: 'Field Marketing Intelligence',
      path: '/admin/field-marketing',
      icon: <Compass className="w-4 h-4" />,
    },
    { group: 'Governance & Masters' },
    {
      name: 'Product Master & Catalog',
      path: '/admin/products',
      icon: <Boxes className="w-4 h-4" />,
    },
    {
      name: 'Suppliers & Vendors',
      path: '/admin/suppliers',
      icon: <Building2 className="w-4 h-4" />,
      badge: suppliers.length,
      badgeVariant: 'neutral',
    },
    {
      name: 'Territories & Depots',
      path: '/admin/regions',
      icon: <MapPin className="w-4 h-4" />,
    },
    {
      name: 'Users & Permissions',
      path: '/admin/users',
      icon: <Users className="w-4 h-4" />,
    },
    {
      name: 'Attendance & Leaves',
      path: '/admin/attendance',
      icon: <CalendarCheck className="w-4 h-4" />,
      badge: pendingLeaves > 0 ? `${pendingLeaves} Pending` : undefined,
      badgeVariant: 'warning',
    },
    {
      name: 'Organization Profile',
      path: '/admin/organizations',
      icon: <Building2 className="w-4 h-4" />,
    },
    {
      name: 'Quota & Targets',
      path: '/admin/targets',
      icon: <Target className="w-4 h-4" />,
    },
    {
      name: 'All Roles Activity',
      path: '/admin/activity',
      icon: <Activity className="w-4 h-4" />,
      badge: 'Live',
      badgeVariant: 'success',
    },
    {
      name: 'Role Queries & Chat Desk',
      path: '/admin/queries',
      icon: <MessageSquare className="w-4 h-4" />,
      badge: openQueriesCount > 0 ? `${openQueriesCount} Open` : undefined,
      badgeVariant: 'warning',
    },
    {
      name: 'System Audit Logs',
      path: '/admin/audit-logs',
      icon: <History className="w-4 h-4" />,
    },
    {
      name: 'Data Health & Invariants',
      path: '/admin/data-health',
      icon: <ShieldCheck className="w-4 h-4 text-emerald-500" />,
    },
    { group: 'Settings & Administration' },
    {
      name: 'Billing & Document Settings',
      path: '/admin/billing-settings',
      icon: <Landmark className="w-4 h-4" />,
    },
    {
      name: 'Subscription Plans',
      path: '/admin/subscription',
      icon: <CreditCard className="w-4 h-4" />,
      badge: 'Active',
      badgeVariant: 'purple',
    },
  ];

  // 5. Finance Role Nav Items (Central Financial Control Department)
  const pendingRefundsCount = (financeClaims || []).filter((c) => c.refundStatus === 'pending').length;
  const pendingRemittancesCount = (salesRemittances || []).filter((r) => r.status === 'pending_verification').length;
  const pendingBudgetRequestsCount = (budgetRequests || []).filter((b) => b.status === 'pending').length;

  const isAccountant =
    currentUser?.role === 'accountant' ||
    currentUser?.financeSubRole === 'accountant' ||
    activeRole === 'accountant';

  const accountantNavItems: NavEntry[] = [
    { group: 'Accounting & Ledger' },
    {
      name: 'General Ledger & Accounts',
      path: '/finance/general-ledger',
      icon: <Landmark className="w-4 h-4" />,
    },
    {
      name: 'Journal Vouchers & Entries',
      path: '/finance/journal',
      icon: <FileSpreadsheet className="w-4 h-4" />,
    },
    { group: 'Transactions & Records' },
    {
      name: 'Customer Receipts & Payments',
      path: '/finance/receivables',
      icon: <DollarSign className="w-4 h-4" />,
      badge: pendingRemittancesCount > 0 ? pendingRemittancesCount : undefined,
      badgeVariant: 'warning',
    },
    {
      name: 'Invoices Register',
      path: '/finance/invoices',
      icon: <Receipt className="w-4 h-4" />,
    },
    {
      name: 'Supplier Bills & Payables',
      path: '/finance/payables',
      icon: <Building2 className="w-4 h-4" />,
    },
    {
      name: 'Expense Vouchers',
      path: '/finance/expenses',
      icon: <Receipt className="w-4 h-4" />,
    },
    { group: 'Support' },
    {
      name: 'Accounts Helpdesk & Queries',
      path: '/finance/queries',
      icon: <MessageSquare className="w-4 h-4" />,
      badge: (roleQueries || []).filter((q) => (q.requesterRole === 'finance' || q.requesterId === currentUser?.id) && q.status === 'open').length || undefined,
      badgeVariant: 'warning',
    },
  ];

  const financeNavItems: NavEntry[] = [
    { group: 'Executive Treasury' },
    {
      name: 'Finance Dashboard',
      path: '/finance',
      icon: <LayoutDashboard className="w-4 h-4" />,
    },
    {
      name: 'Billing Settings',
      path: '/finance/billing-settings',
      icon: <Landmark className="w-4 h-4" />,
    },
    { group: 'Revenue & Receivables' },
    {
      name: 'Customers & Dealers Directory',
      path: '/finance/customers',
      icon: <Users className="w-4 h-4" />,
      badge: customers.length,
      badgeVariant: 'neutral',
    },
    {
      name: 'Customer Receivables & Payments',
      path: '/finance/receivables',
      icon: <DollarSign className="w-4 h-4" />,
      badge: pendingRemittancesCount > 0 ? pendingRemittancesCount : undefined,
      badgeVariant: 'warning',
    },
    {
      name: 'Invoices Register',
      path: '/finance/invoices',
      icon: <Receipt className="w-4 h-4" />,
      badge: unpaidInvoicesCount > 0 ? `${unpaidInvoicesCount} Due` : undefined,
      badgeVariant: 'warning',
    },
    {
      name: 'Sales Quotations',
      path: '/finance/quotations',
      icon: <FileText className="w-4 h-4" />,
    },
    {
      name: 'Regional Stock & Pricing',
      path: '/finance/stock',
      icon: <Boxes className="w-4 h-4" />,
    },
    {
      name: 'Pricing & Promo Discounts',
      path: '/finance/pricing',
      icon: <Percent className="w-4 h-4" />,
    },
    { group: 'Procurement & Payables' },
    {
      name: 'Suppliers & Accounts Payable',
      path: '/finance/payables',
      icon: <Building2 className="w-4 h-4" />,
    },
    {
      name: 'Inward Consignments & Damage Desk',
      path: '/finance/inward-receipts',
      icon: <PackageCheck className="w-4 h-4" />,
    },
    {
      name: 'Refunds & Damage Claims',
      path: '/finance/refunds',
      icon: <RotateCcw className="w-4 h-4" />,
      badge: pendingRefundsCount > 0 ? pendingRefundsCount : undefined,
      badgeVariant: 'purple',
    },
    { group: 'Compensations & Budgets' },
    {
      name: 'Payroll & Attendance Review',
      path: '/finance/payroll',
      icon: <Users className="w-4 h-4" />,
    },
    {
      name: 'Incentives & Settlements',
      path: '/finance/incentives',
      icon: <Award className="w-4 h-4" />,
    },
    {
      name: 'Normal Expenses & Claims',
      path: '/finance/expenses',
      icon: <Receipt className="w-4 h-4" />,
      badge: pendingExpenses > 0 ? pendingExpenses : undefined,
      badgeVariant: 'warning',
    },
    {
      name: 'Store Delivery Costs',
      path: '/finance/delivery-costs',
      icon: <Truck className="w-4 h-4" />,
    },
    {
      name: 'Marketing Budget Requests',
      path: '/finance/budget-requests',
      icon: <Sparkles className="w-4 h-4" />,
      badge: pendingBudgetRequestsCount > 0 ? pendingBudgetRequestsCount : undefined,
      badgeVariant: 'primary',
    },
    { group: 'Financial Accounting' },
    {
      name: 'General Ledger & P&L',
      path: '/finance/general-ledger',
      icon: <Landmark className="w-4 h-4" />,
    },
    {
      name: 'Financial Reports',
      path: '/finance/reports',
      icon: <FileSpreadsheet className="w-4 h-4" />,
    },
    {
      name: 'Financial Audit Trail',
      path: '/finance/audit-trail',
      icon: <ShieldCheck className="w-4 h-4" />,
    },
    { group: 'Support & Queries' },
    {
      name: 'Finance Queries & Chat',
      path: '/finance/queries',
      icon: <MessageSquare className="w-4 h-4" />,
      badge: (roleQueries || []).filter((q) => (q.requesterRole === 'finance' || q.requesterId === currentUser?.id) && q.status === 'open').length || undefined,
      badgeVariant: 'warning',
    },
  ];

  // 6. Service Role Nav Items (Dedicated 9-Workspaces Department Portal)
  const isServiceManagerOrCoord =
    currentUser?.role === 'admin' ||
    !currentUser?.serviceSubRole ||
    currentUser?.serviceSubRole === 'manager' ||
    currentUser?.serviceSubRole === 'coordinator';

  const serviceNavItems: NavEntry[] = [
    { group: 'Operations Overview' },
    {
      name: 'Service Dashboard',
      path: '/service/dashboard',
      icon: <LayoutDashboard className='w-4 h-4' />,
    },
    { group: 'Customers & Coverage' },
    {
      name: 'Customer Directory',
      path: '/service/customers',
      icon: <Users className='w-4 h-4' />,
    },
    {
      name: 'Warranty & AMC Coverage',
      path: '/service/customers/warranty-amc',
      icon: <ShieldCheck className='w-4 h-4' />,
    },
    { group: 'Field Service & Requests' },
    {
      name: 'Service Requests',
      path: '/service/service-requests',
      icon: <ClipboardList className='w-4 h-4' />,
    },
    {
      name: 'Work Assignment Desk',
      path: '/service/service-requests/work-assignment',
      icon: <UserCheck className='w-4 h-4' />,
    },
    {
      name: 'Field Service Execution',
      path: '/service/service-execution',
      icon: <Wrench className='w-4 h-4' />,
    },
    { group: 'Inventory & Materials' },
    {
      name: 'Spare Parts & Inventory',
      path: '/service/inventory',
      icon: <Package className='w-4 h-4' />,
    },
    { group: 'Action Plan & Scheduling' },
    {
      name: 'My Field Schedule',
      path: '/service/action-plan/my-schedule',
      icon: <CalendarClock className='w-4 h-4' />,
    },
    ...(isServiceManagerOrCoord
      ? [
          {
            name: 'Team Schedule Overview',
            path: '/service/action-plan/team-schedule',
            icon: <Calendar className='w-4 h-4' />,
          },
        ]
      : []),
    {
      name: 'Technician Attendance',
      path: '/service/action-plan/attendance',
      icon: <CalendarCheck className='w-4 h-4' />,
    },
    { group: 'Billing & History' },
    {
      name: 'Service Billing & Invoices',
      path: '/service/service-billing',
      icon: <Receipt className='w-4 h-4' />,
    },
    {
      name: 'Service History & Audit',
      path: '/service/service-history',
      icon: <History className='w-4 h-4' />,
    },
    { group: 'Analytics & Support' },
    {
      name: 'Reports & Analytics',
      path: '/service/reports',
      icon: <FileBarChart className='w-4 h-4' />,
    },
    {
      name: 'Customer & Internal Queries',
      path: '/service/queries',
      icon: <MessageSquare className='w-4 h-4' />,
      badge: (roleQueries || []).filter((q) => (q.requesterRole === 'service' || q.requesterId === currentUser?.id) && q.status === 'open').length || undefined,
      badgeVariant: 'warning',
    },
  ];

  const hrNavItems: NavEntry[] = [
    { group: 'HR Workspace' },
    {
      name: 'HR Dashboard',
      path: '/hr',
      icon: <LayoutDashboard className="w-4 h-4" />,
    },
    {
      name: 'Employee Directory',
      path: '/hr/employees',
      icon: <Users className="w-4 h-4" />,
    },
    {
      name: 'Attendance Register',
      path: '/hr/attendance',
      icon: <CalendarCheck className="w-4 h-4" />,
    },
    {
      name: 'Leave Management',
      path: '/hr/leave',
      icon: <CalendarDays className="w-4 h-4" />,
      badge: pendingLeaves > 0 ? pendingLeaves : undefined,
      badgeVariant: 'warning',
    },
    { group: 'Talent & Hiring' },
    {
      name: 'Recruitment & Candidates',
      path: '/hr/recruitment',
      icon: <Briefcase className="w-4 h-4" />,
    },
    {
      name: 'Onboarding Checklists',
      path: '/hr/onboarding',
      icon: <UserPlus className="w-4 h-4" />,
    },
    {
      name: 'Performance Appraisals',
      path: '/hr/performance',
      icon: <Target className="w-4 h-4" />,
    },
    { group: 'Payroll & Statutory' },
    {
      name: 'Payroll Processing',
      path: '/hr/payroll',
      icon: <Receipt className="w-4 h-4" />,
    },
    {
      name: 'Contracts & Agreements',
      path: '/hr/contracts',
      icon: <FileSignature className="w-4 h-4" />,
    },
    {
      name: 'Daily Payments',
      path: '/hr/payments',
      icon: <Coins className="w-4 h-4" />,
    },
    { group: 'People Operations' },
    {
      name: 'Employee Requests',
      path: '/hr/requests',
      icon: <MessageSquareText className="w-4 h-4" />,
    },
    {
      name: 'Offboarding & Clearance',
      path: '/hr/offboarding',
      icon: <UserMinus className="w-4 h-4" />,
    },
    { group: 'Analytics & Policies' },
    {
      name: 'HR Reports & Analytics',
      path: '/hr/reports',
      icon: <TrendingUp className="w-4 h-4" />,
    },
    {
      name: 'HR Settings',
      path: '/hr/settings',
      icon: <ShieldCheck className="w-4 h-4" />,
    },
    { group: 'Support & Queries' },
    {
      name: 'HR Queries & Helpdesk Chat',
      path: '/hr/queries',
      icon: <MessageSquare className="w-4 h-4" />,
      badge: (roleQueries || []).filter((q) => (q.requesterRole === 'hr' || q.requesterId === currentUser?.id) && q.status === 'open').length || undefined,
      badgeVariant: 'warning',
    },
  ];

  const currentNavItems =
    activeRole === 'sales'
      ? salesNavItems
      : activeRole === 'store_manager'
      ? storeKeeperNavItems
      : activeRole === 'marketing'
      ? marketingNavItems
      : activeRole === 'accountant' || (activeRole === 'finance' && isAccountant)
      ? accountantNavItems
      : activeRole === 'finance'
      ? financeNavItems
      : activeRole === 'service'
      ? serviceNavItems
      : activeRole === 'hr'
      ? hrNavItems
      : adminNavItems;

  return (
    <>
      {/* Mobile Backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 bg-slate-900/30 backdrop-blur-sm z-40 lg:hidden"
          onClick={onCloseMobile}
        />
      )}

      {/* Sidebar Container */}
      <aside
        className={clsx(
          'h-screen inset-y-0 left-0 z-50 flex flex-col transition-all duration-200 ease-in-out border-r border-[var(--border)] bg-[var(--sidebar)]',
          'fixed lg:static lg:sticky lg:top-0',
          mobileOpen
            ? 'w-[280px] sm:w-64 translate-x-0 shadow-2xl'
            : clsx(
                '-translate-x-full lg:translate-x-0 shadow-xs',
                collapsed ? 'w-[280px] sm:w-64 lg:w-20' : 'w-[280px] sm:w-64 lg:w-64'
              )
        )}
      >
        {/* Brand Header */}
        <div className="h-[64px] sm:h-[72px] shrink-0 px-4 flex items-center justify-between border-b border-[var(--border)]">
          {(!collapsed || mobileOpen) && (
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-[var(--accent)] flex items-center justify-center text-white shadow-xs shrink-0">
                <Boxes className="w-4 h-4 text-white" />
              </div>
              <div className="text-left min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="font-semibold text-[15px] tracking-tight text-[var(--text)] leading-tight block truncate">
                    TZMICHA
                  </span>
                  <span className="text-[10px] font-mono font-medium px-1.5 py-0.2 rounded bg-[var(--accent-soft)] text-[var(--accent)] border border-indigo-200 dark:border-indigo-900/50 uppercase shrink-0">
                    ERP
                  </span>
                </div>
                <span className="text-[9px] text-[var(--text-muted)] font-medium uppercase tracking-[0.08em] block truncate">
                  {activeRole === 'sales'
                    ? (currentUser.salesSubRole === 'sales_manager'
                        ? 'Sales Manager'
                        : currentUser.salesSubRole === 'sales_coordinator'
                        ? 'Sales Coordinator'
                        : currentUser.salesSubRole === 'junior_sales'
                        ? 'Junior Sales'
                        : 'Senior Sales Rep')
                    : activeRole === 'store_manager'
                    ? 'Store Keeper'
                    : activeRole === 'marketing'
                    ? (currentUser.marketingSubRole === 'marketing_manager'
                        ? 'Marketing Manager'
                        : currentUser.marketingSubRole === 'marketing_senior'
                        ? 'Senior Marketing Exec'
                        : 'Junior Marketing Exec')
                    : activeRole === 'accountant' || (activeRole === 'finance' && isAccountant)
                    ? 'Accountant Desk'
                    : activeRole === 'finance'
                    ? 'Finance Hub'
                    : activeRole === 'service'
                    ? (currentUser.serviceSubRole === 'manager'
                        ? 'Service Manager'
                        : currentUser.serviceSubRole === 'coordinator'
                        ? 'Service Coordinator'
                        : currentUser.serviceSubRole === 'employee'
                        ? 'Service Employee'
                        : 'Service Engineer')
                    : activeRole === 'hr'
                    ? 'Human Resources'
                    : 'Enterprise Admin'}
                </span>
              </div>
            </div>
          )}

          {collapsed && !mobileOpen && (
            <div className="mx-auto w-9 h-9 rounded-xl bg-[var(--accent)] flex items-center justify-center text-white shadow-xs" title="Tzmicha ERP">
              <Boxes className="w-4 h-4 text-white" />
            </div>
          )}

          {/* Dedicated Mobile Close Button */}
          {mobileOpen && (
            <button
              onClick={onCloseMobile}
              type="button"
              className="lg:hidden p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] transition-colors cursor-pointer"
              title="Close navigation"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Navigation list */}
        <div className="flex-1 overflow-y-auto overflow-x-hidden overscroll-contain px-3 py-2 space-y-0.5 scrollbar-thin">
          {currentUser.role === 'admin' && activeRole !== 'admin' && (
            <Link
              to="/admin/dashboard"
              className="mb-2 flex items-center gap-2 px-3 py-2 rounded-lg bg-[var(--surface-2)] text-[var(--accent)] hover:bg-[var(--surface)] text-xs font-medium transition-colors border border-[var(--border)]"
              title="Return to Administrator Dashboard"
            >
              <Shield className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
              {(!collapsed || mobileOpen) && <span className="truncate">← Admin Console</span>}
            </Link>
          )}
          {currentNavItems.map((item, idx) => {
            if ('group' in item) {
              if (collapsed && !mobileOpen) return <div key={idx} className="my-2 border-t border-[var(--border)]" />;
              return (
                <div
                  key={idx}
                  className="px-3 pt-3.5 pb-1 text-[11px] font-bold uppercase tracking-[0.08em] text-slate-500 dark:text-slate-300 font-sans select-none"
                >
                  {item.group}
                </div>
              );
            }

            const isExactRoot =
              item.path === '/finance' ||
              item.path === '/admin/dashboard' ||
              item.path === '/marketing' ||
              item.path === '/service' ||
              item.path === '/store-manager' ||
              item.path === '/hr' ||
              item.path === '/finance-accountant' ||
              item.path === '/sales' ||
              item.path === '/management' ||
              item.path.split('/').filter(Boolean).length <= 1;

            return (
              <NavLink
                key={item.path}
                to={item.path}
                end={isExactRoot}
                onClick={onCloseMobile}
                title={collapsed && !mobileOpen ? item.name : undefined}
                style={{ textDecoration: 'none' }}
                className={({ isActive }) =>
                  clsx(
                    'flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] transition-all duration-150 group relative font-sans no-underline hover:no-underline focus:no-underline active:no-underline select-none outline-none',
                    isActive
                      ? 'bg-indigo-50/90 dark:bg-indigo-600/25 text-indigo-700 dark:text-indigo-300 font-semibold border-l-[3px] border-indigo-600 dark:border-indigo-400 shadow-xs'
                      : 'text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100/90 dark:hover:bg-slate-800/70 font-medium',
                    item.isComingSoon && 'opacity-85'
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <span
                      className={clsx(
                        'shrink-0 transition-colors duration-150',
                        isActive
                          ? 'text-indigo-600 dark:text-indigo-400'
                          : 'text-slate-500 dark:text-slate-300 group-hover:text-slate-900 dark:group-hover:text-white'
                      )}
                    >
                      {item.icon}
                    </span>

                    {(!collapsed || mobileOpen) && (
                      <span className="truncate flex-1 tracking-tight text-[13px]">{item.name}</span>
                    )}

                    {(!collapsed || mobileOpen) && item.badge !== undefined && (
                      <span className="px-1.5 py-0.2 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-[10px] font-mono font-medium tracking-tight border border-slate-200 dark:border-slate-700">
                        {item.badge}
                      </span>
                    )}
                  </>
                )}
              </NavLink>
            );
          })}
        </div>

        {/* Compact Bottom Footer with Direct Subscription Link & Collapse Toggle */}
        {!collapsed ? (
          <div className="p-3 border-t border-[var(--border)] shrink-0 space-y-2 bg-[var(--sidebar)]">
            <Link
              to="/admin/subscription"
              className="flex items-center justify-between px-3 py-2 rounded-lg bg-[var(--surface-2)] hover:bg-[var(--surface)] border border-[var(--border)] transition-colors text-xs group"
              title="Manage Subscription Plans"
            >
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-[var(--success)] animate-pulse" />
                <span className="font-medium text-[var(--text)] text-xs">Enterprise Active</span>
              </div>
              <span className="text-[10px] font-medium text-[var(--accent)] group-hover:translate-x-0.5 transition-transform">
                Plans →
              </span>
            </Link>

            {/* Collapse sidebar toggle button */}
            <button
              onClick={onToggleCollapse}
              className="w-full flex items-center justify-center gap-1.5 py-1.5 text-[11px] font-normal text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] rounded-lg transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>Collapse sidebar</span>
            </button>
          </div>
        ) : (
          <div className="p-3 border-t border-[var(--border)] shrink-0 flex flex-col items-center gap-2 bg-[var(--sidebar)]">
            <Link
              to="/admin/subscription"
              className="w-8 h-8 rounded-lg bg-[var(--accent-soft)] text-[var(--accent)] flex items-center justify-center hover:bg-[var(--accent)] hover:text-white transition-colors"
              title="Subscription Plans"
            >
              <Zap className="w-4 h-4" />
            </Link>
            <button
              onClick={onToggleCollapse}
              className="p-1 rounded-lg text-[var(--text-muted)] hover:text-[var(--text)] cursor-pointer"
              title="Expand sidebar"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </aside>
    </>
  );
};
