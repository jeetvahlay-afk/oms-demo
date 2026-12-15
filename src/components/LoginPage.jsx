import { useState } from 'react';
import {
  ChefHat,
  Crown,
  Eye,
  EyeOff,
  KeyRound,
  LogIn,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { canAccessRoute, ROLE_META, ROLES, ROUTE_PERMISSIONS } from '../auth/authConfig';

const ROLE_ICONS = {
  [ROLES.KITCHEN]: ChefHat,
  [ROLES.ADMIN]: ShieldCheck,
  [ROLES.SUPER_ADMIN]: Crown,
};

export function LoginPage({ users, currentUser, onLogin, onLogout }) {
  const navigate = useNavigate();
  const location = useLocation();
  const redirectFrom = location.state?.from;

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState(null);

  const navigateAfterLogin = (user) => {
    const targetRoute = ROUTE_PERMISSIONS.find((r) => r.path === redirectFrom);
    if (
      redirectFrom &&
      targetRoute &&
      canAccessRoute(user, targetRoute.roles)
    ) {
      navigate(redirectFrom, { replace: true });
      return;
    }
    navigate(ROLE_META[user.role]?.defaultRoute || '/', { replace: true });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setError(null);
    const res = onLogin(username, password);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    navigateAfterLogin(res.user);
  };

  const handleQuickLogin = (profileUser) => {
    setError(null);
    setUsername(profileUser.username);
    setPassword(profileUser.password);
    const res = onLogin(profileUser.username, profileUser.password);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    navigateAfterLogin(res.user);
  };

  // Show up to one active profile card per role for quick login
  const quickProfiles = [ROLES.KITCHEN, ROLES.ADMIN, ROLES.SUPER_ADMIN]
    .map((role) => users.find((u) => u.role === role && u.active))
    .filter(Boolean);

  return (
    <div className="max-w-4xl mx-auto py-4 sm:py-8 space-y-6">
      {currentUser && (
        <div className="rounded-2xl border border-[var(--brand-gold)]/40 bg-[var(--surface-card)] p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-sm">
            <UserCheck className="w-4 h-4 text-[var(--brand-gold)]" />
            <span>
              Currently signed in as{' '}
              <strong className="text-[var(--ink-primary)]">{currentUser.name}</strong>{' '}
              ({ROLE_META[currentUser.role]?.label})
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => navigate(ROLE_META[currentUser.role]?.defaultRoute || '/')}
              className="px-3 py-1.5 rounded-lg text-xs font-bold bg-[var(--brand-maroon)] text-white cursor-pointer"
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

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-5 items-start">
        {/* Login Form */}
        <div className="lg:col-span-3 rounded-2xl border border-[var(--surface-border)] bg-[var(--surface-card)] p-6 sm:p-7 shadow-sm space-y-5">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--brand-gold)]">
              <KeyRound className="w-3.5 h-3.5" />
              <span>Staff &amp; Operations Access</span>
            </div>
            <h1 className="font-display text-2xl font-extrabold text-[var(--ink-primary)]">
              Sign in to Rudra Inn OMS
            </h1>
            <p className="text-xs text-[var(--ink-secondary)]">
              Protected by role-based route middleware. Enter your staff credentials or select a profile.
            </p>
          </div>

          {redirectFrom && (
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-800 dark:text-amber-300">
              Sign in to continue to <code className="font-mono font-bold">{redirectFrom}</code>
            </div>
          )}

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
                onChange={(e) => setUsername(e.target.value)}
                placeholder="e.g. kitchen, admin, or superadmin"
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
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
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
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--brand-maroon)] px-4 py-2.5 text-sm font-bold text-white hover:opacity-95 transition cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              <span>Sign In</span>
            </button>
          </form>
        </div>

        {/* 3 Role Profile Quick-Select Cards */}
        <div className="lg:col-span-2 space-y-3">
          <div className="px-1">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--ink-muted)]">
              3 Staff Login Profiles
            </h2>
            <p className="text-xs text-[var(--ink-secondary)] mt-0.5">
              Click any profile to sign in and test its route permissions.
            </p>
          </div>

          {quickProfiles.map((profile) => {
            const meta = ROLE_META[profile.role];
            const Icon = ROLE_ICONS[profile.role] || ShieldCheck;
            return (
              <button
                key={profile.id}
                type="button"
                onClick={() => handleQuickLogin(profile)}
                className="w-full text-left rounded-2xl border border-[var(--surface-border)] bg-[var(--surface-card)] p-4 hover:border-[var(--brand-gold)] transition group cursor-pointer space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-[var(--surface-elevated)] border border-[var(--surface-border)] flex items-center justify-center text-[var(--brand-maroon)] dark:text-[var(--brand-gold-bright)]">
                      <Icon className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-sm font-bold text-[var(--ink-primary)] group-hover:text-[var(--brand-maroon)] dark:group-hover:text-[var(--brand-gold-bright)] transition">
                        {profile.name}
                      </div>
                      <span
                        className={`inline-block mt-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold border ${meta.badgeClass}`}
                      >
                        {meta.label}
                      </span>
                    </div>
                  </div>
                  <span className="text-[11px] font-semibold text-[var(--brand-gold)] group-hover:translate-x-0.5 transition">
                    Sign in →
                  </span>
                </div>

                <p className="text-xs text-[var(--ink-secondary)] leading-relaxed">
                  {meta.description}
                </p>

                <div className="flex items-center gap-3 text-[11px] font-mono text-[var(--ink-muted)] pt-1 border-t border-[var(--surface-border)]">
                  <span>user: {profile.username}</span>
                  <span>pass: {profile.password}</span>
                  <span className="ml-auto text-[var(--ink-secondary)]">{meta.defaultRoute}</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
