import React from 'react';
import { useAuth } from '../../context/AuthContext';
import { UserRole } from '../../types';
import {
  ShieldAlert,
  RotateCcw,
  UserCheck,
  Building2,
  ChevronDown,
  Info,
  LogOut,
  Bell
} from 'lucide-react';

interface NavbarProps {
  onOpenDisclaimer: () => void;
  onResetDemo: () => void;
  onOpenLogin?: () => void;
  activeProjectName?: string;
  onOpenNotifications?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  onOpenDisclaimer,
  onResetDemo,
  onOpenLogin,
  activeProjectName = 'Green Valley Township — Phase 1'
}) => {
  const { currentUser, role, isAuthenticated, quickSwitch, logout } = useAuth();
  const [roleMenuOpen, setRoleMenuOpen] = React.useState(false);

  const handleSwitch = (newRole: UserRole) => {
    quickSwitch(newRole);
    setRoleMenuOpen(false);
  };

  const getRoleBadgeStyle = (r: UserRole) => {
    switch (r) {
      case 'admin':
        return 'bg-emerald-800 text-white border-emerald-700';
      case 'dealer':
        return 'bg-blue-800 text-white border-blue-700';
      case 'customer':
        return 'bg-amber-800 text-white border-amber-700';
    }
  };

  return (
    <header className="h-16 bg-slate-900 border-b border-slate-800 px-4 sm:px-6 flex items-center justify-between z-30 shrink-0">
      {/* Left: Brand & Active Project */}
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-emerald-600 flex items-center justify-center text-white font-bold shadow-md shadow-emerald-950/40">
            <Building2 className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-semibold text-base text-white tracking-tight">PlotView</span>
              <span className="text-xs px-1.5 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-800/80 font-mono">v2.4</span>
            </div>
            <p className="text-xs text-slate-400 hidden sm:block">Digital Plot Visualization</p>
          </div>
        </div>

        <div className="hidden md:flex items-center gap-2 pl-4 border-l border-slate-800 text-xs text-slate-300">
          <span className="text-slate-500">Project:</span>
          <span className="font-medium text-slate-200">{activeProjectName}</span>
        </div>
      </div>

      {/* Right: Quick Role Switcher, Disclaimer, Demo Reset, User Profile / Auth */}
      <div className="flex items-center gap-3">
        {/* Legal notice pill */}
        <button
          onClick={onOpenDisclaimer}
          className="hidden lg:flex items-center gap-1.5 px-2.5 py-1 text-xs text-slate-300 bg-slate-800 hover:bg-slate-750 border border-slate-700 rounded-md transition-colors"
          title="Important legal property notice"
        >
          <Info className="w-3.5 h-3.5 text-emerald-400" />
          <span>Legal Disclaimer</span>
        </button>

        {/* Quick Role Switcher Menu (Available for Demonstration Testing) */}
        <div className="relative">
          <button
            onClick={() => setRoleMenuOpen(!roleMenuOpen)}
            className="flex items-center gap-2 px-3 py-1.5 text-xs bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-md text-slate-200 transition-colors focus:outline-none focus:ring-1 focus:ring-emerald-500"
          >
            <UserCheck className="w-3.5 h-3.5 text-emerald-400" />
            <span className="hidden sm:inline text-slate-400">Role:</span>
            <span className={`px-1.5 py-0.5 rounded text-[11px] font-semibold uppercase tracking-wider border ${getRoleBadgeStyle(role)}`}>
              {role}
            </span>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
          </button>

          {roleMenuOpen && (
            <div className="absolute right-0 mt-2 w-64 bg-slate-800 border border-slate-700 rounded-lg shadow-xl py-2 z-50 text-xs">
              <div className="px-3 py-1.5 border-b border-slate-700 text-slate-400 font-medium">
                Simulate User Role (Demo Testing)
              </div>
              <button
                onClick={() => handleSwitch('admin')}
                className={`w-full text-left px-3 py-2 flex items-center justify-between hover:bg-slate-750 transition-colors ${role === 'admin' ? 'bg-slate-700/60 font-semibold text-emerald-400' : 'text-slate-200'}`}
              >
                <div>
                  <div className="font-medium">Administrator</div>
                  <div className="text-[11px] text-slate-400">Full control, audits, plots, users &amp; deed sales</div>
                </div>
                {role === 'admin' && <span className="text-emerald-400">✓</span>}
              </button>
              <button
                onClick={() => handleSwitch('dealer')}
                className={`w-full text-left px-3 py-2 flex items-center justify-between hover:bg-slate-750 transition-colors ${role === 'dealer' ? 'bg-slate-700/60 font-semibold text-blue-400' : 'text-slate-200'}`}
              >
                <div>
                  <div className="font-medium">Dealer / Sales Staff</div>
                  <div className="text-[11px] text-slate-400">Enquiries, atomic reservations, payments</div>
                </div>
                {role === 'dealer' && <span className="text-blue-400">✓</span>}
              </button>
              <button
                onClick={() => handleSwitch('customer')}
                className={`w-full text-left px-3 py-2 flex items-center justify-between hover:bg-slate-750 transition-colors ${role === 'customer' ? 'bg-slate-700/60 font-semibold text-amber-400' : 'text-slate-200'}`}
              >
                <div>
                  <div className="font-medium">Property Buyer / Customer</div>
                  <div className="text-[11px] text-slate-400">Public map view, own bookings &amp; receipts</div>
                </div>
                {role === 'customer' && <span className="text-amber-400">✓</span>}
              </button>
            </div>
          )}
        </div>

        {/* Reset Demo Data button (Admin only) */}
        {role === 'admin' && (
          <button
            onClick={onResetDemo}
            className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 text-xs text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-md transition-colors"
            title="Reset database to initial demonstration dataset"
          >
            <RotateCcw className="w-3.5 h-3.5 text-slate-400" />
            <span className="hidden md:inline">Reset Demo</span>
          </button>
        )}

        {/* Auth / User Profile */}
        {isAuthenticated && currentUser ? (
          <div className="flex items-center gap-2.5 pl-2 border-l border-slate-800">
            <div className="w-8 h-8 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center text-xs font-semibold text-emerald-400">
              {currentUser.name ? currentUser.name.charAt(0) : 'U'}
            </div>
            <div className="hidden xl:block text-left">
              <div className="text-xs font-medium text-slate-200 truncate max-w-[130px]">{currentUser.name}</div>
              <div className="text-[10px] text-slate-400">{currentUser.email}</div>
            </div>
            <button
              onClick={() => logout()}
              title="Sign Out"
              aria-label="Sign Out"
              className="p-1.5 text-slate-400 hover:text-red-400 hover:bg-slate-800 rounded-lg transition-colors ml-1"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <button
            onClick={onOpenLogin}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-md text-xs font-semibold shadow-md shadow-emerald-950/40 transition-colors"
          >
            <UserCheck className="w-3.5 h-3.5" />
            <span>Sign In</span>
          </button>
        )}
      </div>
    </header>
  );
};
