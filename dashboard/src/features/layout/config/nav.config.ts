import {
  BarChart3,
  Bell,
  LayoutDashboard,
  Package,
  Settings,
  ShoppingBag,
  Ticket,
  UserCheck,
  Users,
  Wallet,
  type LucideIcon,
} from 'lucide-react';

export interface NavItemConfig {
  title: string;
  href: string;
  icon: LucideIcon;
}

export const DASHBOARD_NAV_ITEMS: NavItemConfig[] = [
  { title: 'Dashboard', href: '/', icon: LayoutDashboard },
  { title: 'Orders', href: '/orders', icon: ShoppingBag },
  { title: 'Products', href: '/products', icon: Package },
  { title: 'Customers', href: '/customers', icon: Users },
  { title: 'Coupons', href: '/coupons', icon: Ticket },
  { title: 'Notifications', href: '/notifications', icon: Bell },
  { title: 'Finance', href: '/finance', icon: Wallet },
  { title: 'Statistics', href: '/statistics', icon: BarChart3 },
  { title: 'Team', href: '/team', icon: UserCheck },
  { title: 'Settings', href: '/settings', icon: Settings },
];
