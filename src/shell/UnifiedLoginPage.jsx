import { useState } from 'react';
import { Lock, Mail, ShieldCheck } from 'lucide-react';
import { usePlatformAuth } from '@shared/context/PlatformAuthContext';

const DEMO_ACCOUNTS = [
  { label: 'Platform Admin', email: 'admin@mining.co.id' },
  { label: 'HSE Manager / KTT', email: 'hse.manager@mining.co.id' },
  { label: 'HRGA Manager', email: 'hrga.manager@mining.co.id' },
  { label: 'HRD Recruiter', email: 'hrd@mining.co.id' },
  { label: 'Permit & Camp Officer', email: 'permit.officer@mining.co.id' },
  { label: 'Superior Ops', email: 'superior.ops@mining.co.id' },
  { label: 'Employee (Ahmad)', email: 'employee1@mining.co.id' },
];

export function UnifiedLoginPage() {
  const { login } = usePlatformAuth();
  const [email, setEmail] = useState('admin@mining.co.id');
  const [password, setPassword] = useState('password123');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await login(email.trim(), password);
    } catch (err) {
      setError(err.message || 'Unable to sign in via SSO Gateway.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-canvas flex items-center justify-center p-4">
      <div className="w-full max-w-[490px] bg-surface shadow-md p-6 sm:p-8 flex flex-col gap-5">
        <div className="w-full h-[3px] bg-sky -mt-6 sm:-mt-8 mb-1" />
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-brand text-surface flex items-center justify-center shrink-0">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <div className="font-extrabold text-[19px] text-ink leading-tight">
              Mining Operations Platform
            </div>
            <div className="text-[12px] text-ink-muted">
              Unified Modular Workspace &bull; OIDC RS256 + HttpOnly BFF Cookie SSO
            </div>
          </div>
        </div>

        <div className="bg-sky-tint p-3 text-[12px] text-ink-secondary leading-relaxed">
          <strong className="text-brand">One Unified Workspace for All 8 Modules:</strong> Sign in once to switch
          instantly between OilFlow, RosterFlow, HazardFlow, CampFlow, TalentFlow, SafeFit, MinePass, and FuelFlow —
          zero tab switching, zero tokens in localStorage.
        </div>

        {error && (
          <div className="bg-danger-soft text-danger p-3 text-[13px] font-semibold">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
          <div>
            <label className="block text-[12px] font-bold text-ink mb-1">Work Email</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-ink-muted absolute left-3 top-2.5" />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="w-full bg-canvas pl-9 pr-3 py-2 text-[14px] text-ink focus-shadow"
              />
            </div>
          </div>
          <div>
            <label className="block text-[12px] font-bold text-ink mb-1">Password</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-ink-muted absolute left-3 top-2.5" />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="w-full bg-canvas pl-9 pr-3 py-2 text-[14px] text-ink focus-shadow"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={busy}
            className="w-full bg-brand text-surface py-2.5 font-bold text-[14px] hover:bg-brand-hover cursor-pointer disabled:opacity-60 mt-1"
          >
            {busy ? 'Signing in via OIDC RS256...' : 'Sign In to Mining Platform'}
          </button>
        </form>

        <div className="bg-canvas p-3.5 text-[12px] flex flex-col gap-1.5">
          <div className="font-bold text-brand">Centralized SSO Accounts (Password: password123)</div>
          <div className="flex flex-wrap gap-1.5">
            {DEMO_ACCOUNTS.map((acc) => (
              <button
                key={acc.email}
                type="button"
                onClick={() => {
                  setEmail(acc.email);
                  setPassword('password123');
                }}
                className="bg-surface shadow-xs px-2.5 py-1 text-[11px] font-bold text-brand hover:bg-sky-tint cursor-pointer"
              >
                {acc.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
