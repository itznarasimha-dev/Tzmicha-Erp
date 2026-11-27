import React, { useState } from 'react';
import { useErpStore } from '../../store/useErpStore';
import { Card, CardHeader, CardTitle, CardDescription } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import {
  Shield,
  Smartphone,
  KeyRound,
  Lock,
  Unlock,
  CheckCircle2,
  AlertTriangle,
  Laptop,
  Globe,
  Trash2,
  RefreshCw,
  LogOut,
  Copy,
  Check,
  QrCode,
  Sparkles,
} from 'lucide-react';

interface DeviceSession {
  id: string;
  device: string;
  browser: string;
  ipAddress: string;
  location: string;
  lastActive: string;
  isCurrent: boolean;
}

const INITIAL_SESSIONS: DeviceSession[] = [
  {
    id: 'sess-1',
    device: 'Windows Desktop (Workstation)',
    browser: 'Chrome 128.0 (Windows NT 10.0)',
    ipAddress: '49.207.214.18 (ACT Fibernet)',
    location: 'Hyderabad, Telangana, IN',
    lastActive: 'Active Now',
    isCurrent: true,
  },
  {
    id: 'sess-2',
    device: 'Apple iPhone 15 Pro',
    browser: 'Mobile Safari 17.5',
    ipAddress: '106.222.180.45 (Jio 5G)',
    location: 'Hyderabad, Telangana, IN',
    lastActive: '2 hours ago',
    isCurrent: false,
  },
  {
    id: 'sess-3',
    device: 'MacBook Air M2',
    browser: 'Firefox 129.0 (macOS)',
    ipAddress: '122.175.40.92 (Airtel Broadband)',
    location: 'Bengaluru, Karnataka, IN',
    lastActive: 'Yesterday at 18:45',
    isCurrent: false,
  },
];

