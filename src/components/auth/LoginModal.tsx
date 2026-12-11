import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import {
  Lock,
  Mail,
  ShieldCheck,
  Building2,
  X,
  Eye,
  EyeOff,
  UserCheck,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';

interface LoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

export const LoginModal: React.FC<LoginModalProps> = ({ isOpen, onClose, onSuccess }) => {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setError('Please provide both email address and password');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      await login(email.trim(), password);
      onClose();
      if (onSuccess) onSuccess();
    } catch (err: any) {
      setError(err.message || 'Invalid email or password. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleFillDemo = (demoEmail: string, demoPass: string) => {
    setEmail(demoEmail);
    setPassword(demoPass);
    setError(null);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="login-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-150"
    >
      <div className="relative w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-6 pt-6 pb-4 border-b border-slate-800/80 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-600 flex items-center justify-center text-white shadow-lg shadow-emerald-950/40">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <h2 id="login-title" className="text-base font-bold text-white tracking-tight">
                PlotView Secure Sign In
              </h2>
              <p className="text-xs text-slate-400">Authenticate for administrative and dealer access</p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Error notification */}
        {error && (
          <div className="mx-6 mt-4 p-3 bg-red-950/60 border border-red-800/80 rounded-xl text-xs text-red-200 flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-300">Email Address</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                autoFocus
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="name@plotview.internal"
                className="w-full pl-9 pr-3 py-2 bg-slate-800/80 border border-slate-700/80 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-300">Password</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="••••••••••••"
                className="w-full pl-9 pr-10 py-2 bg-slate-800/80 border border-slate-700/80 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-500 disabled:bg-emerald-800 disabled:cursor-not-allowed text-white font-semibold rounded-xl text-xs transition-colors shadow-lg shadow-emerald-950/40 flex items-center justify-center gap-2"
          >
            {loading ? (
              <span className="inline-block w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            ) : (
              <>
                <ShieldCheck className="w-4 h-4" />
                <span>Sign In to System</span>
              </>
            )}
          </button>
        </form>

        {/* Demo Fast-Fill Accounts */}
        <div className="px-6 pb-6 pt-2 border-t border-slate-800/70 bg-slate-900/50 space-y-2.5">
          <div className="flex items-center justify-between text-[11px] text-slate-400 font-medium">
            <span>Demo Testing Accounts:</span>
            <span className="text-[10px] text-emerald-400">Click to fill</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => handleFillDemo('admin@plotview.internal', 'AdminPassword123!')}
              className="p-2 text-left bg-slate-800/70 hover:bg-slate-800 border border-slate-700/70 hover:border-emerald-700/80 rounded-lg transition-all"
            >
              <div className="font-semibold text-[11px] text-emerald-400 flex items-center gap-1">
                <span>Administrator</span>
              </div>
              <div className="text-[10px] text-slate-400 truncate">Victoria Vance</div>
            </button>

            <button
              type="button"
              onClick={() => handleFillDemo('dealer@plotview.internal', 'DealerPassword123!')}
              className="p-2 text-left bg-slate-800/70 hover:bg-slate-800 border border-slate-700/70 hover:border-blue-700/80 rounded-lg transition-all"
            >
              <div className="font-semibold text-[11px] text-blue-400 flex items-center gap-1">
                <span>Dealer / Staff</span>
              </div>
              <div className="text-[10px] text-slate-400 truncate">Marcus Sterling</div>
            </button>

            <button
              type="button"
              onClick={() => handleFillDemo('customer@plotview.internal', 'CustomerPassword123!')}
              className="p-2 text-left bg-slate-800/70 hover:bg-slate-800 border border-slate-700/70 hover:border-amber-700/80 rounded-lg transition-all"
            >
              <div className="font-semibold text-[11px] text-amber-400 flex items-center gap-1">
                <span>Customer</span>
              </div>
              <div className="text-[10px] text-slate-400 truncate">Rohan Sharma</div>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
