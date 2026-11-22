import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { fetchSetupStatus, updateSetupWizard, SetupStatusResponse } from '../../../lib/api/auth';
import {
  Sparkles,
  CheckCircle2,
  Circle,
  Building2,
  Warehouse,
  MapPin,
  Users,
  Landmark,
  ArrowRight,
  ChevronUp,
  ChevronDown,
  X,
} from 'lucide-react';

export const SetupWizardBanner: React.FC = () => {
  const navigate = useNavigate();
  const [setupData, setSetupData] = useState<SetupStatusResponse | null>(null);
  const [collapsed, setCollapsed] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    let isCurrent = true;
    fetchSetupStatus()
      .then((data) => {
        if (isCurrent && data) {
          setSetupData(data);
        }
      })
      .catch(() => {
        // Silently omit if offline or not applicable
      });

    return () => {
      isCurrent = false;
    };
  }, []);

  if (dismissed || !setupData) return null;

  const steps = [
    {
      id: 'profile',
      title: 'Company Profile',
      desc: 'Legal entity, GSTIN & logo',
      done: setupData.profiles_count > 0,
      link: '/finance/companies',
      icon: Building2,
    },
    {
      id: 'warehouse',
      title: 'Warehouse Hub',
      desc: 'Central storage depot',
      done: setupData.warehouses_count > 0,
      link: '/admin/stock',
      icon: Warehouse,
    },
    {
      id: 'regions',
      title: 'Sales Regions',
      desc: 'Territories & hubs',
      done: setupData.regions_count > 0,
      link: '/admin/regions',
      icon: MapPin,
    },
    {
      id: 'staff',
      title: 'Team Members',
      desc: 'Invite department reps',
      done: setupData.users_count > 1, // At least 1 besides admin
      link: '/admin/users',
      icon: Users,
    },
    {
      id: 'bank',
      title: 'Bank Accounts',
      desc: 'Settlement accounts',
      done: setupData.bank_accounts_count > 0,
      link: '/finance/receivables',
      icon: Landmark,
    },
  ];

  const completedCount = steps.filter((s) => s.done).length;
  const percentComplete = Math.round((completedCount / steps.length) * 100);

  // If 100% completed, don't show the setup banner
  if (completedCount === steps.length) return null;

  return (
    <div className="bg-gradient-to-r from-indigo-900 via-slate-900 to-indigo-950 text-white rounded-3xl p-5 sm:p-6 shadow-xl border border-indigo-700/40 relative overflow-hidden mb-6">
      <div className="absolute top-0 right-0 w-80 h-80 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-indigo-500/20 border border-indigo-400/30 flex items-center justify-center text-lime-400 shrink-0">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-bold text-base sm:text-lg tracking-tight">
                Organization Setup Checklist
              </h3>
              <span className="text-[10px] font-mono font-bold uppercase tracking-wider bg-lime-400/20 text-lime-300 border border-lime-400/30 px-2 py-0.5 rounded-full">
                {percentComplete}% Complete
              </span>
            </div>
            <p className="text-xs text-indigo-200 mt-0.5">
              Complete these steps to fully configure your tenant workspace ({setupData.name} • {setupData.team_id}).
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-end sm:self-auto">
          <button
            onClick={() => setCollapsed(!collapsed)}
            className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-indigo-200 transition-colors"
            title={collapsed ? 'Expand checklist' : 'Collapse checklist'}
          >
            {collapsed ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
          </button>
          <button
            onClick={() => setDismissed(true)}
            className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-indigo-200 transition-colors"
            title="Dismiss checklist"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="mt-4 w-full bg-white/10 h-1.5 rounded-full overflow-hidden">
        <div
          className="bg-gradient-to-r from-lime-400 to-emerald-400 h-full transition-all duration-500"
          style={{ width: `${percentComplete}%` }}
        />
      </div>

      {!collapsed && (
        <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {steps.map((step) => {
            const Icon = step.icon;
            return (
              <div
                key={step.id}
                onClick={() => navigate(step.link)}
                className={`p-3.5 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between ${
                  step.done
                    ? 'bg-white/5 border-emerald-500/30 hover:bg-white/10'
                    : 'bg-white/10 border-indigo-400/30 hover:bg-white/15 hover:border-lime-400/50'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <div className="w-7 h-7 rounded-lg bg-white/10 flex items-center justify-center text-indigo-200">
                      <Icon className="w-3.5 h-3.5" />
                    </div>
                    {step.done ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    ) : (
                      <Circle className="w-4 h-4 text-slate-400" />
                    )}
                  </div>
                  <div className="text-xs font-bold text-white">{step.title}</div>
                  <div className="text-[10px] text-indigo-200 mt-0.5">{step.desc}</div>
                </div>

                <div className="mt-3 pt-2 border-t border-white/10 flex items-center justify-between text-[11px] font-medium">
                  <span className={step.done ? 'text-emerald-300' : 'text-lime-300'}>
                    {step.done ? 'Configured' : 'Configure →'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
export default SetupWizardBanner;
