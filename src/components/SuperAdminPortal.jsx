import { useMemo, useState } from 'react';
import {
  ChefHat,
  Crown,
  Edit3,
  Lock,
  Plus,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserX,
  Users,
  X,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { ROLE_META, ROLES, ROUTE_PERMISSIONS } from '../auth/authConfig';

export function SuperAdminPortal({
  users,
  currentUser,
  tables,
  menu,
  orders,
  onAddUser,
  onUpdateUser,
  onDeleteUser,
}) {
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState(ROLES.KITCHEN);
  const [formMsg, setFormMsg] = useState(null);
  const [editingUser, setEditingUser] = useState(null);
  const [editName, setEditName] = useState('');
  const [editUsername, setEditUsername] = useState('');
  const [editPassword, setEditPassword] = useState('');
  const [editRole, setEditRole] = useState(ROLES.KITCHEN);
  const [editError, setEditError] = useState(null);

  const stats = useMemo(() => {
    const revenue = orders.reduce((sum, o) => sum + (o.total || 0), 0);
    const activeOrders = orders.filter((o) => !o.settled && o.status !== 'served').length;
    const occupiedTables = tables.filter((t) => t.status !== 'available').length;
    const activeUsers = users.filter((u) => u.active).length;
    return { revenue, activeOrders, occupiedTables, activeUsers };
  }, [orders, tables, users]);

  const handleCreateUser = async (e) => {
    e.preventDefault();
    const res = await onAddUser({ name, username, password, role });
    if (!res.ok) {
      setFormMsg({ type: 'error', text: res.error });
      return;
    }
    setName('');
    setUsername('');
    setPassword('');
    setRole(ROLES.KITCHEN);
    setFormMsg({ type: 'ok', text: `Created profile "${res.user.name}" (${res.user.username}).` });
  };

  const handleToggleActive = async (user) => {
    const res = await onUpdateUser(user.id, { active: !user.active });
    if (!res.ok) {
      setFormMsg({ type: 'error', text: res.error });
    } else {
      setFormMsg(null);
    }
  };

  const handleRoleChange = async (user, nextRole) => {
    const res = await onUpdateUser(user.id, { role: nextRole });
    if (!res.ok) {
      setFormMsg({ type: 'error', text: res.error });
    } else {
      setFormMsg(null);
    }
  };

  const handleDelete = async (user) => {
    const res = await onDeleteUser(user.id);
    if (!res.ok) {
      setFormMsg({ type: 'error', text: res.error });
    } else {
      setFormMsg({ type: 'ok', text: `Removed profile "${user.username}".` });
    }
  };

  const openEditUser = (user) => {
    setEditingUser(user);
    setEditName(user.name);
    setEditUsername(user.username);
    setEditPassword('');
    setEditRole(user.role);
    setEditError(null);
  };

  const handleSaveEditUser = async (e) => {
    e.preventDefault();
    if (!editingUser) return;
    setEditError(null);
    const patch = {
      name: editName.trim(),
      username: editUsername.trim().toLowerCase(),
      role: editRole,
    };
    if (editPassword.trim()) {
      patch.password = editPassword;
    }
    const res = await onUpdateUser(editingUser.id, patch);
    if (!res.ok) {
      setEditError(res.error);
      return;
    }
    setFormMsg({ type: 'ok', text: `Updated profile "${patch.name}".` });
    setEditingUser(null);
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="rounded-2xl border border-[var(--surface-border)] bg-[var(--surface-card)] p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-[var(--brand-maroon)] text-white flex items-center justify-center">
            <Crown className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-display text-xl font-extrabold text-[var(--ink-primary)]">
              Super Admin Control Center
            </h1>
            <p className="text-xs text-[var(--ink-secondary)]">
              Signed in as <strong>{currentUser.name}</strong> · Manage staff login profiles, route middleware &amp; system state
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => navigate('/admin')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border border-[var(--surface-border)] bg-[var(--surface-elevated)] hover:border-[var(--brand-gold)] transition cursor-pointer"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Open Admin &amp; Floor</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('/kitchen')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border border-[var(--surface-border)] bg-[var(--surface-elevated)] hover:border-[var(--brand-gold)] transition cursor-pointer"
          >
            <ChefHat className="w-3.5 h-3.5" />
            <span>Open Kitchen KDS</span>
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="interactive-card animate-card-in rounded-2xl border border-[var(--surface-border)] bg-[var(--surface-card)] p-4 hover:shadow-md">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
            Order Volume
          </div>
          <div className="text-2xl font-extrabold text-[var(--ink-primary)] mt-1 tabular-nums">
            ₹{stats.revenue.toLocaleString('en-IN')}
          </div>
          <div className="text-xs text-[var(--ink-secondary)] mt-0.5">
            {orders.length} total orders ({stats.activeOrders} active)
          </div>
        </div>

        <div className="rounded-2xl border border-[var(--surface-border)] bg-[var(--surface-card)] p-4">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
            Floor Occupancy
          </div>
          <div className="text-2xl font-extrabold text-[var(--ink-primary)] mt-1 tabular-nums">
            {stats.occupiedTables} / {tables.length}
          </div>
          <div className="text-xs text-[var(--ink-secondary)] mt-0.5">Active tables &amp; rooms</div>
        </div>

        <div className="rounded-2xl border border-[var(--surface-border)] bg-[var(--surface-card)] p-4">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
            Menu Catalog
          </div>
          <div className="text-2xl font-extrabold text-[var(--ink-primary)] mt-1 tabular-nums">
            {menu.length}
          </div>
          <div className="text-xs text-[var(--ink-secondary)] mt-0.5">
            {menu.filter((m) => m.available).length} available
          </div>
        </div>

        <div className="rounded-2xl border border-[var(--surface-border)] bg-[var(--surface-card)] p-4">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
            Staff Profiles
          </div>
          <div className="text-2xl font-extrabold text-[var(--ink-primary)] mt-1 tabular-nums">
            {stats.activeUsers} / {users.length}
          </div>
          <div className="text-xs text-[var(--ink-secondary)] mt-0.5">Active login accounts</div>
        </div>
      </div>

      {/* Staff Users + Add Form */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
        <div className="lg:col-span-2 rounded-2xl border border-[var(--surface-border)] bg-[var(--surface-card)] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-[var(--brand-gold)]" />
              <h2 className="font-display text-base font-extrabold text-[var(--ink-primary)]">
                Staff Login Profiles
              </h2>
            </div>
            <span className="text-xs text-[var(--ink-muted)]">{users.length} accounts</span>
          </div>

          {formMsg && (
            <div
              className={`rounded-xl px-3.5 py-2 text-xs font-medium border ${
                formMsg.type === 'error'
                  ? 'border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300'
                  : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
              }`}
            >
              {formMsg.text}
            </div>
          )}

          <div className="divide-y divide-[var(--surface-border)]">
            {users.map((u) => {
              const isSelf = u.id === currentUser.id;
              return (
                <div
                  key={u.id}
                  className="py-3 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-[var(--ink-primary)]">
                        {u.name}
                      </span>
                      {isSelf && (
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-[var(--brand-gold)]/20 text-[var(--brand-gold)]">
                          You
                        </span>
                      )}
                      {!u.active && (
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-red-500/15 text-red-600 dark:text-red-400">
                          Disabled
                        </span>
                      )}
                    </div>
                    <div className="text-xs font-mono text-[var(--ink-muted)] mt-0.5">
                      @{u.username} · {ROLE_META[u.role]?.label || u.role}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <select
                      value={u.role}
                      onChange={(e) => handleRoleChange(u, e.target.value)}
                      aria-label={`Role for ${u.username}`}
                      className={`rounded-lg border px-2.5 py-1 text-xs font-semibold bg-[var(--surface-bg)] border-[var(--surface-border)] text-[var(--ink-primary)] cursor-pointer`}
                    >
                      <option value={ROLES.KITCHEN}>{ROLE_META[ROLES.KITCHEN].label}</option>
                      <option value={ROLES.ADMIN}>{ROLE_META[ROLES.ADMIN].label}</option>
                      <option value={ROLES.SUPER_ADMIN}>{ROLE_META[ROLES.SUPER_ADMIN].label}</option>
                    </select>

                    <button
                      type="button"
                      onClick={() => openEditUser(u)}
                      title="Edit profile details"
                      className="p-1.5 rounded-lg border border-[var(--surface-border)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:border-[var(--brand-gold)] transition cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => handleToggleActive(u)}
                      title={u.active ? 'Disable profile' : 'Enable profile'}
                      className={`p-1.5 rounded-lg border text-xs transition cursor-pointer ${
                        u.active
                          ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                          : 'border-red-500/30 bg-red-500/10 text-red-600 dark:text-red-400'
                      }`}
                    >
                      {u.active ? <UserCheck className="w-3.5 h-3.5" /> : <UserX className="w-3.5 h-3.5" />}
                    </button>

                    {!isSelf && (
                      <button
                        type="button"
                        onClick={() => handleDelete(u)}
                        title="Delete profile"
                        className="p-1.5 rounded-lg border border-[var(--surface-border)] text-[var(--ink-muted)] hover:text-red-600 hover:border-red-500/40 transition cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Create New Staff Profile */}
        <div className="rounded-2xl border border-[var(--surface-border)] bg-[var(--surface-card)] p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Plus className="w-4 h-4 text-[var(--brand-gold)]" />
            <h2 className="font-display text-base font-extrabold text-[var(--ink-primary)]">
              Add Staff Profile
            </h2>
          </div>

          <form onSubmit={handleCreateUser} className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1">
                Display Name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Chef Arjun"
                className="w-full rounded-xl border border-[var(--surface-border)] bg-[var(--surface-bg)] px-3 py-2 text-sm text-[var(--ink-primary)]"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1">
                Username
              </label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="e.g. arjun"
                className="w-full rounded-xl border border-[var(--surface-border)] bg-[var(--surface-bg)] px-3 py-2 text-sm text-[var(--ink-primary)]"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1">
                Password
              </label>
              <input
                type="text"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password"
                className="w-full rounded-xl border border-[var(--surface-border)] bg-[var(--surface-bg)] px-3 py-2 text-sm text-[var(--ink-primary)]"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1">
                Role
              </label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="w-full rounded-xl border border-[var(--surface-border)] bg-[var(--surface-bg)] px-3 py-2 text-sm text-[var(--ink-primary)]"
              >
                <option value={ROLES.KITCHEN}>Kitchen Staff</option>
                <option value={ROLES.ADMIN}>Admin</option>
                <option value={ROLES.SUPER_ADMIN}>Super Admin</option>
              </select>
            </div>

            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[var(--brand-maroon)] px-4 py-2 text-xs font-bold text-white hover:opacity-95 transition cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create Profile</span>
            </button>
          </form>
        </div>
      </div>

      {/* Route Middleware Matrix */}
      <div className="rounded-2xl border border-[var(--surface-border)] bg-[var(--surface-card)] p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Lock className="w-4 h-4 text-[var(--brand-gold)]" />
            <h2 className="font-display text-base font-extrabold text-[var(--ink-primary)]">
              Route Middleware Permissions
            </h2>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--surface-border)] text-[var(--ink-muted)]">
                  <th className="py-2 pr-3 font-semibold">Route</th>
                  <th className="py-2 pr-3 font-semibold">Portal</th>
                  <th className="py-2 font-semibold">Allowed Roles</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--surface-border)]">
                {ROUTE_PERMISSIONS.map((rt) => (
                  <tr key={rt.path}>
                    <td className="py-2.5 pr-3 font-mono font-bold text-[var(--ink-primary)]">
                      {rt.path}
                    </td>
                    <td className="py-2.5 pr-3 font-semibold text-[var(--ink-secondary)]">
                      {rt.label}
                    </td>
                    <td className="py-2.5">
                      <div className="flex flex-wrap gap-1.5">
                        {rt.roles.map((r) => (
                          <span
                            key={r}
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                              ROLE_META[r]?.badgeClass ||
                              'bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/30'
                            }`}
                          >
                            {ROLE_META[r]?.label || 'Public (No Login)'}
                          </span>
                        ))}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

      {/* Edit Staff Profile Modal */}
      {editingUser && (
        <div className="animate-backdrop-in fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveEditUser}
            className="animate-modal-in w-full max-w-md max-h-[90vh] overflow-y-auto rounded-2xl border border-[var(--surface-border)] bg-[var(--surface-card)] p-5 space-y-3.5 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-base text-[var(--ink-primary)]">
                Edit Staff Profile
              </h3>
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="p-1 rounded hover:bg-[var(--surface-elevated)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {editError && (
              <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs font-medium text-red-700 dark:text-red-300">
                {editError}
              </div>
            )}

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-[var(--ink-secondary)]">
                Display Name
              </label>
              <input
                type="text"
                required
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="w-full rounded-xl border border-[var(--surface-border)] bg-[var(--surface-bg)] px-3 py-2 text-sm text-[var(--ink-primary)]"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-[var(--ink-secondary)]">
                Username
              </label>
              <input
                type="text"
                required
                value={editUsername}
                onChange={(e) => setEditUsername(e.target.value)}
                className="w-full rounded-xl border border-[var(--surface-border)] bg-[var(--surface-bg)] px-3 py-2 text-sm text-[var(--ink-primary)]"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-[var(--ink-secondary)]">
                Role
              </label>
              <select
                value={editRole}
                onChange={(e) => setEditRole(e.target.value)}
                className="w-full rounded-xl border border-[var(--surface-border)] bg-[var(--surface-bg)] px-3 py-2 text-sm text-[var(--ink-primary)]"
              >
                <option value={ROLES.KITCHEN}>Kitchen Staff</option>
                <option value={ROLES.ADMIN}>Admin</option>
                <option value={ROLES.SUPER_ADMIN}>Super Admin</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-[var(--ink-secondary)]">
                New Password (leave blank to keep current)
              </label>
              <input
                type="password"
                value={editPassword}
                onChange={(e) => setEditPassword(e.target.value)}
                placeholder="Enter new password"
                className="w-full rounded-xl border border-[var(--surface-border)] bg-[var(--surface-bg)] px-3 py-2 text-sm text-[var(--ink-primary)]"
              />
            </div>

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="flex-1 py-2 rounded-xl text-xs font-semibold border border-[var(--surface-border)] bg-[var(--surface-elevated)] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-1 py-2 rounded-xl text-xs font-bold bg-[var(--brand-maroon)] text-white dark:text-[#141210] cursor-pointer"
              >
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
