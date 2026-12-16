import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  LayoutDashboard,
  LogIn,
  LogOut,
  Moon,
  Sun,
} from 'lucide-react';
import {
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from 'react-router-dom';
import { ROLE_META, ROLES } from './auth/authConfig';
import { ProtectedRoute } from './auth/RouteMiddleware';
import { useAuthStore } from './auth/useAuthStore';
import { AdminPortal } from './components/AdminPortal';
import { CustomerPortal } from './components/CustomerPortal';
import { KitchenPortal } from './components/KitchenPortal';
import { LoginPage } from './components/LoginPage';
import { SuperAdminPortal } from './components/SuperAdminPortal';
import { BRAND_INFO } from './data/seedData';
import { useOmsStore } from './store/useOmsStore';
import { AmbientStage } from './three/AmbientStage';
import { BrandCrestStage } from './three/BrandCrestStage';

function getInitialTableFromUrl(availableCodes) {
  const params = new URLSearchParams(window.location.search);
  const tbl = params.get('table');
  if (tbl) {
    const match = availableCodes.find(
      (c) => c.toLowerCase() === tbl.trim().toLowerCase()
    );
    if (match) return match;
    return tbl.trim();
  }
  return null;
}

export function App() {
  const auth = useAuthStore();
  const store = useOmsStore(auth.token);
  const location = useLocation();
  const navigate = useNavigate();

  const [theme, setTheme] = useState('light');
  const motionIntensity =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      ? 'off'
      : 'full';

  const [activeTableCode, setActiveTableCode] = useState(() =>
    getInitialTableFromUrl(store.tables.map((t) => t.code))
  );
  const [feedbackEvent, setFeedbackEvent] = useState(null);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  // Redirect legacy ?portal=... URLs to route paths
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const p = params.get('portal');
    if (p === 'kitchen') navigate('/kitchen', { replace: true });
    else if (p === 'admin') navigate('/admin', { replace: true });
    else if (p === 'super-admin') navigate('/super-admin', { replace: true });
  }, [location.search, navigate]);

  const activePortalKey = useMemo(() => {
    if (location.pathname.startsWith('/kitchen')) return 'kitchen';
    if (location.pathname.startsWith('/admin')) return 'admin';
    if (location.pathname.startsWith('/super-admin')) return 'super-admin';
    return 'customer';
  }, [location.pathname]);

  const resolvedTableCode = useMemo(() => {
    if (!activeTableCode) return null;
    const exists = store.tables.some((t) => t.code === activeTableCode);
    if (exists || store.tables.length === 0) return activeTableCode;
    return null;
  }, [store.tables, activeTableCode]);

  const handleSelectTableCode = useCallback((code) => {
    setActiveTableCode(code || null);
    const url = new URL(window.location.href);
    if (code) {
      url.searchParams.set('table', code);
    } else {
      url.searchParams.delete('table');
    }
    window.history.replaceState({}, '', url.toString());
  }, []);

  const triggerFeedback = useCallback((type, tableCode) => {
    setFeedbackEvent({ id: Date.now(), type, tableCode });
  }, []);

  const toastText = useMemo(() => {
    if (!feedbackEvent) return null;
    const t = feedbackEvent.tableCode ? ` (${feedbackEvent.tableCode})` : '';
    switch (feedbackEvent.type) {
      case 'order-placed':
        return `Order sent to kitchen${t}!`;
      case 'ticket-bumped':
        return `Kitchen ticket updated${t}.`;
      case 'table-updated':
        return `Table updated${t}.`;
      case 'qr-generated':
        return `QR codes synced${t}.`;
      default:
        return 'Saved successfully.';
    }
  }, [feedbackEvent]);

  useEffect(() => {
    if (!feedbackEvent) return;
    const id = window.setTimeout(() => setFeedbackEvent(null), 3200);
    return () => window.clearTimeout(id);
  }, [feedbackEvent]);

  const currentRoleMeta = auth.currentUser ? ROLE_META[auth.currentUser.role] : null;

  return (
    <div className="relative min-h-screen bg-[var(--surface-bg)] text-[var(--ink-primary)] transition-colors">
      <AmbientStage theme={theme} motionIntensity={motionIntensity} />
      {/* Sleek Sticky Header */}
      <header className="sticky top-0 z-40 border-b border-[var(--surface-border)] bg-[var(--surface-card)]/90 backdrop-blur-md no-print">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-2">
          {/* Brand Logo & Title */}
          <button
            type="button"
            onClick={() => navigate('/')}
            className="flex items-center gap-3 shrink-0 text-left cursor-pointer"
          >
            <div className="w-11 h-11 rounded-xl overflow-hidden border-2 border-[var(--brand-gold)]/85 bg-[#3B0810] shadow-xs shrink-0">
              <img
                src={BRAND_INFO.logoPath}
                alt="Rudra Inn"
                className="w-full h-full object-cover object-center scale-[1.06]"
              />
            </div>
            <div className="hidden sm:block leading-tight">
              <span className="font-display font-extrabold text-sm tracking-tight text-[var(--ink-primary)] block">
                Rudra Inn
              </span>
              <span className="text-[10px] font-medium text-[var(--ink-muted)] block">
                Pure Veg · Dining &amp; Cafe
              </span>
            </div>
          </button>

          {/* Auth Status + Theme Toggle */}
          <div className="flex items-center gap-2 shrink-0">
            {auth.currentUser ? (
              <div className="flex items-center gap-1.5">
                {!location.pathname.startsWith(currentRoleMeta?.defaultRoute || '/__none__') && (
                  <button
                    type="button"
                    onClick={() => navigate(currentRoleMeta?.defaultRoute || '/')}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[var(--brand-maroon)] text-white dark:text-[#141210] text-xs font-bold cursor-pointer"
                  >
                    <LayoutDashboard className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">{currentRoleMeta?.shortLabel}</span>
                  </button>
                )}
                <span
                  className={`hidden md:inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold border ${currentRoleMeta?.badgeClass}`}
                >
                  {auth.currentUser.name} · {currentRoleMeta?.shortLabel}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    auth.logout();
                    navigate('/login');
                  }}
                  title="Sign out"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--surface-border)] bg-[var(--surface-bg)] text-xs font-semibold text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:border-[var(--brand-gold)] transition cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Logout</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => navigate('/login')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition cursor-pointer ${
                  location.pathname === '/login'
                    ? 'border-[var(--brand-gold)] bg-[var(--brand-gold)]/15 text-[var(--ink-primary)]'
                    : 'border-[var(--surface-border)] bg-[var(--surface-bg)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:border-[var(--brand-gold)]'
                }`}
              >
                <LogIn className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Staff Login</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
              className="p-2 rounded-lg border border-[var(--surface-border)] bg-[var(--surface-bg)] hover:border-[var(--brand-gold)] transition cursor-pointer"
              aria-label="Toggle Light or Dark mode"
            >
              {theme === 'light' ? (
                <Moon className="w-4 h-4 text-[var(--ink-primary)]" />
              ) : (
                <Sun className="w-4 h-4 text-[var(--brand-gold-bright)]" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 py-5 space-y-5 pb-24 lg:pb-10">
        {location.pathname !== '/login' && (
          <div className="no-print">
            <BrandCrestStage
              portal={activePortalKey}
              theme={theme}
              motionIntensity={motionIntensity}
              feedbackEvent={feedbackEvent}
              activeTableCode={
                activePortalKey === 'customer' ? resolvedTableCode : undefined
              }
            />
          </div>
        )}

        <div key={location.pathname} className="animate-stage-enter">
          <Routes>
          <Route
            path="/"
            element={
              <CustomerPortal
                tables={store.tables}
                menu={store.menu}
                orders={store.orders}
                activeTableCode={resolvedTableCode}
                onSelectTableCode={handleSelectTableCode}
                onPlaceOrder={store.placeOrder}
                onRequestBill={store.requestBill}
                onFeedback={triggerFeedback}
              />
            }
          />

          <Route
            path="/login"
            element={
              <LoginPage
                theme={theme}
                currentUser={auth.currentUser}
                onLogin={auth.login}
                onLogout={auth.logout}
              />
            }
          />

          <Route
            path="/kitchen"
            element={
              <ProtectedRoute
                user={auth.currentUser}
                allowedRoles={[ROLES.KITCHEN, ROLES.ADMIN, ROLES.SUPER_ADMIN]}
                onLogout={auth.logout}
              >
                <KitchenPortal
                  orders={store.orders}
                  menu={store.menu}
                  onAdvanceOrder={store.advanceOrderStatus}
                  onToggleItemPrepped={store.toggleOrderItemPrepped}
                  onToggleMenuStock={store.toggleMenuAvailability}
                  onFeedback={triggerFeedback}
                />
              </ProtectedRoute>
            }
          />

          <Route
            path="/admin"
            element={
              <ProtectedRoute
                user={auth.currentUser}
                allowedRoles={[ROLES.ADMIN, ROLES.SUPER_ADMIN]}
                onLogout={auth.logout}
              >
                <AdminPortal
                  tables={store.tables}
                  tableZones={store.tableZones}
                  menu={store.menu}
                  orders={store.orders}
                  onAddTable={store.addTable}
                  onAddTableZone={store.addTableZone}
                  onDeleteTableZone={store.deleteTableZone}
                  onUpdateTable={store.updateTable}
                  onDeleteTable={store.deleteTable}
                  onSetTableCount={store.setTableCount}
                  onSettleTable={store.settleAndResetTable}
                  onAddMenuItem={store.addMenuItem}
                  onUpdateMenuItem={store.updateMenuItem}
                  onDeleteMenuItem={store.deleteMenuItem}
                  onToggleMenuStock={store.toggleMenuAvailability}
                  onAdvanceOrder={store.advanceOrderStatus}
                  onResetDemoData={store.resetDemoData}
                  onFeedback={triggerFeedback}
                />
              </ProtectedRoute>
            }
          />

          <Route
            path="/super-admin"
            element={
              <ProtectedRoute
                user={auth.currentUser}
                allowedRoles={[ROLES.SUPER_ADMIN]}
                onLogout={auth.logout}
              >
                <SuperAdminPortal
                  users={auth.users}
                  currentUser={auth.currentUser}
                  tables={store.tables}
                  menu={store.menu}
                  orders={store.orders}
                  onAddUser={auth.addUser}
                  onUpdateUser={auth.updateUser}
                  onDeleteUser={auth.deleteUser}
                  onResetDemoData={store.resetDemoData}
                />
              </ProtectedRoute>
            }
          />

          <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </div>
      </main>

      {toastText && (
        <div
          role="status"
          aria-live="polite"
          className="animate-card-in fixed bottom-20 lg:bottom-5 right-4 lg:right-5 z-50 no-print inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--ink-primary)] text-[var(--surface-card)] text-xs font-bold shadow-xl border border-[var(--brand-gold)]/50"
        >
          <CheckCircle2 className="w-4 h-4 text-[var(--brand-gold-bright)] shrink-0" />
          <span>{toastText}</span>
        </div>
      )}
    </div>
  );
}

export default App;
