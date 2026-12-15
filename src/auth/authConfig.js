export const ROLES = {
  KITCHEN: 'kitchen',
  ADMIN: 'admin',
  SUPER_ADMIN: 'super_admin',
};

export const ROLE_META = {
  [ROLES.KITCHEN]: {
    label: 'Kitchen Staff',
    shortLabel: 'Kitchen',
    defaultRoute: '/kitchen',
    description: 'Access Kitchen Display System (KDS), order prep & stock toggles.',
    badgeClass: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
  },
  [ROLES.ADMIN]: {
    label: 'Admin',
    shortLabel: 'Admin',
    defaultRoute: '/admin',
    description: 'Manage floor tables, menu items, QR cards, billing & kitchen oversight.',
    badgeClass: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
  },
  [ROLES.SUPER_ADMIN]: {
    label: 'Super Admin',
    shortLabel: 'Super Admin',
    defaultRoute: '/super-admin',
    description: 'Full system control: staff profiles, route permissions, billing & reset.',
    badgeClass: 'bg-[var(--brand-maroon)]/15 text-[var(--brand-maroon)] dark:text-[var(--brand-gold-bright)] border-[var(--brand-maroon)]/30',
  },
};

export const ROUTE_PERMISSIONS = [
  {
    path: '/',
    label: 'Guest QR Menu',
    roles: ['public'],
    description: 'Public table ordering & bill request portal.',
  },
  {
    path: '/kitchen',
    label: 'Kitchen KDS',
    roles: [ROLES.KITCHEN, ROLES.ADMIN, ROLES.SUPER_ADMIN],
    description: 'Live kitchen tickets, prep checklist & 86 stock toggles.',
  },
  {
    path: '/admin',
    label: 'Admin & Floor',
    roles: [ROLES.ADMIN, ROLES.SUPER_ADMIN],
    description: 'Floor plan, table management, menu CRUD, QR cards & billing.',
  },
  {
    path: '/super-admin',
    label: 'Super Admin',
    roles: [ROLES.SUPER_ADMIN],
    description: 'Staff user management, role middleware & system reset.',
  },
];

export function canAccessRoute(user, allowedRoles) {
  if (!user || !user.active) return false;
  if (!allowedRoles || allowedRoles.length === 0) return true;
  if (allowedRoles.includes('public')) return true;
  return allowedRoles.includes(user.role);
}

export const SEED_USERS = [
  {
    id: 'usr-kitchen-1',
    username: 'kitchen',
    password: 'kitchen123',
    name: 'Chef Ramesh',
    role: ROLES.KITCHEN,
    active: true,
    isDefault: true,
  },
  {
    id: 'usr-admin-1',
    username: 'admin',
    password: 'admin123',
    name: 'Priya Sharma',
    role: ROLES.ADMIN,
    active: true,
    isDefault: true,
  },
  {
    id: 'usr-super-1',
    username: 'superadmin',
    password: 'super123',
    name: 'Vikram Singh',
    role: ROLES.SUPER_ADMIN,
    active: true,
    isDefault: true,
  },
];
