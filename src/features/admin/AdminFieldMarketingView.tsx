import React, { useState, useMemo } from 'react';
import { useErpStore } from '../../store/useErpStore';
import { Card, CardHeader, CardTitle, CardDescription } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { SearchInput } from '../../components/ui/Input';
import { Pagination } from '../../components/ui/Pagination';
import {
  MapPin,
  Target,
  Users,
  Megaphone,
  TrendingUp,
  Sparkles,
  Phone,
  Mail,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  AlertTriangle,
  ArrowRight,
  Filter,
  BarChart3,
  DollarSign,
  Compass,
  FileText,
  UserCheck,
} from 'lucide-react';
import { formatINR } from '../../services/formatters';

export const AdminFieldMarketingView: React.FC = () => {
  const {
    fieldVisits,
    marketSurveys,
    customers,
    marketingTargets,
    users,
    regions,
  } = useErpStore();

  const [activeTab, setActiveTab] = useState<'leads' | 'roles' | 'campaigns' | 'field_visits'>('leads');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 8;

  // Multi-role Marketing Team Breakdown
  const marketingUsers = useMemo(() => {
    return users.filter(
      (u) =>
        u.role === 'marketing' ||
        u.roleCode?.startsWith('marketing') ||
        u.department?.toLowerCase() === 'marketing'
    );
  }, [users]);

  // Comprehensive Marketing Inbound Leads synthesized from customer prospects, campaigns, and enquiries
  const leads = useMemo(() => {
    const prospectCustomers = customers.filter((c) => c.status === 'prospect');
    const baseLeads = [
      {
        id: 'ML-2026-001',
        leadName: 'Ramesh Patel',
        companyName: 'Gujarat Agro Logistics Hub',
        phone: '+91 98250 11420',
        email: 'ramesh@gujaratro.in',
        source: 'Agri-Tech Expo 2026',
        region: 'reg-west',
        regionName: 'West Region (Mumbai)',
        assignedExecutive: 'Vikram Mehta (Senior Marketing Exec)',
        assignedRole: 'marketing_senior',
        status: 'qualified',
        priority: 'high',
        dealValue: 750000,
        createdAt: '2026-03-24',
        lastActivity: 'Product catalog sent via WhatsApp & sample dispatch scheduled',
      },
      {
        id: 'ML-2026-002',
        leadName: 'Anand Swaminathan',
        companyName: 'Kaveri Pumps & Heavy Spares',
        phone: '+91 94440 88219',
        email: 'swami@kaverispare.com',
        source: 'Inbound Google Search',
        region: 'reg-south',
        regionName: 'South Region (Bangalore)',
        assignedExecutive: 'Kavita Sundaram (Junior Marketing Exec)',
        assignedRole: 'marketing_junior',
        status: 'in_discussion',
        priority: 'high',
        dealValue: 1200000,
        createdAt: '2026-03-22',
        lastActivity: 'Quotation estimate requested for 50 commercial units',
      },
      {
        id: 'ML-2026-003',
        leadName: 'Priya Sharma',
        companyName: 'Apex Precision Tools Pvt Ltd',
        phone: '+91 98110 33490',
        email: 'priya@apexprecision.in',
        source: 'LinkedIn B2B Outreach',
        region: 'reg-north',
        regionName: 'North Region (Delhi)',
        assignedExecutive: 'Sunil Verma (Marketing Manager)',
        assignedRole: 'marketing_manager',
        status: 'new',
        priority: 'medium',
        dealValue: 450000,
        createdAt: '2026-03-26',
        lastActivity: 'Initial marketing enquiry received through contact portal',
      },
      {
        id: 'ML-2026-004',
        leadName: 'Maheshwar Rao',
        companyName: 'Eastern Machinery Corporation',
        phone: '+91 98300 77123',
        email: 'm.rao@easternmach.in',
        source: 'Cold Outreach & Directory',
        region: 'reg-east',
        regionName: 'East Region (Kolkata)',
        assignedExecutive: 'Kavita Sundaram (Junior Marketing Exec)',
        assignedRole: 'marketing_junior',
        status: 'contacted',
        priority: 'medium',
        dealValue: 320000,
        createdAt: '2026-03-20',
        lastActivity: 'Introductory pitch deck shared by junior executive',
      },
      {
        id: 'ML-2026-005',
        leadName: 'Devendra Kothari',
        companyName: 'Marwar Industrial Bearings',
        phone: '+91 97840 22319',
        email: 'kothari@marwarbearings.com',
        source: 'Referral by Dealer Network',
        region: 'reg-west',
        regionName: 'West Region (Mumbai)',
        assignedExecutive: 'Vikram Mehta (Senior Marketing Exec)',
        assignedRole: 'marketing_senior',
        status: 'converted',
        priority: 'high',
        dealValue: 980000,
        createdAt: '2026-03-15',
        lastActivity: 'Onboarded into formal Customer Master, first order confirmed',
      },
      {
        id: 'ML-2026-006',
        leadName: 'Sanjay Deshmukh',
        companyName: 'Pune Auto Components Ltd',
        phone: '+91 98220 99410',
        email: 'sanjay@puneauto.co.in',
        source: 'Trade Expo Seminar',
        region: 'reg-west',
        regionName: 'West Region (Mumbai)',
        assignedExecutive: 'Sunil Verma (Marketing Manager)',
        assignedRole: 'marketing_manager',
        status: 'qualified',
        priority: 'high',
        dealValue: 1850000,
        createdAt: '2026-03-18',
        lastActivity: 'Technical datasheet review completed, pricing consultation pending',
      },
    ];

    // Merge any customer marked as prospect if not already present
    prospectCustomers.forEach((p, idx) => {
      if (!baseLeads.some((l) => l.companyName === p.businessName || l.companyName === p.name)) {
        baseLeads.push({
          id: `ML-PROS-${100 + idx}`,
          leadName: p.contactPerson || p.name,
          companyName: p.businessName || p.name,
          phone: p.phone,
          email: p.email,
          source: 'Field Representative Prospecting',
          region: p.regionId,
          regionName: regions.find((r) => r.id === p.regionId)?.name || 'Central Territory',
          assignedExecutive: 'Vikram Mehta (Senior Marketing Exec)',
          assignedRole: 'marketing_senior',
          status: 'contacted',
          priority: 'medium',
          dealValue: 500000,
          createdAt: '2026-03-25',
          lastActivity: 'Store visit completed by ground field executive',
        });
      }
    });

    return baseLeads;
  }, [customers, regions]);

  // Marketing Campaigns
  const campaigns = useMemo(() => {
    return [
      {
        id: 'CMP-2026-Q1-01',
        title: 'Spring Industrial Automation Launch',
        channel: 'Multi-Channel (Digital + Print + Field)',
        allocatedBudget: 350000,
        spentBudget: 280000,
        leadsGenerated: 42,
        conversions: 8,
        status: 'active',
        startDate: '2026-02-01',
        endDate: '2026-04-15',
        managedBy: 'Sunil Verma (Marketing Manager)',
      },
      {
        id: 'CMP-2026-Q1-02',
        title: 'Agro-Tech Hub Dealer Expansion',
        channel: 'Field Visits & Dealer Conferences',
        allocatedBudget: 220000,
        spentBudget: 195000,
        leadsGenerated: 28,
        conversions: 6,
        status: 'active',
        startDate: '2026-02-15',
        endDate: '2026-03-31',
        managedBy: 'Vikram Mehta (Senior Marketing Exec)',
      },
      {
        id: 'CMP-2026-Q1-03',
        title: 'Tier-2 Regional Industrial Park Outreach',
        channel: 'Direct Tele-Prospecting & WhatsApp',
        allocatedBudget: 120000,
        spentBudget: 85000,
        leadsGenerated: 19,
        conversions: 3,
        status: 'active',
        startDate: '2026-03-01',
        endDate: '2026-04-30',
        managedBy: 'Kavita Sundaram (Junior Marketing Exec)',
      },
    ];
  }, []);

  // Filtered Leads
  const filteredLeads = useMemo(() => {
    return leads.filter((l) => {
      const q = searchTerm.toLowerCase().trim();
      const matchesSearch =
        !q ||
        (l.leadName || '').toLowerCase().includes(q) ||
        (l.companyName || '').toLowerCase().includes(q) ||
        (l.id || '').toLowerCase().includes(q) ||
        (l.email || '').toLowerCase().includes(q) ||
        (l.phone || '').toLowerCase().includes(q) ||
        (l.assignedExecutive || '').toLowerCase().includes(q);

      const matchesStatus = statusFilter === 'all' || l.status === statusFilter;
      const matchesPriority = priorityFilter === 'all' || l.priority === priorityFilter;

      return matchesSearch && matchesStatus && matchesPriority;
    });
  }, [leads, searchTerm, statusFilter, priorityFilter]);

  const totalPages = Math.ceil(filteredLeads.length / pageSize) || 1;
  const paginatedLeads = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredLeads.slice(start, start + pageSize);
  }, [filteredLeads, currentPage, pageSize]);

  const completedVisits = fieldVisits.filter((v) => v.status === 'completed');
  const totalPipelineValue = leads.reduce((acc, l) => acc + (l.dealValue || 0), 0);
  const totalLeadsCount = leads.length;
  const convertedCount = leads.filter((l) => l.status === 'converted').length;

  return (
    <div className="space-y-6">
      {/* ─── Top Header Banner ─── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100 tracking-tight">
              Marketing Intelligence, Leads &amp; Operations Command
            </h1>
            <Badge variant="primary" size="sm" className="bg-indigo-50 text-indigo-700 border-indigo-200 font-semibold dark:bg-indigo-950/60 dark:text-indigo-200 dark:border-indigo-800">
              Admin Governance Desk
            </Badge>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Consolidated overview across all Marketing roles (Manager, Senior Exec, Junior Exec): Inbound leads, pipeline stages, multi-channel campaigns, and on-ground field observations.
          </p>
        </div>

        {/* Workspace Tab Switcher */}
        <div className="flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 text-xs shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('leads')}
            className={`px-3 py-1.5 rounded-xl font-bold transition-all cursor-pointer ${
              activeTab === 'leads'
                ? 'bg-white dark:bg-slate-900 text-indigo-900 dark:text-indigo-300 shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Leads &amp; Pipeline ({totalLeadsCount})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('roles')}
            className={`px-3 py-1.5 rounded-xl font-bold transition-all cursor-pointer ${
              activeTab === 'roles'
                ? 'bg-white dark:bg-slate-900 text-indigo-900 dark:text-indigo-300 shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Multi-Role Desks (3 Sub-Roles)
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('campaigns')}
            className={`px-3 py-1.5 rounded-xl font-bold transition-all cursor-pointer ${
              activeTab === 'campaigns'
                ? 'bg-white dark:bg-slate-900 text-indigo-900 dark:text-indigo-300 shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Campaigns ({campaigns.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('field_visits')}
            className={`px-3 py-1.5 rounded-xl font-bold transition-all cursor-pointer ${
              activeTab === 'field_visits'
                ? 'bg-white dark:bg-slate-900 text-indigo-900 dark:text-indigo-300 shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Ground Visits &amp; Intel ({fieldVisits.length})
          </button>
        </div>
      </div>

      {/* ─── Metric KPI Cards ─── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-indigo-200/80 dark:border-indigo-900/60 shadow-xs">
          <p className="text-[10px] font-bold text-indigo-800 dark:text-indigo-300 uppercase tracking-wider">
            Total Marketing Leads
          </p>
          <div className="text-2xl font-bold text-slate-900 dark:text-slate-100 mt-0.5 font-mono">
            {totalLeadsCount} Leads
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            Active in marketing funnel
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-emerald-200/80 dark:border-emerald-900/60 shadow-xs">
          <p className="text-[10px] font-bold text-emerald-800 dark:text-emerald-300 uppercase tracking-wider">
            Pipeline Estimated Value
          </p>
          <div className="text-2xl font-bold text-emerald-950 dark:text-emerald-300 mt-0.5 font-mono">
            {formatINR(totalPipelineValue)}
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            {convertedCount} converted to customers
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-amber-200/80 dark:border-amber-900/60 shadow-xs">
          <p className="text-[10px] font-bold text-amber-800 dark:text-amber-300 uppercase tracking-wider">
            Completed Dealer Visits
          </p>
          <div className="text-2xl font-bold text-slate-900 dark:text-slate-100 mt-0.5 font-mono">
            {completedVisits.length} Visits
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            Ground checks &amp; surveys
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-purple-200/80 dark:border-purple-900/60 shadow-xs">
          <p className="text-[10px] font-bold text-purple-800 dark:text-purple-300 uppercase tracking-wider">
            Active Campaigns
          </p>
          <div className="text-2xl font-bold text-slate-900 dark:text-slate-100 mt-0.5 font-mono">
            {campaigns.length} Running
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            Budget: {formatINR(campaigns.reduce((s, c) => s + c.allocatedBudget, 0))}
          </p>
        </div>
      </div>

      {/* ─── TAB 1: LEADS & PIPELINE DESK ─── */}
      {activeTab === 'leads' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white dark:bg-slate-900 p-3.5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs">
            <div className="flex-1 max-w-sm">
              <SearchInput
                value={searchTerm}
                onChange={setSearchTerm}
                placeholder="Search lead name, company, executive, phone..."
                className="text-xs"
              />
            </div>

            <div className="flex items-center gap-2">
              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setCurrentPage(1);
                }}
                className="text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-1.5 text-slate-700 dark:text-slate-200 font-medium focus:outline-none cursor-pointer"
              >
                <option value="all">All Lead Statuses</option>
                <option value="new">New Enquiry</option>
                <option value="contacted">Contacted</option>
                <option value="qualified">Qualified</option>
                <option value="in_discussion">In Discussion</option>
                <option value="converted">Converted to Customer</option>
              </select>

              <select
                value={priorityFilter}
                onChange={(e) => {
                  setPriorityFilter(e.target.value);
                  setCurrentPage(1);
                }}
                className="text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-1.5 text-slate-700 dark:text-slate-200 font-medium focus:outline-none cursor-pointer"
              >
                <option value="all">All Priorities</option>
                <option value="high">High Priority</option>
                <option value="medium">Medium Priority</option>
                <option value="low">Low Priority</option>
              </select>
            </div>
          </div>

          <Card>
            <CardHeader>
              <div>
                <CardTitle>Inbound Leads &amp; Opportunity Pipeline</CardTitle>
                <CardDescription>
                  Tracks leads acquired through digital ads, field campaigns, conferences, and cold dealer outreach.
                </CardDescription>
              </div>
            </CardHeader>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-100 dark:border-slate-800 text-slate-400 dark:text-slate-500 font-semibold uppercase text-[10px]">
                    <th className="pb-3 px-3">Lead Ref &amp; Contact</th>
                    <th className="pb-3 px-3">Company &amp; Region</th>
                    <th className="pb-3 px-3">Source Channel</th>
                    <th className="pb-3 px-3">Assigned Sub-Role &amp; Executive</th>
                    <th className="pb-3 px-3">Est. Value</th>
                    <th className="pb-3 px-3">Priority</th>
                    <th className="pb-3 px-3">Status</th>
                    <th className="pb-3 px-3">Recent Interaction</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300 font-medium">
                  {paginatedLeads.map((lead) => (
                    <tr key={lead.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors">
                      <td className="py-3 px-3">
                        <div className="font-mono font-bold text-indigo-700 dark:text-indigo-400">{lead.id}</div>
                        <div className="font-semibold text-slate-900 dark:text-slate-100">{lead.leadName}</div>
                        <div className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
                          <Phone className="w-3 h-3 text-slate-400" />
                          <span>{lead.phone}</span>
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-semibold text-slate-900 dark:text-slate-100">{lead.companyName}</div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">{lead.regionName}</div>
                      </td>
                      <td className="py-3 px-3">
                        <Badge variant="neutral" size="sm">{lead.source}</Badge>
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-semibold text-slate-900 dark:text-slate-100">{lead.assignedExecutive}</div>
                        <span className="text-[10px] text-indigo-600 dark:text-indigo-400 font-bold uppercase">
                          {lead.assignedRole === 'marketing_manager'
                            ? 'Manager Desk'
                            : lead.assignedRole === 'marketing_senior'
                            ? 'Senior Exec'
                            : 'Junior Exec'}
                        </span>
                      </td>
                      <td className="py-3 px-3 font-mono font-bold text-slate-900 dark:text-slate-100">
                        {formatINR(lead.dealValue)}
                      </td>
                      <td className="py-3 px-3">
                        <Badge
                          size="sm"
                          variant={
                            lead.priority === 'high' ? 'danger' : lead.priority === 'medium' ? 'warning' : 'neutral'
                          }
                        >
                          {lead.priority.toUpperCase()}
                        </Badge>
                      </td>
                      <td className="py-3 px-3">
                        <Badge
                          size="sm"
                          variant={
                            lead.status === 'converted'
                              ? 'success'
                              : lead.status === 'qualified' || lead.status === 'in_discussion'
                              ? 'primary'
                              : 'warning'
                          }
                        >
                          {lead.status.replace('_', ' ').toUpperCase()}
                        </Badge>
                      </td>
                      <td className="py-3 px-3 max-w-xs truncate text-[11px] text-slate-600 dark:text-slate-400">
                        {lead.lastActivity}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination Controls */}
            {totalPages > 1 && (
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex justify-between items-center text-xs">
                <span className="text-slate-500 dark:text-slate-400">
                  Showing {(currentPage - 1) * pageSize + 1} to{' '}
                  {Math.min(currentPage * pageSize, filteredLeads.length)} of {filteredLeads.length} leads
                </span>
                <div className="flex items-center gap-1">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={currentPage === 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  >
                    Previous
                  </Button>
                  <span className="px-3 py-1 font-mono font-bold text-slate-700 dark:text-slate-300">
                    {currentPage} / {totalPages}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={currentPage === totalPages}
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  >
                    Next
                  </Button>
                </div>
              </div>
            )}
          </Card>
        </div>
      )}

      {/* ─── TAB 2: MULTI-ROLE MARKETING DESKS ─── */}
      {activeTab === 'roles' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {/* 1. Marketing Manager */}
          <div className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 text-indigo-700 dark:text-indigo-300 flex items-center justify-center shrink-0">
                <Building2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 dark:text-slate-100 text-sm">Marketing Manager</h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Strategy, Budgets &amp; Team Oversight</p>
              </div>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex justify-between p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800">
                <span className="text-slate-600 dark:text-slate-300">Quarterly Budget Approval:</span>
                <strong className="font-mono text-indigo-700 dark:text-indigo-400">₹6,90,000</strong>
              </div>
              <div className="flex justify-between p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800">
                <span className="text-slate-600 dark:text-slate-300">Active Strategic Campaigns:</span>
                <strong className="font-mono text-emerald-700 dark:text-emerald-400">3 Campaigns</strong>
              </div>
              <div className="flex justify-between p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800">
                <span className="text-slate-600 dark:text-slate-300">Sales Handover Pipeline:</span>
                <strong className="font-mono text-slate-900 dark:text-slate-100">14 Qualified</strong>
              </div>
            </div>

            <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Controls overall strategy, marketing expense allocations, and final handover to Head of Commercial Sales.
              </p>
            </div>
          </div>

          {/* 2. Senior Marketing Executive */}
          <div className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
                <Users className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 dark:text-slate-100 text-sm">Senior Marketing Executive</h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">High-Ticket Leads &amp; Regional Expos</p>
              </div>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex justify-between p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800">
                <span className="text-slate-600 dark:text-slate-300">Assigned High-Priority Leads:</span>
                <strong className="font-mono text-indigo-700 dark:text-indigo-400">18 Accounts</strong>
              </div>
              <div className="flex justify-between p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800">
                <span className="text-slate-600 dark:text-slate-300">Converted Key Dealers:</span>
                <strong className="font-mono text-emerald-700 dark:text-emerald-400">6 Dealers</strong>
              </div>
              <div className="flex justify-between p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800">
                <span className="text-slate-600 dark:text-slate-300">Competitor Price Benchmarks:</span>
                <strong className="font-mono text-slate-900 dark:text-slate-100">{marketSurveys.length} Logged</strong>
              </div>
            </div>

            <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Coordinates enterprise dealer meetings, product demonstrations, and competitor price intelligence surveys.
              </p>
            </div>
          </div>

          {/* 3. Junior Marketing Executive */}
          <div className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-amber-50 dark:bg-amber-950/60 border border-amber-200 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
                <Target className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 dark:text-slate-100 text-sm">Junior Marketing Executive</h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Field Outreach &amp; Tele-Qualification</p>
              </div>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex justify-between p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800">
                <span className="text-slate-600 dark:text-slate-300">Daily Calls / Outbound Logs:</span>
                <strong className="font-mono text-indigo-700 dark:text-indigo-400">35 Daily Avg</strong>
              </div>
              <div className="flex justify-between p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800">
                <span className="text-slate-600 dark:text-slate-300">Ground Store Visits:</span>
                <strong className="font-mono text-emerald-700 dark:text-emerald-400">{completedVisits.length} Visits</strong>
              </div>
              <div className="flex justify-between p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800">
                <span className="text-slate-600 dark:text-slate-300">New Inbound Qualification:</span>
                <strong className="font-mono text-slate-900 dark:text-slate-100">12 Verified</strong>
              </div>
            </div>

            <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Performs physical store visits, captures store photos and competitor tags, and feeds qualified leads upward.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ─── TAB 3: CAMPAIGNS & BUDGETS ─── */}
      {activeTab === 'campaigns' && (
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Active Multi-Channel Marketing Campaigns</CardTitle>
              <CardDescription>
                Monitors campaign budgets, spent amounts, lead generation yields, and channel effectiveness.
              </CardDescription>
            </div>
          </CardHeader>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-800 text-slate-400 dark:text-slate-500 font-semibold uppercase text-[10px]">
                  <th className="pb-3 px-3">Campaign Ref &amp; Name</th>
                  <th className="pb-3 px-3">Primary Channel</th>
                  <th className="pb-3 px-3">Budget Allocated</th>
                  <th className="pb-3 px-3">Amount Spent</th>
                  <th className="pb-3 px-3">Leads Yield</th>
                  <th className="pb-3 px-3">Converted Dealers</th>
                  <th className="pb-3 px-3">Owner / Manager</th>
                  <th className="pb-3 px-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300 font-medium">
                {campaigns.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors">
                    <td className="py-3 px-3">
                      <div className="font-mono font-bold text-indigo-700 dark:text-indigo-400">{c.id}</div>
                      <div className="font-semibold text-slate-900 dark:text-slate-100">{c.title}</div>
                      <div className="text-[10px] text-slate-500">{c.startDate} to {c.endDate}</div>
                    </td>
                    <td className="py-3 px-3">
                      <Badge variant="neutral" size="sm">{c.channel}</Badge>
                    </td>
                    <td className="py-3 px-3 font-mono font-bold text-slate-900 dark:text-slate-100">
                      {formatINR(c.allocatedBudget)}
                    </td>
                    <td className="py-3 px-3 font-mono font-bold text-amber-700 dark:text-amber-400">
                      {formatINR(c.spentBudget)}
                    </td>
                    <td className="py-3 px-3 font-bold text-indigo-700 dark:text-indigo-400 font-mono">
                      {c.leadsGenerated} Leads
                    </td>
                    <td className="py-3 px-3 font-bold text-emerald-700 dark:text-emerald-400 font-mono">
                      {c.conversions} Accounts
                    </td>
                    <td className="py-3 px-3 text-slate-700 dark:text-slate-300">
                      {c.managedBy}
                    </td>
                    <td className="py-3 px-3">
                      <Badge size="sm" variant={c.status === 'active' ? 'success' : 'neutral'}>
                        {c.status.toUpperCase()}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* ─── TAB 4: FIELD VISITS & COMPETITOR PRICING ─── */}
      {activeTab === 'field_visits' && (
        <div className="space-y-6">
          {/* Competitor Price Observations Table */}
          <Card>
            <CardHeader>
              <div>
                <CardTitle>Field Competitor Pricing Intelligence</CardTitle>
                <CardDescription>
                  Direct market intelligence reported by ground representatives during retail store visits
                </CardDescription>
              </div>
            </CardHeader>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-100 dark:border-slate-800 text-slate-400 dark:text-slate-500 font-semibold uppercase text-[10px]">
                    <th className="pb-3 px-3">Dealer / Outlet</th>
                    <th className="pb-3 px-3">Competitor Brand &amp; Product</th>
                    <th className="pb-3 px-3">Competitor Retail Price</th>
                    <th className="pb-3 px-3">Our Equivalent Product</th>
                    <th className="pb-3 px-3">Our Approved Selling Price</th>
                    <th className="pb-3 px-3">Variance</th>
                    <th className="pb-3 px-3">Demand Level</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300 font-medium">
                  {marketSurveys.map((s) => (
                    <tr key={s.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors">
                      <td className="py-3 px-3 font-semibold text-slate-900 dark:text-slate-100">{s.dealerName}</td>
                      <td className="py-3 px-3">
                        <div className="font-bold text-slate-900 dark:text-slate-100">{s.competitorBrand}</div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">{s.competitorProduct}</div>
                      </td>
                      <td className="py-3 px-3 font-bold text-rose-700 font-mono">
                        ₹{s.competitorPricePerUnit.toLocaleString('en-IN')}
                      </td>
                      <td className="py-3 px-3 text-slate-800 dark:text-slate-200">{s.ourEquivalentProduct}</td>
                      <td className="py-3 px-3 font-bold text-indigo-700 dark:text-indigo-400 font-mono">
                        ₹{s.ourSellingPrice.toLocaleString('en-IN')}
                      </td>
                      <td className="py-3 px-3">
                        <Badge variant={s.priceDifference > 0 ? 'warning' : 'success'} size="sm">
                          {s.priceDifference > 0
                            ? `Competitor cheaper by ₹${s.priceDifference}`
                            : `We are cheaper by ₹${Math.abs(s.priceDifference)}`}
                        </Badge>
                      </td>
                      <td className="py-3 px-3">
                        <Badge variant={s.marketDemandStatus === 'high' ? 'success' : 'neutral'} size="sm">
                          {s.marketDemandStatus.toUpperCase()}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          {/* Recent Field Visits */}
          <Card>
            <CardHeader>
              <div>
                <CardTitle>Recent Physical Ground Visits</CardTitle>
                <CardDescription>Field check-in timestamps, locations, and outcome summaries</CardDescription>
              </div>
            </CardHeader>

            <div className="space-y-3">
              {fieldVisits.map((v) => (
                <div key={v.id} className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 space-y-2">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-900 dark:text-slate-100 text-xs">
                        {v.prospectName || 'Scheduled Dealer Inspection'}
                      </span>
                      <Badge variant={v.status === 'completed' ? 'success' : 'primary'} size="sm">
                        {v.status.replace('_', ' ')}
                      </Badge>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">
                        {v.visitDate} • {v.checkInTime} {v.checkOutTime ? `— ${v.checkOutTime}` : ''}
                      </span>
                    </div>

                    <div className="text-xs text-indigo-700 dark:text-indigo-400 font-semibold">
                      Rep: {v.marketingUserName}
                    </div>
                  </div>

                  <div className="flex items-start gap-1.5 text-xs text-slate-600 dark:text-slate-300">
                    <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                    <span>{v.locationAddress}</span>
                  </div>

                  {v.outcomeNotes && (
                    <p className="text-xs text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 p-2.5 rounded-lg border border-slate-200 dark:border-slate-700">
                      <strong className="text-slate-900 dark:text-slate-100">Outcome: </strong>
                      {v.outcomeNotes}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}
    </div>
  );
};