export const UserSecuritySettingsView: React.FC = () => {
  const { currentUser } = useErpStore();

  const [mfaEnabled, setMfaEnabled] = useState(false);
  const [isSettingUpMfa, setIsSettingUpMfa] = useState(false);
  const [totpCode, setTotpCode] = useState('');
  const [totpError, setTotpError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState(false);
  const [sessions, setSessions] = useState<DeviceSession[]>(INITIAL_SESSIONS);
  const [notice, setNotice] = useState<string | null>(null);

  const sampleSecret = 'JBSWY3DPEHPK3PXP';
  const sampleRecoveryCodes = [
    'A9F2-48BC-0101',
    'CCD5-EFE5-0102',
    '37E4-4376-0103',
    'B013-535A-0104',
    '6891-8920-0105',
    '4B5C-8286-0106',
  ];

  const handleCopySecret = () => {
    navigator.clipboard?.writeText(sampleSecret);
    setCopiedKey(true);
    setTimeout(() => setCopiedKey(false), 2000);
  };

  const handleVerifyTotp = (e: React.FormEvent) => {
    e.preventDefault();
    setTotpError(null);
    if (totpCode.trim().length !== 6) {
      setTotpError('Please enter a valid 6-digit TOTP verification code from your authenticator app.');
      return;
    }
    setMfaEnabled(true);
    setIsSettingUpMfa(false);
    setTotpCode('');
    setNotice('Two-Factor Authentication (TOTP) successfully activated on your enterprise account.');
    setTimeout(() => setNotice(null), 5000);
  };

  const handleDisableMfa = () => {
    if (confirm('Are you sure you want to disable Two-Factor Authentication? Your account security level will be reduced.')) {
      setMfaEnabled(false);
      setNotice('Two-Factor Authentication has been disabled.');
      setTimeout(() => setNotice(null), 5000);
    }
  };

  const handleRevokeSession = (sessionId: string) => {
    setSessions(sessions.filter((s) => s.id !== sessionId));
    setNotice('Session terminated and access token revoked immediately.');
    setTimeout(() => setNotice(null), 4000);
  };

  const handleRevokeAllOtherSessions = () => {
    if (confirm('Revoke all other active device sessions? All other logged-in browsers will be signed out immediately.')) {
      setSessions(sessions.filter((s) => s.isCurrent));
      setNotice('All other active device sessions have been revoked.');
      setTimeout(() => setNotice(null), 4000);
    }
  };

  return (
    <div className="space-y-6 pb-12 max-w-5xl mx-auto">
      {/* Header */}
      <div>
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-indigo-600 bg-indigo-50 px-2.5 py-0.5 rounded-full border border-indigo-200">
            Account Governance
          </span>
          <span className="text-xs text-slate-400">• Security &amp; Credentials</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight mt-1">
          Authentication &amp; Active Sessions
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-1">
          Manage two-factor authenticator app keys, step-up privilege grants, and inspect currently active browser sessions.
        </p>
      </div>

      {notice && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium flex items-center gap-2 animate-in fade-in">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* MFA Configuration Card */}
      <Card className="border-slate-200/80 bg-white p-6 shadow-sm space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-5">
          <div className="flex items-center gap-3.5">
            <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${
              mfaEnabled ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-600'
            }`}>
              <Shield className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-slate-900">Two-Factor Authentication (2FA / TOTP)</h3>
                <Badge variant={mfaEnabled ? 'success' : 'warning'}>
                  {mfaEnabled ? 'Enabled & Enforced' : 'Disabled'}
                </Badge>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Protect sensitive accounting, payment disbursal, and role management actions with a time-based one-time password.
              </p>
            </div>
          </div>

          <div>
            {mfaEnabled ? (
              <Button variant="outline" size="sm" onClick={handleDisableMfa} className="text-rose-600 hover:text-rose-700 border-rose-200">
                Disable 2FA
              </Button>
            ) : (
              <Button variant="primary" size="sm" onClick={() => setIsSettingUpMfa(true)}>
                Setup Authenticator App
              </Button>
            )}
          </div>
        </div>

        {/* Setup Wizard In-Place */}
        {isSettingUpMfa && !mfaEnabled && (
          <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-6 space-y-5 animate-in fade-in">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
                Step 1: Scan Authenticator QR Code
              </span>
              <button onClick={() => setIsSettingUpMfa(false)} className="text-xs text-slate-400 hover:text-slate-600">
                Cancel
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-6 items-center">
              {/* Simulated QR Code Graphic */}
              <div className="sm:col-span-4 flex flex-col items-center justify-center p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
                <div className="w-36 h-36 bg-slate-900 rounded-xl p-2 flex flex-col items-center justify-center relative overflow-hidden">
                  <div className="absolute inset-2 border-2 border-dashed border-white/40 rounded-lg flex items-center justify-center">
                    <QrCode className="w-20 h-20 text-white opacity-90" />
                  </div>
                </div>
                <span className="text-[10px] text-slate-400 font-medium mt-2">Scan with Google or MS Authenticator</span>
              </div>

              {/* Secret Key & Verification Form */}
              <div className="sm:col-span-8 space-y-4">
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">
                    Or enter setup key manually:
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      readOnly
                      value={sampleSecret}
                      className="font-mono text-xs font-bold tracking-widest bg-white border border-slate-200 rounded-xl px-3 py-2 text-slate-800 flex-1"
                    />
                    <Button variant="outline" size="sm" onClick={handleCopySecret} className="shrink-0">
                      {copiedKey ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedKey ? 'Copied' : 'Copy'}</span>
                    </Button>
                  </div>
                </div>

                <form onSubmit={handleVerifyTotp} className="space-y-3">
                  <div>
                    <label className="text-xs font-semibold text-slate-700 block mb-1">
                      Enter 6-digit code to activate:
                    </label>
                    <input
                      type="text"
                      maxLength={6}
                      placeholder="e.g. 123456"
                      value={totpCode}
                      onChange={(e) => setTotpCode(e.target.value.replace(/[^0-9]/g, ''))}
                      className="w-48 font-mono text-center text-lg font-bold tracking-[0.3em] bg-white border border-slate-200 rounded-xl py-2 px-3 outline-none focus:border-indigo-500"
                    />
                  </div>

                  {totpError && (
                    <p className="text-xs text-rose-600 font-medium">{totpError}</p>
                  )}

                  <div className="flex items-center gap-2 pt-1">
                    <Button type="submit" variant="primary" size="sm">
                      Verify &amp; Activate 2FA
                    </Button>
                  </div>
                </form>
              </div>
            </div>

            {/* Recovery Codes Section */}
            <div className="border-t border-slate-200/80 pt-4">
              <span className="text-xs font-bold text-slate-800 block mb-2">
                Emergency Backup Recovery Codes (Save these securely):
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {sampleRecoveryCodes.map((c, i) => (
                  <div key={i} className="font-mono text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg p-2 text-center">
                    {c}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </Card>

      {/* Active Device Sessions Card */}
      <Card className="border-slate-200/80 bg-white p-6 shadow-sm space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <h3 className="text-base font-bold text-slate-900">Active Device Sessions</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              These devices currently hold an active access token for user <span className="font-semibold text-slate-700">{currentUser?.email}</span>.
            </p>
          </div>

          {sessions.length > 1 && (
            <Button
              variant="outline"
              size="sm"
              onClick={handleRevokeAllOtherSessions}
              className="text-rose-600 border-rose-200 hover:bg-rose-50"
            >
              <LogOut className="w-3.5 h-3.5 mr-1.5" />
              <span>Revoke All Other Sessions</span>
            </Button>
          )}
        </div>

        <div className="divide-y divide-slate-100">
          {sessions.map((sess) => (
            <div key={sess.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3.5">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                  sess.isCurrent ? 'bg-indigo-100 text-indigo-700' : 'bg-slate-100 text-slate-500'
                }`}>
                  {sess.device.includes('iPhone') || sess.device.includes('Android') ? (
                    <Smartphone className="w-5 h-5" />
                  ) : (
                    <Laptop className="w-5 h-5" />
                  )}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-900">{sess.device}</span>
                    {sess.isCurrent && (
                      <span className="text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-full px-2 py-0.2">
                        Current Session
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    {sess.browser} • {sess.location}
                  </div>
                  <div className="text-[11px] font-mono text-slate-400 mt-0.5">
                    IP: {sess.ipAddress} • Last activity: {sess.lastActive}
                  </div>
                </div>
              </div>

              {!sess.isCurrent && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleRevokeSession(sess.id)}
                  className="self-end sm:self-auto text-xs text-slate-600 hover:text-rose-600 hover:border-rose-200"
                >
                  <Trash2 className="w-3.5 h-3.5 mr-1" />
                  <span>Revoke</span>
                </Button>
              )}
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
};
export default UserSecuritySettingsView;
