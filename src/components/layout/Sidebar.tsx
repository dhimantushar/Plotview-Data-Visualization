import React from 'react';
import { useAuth } from '../../context/AuthContext';
import {
  LayoutDashboard,
  Map,
  Grid3X3,
  Users,
  CalendarCheck,
  CreditCard,
  BarChart3,
  ShieldCheck,
  ScrollText,
  Settings,
  Calculator,
  ChevronLeft,
  ChevronRight,
  PenTool
} from 'lucide-react';

export type NavTab =
  | 'dashboard'
  | 'map'
  | 'map_studio'
  | 'plots'
  | 'customers'
  | 'bookings'
  | 'payments'
  | 'reports'
  | 'users'
  | 'audit'
  | 'settings';

interface SidebarProps {
  currentTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  onOpenCalculator: () => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentTab,
  onSelectTab,
  onOpenCalculator,
  collapsed,
  onToggleCollapse
}) => {
  const { role } = useAuth();

  interface NavItem {
    id: NavTab;
    label: string;
    icon: React.ElementType;
    roles: ('admin' | 'dealer' | 'customer')[];
  }

  const navItems: NavItem[] = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: ['admin', 'dealer', 'customer'] },
    { id: 'map', label: 'Plot Map', icon: Map, roles: ['admin', 'dealer', 'customer'] },
    { id: 'map_studio', label: 'Map Studio', icon: PenTool, roles: ['admin', 'dealer', 'customer'] },
    { id: 'plots', label: 'All Plots', icon: Grid3X3, roles: ['admin', 'dealer', 'customer'] },
    { id: 'customers', label: 'Customers & CRM', icon: Users, roles: ['admin', 'dealer'] },
    { id: 'bookings', label: 'Bookings & Reservations', icon: CalendarCheck, roles: ['admin', 'dealer', 'customer'] },
    { id: 'payments', label: 'Payments & Receipts', icon: CreditCard, roles: ['admin', 'dealer', 'customer'] },
    { id: 'reports', label: 'Reports & Analytics', icon: BarChart3, roles: ['admin', 'dealer'] },
    { id: 'users', label: 'Users & Roles', icon: ShieldCheck, roles: ['admin'] },
    { id: 'audit', label: 'Audit Logs', icon: ScrollText, roles: ['admin'] },
    { id: 'settings', label: 'Settings', icon: Settings, roles: ['admin', 'dealer', 'customer'] }
  ];

  const visibleItems = navItems.filter(item => item.roles.includes(role));

  return (
    <aside
      className={`bg-slate-900 border-r border-slate-800 transition-all duration-200 flex flex-col justify-between shrink-0 select-none ${
        collapsed ? 'w-16' : 'w-60'
      }`}
    >
      <div className="py-4">
        {/* Navigation list */}
        <nav className="space-y-1 px-2.5">
          {visibleItems.map(item => {
            const Icon = item.icon;
            const isActive = currentTab === item.id;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                title={collapsed ? item.label : undefined}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-medium transition-all ${
                  isActive
                    ? 'bg-emerald-600/15 text-emerald-400 border border-emerald-500/30'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/80 border border-transparent'
                } ${collapsed ? 'justify-center px-0' : ''}`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-emerald-400' : 'text-slate-400'}`} />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom utilities */}
      <div className="p-3 border-t border-slate-800 space-y-2">
        {/* Quick Area / Unit Calculator tool */}
        <button
          type="button"
          onClick={onOpenCalculator}
          title={collapsed ? 'Area & Price Calculator' : undefined}
          className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-300 hover:text-white bg-slate-800/70 hover:bg-slate-800 border border-slate-700/60 transition-colors ${
            collapsed ? 'justify-center px-0' : ''
          }`}
        >
          <Calculator className="w-4 h-4 text-emerald-400 shrink-0" />
          {!collapsed && <span>Unit Calculator</span>}
        </button>

        {/* Collapse toggle */}
        <button
          type="button"
          onClick={onToggleCollapse}
          className="w-full flex items-center justify-center py-1.5 text-slate-400 hover:text-slate-200 hover:bg-slate-800 rounded transition-colors text-xs"
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
        </button>
      </div>
    </aside>
  );
};
