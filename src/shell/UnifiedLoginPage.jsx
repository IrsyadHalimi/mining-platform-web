import { useState } from 'react';
import { Lock, Mail, ShieldCheck } from 'lucide-react';
import { usePlatformAuth } from '@shared/context/PlatformAuthContext';

export function UnifiedLoginPage() {
  const { login } = usePlatformAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await login(email.trim(), password);
    } catch (err) {
      setError(err.message || 'Invalid email or password. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen login-bg-symmetrical relative overflow-hidden flex items-center justify-center p-4">
      {/* Symmetrical geometric framing accents */}
      <div className="pointer-events-none fixed inset-0">
        <div className="absolute top-0 inset-x-0 h-[3px] bg-brand" />
        <div className="absolute bottom-0 inset-x-0 h-[3px] bg-brand" />
        <div className="hidden sm:block absolute top-10 left-10 w-24 h-24 bg-sky-soft/70" />
        <div className="hidden sm:block absolute top-10 right-10 w-24 h-24 bg-sky-soft/70" />
        <div className="hidden sm:block absolute bottom-10 left-10 w-24 h-24 bg-sky-soft/70" />
        <div className="hidden sm:block absolute bottom-10 right-10 w-24 h-24 bg-sky-soft/70" />
      </div>

      <div className="relative z-10 w-full max-w-[420px] bg-surface shadow-md p-6 sm:p-8 flex flex-col gap-6">
        <div className="w-full h-[3px] bg-sky -mt-6 sm:-mt-8" />

        <div className="flex flex-col items-center text-center gap-3 pt-1">
          <div className="w-11 h-11 bg-brand text-surface flex items-center justify-center">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <h1 className="font-extrabold text-[20px] text-ink leading-tight">
              Mining Operations Platform
            </h1>
            <p className="text-[12px] text-ink-muted mt-1">
              Sign in to continue to your workspace
            </p>
          </div>
        </div>

        {error && (
          <div className="bg-danger-soft text-danger p-3 text-[12px] font-semibold text-center">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div>
            <label htmlFor="unified-email" className="block text-[12px] font-bold text-ink mb-1.5">
              Work Email
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-ink-muted absolute left-3 top-2.5" />
              <input
                id="unified-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@company.com"
                autoComplete="email"
                required
                className="w-full bg-canvas pl-9 pr-3 py-2 text-[14px] text-ink focus-shadow"
              />
            </div>
          </div>

          <div>
            <label htmlFor="unified-password" className="block text-[12px] font-bold text-ink mb-1.5">
              Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-ink-muted absolute left-3 top-2.5" />
              <input
                id="unified-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                autoComplete="current-password"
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
            {busy ? 'Signing in...' : 'Sign In'}
          </button>
        </form>
      </div>
    </div>
  );
}
