import React, { useEffect, useState } from 'react';
import { useSearchParams, Link, useNavigate } from 'react-router-dom';
import { verifyEmailToken } from '../../lib/api/auth';
import { Boxes, CheckCircle2, AlertCircle, ArrowRight, Loader2 } from 'lucide-react';
import { Button } from '../../components/ui/Button';

export const VerifyEmailPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = searchParams.get('token') || '';

  const [loading, setLoading] = useState(true);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [verifiedEmail, setVerifiedEmail] = useState('');

  useEffect(() => {
    if (!token) {
      setLoading(false);
      setError('Verification token is missing. Please check the link from your invitation email.');
      return;
    }

    let isMounted = true;
    verifyEmailToken(token)
      .then((res) => {
        if (!isMounted) return;
        setSuccess(true);
        setVerifiedEmail(res.email);
        setLoading(false);
      })
      .catch((err: any) => {
        if (!isMounted) return;
        setSuccess(false);
        setError(err?.message || 'Verification token is invalid or has expired.');
        setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [token]);

  return (
    <div className="min-h-screen bg-[#f7f9fc] text-slate-900 flex flex-col justify-center items-center p-4 selection:bg-lime-300">
      <div className="w-full max-w-md bg-white border border-slate-200/80 rounded-3xl p-8 shadow-xl text-center space-y-6">
        <div className="mx-auto w-12 h-12 rounded-2xl bg-gradient-to-tr from-indigo-600 to-fuchsia-500 flex items-center justify-center text-white shadow-lg shadow-indigo-500/20">
          <Boxes className="w-6 h-6" />
        </div>

        <div>
          <h1 className="text-2xl font-bold text-slate-900">Email Verification</h1>
          <p className="text-sm text-slate-500 mt-1">
            Enterprise Tenant Provisioning & Account Activation
          </p>
        </div>

        {loading && (
          <div className="py-8 flex flex-col items-center justify-center gap-3">
            <Loader2 className="w-8 h-8 text-indigo-600 animate-spin" />
            <p className="text-sm text-slate-600">Verifying security token...</p>
          </div>
        )}

        {!loading && success && (
          <div className="space-y-6">
            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center gap-3 text-emerald-800 text-left">
              <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0" />
              <div>
                <div className="text-sm font-bold">Email Verified Successfully</div>
                <div className="text-xs text-emerald-700 mt-0.5">
                  Account <span className="font-mono font-medium">{verifiedEmail}</span> is now active.
                </div>
              </div>
            </div>

            <p className="text-xs text-slate-500 leading-relaxed">
              Your organization workspace has been fully unlocked. You can now sign in with your credentials to complete the onboarding wizard.
            </p>

            <Button
              type="button"
              variant="primary"
              className="w-full justify-center"
              onClick={() => navigate('/login')}
            >
              <span>Continue to Sign In</span>
              <ArrowRight className="w-4 h-4 ml-1.5" />
            </Button>
          </div>
        )}

        {!loading && error && (
          <div className="space-y-6">
            <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 flex items-start gap-3 text-rose-800 text-left">
              <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              <div>
                <div className="text-sm font-bold">Verification Failed</div>
                <div className="text-xs text-rose-700 mt-0.5">{error}</div>
              </div>
            </div>

            <div className="flex items-center justify-center gap-4 text-xs font-medium">
              <Link to="/login" className="text-indigo-600 hover:text-indigo-800">
                Return to Login
              </Link>
              <span className="text-slate-300">•</span>
              <Link to="/register-organization" className="text-slate-600 hover:text-slate-800">
                Register New Team
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default VerifyEmailPage;
