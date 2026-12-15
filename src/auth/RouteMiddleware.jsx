import { Lock, LogOut, ShieldAlert, ArrowRight } from 'lucide-react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { canAccessRoute, ROLE_META } from './authConfig';

export function ProtectedRoute({ user, allowedRoles, onLogout, children }) {
  const location = useLocation();
  const navigate = useNavigate();

  if (!user || !user.active) {
    return (
      <Navigate
        to="/login"
        state={{ from: location.pathname + location.search }}
        replace
      />
    );
  }

  if (!canAccessRoute(user, allowedRoles)) {
    const userMeta = ROLE_META[user.role];
    const requiredLabels = (allowedRoles || [])
      .map((r) => ROLE_META[r]?.label || r)
      .join(' or ');

    return (
      <div className="max-w-lg mx-auto my-12 rounded-2xl border border-[var(--surface-border)] bg-[var(--surface-card)] p-6 sm:p-8 shadow-sm text-center space-y-5">
        <div className="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center bg-red-500/10 border border-red-500/30 text-red-600 dark:text-red-400">
          <ShieldAlert className="w-6 h-6" />
        </div>

        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-red-500/10 text-red-600 dark:text-red-400 border border-red-500/20">
            <Lock className="w-3 h-3" />
            <span>Route Middleware · 403 Forbidden</span>
          </div>
          <h2 className="font-display text-xl font-extrabold text-[var(--ink-primary)]">
            Access Restricted
          </h2>
          <p className="text-sm text-[var(--ink-secondary)]">
            Signed in as <span className="font-semibold text-[var(--ink-primary)]">{user.name}</span>{' '}
            (<span className="font-semibold">{userMeta?.label || user.role}</span>). This route requires{' '}
            <span className="font-semibold text-[var(--ink-primary)]">{requiredLabels}</span> access.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
          <button
            type="button"
            onClick={() => navigate(userMeta?.defaultRoute || '/')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-[var(--brand-maroon)] text-white hover:opacity-95 transition cursor-pointer"
          >
            <span>Go to {userMeta?.shortLabel || 'Home'} Portal</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => {
              onLogout?.();
              navigate('/login', { state: { from: location.pathname } });
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold border border-[var(--surface-border)] bg-[var(--surface-elevated)] text-[var(--ink-primary)] hover:border-[var(--brand-gold)] transition cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Switch Profile</span>
          </button>
        </div>
      </div>
    );
  }

  return children;
}
