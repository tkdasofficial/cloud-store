import type { LucideIcon } from 'lucide-react';
import {
  BarChart3,
  FolderTree,
  GitBranch,
  HardDrive,
  Layers,
  LayoutDashboard,
  MessageSquareWarning,
  Package,
  Receipt,
  Settings,
  ShieldCheck,
  Users,
} from 'lucide-react';

export type AdminNavGroup = 'Overview' | 'Catalog' | 'Operations' | 'System';

export interface AdminNavItem {
  id: string;
  label: string;
  path: string;
  group: AdminNavGroup;
  icon: LucideIcon;
  matchPrefixes?: string[];
}

export const ADMIN_NAV_ITEMS: AdminNavItem[] = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    path: '/admin/dashboard',
    group: 'Overview',
    icon: LayoutDashboard,
  },
  {
    id: 'analytics',
    label: 'Analytics',
    path: '/admin/analytics',
    group: 'Overview',
    icon: BarChart3,
  },
  {
    id: 'products',
    label: 'Products',
    path: '/admin/products',
    group: 'Catalog',
    icon: Package,
    matchPrefixes: ['/admin/products'],
  },
  {
    id: 'categories',
    label: 'Categories',
    path: '/admin/categories',
    group: 'Catalog',
    icon: FolderTree,
  },
  {
    id: 'collections',
    label: 'Collections',
    path: '/admin/collections',
    group: 'Catalog',
    icon: Layers,
  },
  {
    id: 'files',
    label: 'Files & Media',
    path: '/admin/files',
    group: 'Catalog',
    icon: HardDrive,
  },
  {
    id: 'versions',
    label: 'Versions',
    path: '/admin/versions',
    group: 'Catalog',
    icon: GitBranch,
  },
  {
    id: 'users',
    label: 'Users',
    path: '/admin/users',
    group: 'Operations',
    icon: Users,
  },
  {
    id: 'orders',
    label: 'Orders',
    path: '/admin/orders',
    group: 'Operations',
    icon: Receipt,
  },
  {
    id: 'reports',
    label: 'Reports & Reviews',
    path: '/admin/reports',
    group: 'Operations',
    icon: MessageSquareWarning,
  },
  {
    id: 'security',
    label: 'Security',
    path: '/admin/security',
    group: 'System',
    icon: ShieldCheck,
  },
  {
    id: 'settings',
    label: 'Settings',
    path: '/admin/settings',
    group: 'System',
    icon: Settings,
  },
];

export const ADMIN_NAV_GROUPS: AdminNavGroup[] = ['Overview', 'Catalog', 'Operations', 'System'];

export function isAdminNavActive(item: AdminNavItem, pathname: string): boolean {
  if (pathname === item.path) return true;
  if (item.matchPrefixes) {
    return item.matchPrefixes.some((prefix) => pathname.startsWith(`${prefix}/`));
  }
  return false;
}

export function getAdminPageTitle(pathname: string): string {
  if (pathname === '/admin/products/new') return 'New Product';
  if (/^\/admin\/products\/[^/]+\/edit$/.test(pathname)) return 'Edit Product';
  const match = ADMIN_NAV_ITEMS.find((item) => isAdminNavActive(item, pathname));
  return match?.label ?? 'Admin Console';
}
