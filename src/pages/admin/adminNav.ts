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
  iconGradient: string;
  matchPrefixes?: string[];
}

export const ADMIN_NAV_ITEMS: AdminNavItem[] = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    path: '/security/dashboard',
    group: 'Overview',
    icon: LayoutDashboard,
    iconGradient: 'from-[#0A84FF] to-[#0055D4]',
  },
  {
    id: 'analytics',
    label: 'Analytics',
    path: '/security/analytics',
    group: 'Overview',
    icon: BarChart3,
    iconGradient: 'from-[#6D6AFF] to-[#4530C9]',
  },
  {
    id: 'products',
    label: 'Products',
    path: '/security/products',
    group: 'Catalog',
    icon: Package,
    iconGradient: 'from-[#FF6B4A] to-[#E83B5E]',
    matchPrefixes: ['/security/products'],
  },
  {
    id: 'categories',
    label: 'Categories',
    path: '/security/categories',
    group: 'Catalog',
    icon: FolderTree,
    iconGradient: 'from-[#FFB340] to-[#E66E00]',
  },
  {
    id: 'collections',
    label: 'Collections',
    path: '/security/collections',
    group: 'Catalog',
    icon: Layers,
    iconGradient: 'from-[#D95BFF] to-[#8F24C7]',
  },
  {
    id: 'files',
    label: 'Files & Media',
    path: '/security/files',
    group: 'Catalog',
    icon: HardDrive,
    iconGradient: 'from-[#2AC9DE] to-[#007C9E]',
  },
  {
    id: 'versions',
    label: 'Versions',
    path: '/security/versions',
    group: 'Catalog',
    icon: GitBranch,
    iconGradient: 'from-[#00BFA5] to-[#00697A]',
  },
  {
    id: 'users',
    label: 'Users',
    path: '/security/users',
    group: 'Operations',
    icon: Users,
    iconGradient: 'from-[#0A84FF] to-[#0055D4]',
  },
  {
    id: 'orders',
    label: 'Orders',
    path: '/security/orders',
    group: 'Operations',
    icon: Receipt,
    iconGradient: 'from-[#30D158] to-[#0B8F5F]',
  },
  {
    id: 'reports',
    label: 'Reports & Reviews',
    path: '/security/reports',
    group: 'Operations',
    icon: MessageSquareWarning,
    iconGradient: 'from-[#FF4567] to-[#B81448]',
  },
  {
    id: 'security',
    label: 'Security',
    path: '/security/security',
    group: 'System',
    icon: ShieldCheck,
    iconGradient: 'from-[#30D158] to-[#0B8F5F]',
  },
  {
    id: 'settings',
    label: 'Settings',
    path: '/security/settings',
    group: 'System',
    icon: Settings,
    iconGradient: 'from-[#525866] to-[#2A2F3A]',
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

export function isAdminSubPage(pathname: string): boolean {
  if (/^\/security\/[^/]+\/(new|add|create)$/.test(pathname)) return true;
  if (/^\/security\/[^/]+\/[^/]+\/edit$/.test(pathname)) return true;
  if (/^\/security\/products\/(new|[^/]+\/edit)$/.test(pathname)) return true;
  return false;
}

export function getAdminSubPageBackTarget(pathname: string): string {
  const match = pathname.match(/^\/security\/([^/]+)\//);
  if (match?.[1]) {
    const parent = ADMIN_NAV_ITEMS.find((item) => item.id === match[1] || item.path === `/security/${match[1]}`);
    if (parent) return parent.path;
  }
  return '/security/dashboard';
}

export function getAdminPageTitle(pathname: string): string {
  if (pathname === '/security/products/new') return 'New Product';
  if (/^\/security\/products\/[^/]+\/edit$/.test(pathname)) return 'Edit Product';
  const match = ADMIN_NAV_ITEMS.find((item) => isAdminNavActive(item, pathname));
  return match?.label ?? 'Admin Console';
}
