import { useState } from 'react';
import {
  Eye,
  EyeOff,
  LogIn,
  UserCheck,
} from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ROLE_META } from '../auth/authConfig';
import { BRAND_INFO } from '../data/seedData';
import { LoginCharacterStage } from '../three/LoginCharacterStage';

export function LoginPage({ theme = 'light', currentUser, onLogin, onLogout }) {
  const navigate = useNavigate();
  const location = useLocation();
  const redirectFrom = location.state?.from;

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [isPasswordFocused, setIsPasswordFocused] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [shakeKey, setShakeKey] = useState(0);

  const navigateAfterLogin = (user) => {
    navigate(ROLE_META[user.role]?.defaultRoute || '/', { replace: true });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;
    setError(null);
    setIsSubmitting(true);
    const res = await onLogin(username, password);
    setIsSubmitting(false);
    if (!res.ok) {
      setError(res.error);
      setShakeKey((k) => k + 1);
      return;
    }
    navigateAfterLogin(res.user);
  };

  return (
    <div className="max-w-4xl mx-auto py-4 sm:py-8 space-y-5">
      {currentUser && (
        <div className="rounded-2xl border border-[var(--brand-gold)]/40 bg-[var(--surface-card)] p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-sm">
            <UserCheck className="w-4 h-4 text-[var(--brand-gold)]" />
            <span>
              Signed in as{' '}
              <strong className="text-[var(--ink-primary)]">{currentUser.name}</strong>{' '}
              ({ROLE_META[currentUser.role]?.label})
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => navigate(ROLE_META[currentUser.role]?.defaultRoute || '/')}
              className="px-3 py-1.5 rounded-lg text-xs font-bold bg-[var(--brand-maroon)] text-white dark:text-[#141210] cursor-pointer"
            >
              Open Portal
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-[var(--surface-border)] bg-[var(--surface-elevated)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] cursor-pointer"
            >
              Sign Out
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-5 items-center">
        {/* Login Form */}
        <div
          key={shakeKey}
          className={`lg:col-span-3 rounded-2xl border bg-[var(--surface-card)] p-6 sm:p-7 shadow-sm space-y-5 ${
            error
              ? 'animate-shake border-red-500/60'
              : 'border-[var(--surface-border)]'
          }`}
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl overflow-hidden border border-[var(--brand-gold)]/70 bg-[#3B0810] shrink-0">
                <img
                  src={BRAND_INFO.logoPath}
                  alt="Rudra Inn"
                  className="w-full h-full object-cover object-center scale-[1.06]"
                />
              </div>
              <div>
                <h1 className="font-display text-xl font-extrabold text-[var(--ink-primary)]">
                  Staff Sign In
                </h1>
                <p className="text-[11px] text-[var(--ink-muted)]">
                  Rudra Inn · Operations
                </p>
              </div>
            </div>

            {redirectFrom && (
              <span className="px-2.5 py-1 rounded-lg bg-[var(--surface-elevated)] border border-[var(--surface-border)] font-mono text-[11px] font-bold text-[var(--ink-secondary)]">
                {redirectFrom}
              </span>
            )}
          </div>

          {error && (
            <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs font-medium text-red-700 dark:text-red-300">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="login-username"
                className="block text-xs font-semibold text-[var(--ink-secondary)]"
              >
                Username
              </label>
              <input
                id="login-username"
                type="text"
                autoComplete="username"
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="Username"
                className="w-full rounded-xl border border-[var(--surface-border)] bg-[var(--surface-bg)] px-3.5 py-2.5 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none focus:border-[var(--brand-gold)]"
                required
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="login-password"
                className="block text-xs font-semibold text-[var(--ink-secondary)]"
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onFocus={() => setIsPasswordFocused(true)}
                  onBlur={() => setIsPasswordFocused(false)}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="Password"
                  className="w-full rounded-xl border border-[var(--surface-border)] bg-[var(--surface-bg)] px-3.5 py-2.5 pr-10 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none focus:border-[var(--brand-gold)]"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--brand-maroon)] px-4 py-2.5 text-sm font-bold text-white dark:text-[#141210] hover:opacity-95 disabled:opacity-60 transition cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              <span>{isSubmitting ? 'Signing In...' : 'Sign In'}</span>
            </button>
          </form>
        </div>

        {/* Interactive 3D Three.js Character */}
        <div className="lg:col-span-2">
          <LoginCharacterStage
            theme={theme}
            isTyping={Boolean(username || password)}
            isPasswordFocused={isPasswordFocused}
            showPassword={showPassword}
            hasError={Boolean(error)}
          />
        </div>
      </div>
    </div>
  );
}
