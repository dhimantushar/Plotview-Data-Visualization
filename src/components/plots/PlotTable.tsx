import React, { useState, useMemo } from 'react';
import { Plot, PlotStatus, FacingDirection } from '../../types';
import { formatINR } from '../../utils/currency';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { api } from '../../services/api';
import {
  Search,
  Filter,
  Plus,
  Download,
  CheckCircle,
  Clock,
  Ban,
  Lock,
  ChevronDown,
  ArrowUpDown,
  Archive,
  Compass,
  FileSpreadsheet
} from 'lucide-react';

interface PlotTableProps {
  plots: Plot[];
  onSelectPlot: (plot: Plot) => void;
  onOpenAddPlotModal: () => void;
  onPlotArchived: (plotId: string) => void;
  highlightPlotNumber?: string | null;
  onClearHighlight?: () => void;
}

export const PlotTable: React.FC<PlotTableProps> = ({
  plots,
  onSelectPlot,
  onOpenAddPlotModal,
  onPlotArchived,
  highlightPlotNumber,
  onClearHighlight
}) => {
  const { role } = useAuth();
  const toast = useToast();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | PlotStatus>('all');
  const [sectorFilter, setSectorFilter] = useState<'all' | string>('all');
  const [facingFilter, setFacingFilter] = useState<'all' | FacingDirection>('all');
  const [sortField, setSortField] = useState<'plotNumber' | 'areaSqYd' | 'askingPrice' | 'status'>('plotNumber');
  const [sortAsc, setSortAsc] = useState(true);

  // Synchronize when a plot is selected in Map Studio
  React.useEffect(() => {
    if (highlightPlotNumber) {
      setSearch(highlightPlotNumber);
      setPage(1);
    }
  }, [highlightPlotNumber]);

  // Dynamic colonies derived from actual inventory
  const uniqueColonies = useMemo(() => {
    const set = new Set<string>();
    plots.forEach(p => {
      if (p.sector && p.sector.trim()) {
        set.add(p.sector.trim());
      }
    });
    return Array.from(set).sort();
  }, [plots]);

  // Pagination
  const [page, setPage] = useState(1);
  const pageSize = 12;

  const filteredPlots = useMemo(() => {
    return plots
      .filter(p => {
        if (statusFilter !== 'all' && p.status !== statusFilter) return false;
        if (sectorFilter !== 'all' && p.sector !== sectorFilter) return false;
        if (facingFilter !== 'all' && p.facing !== facingFilter) return false;
        if (search.trim()) {
          const q = search.toLowerCase().trim();
          return (
            p.plotNumber.toLowerCase().includes(q) ||
            p.sector.toLowerCase().includes(q) ||
            (p.notes && p.notes.toLowerCase().includes(q))
          );
        }
        return true;
      })
      .sort((a, b) => {
        let valA: any = a[sortField];
        let valB: any = b[sortField];
        if (typeof valA === 'string') valA = valA.toLowerCase();
        if (typeof valB === 'string') valB = valB.toLowerCase();
        if (valA < valB) return sortAsc ? -1 : 1;
        if (valA > valB) return sortAsc ? 1 : -1;
        return 0;
      });
  }, [plots, statusFilter, sectorFilter, facingFilter, search, sortField, sortAsc]);

  const totalPages = Math.ceil(filteredPlots.length / pageSize) || 1;
  const paginatedPlots = filteredPlots.slice((page - 1) * pageSize, page * pageSize);

  const toggleSort = (field: typeof sortField) => {
    if (sortField === field) {
      setSortAsc(!sortAsc);
    } else {
      setSortField(field);
      setSortAsc(true);
    }
  };

  const handleExportCsv = async () => {
    try {
      await api.downloadCsv('plots');
      toast.success('Plots CSV exported successfully');
    } catch (err: any) {
      toast.error(err.message || 'Failed to download CSV');
    }
  };

  const handleArchive = async (e: React.MouseEvent, plot: Plot) => {
    e.stopPropagation();
    if (!confirm(`Are you sure you want to archive Plot ${plot.plotNumber}?`)) return;
    try {
      await api.archivePlot(plot.id);
      onPlotArchived(plot.id);
      toast.success(`Plot ${plot.plotNumber} archived successfully`);
    } catch (err: any) {
      toast.error(err.message || 'Failed to archive plot');
    }
  };

  const renderStatusBadge = (status: PlotStatus) => {
    switch (status) {
      case 'available':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-800 text-[11px] font-semibold uppercase">
            <CheckCircle className="w-3 h-3 text-emerald-400" />
            Available
          </span>
        );
      case 'reserved':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-950 text-amber-300 border border-amber-800 text-[11px] font-semibold uppercase">
            <Clock className="w-3 h-3 text-amber-400" />
            Reserved
          </span>
        );
      case 'sold':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-red-950 text-red-300 border border-red-800 text-[11px] font-semibold uppercase">
            <CheckCircle className="w-3 h-3 text-red-400" />
            Sold
          </span>
        );
      case 'blocked':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700 text-[11px] font-semibold uppercase">
            <Lock className="w-3 h-3 text-slate-400" />
            Blocked
          </span>
        );
    }
  };

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 text-slate-200 bg-slate-950">
      {/* Title & Actions */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-white">All Plot Inventory</h1>
          <p className="text-xs text-slate-400">
            Structured database view of plotted land records ({filteredPlots.length} matched)
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleExportCsv}
            className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-xs font-medium border border-slate-700 transition-colors flex items-center gap-1.5"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" />
            <span>Export CSV</span>
          </button>

          {role === 'admin' && (
            <button
              onClick={onOpenAddPlotModal}
              className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-semibold shadow-md shadow-emerald-950/40 transition-colors flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>Add Plot</span>
            </button>
          )}
        </div>
      </div>

      {/* Filter Bar */}
      <div className="p-3 bg-slate-900 border border-slate-800 rounded-xl grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={e => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search plot number, notes..."
            className="w-full pl-9 pr-3 py-1.5 bg-slate-800 border border-slate-700 rounded-lg text-white placeholder-slate-400"
          />
        </div>

        <div>
          <select
            value={statusFilter}
            onChange={e => {
              setStatusFilter(e.target.value as any);
              setPage(1);
            }}
            className="w-full bg-slate-800 border border-slate-700 rounded-lg p-1.5 text-slate-200"
          >
            <option value="all">All Statuses</option>
            <option value="available">Available</option>
            <option value="reserved">Reserved</option>
            <option value="sold">Sold</option>
            <option value="blocked">Blocked</option>
          </select>
        </div>

        <div>
          <select
            value={sectorFilter}
            onChange={e => {
              setSectorFilter(e.target.value);
              setPage(1);
            }}
            className="w-full bg-slate-800 border border-slate-700 rounded-lg p-1.5 text-slate-200"
          >
            <option value="all">All Colonies</option>
            {uniqueColonies.map(colony => (
              <option key={colony} value={colony}>{colony}</option>
            ))}
          </select>
        </div>

        <div>
          <select
            value={facingFilter}
            onChange={e => {
              setFacingFilter(e.target.value as any);
              setPage(1);
            }}
            className="w-full bg-slate-800 border border-slate-700 rounded-lg p-1.5 text-slate-200"
          >
            <option value="all">All Orientations</option>
            <option value="North">North Facing</option>
            <option value="South">South Facing</option>
            <option value="East">East Facing</option>
            <option value="Corner">Corner Plots</option>
            <option value="Commercial Front">Commercial Front</option>
          </select>
        </div>
      </div>

      {/* Map Studio Selected Plot Quick Alert */}
      {highlightPlotNumber && search === highlightPlotNumber && (
        <div className="flex items-center justify-between p-2.5 bg-emerald-950/70 border border-emerald-700 rounded-xl text-xs text-emerald-300">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>Showing plot selected in Map Studio: <strong className="text-white font-mono">{highlightPlotNumber}</strong></span>
          </div>
          <button
            type="button"
            onClick={() => {
              setSearch('');
              onClearHighlight?.();
            }}
            className="px-2.5 py-1 bg-emerald-900/80 hover:bg-emerald-800 rounded-lg text-emerald-200 text-[11px] font-medium transition-colors cursor-pointer"
          >
            Show All Plots
          </button>
        </div>
      )}

      {/* Table Container */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-300">
            <thead className="bg-slate-850 border-b border-slate-800 text-slate-400 uppercase font-semibold text-[11px]">
              <tr>
                <th
                  onClick={() => toggleSort('plotNumber')}
                  className="py-3 px-4 cursor-pointer hover:text-white"
                >
                  <div className="flex items-center gap-1">
                    <span>Plot #</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </div>
                </th>
                <th className="py-3 px-4">Colony</th>
                <th className="py-3 px-4">Dimensions</th>
                <th
                  onClick={() => toggleSort('areaSqYd')}
                  className="py-3 px-4 cursor-pointer hover:text-white"
                >
                  <div className="flex items-center gap-1">
                    <span>Area (Yd² / Ft²)</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </div>
                </th>
                <th className="py-3 px-4">Orientation</th>
                <th
                  onClick={() => toggleSort('askingPrice')}
                  className="py-3 px-4 cursor-pointer hover:text-white"
                >
                  <div className="flex items-center gap-1">
                    <span>Asking Price</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </div>
                </th>
                <th
                  onClick={() => toggleSort('status')}
                  className="py-3 px-4 cursor-pointer hover:text-white"
                >
                  <div className="flex items-center gap-1">
                    <span>Status</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </div>
                </th>
                {role === 'admin' && <th className="py-3 px-4 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {paginatedPlots.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-500">
                    No plots match the selected filters.
                  </td>
                </tr>
              ) : (
                paginatedPlots.map(plot => {
                  const isStudioSelected = highlightPlotNumber && plot.plotNumber.toLowerCase() === highlightPlotNumber.toLowerCase();
                  return (
                    <tr
                      key={plot.id}
                      onClick={() => onSelectPlot(plot)}
                      className={`cursor-pointer transition-colors ${
                        isStudioSelected
                          ? 'bg-emerald-950/40 hover:bg-emerald-950/60 ring-1 ring-emerald-500/40'
                          : 'hover:bg-slate-800/60'
                      }`}
                    >
                      <td className="py-3 px-4 font-bold text-white font-mono">
                        <div className="flex items-center gap-2">
                          <span>{plot.plotNumber}</span>
                          {isStudioSelected && (
                            <span className="px-1.5 py-0.5 rounded text-[9px] font-semibold bg-emerald-900/80 text-emerald-300 border border-emerald-700/60 uppercase">
                              Map Studio
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-medium text-slate-300">
                        {plot.sector}
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-300">
                        {plot.dimensions.lengthFt}' × {plot.dimensions.widthFt}'
                      </td>
                      <td className="py-3 px-4">
                        <span className="font-mono text-emerald-400 font-semibold">{plot.areaSqYd} Yd²</span>
                        <span className="text-slate-500 block text-[10px]">({plot.areaSqFt} Ft²)</span>
                      </td>
                      <td className="py-3 px-4">
                        <span className="flex items-center gap-1 text-slate-300">
                          <Compass className="w-3 h-3 text-slate-400" />
                          {plot.facing}
                        </span>
                      </td>
                    <td className="py-3 px-4 font-mono font-bold text-emerald-400">
                      {formatINR(plot.askingPrice)}
                    </td>
                    <td className="py-3 px-4">
                      {renderStatusBadge(plot.status)}
                    </td>
                    {role === 'admin' && (
                      <td className="py-3 px-4 text-right">
                        {plot.status !== 'reserved' && plot.status !== 'sold' && (
                          <button
                            onClick={e => handleArchive(e, plot)}
                            className="p-1 text-slate-500 hover:text-red-400 transition-colors"
                            title="Archive Plot"
                          >
                            <Archive className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                );
              })
            )}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar */}
        <div className="p-3 bg-slate-850 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
          <div>
            Showing {(page - 1) * pageSize + 1} to{' '}
            {Math.min(page * pageSize, filteredPlots.length)} of {filteredPlots.length} plots
          </div>

          <div className="flex items-center gap-1">
            <button
              disabled={page <= 1}
              onClick={() => setPage(p => Math.max(1, p - 1))}
              className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 rounded"
            >
              Previous
            </button>
            <span className="px-2 text-slate-300 font-mono">
              {page} / {totalPages}
            </span>
            <button
              disabled={page >= totalPages}
              onClick={() => setPage(p => Math.min(totalPages, p + 1))}
              className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 rounded"
            >
              Next
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
