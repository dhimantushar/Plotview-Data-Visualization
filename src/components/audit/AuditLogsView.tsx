import React, { useState, useEffect, useMemo } from 'react';
import { AuditLog } from '../../types';
import { api } from '../../services/api';
import {
  ScrollText,
  Search,
  Filter,
  ShieldAlert,
  Clock,
  User,
  Activity,
  Layers
} from 'lucide-react';

export const AuditLogsView: React.FC = () => {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.getAuditLogs(150)
      .then(setLogs)
      .catch(err => console.error('Failed to load audit logs:', err))
      .finally(() => setLoading(false));
  }, []);

  const filteredLogs = useMemo(() => {
    return logs.filter(log => {
      if (typeFilter !== 'all' && log.entityType !== typeFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase().trim();
        return (
          log.action.toLowerCase().includes(q) ||
          log.actorName.toLowerCase().includes(q) ||
          log.details.toLowerCase().includes(q) ||
          log.entityId.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [logs, typeFilter, search]);

  const getActionColor = (action: string) => {
    if (action.includes('SOLD') || action.includes('RESERVED')) return 'text-emerald-400 bg-emerald-950 border-emerald-800';
    if (action.includes('PAYMENT')) return 'text-blue-400 bg-blue-950 border-blue-800';
    if (action.includes('CANCEL') || action.includes('REVERS')) return 'text-red-400 bg-red-950 border-red-800';
    return 'text-slate-300 bg-slate-800 border-slate-700';
  };

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 text-slate-200 bg-slate-950">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-white flex items-center gap-2">
            <ScrollText className="w-5 h-5 text-emerald-400" />
            Immutable System Audit Register
          </h1>
          <p className="text-xs text-slate-400">
            Append-only compliance audit trail recording all transactions, reservations, plot changes, and permissions.
          </p>
        </div>

        <div className="text-xs text-slate-400 flex items-center gap-1.5 bg-slate-900 px-3 py-1.5 rounded-lg border border-slate-800 font-mono">
          <Activity className="w-3.5 h-3.5 text-emerald-400" />
          <span>{logs.length} Logged Audit Events</span>
        </div>
      </div>

      {/* Filters */}
      <div className="p-3 bg-slate-900 border border-slate-800 rounded-xl flex flex-col sm:flex-row gap-3 text-xs">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search action, actor, details..."
            className="w-full pl-9 pr-3 py-1.5 bg-slate-800 border border-slate-700 rounded-lg text-white placeholder-slate-400"
          />
        </div>

        <div className="w-full sm:w-44">
          <select
            value={typeFilter}
            onChange={e => setTypeFilter(e.target.value)}
            className="w-full bg-slate-800 border border-slate-700 rounded-lg p-1.5 text-slate-200"
          >
            <option value="all">All Entity Types</option>
            <option value="booking">Bookings</option>
            <option value="payment">Payments</option>
            <option value="plot">Plots</option>
            <option value="customer">Customers</option>
            <option value="user">Users</option>
            <option value="project">Projects</option>
            <option value="setting">Settings</option>
          </select>
        </div>
      </div>

      {/* Audit Log Timeline Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-300">
            <thead className="bg-slate-850 border-b border-slate-800 text-slate-400 uppercase font-semibold text-[11px]">
              <tr>
                <th className="py-3 px-4">Timestamp</th>
                <th className="py-3 px-4">Action Event</th>
                <th className="py-3 px-4">Actor</th>
                <th className="py-3 px-4">Entity</th>
                <th className="py-3 px-4">Audit Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-500">
                    No audit records match search.
                  </td>
                </tr>
              ) : (
                filteredLogs.map(log => (
                  <tr key={log.id} className="hover:bg-slate-800/60 transition-colors">
                    <td className="py-3 px-4 text-slate-400 text-[11px] font-mono shrink-0 whitespace-nowrap">
                      {new Date(log.timestamp).toLocaleString()}
                    </td>
                    <td className="py-3 px-4 shrink-0">
                      <span className={`px-2 py-0.5 rounded border text-[10px] font-mono font-bold uppercase tracking-wider ${getActionColor(log.action)}`}>
                        {log.action}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-200 whitespace-nowrap">
                      <div>{log.actorName}</div>
                      <span className="text-[10px] text-slate-500 uppercase">{log.actorRole}</span>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-400 text-[10px] uppercase font-mono">
                        {log.entityType}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-300">
                      {log.details}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
