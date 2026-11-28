import React, { useState, useRef, useEffect, useMemo } from 'react';
import clsx from 'clsx';
import { useNavigate, useLocation } from 'react-router-dom';
import { useErpStore } from '../../store/useErpStore';
import {
  Menu,
  PanelLeft,
  Bell,
  Search,
  CheckCircle2,
  AlertTriangle,
  Info,
  LogOut,
  ChevronDown,
  Settings,
  Sun,
  Moon,
  Users,
  Building2,
  Tag,
  Receipt,
  Target,
  Shield,
  Activity,
  Boxes,
  CreditCard,
  Check,
  MessageSquare,
  Camera,
  Calendar,
} from 'lucide-react';
import { Badge } from '../ui/Badge';
import { DocumentAttachmentModal } from '../common/DocumentAttachmentModal';
import {
  listSharedNotifications,
  markSharedNotificationRead,
  markAllSharedNotificationsRead,
  SHARED_BRIDGE_EVENT,
} from '../../features/shared/marketingFinanceBridge';

interface UserAvatarProps {
  src?: string;
  name: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const UserAvatar: React.FC<UserAvatarProps> = ({ src, name, size = 'md', className = '' }) => {
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);
  }, [src]);

  const initials = useMemo(() => {
    if (!name) return 'U';
    const parts = name.trim().split(/\s+/);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return parts[0].slice(0, 2).toUpperCase();
  }, [name]);

  const sizeClasses = {
    sm: 'w-7 h-7 text-[10px]',
    md: 'w-8 h-8 text-xs',
    lg: 'w-10 h-10 text-xs',
  };

  if (!src || hasError) {
    return (
      <div
        className={clsx(
          sizeClasses[size],
          'rounded-xl bg-gradient-to-tr from-indigo-600 via-violet-600 to-purple-600 flex items-center justify-center font-bold text-white shadow-xs select-none shrink-0 ring-1 ring-white/20',
          className
        )}
        title={name}
      >
        {initials}
      </div>
    );
  }

  return (
    <div
      className={clsx(
        sizeClasses[size],
        'rounded-xl overflow-hidden shrink-0 bg-slate-100 dark:bg-slate-800 ring-1 ring-slate-200/80 dark:ring-slate-700/80 flex items-center justify-center',
        className
      )}
    >
      <img
        src={src}
        alt=""
        onError={() => setHasError(true)}
        className="w-full h-full object-cover"
      />
    </div>
  );
};

