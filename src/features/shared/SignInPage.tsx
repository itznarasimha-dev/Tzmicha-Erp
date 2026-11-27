import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useErpStore } from '../../store/useErpStore';
import {
  ArrowRight,
  Lock,
  Mail,
  KeyRound,
  Eye,
  EyeOff,
  AlertCircle,
  CheckCircle2,
  Loader2,
  HelpCircle,
  X,
  Building2,
  PlusCircle,
  Check,
} from 'lucide-react';
import { Button } from '../../components/ui/Button';

export const SignInPage: React.FC = () => {
  const navigate = useNavigate();
  const { loginWithApi, organizations } = useErpStore();

  const [teamId, setTeamId] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [showForgotModal, setShowForgotModal] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!teamId.trim()) {
      setErrorMessage('Please enter your Organization / Team ID to access your workspace.');
      return;
    }
    if (!email.trim()) {
      setErrorMessage('Please enter your corporate email address.');
      return;
    }
    if (!password) {
      setErrorMessage('Please enter your account password.');
      return;
    }

    setIsLoading(true);
    const res = await loginWithApi(email, password, teamId);
    setIsLoading(false);

    if (!res.success) {
      setErrorMessage(res.message || 'Authentication failed. Please verify your credentials.');
      return;
    }

    if (res.role === 'admin') {
      navigate('/admin/dashboard');
    } else if (res.role === 'sales') {
      navigate('/sales/dashboard');
    } else if (res.role === 'store_manager') {
      navigate('/store-manager/overview');
    } else if (res.role === 'marketing') {
      navigate('/marketing/workspace/dashboard');
    } else if (res.role === 'service') {
      navigate('/service');
    } else if (res.role === 'accountant') {
      navigate('/finance/general-ledger');
    } else if (res.role === 'finance') {
      navigate('/finance');
    } else if (res.role === 'hr') {
      navigate('/hr');
    } else {
      navigate('/admin/dashboard');
    }
  };

  // Find currently active organization details
  const activeOrgInfo = organizations.find(
    (o) => o.teamId.toUpperCase() === teamId.trim().toUpperCase()
  );

  return (
    <div className="min-h-screen flex items-center justify-center p-4 sm:p-6 bg-[#f7f9fc] text-slate-900 relative overflow-x-hidden overflow-y-auto font-sans">
      {/* Light Ambient Mesh Background, 3D Floating Geometry & Grid */}
      <div className="mesh-gradient-bg">
        <div className="mesh-orb-1" />
        <div className="mesh-orb-2" />
        <div className="mesh-orb-3" />
        <div className="grid-overlay" />

        {/* 3D Floating Glass Torus */}
        <div className="absolute top-[8%] right-[6%] w-48 h-48 float-3d-1 opacity-60">
          <div className="w-full h-full glass-torus" />
        </div>

        {/* 3D Floating Glass Sphere */}
        <div className="absolute bottom-[10%] left-[5%] w-52 h-52 float-3d-2 opacity-60">
          <div className="w-full h-full glass-sphere" />
        </div>

        {/* 3D Floating Frosted Capsule */}
        <div className="absolute top-[25%] left-[8%] w-36 h-20 float-3d-4 opacity-40 rotate-12">
          <div className="w-full h-full rounded-full bg-gradient-to-r from-lime-300/30 via-emerald-400/20 to-sky-400/30 backdrop-blur-md border border-white/60 shadow-xl" />
        </div>
      </div>

      {/* Main Glassmorphic Login Card */}
      <div className="w-full max-w-xl relative z-10 animate-in fade-in zoom-in-95 duration-500 my-6">
          <div className="relative overflow-hidden rounded-3xl border border-white/60 bg-white/80 backdrop-blur-2xl shadow-[0_60px_120px_-60px_rgba(79,70,229,0.25)]">
          {/* Subtle top iridescent highlight */}
          <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-lime-400 via-emerald-400 to-indigo-500" />
          <div className="absolute -top-40 right-[-20%] h-80 w-80 rounded-full bg-gradient-to-br from-lime-400/10 to-emerald-400/10 blur-3xl" />
          <div className="absolute -bottom-48 left-[-10%] h-80 w-80 rounded-full bg-gradient-to-tr from-indigo-500/10 to-violet-500/10 blur-3xl" />

          <div className="relative p-6 sm:p-10">
            {/* Brand Header */}
            <div className="text-center space-y-3.5 mb-8">
              <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full border border-slate-200/90 bg-white/80 shadow-xs text-[11px] font-normal text-slate-600 backdrop-blur-md">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                <span>Enterprise Design System</span>
                <span className="text-slate-300">•</span>
                <span className="font-mono text-slate-500">v2.4</span>
              </div>
              <div className="space-y-1.5">
                <h1 className="editorial-title text-3xl sm:text-4xl tracking-tight text-slate-900">
                  Tzmicha <span className="font-normal text-slate-700">ERP</span>
                </h1>
                <p className="editorial-subtitle text-sm text-slate-500 max-w-sm mx-auto">
                  A selection of complimentary enterprise operations, supply chain, regional stock and financial governance.
                </p>
              </div>
            </div>

          {/* Organization Concept Info Banner */}
          <div className="mb-4 flex items-start gap-3 rounded-2xl border border-indigo-100/80 bg-gradient-to-r from-indigo-50/80 via-white to-white px-4 py-3">
            <div className="mt-0.5 inline-flex h-8 w-8 items-center justify-center rounded-xl bg-white text-indigo-600 shadow-sm ring-1 ring-indigo-100">
              <Building2 className="w-4 h-4" />
            </div>
            <div className="text-xs text-slate-600 leading-relaxed">
              <span className="font-semibold text-slate-900">Tzmicha Enterprise ERP</span> — Sign in with your Organization Team ID and corporate credentials to access role-isolated workspaces.
            </div>
          </div>

          {/* Role Login Shortcuts */}
          <div className="mb-6 p-3 rounded-2xl border border-slate-200/80 bg-slate-50/80">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-2 flex items-center justify-between">
              <span>Quick Role Shortcuts</span>
              <span className="text-[10px] text-slate-400 font-normal">Auto-fills credentials</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {[
                { label: 'Admin', email: 'rajesh@apexflow.in', color: 'bg-purple-100/80 text-purple-800 border-purple-200 hover:bg-purple-200/80' },
                { label: 'Finance Mgr', email: 'suresh@apexflow.in', color: 'bg-emerald-100/80 text-emerald-800 border-emerald-200 hover:bg-emerald-200/80' },
                { label: 'Accountant', email: 'meena@apexflow.in', color: 'bg-teal-100/80 text-teal-800 border-teal-200 hover:bg-teal-200/80' },
                { label: 'Store Keeper', email: 'devendra@apexflow.in', color: 'bg-amber-100/80 text-amber-800 border-amber-200 hover:bg-amber-200/80' },
                { label: 'Sales Mgr', email: 'kiran@apexflow.in', color: 'bg-blue-100/80 text-blue-800 border-blue-200 hover:bg-blue-200/80' },
                { label: 'Sales Rep', email: 'vikram@apexflow.in', color: 'bg-sky-100/80 text-sky-800 border-sky-200 hover:bg-sky-200/80' },
                { label: 'Service Mgr', email: 'arjun@apexflow.in', color: 'bg-orange-100/80 text-orange-800 border-orange-200 hover:bg-orange-200/80' },
                { label: 'HR Manager', email: 'neha@apexflow.in', color: 'bg-rose-100/80 text-rose-800 border-rose-200 hover:bg-rose-200/80' },
                { label: 'Marketing Mgr', email: 'ravi@apexflow.in', color: 'bg-indigo-100/80 text-indigo-800 border-indigo-200 hover:bg-indigo-200/80' },
              ].map((role) => (
                <button
                  key={role.email}
                  type="button"
                  onClick={() => {
                    setTeamId('APEX-2026');
                    setEmail(role.email);
                    setPassword('ApexFlow@2026');
                    setErrorMessage(null);
                  }}
                  className={`text-[11px] font-medium px-2.5 py-1 rounded-lg border transition-all cursor-pointer shadow-xs ${role.color}`}
                >
                  {role.label}
                </button>
              ))}
            </div>
          </div>

          {/* Error Banner */}
          {errorMessage && (
            <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 flex items-start gap-2.5 text-rose-700 animate-in fade-in duration-200">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
              <div className="text-xs leading-relaxed font-medium">{errorMessage}</div>
            </div>
          )}

          {/* Login Form */}
          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Team / Organization ID Field with Quick Selectors */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-800">
                  Team / Organization ID
                </label>
                <button
                  type="button"
                  onClick={() => navigate('/register')}
                  className="text-[11px] font-medium text-slate-900 hover:text-slate-700 flex items-center gap-1"
                >
                  <PlusCircle className="w-3.5 h-3.5" />
                  <span>Create organization</span>
                </button>
              </div>

              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <Building2 className="w-4 h-4" />
                </div>
                <input
                  type="text"
                  value={teamId}
                  onChange={(e) => setTeamId(e.target.value.toUpperCase())}
                  placeholder="Enter organization Team ID (e.g. APEX-2026)"
                  className="w-full pl-10 pr-4 py-2.5 text-sm font-mono uppercase tracking-widest bg-white/80 border border-slate-200/80 rounded-xl text-slate-900 placeholder:text-slate-400 placeholder:font-sans placeholder:tracking-normal focus:outline-none focus:border-lime-500 focus:ring-4 focus:ring-lime-500/5 transition-all"
                  required
                />
              </div>

              {organizations.length > 0 && (
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] text-slate-400 font-semibold uppercase">Recent Organization:</span>
                  {organizations.map((org) => {
                    const isActive = org.teamId.toUpperCase() === teamId.trim().toUpperCase();
                    return (
                      <button
                        key={org.id}
                        type="button"
                        onClick={() => setTeamId(org.teamId)}
                        className={`text-[10px] px-2 py-0.5 rounded-lg border font-mono font-semibold transition-all cursor-pointer flex items-center gap-1 ${
                          isActive
                            ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                            : 'bg-white hover:bg-slate-100 text-slate-600 border-slate-200'
                        }`}
                        title={org.name}
                      >
                        {isActive && <Check className="w-2.5 h-2.5" />}
                        <span>{org.teamId}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              {activeOrgInfo && (
                <div className="mt-1.5 text-[10px] text-slate-500 flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  <span className="font-semibold text-slate-700">{activeOrgInfo.name}</span>
                  <span className="text-slate-300">•</span>
                  <span>{activeOrgInfo.industry || 'Enterprise'}</span>
                  <span className="text-slate-300">•</span>
                  <span className="text-indigo-600 font-medium">{activeOrgInfo.plan || 'Enterprise'}</span>
                </div>
              )}
            </div>

            {/* Email Field */}
            <div className="space-y-2">
              <label className="text-xs font-semibold text-slate-800">
                Email address
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <Mail className="w-4 h-4" />
                </div>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@company.com"
                  className="w-full pl-10 pr-4 py-2.5 text-sm bg-white/80 border border-slate-200/80 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-lime-500 focus:ring-4 focus:ring-lime-500/5 transition-all"
                  required
                />
              </div>
            </div>

            {/* Password Field */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-800">
                  Password
                </label>
                <button
                  type="button"
                  onClick={() => setShowForgotModal(true)}
                  className="text-[11px] font-medium text-slate-500 hover:text-indigo-600"
                >
                  Forgot password?
                </button>
              </div>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <KeyRound className="w-4 h-4" />
                </div>
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full pl-10 pr-10 py-2.5 text-sm bg-white/80 border border-slate-200/80 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-lime-500 focus:ring-4 focus:ring-lime-500/5 transition-all"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-600"
                  title={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <Button
              type="submit"
              variant="primary"
              disabled={isLoading}
              className="w-full py-2.5 text-sm font-semibold bg-slate-900 hover:bg-slate-800 shadow-[0_20px_40px_-20px_rgba(15,23,42,0.9)]"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Signing in...</span>
                </>
              ) : (
                <>
                <span>Sign in</span>
                <ArrowRight className="w-4 h-4 text-lime-400" />
                </>
              )}
            </Button>
          </form>

          {/* Security Footer */}
          <div className="mt-6 flex flex-wrap items-center justify-center gap-4 text-[11px] text-slate-400">
            <div className="flex items-center gap-1.5">
              <Lock className="w-3 h-3 text-emerald-500" />
              <span>Secure authentication</span>
            </div>
            <div className="flex items-center gap-1.5">
              <CheckCircle2 className="w-3 h-3 text-lime-600" />
              <span>Tenant isolated</span>
            </div>
          </div>

          <div className="mt-4 text-center text-xs text-slate-500">
            <span>Don't have an organization?</span>{' '}
            <Link to="/register" className="font-medium text-slate-900 hover:text-slate-700">
              Register here
            </Link>
          </div>
          </div>
        </div>
      </div>

      {/* Forgot Password Modal */}
      {showForgotModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-indigo-600">
                <HelpCircle className="w-5 h-5" />
                <h3 className="font-bold text-sm text-slate-900">Credential Assistance</h3>
              </div>
              <button
                onClick={() => setShowForgotModal(false)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              User credentials are managed per organization by your Executive Administrator or IT Security team.
            </p>
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs space-y-1">
              <div className="font-semibold text-slate-800">Password Reset Policy:</div>
              <div className="text-slate-500">
                Contact your organization Admin to reset your password or provision a new role-based employee account.
              </div>
            </div>
            <Button
              variant="outline"
              size="sm"
              className="w-full"
              onClick={() => setShowForgotModal(false)}
            >
              Understood
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};
