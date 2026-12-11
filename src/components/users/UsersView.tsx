import React, { useState, useEffect } from 'react';
import { User, UserRole } from '../../types';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import {
  ShieldCheck,
  Plus,
  User as UserIcon,
  Mail,
  Phone,
  Key,
  Shield,
  CheckCircle2
} from 'lucide-react';

export const UsersView: React.FC = () => {
  const { currentUser, role } = useAuth();
  const toast = useToast();
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);

  // New user modal
  const [addUserOpen, setAddUserOpen] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [userRole, setUserRole] = useState<UserRole>('dealer');
  const [phone, setPhone] = useState('');

  const loadUsers = async () => {
    setLoading(true);
    try {
      const data = await api.getUsers();
      setUsers(data);
    } catch (err) {
      console.error('Failed to load users:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUsers();
  }, []);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !email || !password) return;

    try {
      await api.createUser({
        name,
        email,
        password,
        role: userRole,
        phone
      });
      setAddUserOpen(false);
      setName('');
      setEmail('');
      setPassword('');
      setPhone('');
      await loadUsers();
      toast.success(`User ${name} created successfully`);
    } catch (err: any) {
      toast.error(err.message || 'Failed to create user');
    }
  };

  const handleUpdateRole = async (userId: string, newRole: UserRole) => {
    try {
      await api.updateUserRole(userId, newRole);
      await loadUsers();
      toast.success(`Role updated to ${newRole}`);
    } catch (err: any) {
      toast.error(err.message || 'Failed to update role');
    }
  };

  const getRoleBadgeStyle = (r: UserRole) => {
    switch (r) {
      case 'admin':
        return 'bg-emerald-950 text-emerald-300 border-emerald-800';
      case 'dealer':
        return 'bg-blue-950 text-blue-300 border-blue-800';
      case 'customer':
        return 'bg-amber-950 text-amber-300 border-amber-800';
    }
  };

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 text-slate-200 bg-slate-950">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-white flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-emerald-400" />
            Users &amp; Role-Based Access Control (RBAC)
          </h1>
          <p className="text-xs text-slate-400">
            Manage system administrators, property sales dealers, and client portal accounts.
          </p>
        </div>

        <button
          onClick={() => setAddUserOpen(true)}
          className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-semibold shadow-md shadow-emerald-950/40 transition-colors flex items-center gap-1.5"
        >
          <Plus className="w-4 h-4" />
          <span>Add System User</span>
        </button>
      </div>

      {/* Role permission matrix explanation */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="p-3.5 bg-slate-900 border border-slate-800 rounded-xl space-y-1.5 text-xs">
          <div className="flex items-center gap-2 font-bold text-emerald-400">
            <Shield className="w-4 h-4" />
            Administrator
          </div>
          <p className="text-slate-400 text-[11px] leading-relaxed">
            Full authority: create projects, plot geometry, manage staff accounts, execute final sale deeds, reverse payments, and access immutable audit trails.
          </p>
        </div>

        <div className="p-3.5 bg-slate-900 border border-slate-800 rounded-xl space-y-1.5 text-xs">
          <div className="flex items-center gap-2 font-bold text-blue-400">
            <UserIcon className="w-4 h-4" />
            Dealer / Sales Staff
          </div>
          <p className="text-slate-400 text-[11px] leading-relaxed">
            Operational authority: log customer enquiries, commit atomic plot reservations, collect token payments, and view booking registers.
          </p>
        </div>

        <div className="p-3.5 bg-slate-900 border border-slate-800 rounded-xl space-y-1.5 text-xs">
          <div className="flex items-center gap-2 font-bold text-amber-400">
            <UserIcon className="w-4 h-4" />
            Property Buyer / Customer
          </div>
          <p className="text-slate-400 text-[11px] leading-relaxed">
            Client portal: browse public interactive site maps, track own reservation status, and view/print official payment receipts.
          </p>
        </div>
      </div>

      {/* Users Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-300">
            <thead className="bg-slate-850 border-b border-slate-800 text-slate-400 uppercase font-semibold text-[11px]">
              <tr>
                <th className="py-3 px-4">User</th>
                <th className="py-3 px-4">Email</th>
                <th className="py-3 px-4">Phone</th>
                <th className="py-3 px-4">Role</th>
                <th className="py-3 px-4">Created</th>
                <th className="py-3 px-4 text-right">Change Role</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {users.map(u => (
                <tr key={u.id} className="hover:bg-slate-800/60 transition-colors">
                  <td className="py-3 px-4 font-semibold text-white flex items-center gap-2">
                    <div className="w-7 h-7 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center text-xs font-bold text-emerald-400">
                      {u.name.charAt(0)}
                    </div>
                    <span>{u.name}</span>
                    {u.id === currentUser?.id && (
                      <span className="text-[10px] text-emerald-400 ml-1">(You)</span>
                    )}
                  </td>
                  <td className="py-3 px-4 font-mono text-slate-300">{u.email}</td>
                  <td className="py-3 px-4 text-slate-400">{u.phone || '—'}</td>
                  <td className="py-3 px-4">
                    <span className={`px-2 py-0.5 rounded border text-[10px] font-semibold uppercase tracking-wider ${getRoleBadgeStyle(u.role)}`}>
                      {u.role}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-slate-500 text-[11px]">
                    {new Date(u.createdAt).toLocaleDateString()}
                  </td>
                  <td className="py-3 px-4 text-right">
                    <select
                      value={u.role}
                      onChange={e => handleUpdateRole(u.id, e.target.value as UserRole)}
                      disabled={u.id === currentUser?.id}
                      className="bg-slate-800 border border-slate-700 rounded px-2 py-1 text-slate-200 text-xs disabled:opacity-50"
                    >
                      <option value="admin">Admin</option>
                      <option value="dealer">Dealer</option>
                      <option value="customer">Customer</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add User Modal */}
      {addUserOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-slate-900 border border-slate-800 rounded-xl max-w-md w-full p-5 space-y-4 shadow-2xl text-xs text-slate-200">
            <h2 className="text-base font-bold text-white">Create System User</h2>
            <form onSubmit={handleCreateUser} className="space-y-3">
              <div>
                <label className="block text-slate-300 font-medium mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={e => setName(e.target.value)}
                  placeholder="e.g. Rachel Adams"
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2 text-white"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-medium mb-1">Email Address *</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="rachel@plotview.internal"
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2 text-white font-mono"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-medium mb-1">Password *</label>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2 text-white"
                  />
                </div>

                <div>
                  <label className="block text-slate-300 font-medium mb-1">Role *</label>
                  <select
                    value={userRole}
                    onChange={e => setUserRole(e.target.value as UserRole)}
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2 text-white"
                  >
                    <option value="dealer">Dealer / Staff</option>
                    <option value="admin">Administrator</option>
                    <option value="customer">Customer</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-slate-300 font-medium mb-1">Phone Number</label>
                <input
                  type="text"
                  value={phone}
                  onChange={e => setPhone(e.target.value)}
                  placeholder="+1 (555) 000-0000"
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2 text-white font-mono"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setAddUserOpen(false)}
                  className="px-4 py-2 bg-slate-800 text-slate-300 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded-lg shadow-md"
                >
                  Create User
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