interface HeaderProps {
  onToggleMobile: () => void;
  onToggleCollapse: () => void;
  collapsed: boolean;
  onOpenSearch: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  onToggleMobile,
  onToggleCollapse,
  collapsed,
  onOpenSearch,
}) => {
  const navigate = useNavigate();
  const location = useLocation();
  const {
    currentUser,
    currentRole,
    currentOrganization,
    notifications,
    markNotificationRead,
    markAllNotificationsRead,
    roleQueries,
    logoutUser,
    theme,
    toggleTheme,
    updateUserProfilePic,
    leaveRequests,
    submitLeaveRequest,
  } = useErpStore();

  const [notifOpen, setNotifOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [profilePicModalOpen, setProfilePicModalOpen] = useState(false);

  // Leave Request Modal State (Available across all roles)
  const [leaveModalOpen, setLeaveModalOpen] = useState(false);
  const [leaveType, setLeaveType] = useState<'casual' | 'sick' | 'paid' | 'emergency'>('casual');
  const [leaveStartDate, setLeaveStartDate] = useState(new Date().toISOString().split('T')[0]);
  const [leaveEndDate, setLeaveEndDate] = useState(new Date().toISOString().split('T')[0]);
  const [leaveDays, setLeaveDays] = useState(1);
  const [leaveReason, setLeaveReason] = useState('');
  const [leaveSubmittedNotice, setLeaveSubmittedNotice] = useState(false);

  const handleLeaveSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!leaveReason.trim()) return;
    submitLeaveRequest({
      employeeId: currentUser.employeeId || currentUser.id,
      employeeName: currentUser.name,
      department: currentUser.department || 'Commercial Operations',
      roleTitle: currentUser.roleTitle || currentUser.role,
      leaveType,
      startDate: leaveStartDate,
      endDate: leaveEndDate,
      durationDays: Number(leaveDays) || 1,
      reason: leaveReason.trim(),
    });
    setLeaveSubmittedNotice(true);
    setTimeout(() => {
      setLeaveSubmittedNotice(false);
      setLeaveModalOpen(false);
      setLeaveReason('');
    }, 1800);
  };

  const notifRef = useRef<HTMLDivElement>(null);
  const userRef = useRef<HTMLDivElement>(null);
  const settingsRef = useRef<HTMLDivElement>(null);

  // Close popovers on click outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
      if (userRef.current && !userRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false);
      }
      if (settingsRef.current && !settingsRef.current.contains(e.target as Node)) {
        setSettingsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const [sharedNotifVersion, setSharedNotifVersion] = useState(0);
  useEffect(() => {
    const refresh = () => setSharedNotifVersion((version) => version + 1);
    window.addEventListener('storage', refresh);
    window.addEventListener(SHARED_BRIDGE_EVENT, refresh);
    return () => {
      window.removeEventListener('storage', refresh);
      window.removeEventListener(SHARED_BRIDGE_EVENT, refresh);
    };
  }, []);

  const currentEmployeeId = currentUser?.employeeId;
  const storeVisible = notifications.filter(
    (n) =>
      !n.userId ||
      n.userId === 'all' ||
      n.userId === currentUser?.id ||
      (currentEmployeeId ? n.userId === currentEmployeeId : false) ||
      n.userId === `role:${currentRole}`,
  );
  const sharedVisible = listSharedNotifications(currentUser?.id ?? 'unknown', currentRole);
  void sharedNotifVersion;
  const visibleNotifications = [...sharedVisible, ...storeVisible].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
  const unreadNotifs = visibleNotifications.filter((n) => !n.read);
  const markAllVisibleRead = () => {
    markAllNotificationsRead();
    markAllSharedNotificationsRead(currentUser?.id ?? '', currentRole);
  };
  const openNotification = (n: { id: string; actionUrl?: string }) => {
    markNotificationRead(n.id);
    markSharedNotificationRead(n.id);
    if (n.actionUrl) navigate(n.actionUrl);
    setNotifOpen(false);
  };
  const openQueriesCount = (roleQueries || []).filter((q) => q.status === 'open').length;

  const handleSignOut = () => {
    logoutUser();
    navigate('/login');
  };

  // Derive contextual navigation breadcrumb based on active pathname
  const getPageInfo = (pathname: string) => {
    if (pathname.includes('/queries') || pathname.includes('/chat')) {
      return { section: 'Helpdesk & Support', title: 'Role Queries & Internal Chat' };
    }
    if (pathname.startsWith('/admin/dashboard')) return { section: 'Executive', title: 'Dashboard Overview' };
    if (pathname.startsWith('/admin/stock')) return { section: 'Inventory', title: 'Regional Stock & Batches' };
    if (pathname.includes('/inward-receipts') || pathname.includes('/grn')) return { section: 'Inventory', title: 'Inward Consignments & GRN' };
    if (pathname.startsWith('/admin/transfers-audits') || pathname.startsWith('/admin/transfers')) return { section: 'Inventory', title: 'Inter-Depot Transfers' };
    if (pathname.startsWith('/admin/suppliers') || pathname.startsWith('/suppliers')) return { section: 'Governance', title: 'Suppliers & Vendors' };
    if (pathname.startsWith('/admin/customers') || pathname.startsWith('/customers')) return { section: 'Commercial', title: 'Customers & Dealers' };
    if (pathname.startsWith('/admin/orders')) return { section: 'Commercial', title: 'Sales Orders & Dispatches' };
    if (pathname.startsWith('/admin/quotations')) return { section: 'Commercial', title: 'Quotations & RFQs' };
    if (pathname.startsWith('/admin/sales-ledger')) return { section: 'Commercial', title: 'Sales Collections & Proofs' };
    if (pathname.startsWith('/admin/customer-credit')) return { section: 'Commercial', title: 'Customer Credit & A/R' };
    if (pathname.startsWith('/admin/sales-performance')) return { section: 'Sales', title: 'Performance & Commissions' };
    if (pathname.startsWith('/admin/discounts')) return { section: 'Pricing', title: 'Discount Matrix & Policies' };
    if (pathname.startsWith('/admin/approvals')) return { section: 'Governance', title: 'Approvals & Requests' };
    if (pathname.startsWith('/admin/expenses')) return { section: 'Governance', title: 'Expenses & Settlements' };
    if (pathname.startsWith('/admin/users')) return { section: 'Directory', title: 'Users & Permissions' };
    if (pathname.startsWith('/admin/organizations')) return { section: 'Directory', title: 'Organizations & Teams' };
    if (pathname.startsWith('/admin/regions')) return { section: 'Governance', title: 'Territories & Depots' };
    if (pathname.startsWith('/admin/targets')) return { section: 'Governance', title: 'Quota & Targets' };
    if (pathname.startsWith('/admin/activity')) return { section: 'Governance', title: 'All Roles Activity' };
    if (pathname.startsWith('/admin/audit-logs')) return { section: 'Security', title: 'System Audit Logs' };
    if (pathname.startsWith('/admin/data-health')) return { section: 'Security', title: 'Data Health & Invariant Scans' };
    if (pathname.startsWith('/admin/subscription')) return { section: 'Settings', title: 'Subscription & Plan Recharge' };
    if (pathname.startsWith('/sales')) return { section: 'Portal', title: 'Field Sales Workspace' };
    if (pathname.startsWith('/store-manager') || pathname.startsWith('/store')) return { section: 'Portal', title: 'Store Keeper Hub' };
    if (pathname.startsWith('/marketing')) return { section: 'Portal', title: 'Field Marketing Intelligence' };
    if (pathname.startsWith('/finance')) return { section: 'Portal', title: 'Finance & Treasury Hub' };
    if (pathname.startsWith('/service')) return { section: 'Portal', title: 'Customer Service Desk' };
    if (pathname.startsWith('/hr')) return { section: 'Portal', title: 'Human Resources & Talent Hub' };
    return { section: 'Tzmicha ERP', title: 'Enterprise Portal' };
  };

  const pageInfo = getPageInfo(location.pathname);

  // User role badge formatting
  const getRoleBadgeVariant = (role: string) => {
    switch (role) {
      case 'admin':
        return 'purple';
      case 'sales':
        return 'primary';
      case 'store_manager':
        return 'warning';
      case 'marketing':
        return 'success';
      case 'finance':
        return 'purple';
      case 'accountant':
        return 'primary';
      case 'service':
        return 'primary';
      case 'hr':
        return 'purple';
      default:
        return 'neutral';
    }
  };

  const getRoleDisplayName = (role: string) => {
    switch (role) {
      case 'admin':
        return 'Executive Admin';
      case 'sales':
        return 'Field Sales';
      case 'store_manager':
        return 'Warehouse Manager';
      case 'marketing':
        return 'Ground Marketing';
      case 'finance':
        return currentUser?.financeSubRole === 'accountant' ? 'General Accountant' : 'Finance Controller';
      case 'accountant':
        return 'General Accountant';
      case 'service':
        return 'Service Support';
      case 'hr':
        return 'HR Manager';
      default:
        return 'Team Member';
    }
  };

  return (
    <header className="h-[64px] sm:h-[72px] pl-4 pr-4 sm:pl-6 sm:pr-6 lg:pl-8 lg:pr-8 flex items-center justify-between gap-3 sm:gap-5 bg-[var(--glass-bg)] backdrop-blur-[var(--glass-blur)] border-b border-[var(--border)] transition-colors duration-150 relative z-40 shrink-0 font-sans">
      {/* Left: Navigation */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          onClick={onToggleMobile}
          className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-lg text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] transition-colors"
          title="Toggle Navigation Menu"
          type="button"
        >
          <Menu className="w-4.5 h-4.5" />
        </button>

        {/* Breadcrumb */}
        <div className="hidden md:flex items-center text-xs">
          <span className="font-normal text-[var(--text-muted)]">{pageInfo.section}</span>
          <span className="mx-1.5 text-[var(--border-strong)]">/</span>
          <span className="font-medium text-[var(--text)] truncate max-w-[240px] tracking-tight">{pageInfo.title}</span>
        </div>
      </div>

      {/* Center: Search */}
      <div className="flex-1 max-w-lg hidden md:block">
        <button
          onClick={onOpenSearch}
          type="button"
          className="w-full flex items-center justify-between gap-2 px-3.5 py-1.5 rounded-lg bg-[var(--surface-2)] hover:bg-[var(--surface)] text-[var(--text-muted)] hover:text-[var(--text)] border border-[var(--border)] hover:border-[var(--border-strong)] text-[13px] transition-colors group cursor-pointer"
        >
          <div className="flex items-center gap-2">
            <Search className="w-4 h-4 text-[var(--text-muted)]" />
            <span className="font-normal">Search across orders, customers, inventory...</span>
          </div>
          <kbd className="text-[10px] bg-[var(--surface)] border border-[var(--border)] px-1.5 py-0.5 rounded text-[var(--text-muted)] font-mono">⌘K</kbd>
        </button>
      </div>

      {/* Right: Actions */}
      <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">

        <button
          onClick={onOpenSearch}
          type="button"
          className="md:hidden inline-flex items-center justify-center w-9 h-9 rounded-lg text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] transition-colors"
          title="Search"
        >
          <Search className="w-4 h-4" />
        </button>

        <button
          onClick={toggleTheme}
          type="button"
          className="inline-flex items-center justify-center w-9 h-9 rounded-lg text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] transition-colors cursor-pointer"
          title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
        >
          {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>

        <button
          onClick={() => {
            const role = currentRole || currentUser.role;
            if (role === 'sales') navigate('/sales/queries');
            else if (role === 'store_manager') navigate('/store-manager/queries');
            else if (role === 'marketing') navigate('/marketing/queries');
            else if (role === 'service') navigate('/service/queries');
            else if (role === 'finance' || role === 'accountant') navigate('/finance/queries');
            else if (role === 'hr') navigate('/hr/queries');
            else navigate('/admin/queries');
          }}
          type="button"
          className="inline-flex items-center justify-center w-9 h-9 rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100/80 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-800/80 transition-colors relative"
          title="Role Queries & Helpdesk Chat"
        >
          <MessageSquare className="w-4 h-4 text-indigo-600" />
          {openQueriesCount > 0 && (
            <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-amber-500 ring-2 ring-white dark:ring-slate-950" />
          )}
        </button>

        <div className={`relative ${notifOpen ? 'z-[100]' : 'z-20'}`} ref={notifRef}>
          <button
            onClick={() => setNotifOpen(!notifOpen)}
            type="button"
            className="inline-flex items-center justify-center w-9 h-9 rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100/80 dark:text-spte-slate-400 dark:hover:text-white dark:hover:bg-slate-800/80 transition-colors relative"
            title="Notifications"
          >
            <Bell className="w-4 h-4" />
            {unreadNotifs.length > 0 && (
              <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-rose-500 ring-2 ring-white dark:ring-slate-950" />
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-[-48px] sm:right-0 mt-2 w-[calc(100vw-1.5rem)] sm:w-96 max-w-sm rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-[0_20px_50px_rgba(0,0,0,0.18)] p-3 z-[999] ring-1 ring-slate-900/5 animate-in fade-in zoom-in-95 duration-150">
              <div className="flex items-center justify-between pb-2.5 border-b border-slate-100 dark:border-slate-800 px-1">
                <div className="flex items-center gap-2">
                  <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100 tracking-wide">Notifications</h4>
                  {unreadNotifs.length > 0 && (
                    <Badge variant="danger" size="sm">
                      {unreadNotifs.length} new
                    </Badge>
                  )}
                </div>
                {unreadNotifs.length > 0 && (
                  <button
                    onClick={markAllVisibleRead}
                    type="button"
                    className="text-[11px] text-indigo-600 hover:text-indigo-800 font-semibold cursor-pointer"
                  >
                    Mark all read
                  </button>
                )}
              </div>

              <div className="max-h-72 overflow-y-auto py-1 space-y-1 divide-y divide-slate-100 dark:divide-slate-800">
                {visibleNotifications.length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-6">No notifications yet</p>
                ) : (
                  visibleNotifications.slice(0, 8).map((n) => (
                    <div
                      key={n.id}
                      onClick={() => openNotification(n)}
                      className="pt-2 flex items-start gap-2.5 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50 p-2 rounded-xl transition-colors"
                    >
                      <div className="mt-0.5 shrink-0">
                        {n.type === 'success' && <CheckCircle2 className="w-4 h-4 text-emerald-600" />}
                        {n.type === 'warning' && <AlertTriangle className="w-4 h-4 text-amber-600" />}
                        {n.type === 'alert' && <AlertTriangle className="w-4 h-4 text-rose-600" />}
                        {n.type === 'info' && <Info className="w-4 h-4 text-cyan-600" />}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-1">
                          <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">{n.title}</p>
                          {!n.read && (
                            <span className="w-1.5 h-1.5 rounded-full bg-indigo-600 shrink-0" />
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 mt-0.5 leading-relaxed">{n.message}</p>
                        <p className="text-[10px] text-slate-400 mt-1 font-mono">
                          {new Date(n.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </p>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        <div className={`relative ${settingsOpen ? 'z-[100]' : 'z-20'}`} ref={settingsRef}>
          <button
            onClick={() => setSettingsOpen(!settingsOpen)}
            type="button"
            className="inline-flex items-center justify-center w-9 h-9 rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100/80 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-800/80 transition-colors"
            title="System Preferences"
          >
            <Settings className="w-4 h-4" />
          </button>

          {/* Quick Settings Dropdown */}
          {settingsOpen && (
            <div className="absolute right-[-24px] sm:right-0 mt-2 w-[calc(100vw-1.5rem)] sm:w-72 max-w-sm rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-[0_20px_50px_rgba(0,0,0,0.18)] p-3.5 z-[999] ring-1 ring-slate-900/5 animate-in fade-in zoom-in-95 duration-150">
              <div className="pb-2.5 border-b border-slate-100 dark:border-slate-800">
                <span className="text-[10px] font-medium uppercase tracking-[0.06em] text-slate-400">System Preferences</span>
                <div className="text-xs font-medium text-slate-900 dark:text-slate-100 mt-0.5">{currentOrganization?.name || 'Tzmicha ERP'}</div>
              </div>

              <div className="py-2.5 space-y-2 text-xs text-slate-700 dark:text-slate-300">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Subscription Tier:</span>
                  <Badge variant="purple" size="sm">
                    {currentOrganization?.plan || 'Enterprise'}
                  </Badge>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Team Code:</span>
                  <span className="font-mono font-medium text-slate-900 dark:text-slate-100">{currentOrganization?.teamId || 'APEX-2026'}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Currency Mode:</span>
                  <span className="font-medium text-slate-900 dark:text-slate-100">{currentOrganization?.currency || 'INR (₹)'}</span>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setSettingsOpen(false);
                    navigate('/admin/subscription');
                  }}
                  className="w-full text-center py-1.5 text-xs font-bold rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <CreditCard className="w-3.5 h-3.5" />
                  Subscription &amp; Recharge →
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSettingsOpen(false);
                    navigate('/admin/organizations');
                  }}
                  className="w-full text-center py-1.5 text-xs font-semibold rounded-lg bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 hover:bg-slate-200 transition-colors cursor-pointer"
                >
                  View Organization Profile
                </button>
              </div>
            </div>
          )}
        </div>

        <div className={`relative ml-1 ${userMenuOpen ? 'z-[100]' : 'z-20'}`} ref={userRef}>
          <button
            type="button"
            onClick={() => setUserMenuOpen(!userMenuOpen)}
            className="flex items-center gap-1.5 pl-1 pr-1.5 py-1 rounded-xl hover:bg-slate-100/80 dark:hover:bg-slate-800/80 transition-colors cursor-pointer"
            title="User Account"
          >
            <div className="relative">
              <UserAvatar src={currentUser.avatar} name={currentUser.name} size="md" />
              <span className="absolute -bottom-0.5 -right-0.5 w-1.5 h-1.5 rounded-full bg-emerald-500 ring-1 ring-white dark:ring-slate-950" />
            </div>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
          </button>

          {/* User Menu Dropdown */}
          {userMenuOpen && (
            <div className="absolute right-0 mt-2 w-[calc(100vw-1.5rem)] sm:w-84 max-w-sm max-h-[calc(100vh-5rem)] overflow-y-auto overscroll-contain rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-[0_20px_50px_rgba(0,0,0,0.18)] p-3 z-[999] ring-1 ring-slate-900/5 animate-in fade-in zoom-in-95 duration-150">
              <div className="px-2 pb-2.5 border-b border-slate-100 dark:border-slate-800 flex items-center gap-2.5">
                <UserAvatar src={currentUser.avatar} name={currentUser.name} size="lg" />
                <div className="min-w-0 flex-1">
                  <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 block truncate">{currentUser.name}</span>
                  <span className="text-[11px] text-slate-500 block truncate font-light">{currentUser.email}</span>
                  <div className="mt-1 flex items-center gap-1.5">
                    <Badge variant={getRoleBadgeVariant(currentUser.role)} size="sm">
                      {getRoleDisplayName(currentUser.role)}
                    </Badge>
                  </div>
                </div>
              </div>

              <div className="py-1.5 space-y-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setUserMenuOpen(false);
                    setProfilePicModalOpen(true);
                  }}
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-semibold text-indigo-700 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 transition-colors cursor-pointer"
                >
                  <Camera className="w-4 h-4 text-indigo-600" />
                  <span>Update Profile Picture</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setUserMenuOpen(false);
                    navigate('/admin/users');
                  }}
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-300 hover:text-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <Users className="w-4 h-4 text-slate-400" />
                  <span>Personnel Directory</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setUserMenuOpen(false);
                    const role = currentRole || currentUser.role;
                    if (role === 'sales') navigate('/sales/queries');
                    else if (role === 'store_manager') navigate('/store-manager/queries');
                    else if (role === 'marketing') navigate('/marketing/queries');
                    else if (role === 'service') navigate('/service/queries');
                    else if (role === 'finance' || role === 'accountant') navigate('/finance/queries');
                    else if (role === 'hr') navigate('/hr/queries');
                    else navigate('/admin/queries');
                  }}
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 transition-colors cursor-pointer"
                >
                  <MessageSquare className="w-4 h-4 text-indigo-500" />
                  <span>Queries &amp; Helpdesk Chat</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setUserMenuOpen(false);
                    setLeaveModalOpen(true);
                  }}
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-semibold text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40 transition-colors cursor-pointer"
                >
                  <Calendar className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                  <span>Request Leave / Time-Off</span>
                </button>

                {(currentUser.role === 'admin' || currentUser.role === 'hr') && (
                  <button
                    type="button"
                    onClick={() => {
                      setUserMenuOpen(false);
                      navigate(currentUser.role === 'admin' ? '/admin/attendance' : '/hr/leaves');
                    }}
                    className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition-colors cursor-pointer"
                  >
                    <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    <span>Review &amp; Approve Leaves ({(leaveRequests || []).filter((l) => l.status === 'pending').length} Pending)</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setUserMenuOpen(false);
                    navigate('/admin/organizations');
                  }}
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-300 hover:text-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <Building2 className="w-4 h-4 text-slate-400" />
                  <span>Organization Profile</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setUserMenuOpen(false);
                    navigate('/admin/subscription');
                  }}
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-300 hover:text-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <CreditCard className="w-4 h-4 text-slate-400" />
                  <span>Subscription Plans</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setUserMenuOpen(false);
                    navigate('/admin/audit-logs');
                  }}
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-300 hover:text-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <Shield className="w-4 h-4 text-slate-400" />
                  <span>Audit Logs</span>
                </button>
              </div>

              <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    setUserMenuOpen(false);
                    handleSignOut();
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl text-xs font-bold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Profile Picture Upload Modal */}
      {profilePicModalOpen && (
        <DocumentAttachmentModal
          isOpen={true}
          onClose={() => setProfilePicModalOpen(false)}
          title="Update Profile Picture"
          subtitle="Upload or capture a new profile photo for your ERP account."
          entityType="profile_picture"
          entityId={currentUser.id}
          onUpload={(att) => {
            if (att.fileDataUrl) {
              updateUserProfilePic(currentUser.id, att.fileDataUrl);
            }
          }}
        />
      )}

      {/* Universal Employee Leave Request Modal (All Roles) */}
      {leaveModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-xs animate-in fade-in">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-xl space-y-4">
            <div className="flex justify-between items-start">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                  Submit Leave Request
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Request planned or emergency leave. Routes directly to Admin and HR desks.
                </p>
              </div>
              <Badge variant="warning" size="sm">Self-Service</Badge>
            </div>

            {leaveSubmittedNotice ? (
              <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-center space-y-2">
                <Check className="w-8 h-8 text-emerald-600 dark:text-emerald-400 mx-auto" />
                <h4 className="font-bold text-emerald-900 dark:text-emerald-200 text-sm">Leave Request Submitted!</h4>
                <p className="text-xs text-emerald-700 dark:text-emerald-300">
                  Notification dispatched to HR and Administrator.
                </p>
              </div>
            ) : (
              <form onSubmit={handleLeaveSubmit} className="space-y-3.5 text-xs">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Leave Category
                  </label>
                  <select
                    value={leaveType}
                    onChange={(e) => setLeaveType(e.target.value as any)}
                    className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-medium"
                  >
                    <option value="casual">Casual Leave (Personal / Planned)</option>
                    <option value="sick">Sick / Medical Leave</option>
                    <option value="paid">Earned / Paid Leave</option>
                    <option value="emergency">Emergency / Compassionate Leave</option>
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Start Date
                    </label>
                    <input
                      type="date"
                      value={leaveStartDate}
                      onChange={(e) => setLeaveStartDate(e.target.value)}
                      className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-medium"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                      End Date
                    </label>
                    <input
                      type="date"
                      value={leaveEndDate}
                      onChange={(e) => setLeaveEndDate(e.target.value)}
                      className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-medium"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Duration (Days)
                  </label>
                  <input
                    type="number"
                    min="0.5"
                    step="0.5"
                    value={leaveDays}
                    onChange={(e) => setLeaveDays(Number(e.target.value))}
                    className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-medium font-mono"
                    required
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Reason / Handover Notes
                  </label>
                  <textarea
                    rows={3}
                    value={leaveReason}
                    onChange={(e) => setLeaveReason(e.target.value)}
                    placeholder="Briefly state reason for leave and any colleague covering urgent tasks..."
                    className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-medium"
                    required
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => setLeaveModalOpen(false)}
                    className="px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 shadow-xs cursor-pointer"
                  >
                    Submit Leave Application
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </header>
  );
};
