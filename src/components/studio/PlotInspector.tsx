import React from 'react';
import { LayoutPlotMapping, PlotStatus, FacingDirection, Plot } from '../../types';
import { formatINR } from '../../utils/currency';
import { api } from '../../services/api';
import {
  Tag,
  Building,
  Ruler,
  IndianRupee,
  Compass,
  CheckCircle2,
  Clock,
  Ban,
  Trash2,
  ExternalLink,
  Link2,
  Sparkles,
  Info
} from 'lucide-react';

interface PlotInspectorProps {
  plot: LayoutPlotMapping | null;
  existingPlots: Plot[];
  onUpdatePlot: (updatedPlot: LayoutPlotMapping) => void;
  onDeletePlot: () => void;
  onClose: () => void;
  onNavigateToAllPlots?: (plotNumber: string) => void;
  readOnly?: boolean;
}

export const PlotInspector: React.FC<PlotInspectorProps> = ({
  plot,
  existingPlots,
  onUpdatePlot,
  onDeletePlot,
  onClose,
  onNavigateToAllPlots,
  readOnly = false
}) => {
  if (!plot) return null;

  const handleChange = (field: keyof LayoutPlotMapping, value: any) => {
    if (readOnly) return;
    onUpdatePlot({
      ...plot,
      [field]: value
    });
  };

  const handleStatusChange = async (st: PlotStatus) => {
    if (readOnly) return;
    handleChange('status', st);
    if (plot.plotId) {
      try {
        await api.updatePlot(plot.plotId, { status: st });
      } catch (err) {
        console.error('Failed to sync plot status to backend:', err);
      }
    }
  };

  const handleDimensionsChange = (dimField: 'lengthFt' | 'widthFt', numVal: number) => {
    if (readOnly) return;
    const l = dimField === 'lengthFt' ? numVal : plot.dimensions.lengthFt;
    const w = dimField === 'widthFt' ? numVal : plot.dimensions.widthFt;
    const areaSqFt = Math.max(1, Math.round(l * w));
    const areaSqYd = Math.round((areaSqFt / 9) * 10) / 10;
    const areaSqM = Math.round((areaSqFt / 10.7639) * 10) / 10;

    const rate = plot.ratePerUnit || 25000;
    const askingPrice = Math.round(areaSqYd * rate);

    onUpdatePlot({
      ...plot,
      dimensions: { lengthFt: l, widthFt: w },
      areaSqFt,
      areaSqYd,
      areaSqM,
      askingPrice
    });
  };

  const handleRateChange = (newRate: number) => {
    if (readOnly) return;
    const askingPrice = Math.round(plot.areaSqYd * newRate);
    onUpdatePlot({
      ...plot,
      ratePerUnit: newRate,
      askingPrice
    });
  };

  const handleAskingPriceChange = (newPrice: number) => {
    if (readOnly) return;
    const ratePerUnit = plot.areaSqYd > 0 ? Math.round(newPrice / plot.areaSqYd) : plot.ratePerUnit;
    onUpdatePlot({
      ...plot,
      askingPrice: newPrice,
      ratePerUnit
    });
  };

  const handleLinkToInventory = (inventoryPlotId: string) => {
    if (readOnly) return;
    const found = existingPlots.find((p) => p.id === inventoryPlotId);
    if (found) {
      onUpdatePlot({
        ...plot,
        plotId: found.id,
        plotNumber: found.plotNumber,
        sector: found.sector,
        dimensions: found.dimensions,
        areaSqFt: found.areaSqFt,
        areaSqYd: found.areaSqYd,
        areaSqM: found.areaSqM,
        askingPrice: found.askingPrice,
        ratePerUnit: found.ratePerUnit,
        status: found.status,
        facing: found.facing,
        activeBookingId: found.activeBookingId
      });
    }
  };

  return (
    <aside
      onClick={(e) => e.stopPropagation()}
      className="w-80 border-l border-slate-800 bg-slate-900/95 backdrop-blur-md flex flex-col shrink-0 overflow-y-auto text-slate-200"
    >
      {/* Header */}
      <div className="p-4 border-b border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div
            className={`w-3.5 h-3.5 rounded-full ${
              plot.status === 'available'
                ? 'bg-emerald-500 shadow-sm shadow-emerald-500/50'
                : plot.status === 'reserved'
                ? 'bg-amber-500 shadow-sm shadow-amber-500/50'
                : plot.status === 'sold'
                ? 'bg-rose-500 shadow-sm shadow-rose-500/50'
                : 'bg-slate-500'
            }`}
          />
          <h2 className="text-sm font-bold text-white tracking-tight">
            Plot Inspector: <span className="text-emerald-400">{plot.plotNumber || 'Unassigned'}</span>
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 text-xs"
        >
          ✕
        </button>
      </div>

      {/* Body */}
      <div className="p-4 space-y-4 flex-1">
        {/* Link with Inventory Plot */}
        <div className="p-2.5 rounded-xl bg-slate-950/60 border border-slate-800 space-y-1.5">
          <label className="flex items-center justify-between text-[11px] font-semibold text-slate-400">
            <span className="flex items-center gap-1.5">
              <Link2 className="w-3.5 h-3.5 text-cyan-400" />
              Inventory Link
            </span>
            {plot.plotId ? (
              <span className="text-emerald-400 text-[10px] font-mono">Linked</span>
            ) : (
              <span className="text-slate-500 text-[10px]">Unlinked (Custom)</span>
            )}
          </label>
          <select
            disabled={readOnly}
            value={plot.plotId || ''}
            onChange={(e) => handleLinkToInventory(e.target.value)}
            className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-xs text-white focus:outline-none focus:border-cyan-500"
          >
            <option value="">-- Custom Drawn Plot (Auto-sync) --</option>
            {existingPlots.map((p) => (
              <option key={p.id} value={p.id}>
                {p.plotNumber} — {p.sector} ({p.areaSqYd} sq yd, {p.status.toUpperCase()})
              </option>
            ))}
          </select>
          {onNavigateToAllPlots && plot.plotNumber && (
            <button
              type="button"
              onClick={() => onNavigateToAllPlots(plot.plotNumber)}
              className="w-full mt-1.5 py-1.5 px-2 bg-emerald-950/80 hover:bg-emerald-900 border border-emerald-700/60 rounded-lg text-emerald-300 text-[11px] font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Find in All Plots Table</span>
            </button>
          )}
        </div>

        {/* Plot Number & Colony */}
        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="block text-[11px] font-semibold text-slate-300 mb-1">Plot Number / Label *</label>
            <input
              type="text"
              disabled={readOnly}
              value={plot.plotNumber}
              onChange={(e) => handleChange('plotNumber', e.target.value)}
              placeholder="e.g. Plot 1, 101, A-01"
              className="w-full px-2.5 py-1.5 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white font-mono font-bold focus:outline-none focus:border-emerald-500"
            />
            <span className="text-[10px] text-slate-500 mt-0.5 block">Label shown on map</span>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-300 mb-1">Colony</label>
            <input
              type="text"
              disabled={readOnly}
              value={plot.sector}
              onChange={(e) => handleChange('sector', e.target.value)}
              placeholder="e.g. Green Valley, Phase 1"
              className="w-full px-2.5 py-1.5 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white focus:outline-none focus:border-emerald-500"
            />
            <span className="text-[10px] text-slate-500 mt-0.5 block">Colony name</span>
          </div>
        </div>

        {/* Status Selector */}
        <div>
          <label className="block text-[11px] font-semibold text-slate-300 mb-1">Inventory Status</label>
          <div className="grid grid-cols-2 gap-1.5">
            {(['available', 'reserved', 'sold', 'blocked'] as PlotStatus[]).map((st) => (
              <button
                key={st}
                type="button"
                disabled={readOnly}
                onClick={() => handleStatusChange(st)}
                className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all ${
                  plot.status === st
                    ? st === 'available'
                      ? 'bg-emerald-950 text-emerald-300 border-emerald-600 shadow-sm'
                      : st === 'reserved'
                      ? 'bg-amber-950 text-amber-300 border-amber-600 shadow-sm'
                      : st === 'sold'
                      ? 'bg-rose-950 text-rose-300 border-rose-600 shadow-sm'
                      : 'bg-slate-800 text-slate-300 border-slate-500'
                    : 'bg-slate-950/60 text-slate-400 border-slate-800 hover:border-slate-700'
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    st === 'available'
                      ? 'bg-emerald-400'
                      : st === 'reserved'
                      ? 'bg-amber-400'
                      : st === 'sold'
                      ? 'bg-rose-400'
                      : 'bg-slate-400'
                  }`}
                />
                <span className="text-[10px]">{st}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Dimensions & Area Calculations */}
        <div className="p-3 bg-slate-950/60 border border-slate-800 rounded-xl space-y-2.5">
          <div className="flex items-center justify-between text-xs font-semibold text-white">
            <span className="flex items-center gap-1.5">
              <Ruler className="w-3.5 h-3.5 text-emerald-400" />
              Dimensions & Area
            </span>
            <span className="text-[10px] text-slate-400 font-mono">1 Sq Yd = 9 Sq Ft</span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[10px] text-slate-400 mb-0.5">Length (Ft)</label>
              <input
                type="number"
                disabled={readOnly}
                value={plot.dimensions?.lengthFt || 50}
                onChange={(e) => handleDimensionsChange('lengthFt', Number(e.target.value))}
                className="w-full px-2 py-1 bg-slate-900 border border-slate-700 rounded text-xs text-white font-mono"
              />
            </div>
            <div>
              <label className="block text-[10px] text-slate-400 mb-0.5">Width (Ft)</label>
              <input
                type="number"
                disabled={readOnly}
                value={plot.dimensions?.widthFt || 30}
                onChange={(e) => handleDimensionsChange('widthFt', Number(e.target.value))}
                className="w-full px-2 py-1 bg-slate-900 border border-slate-700 rounded text-xs text-white font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-1 border-t border-slate-800/80">
            <div className="p-2 rounded bg-slate-900/80 border border-slate-800">
              <div className="text-[10px] text-slate-400">Area (Sq Yd / Gaj)</div>
              <div className="text-sm font-bold text-emerald-400 font-mono mt-0.5">
                {plot.areaSqYd} <span className="text-[10px] font-normal text-slate-400">sq yd</span>
              </div>
            </div>
            <div className="p-2 rounded bg-slate-900/80 border border-slate-800">
              <div className="text-[10px] text-slate-400">Area (Sq Ft)</div>
              <div className="text-sm font-bold text-slate-200 font-mono mt-0.5">
                {plot.areaSqFt} <span className="text-[10px] font-normal text-slate-400">sq ft</span>
              </div>
            </div>
          </div>
        </div>

        {/* Pricing in Indian Rupees (₹) */}
        <div className="space-y-2">
          <div>
            <label className="block text-[11px] font-semibold text-slate-300 mb-1">
              Rate per Sq Yd (₹)
            </label>
            <div className="relative">
              <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500 text-xs">₹</span>
              <input
                type="number"
                disabled={readOnly}
                value={plot.ratePerUnit || 25000}
                onChange={(e) => handleRateChange(Number(e.target.value))}
                className="w-full pl-7 pr-2.5 py-1.5 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white font-mono focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-300 mb-1">
              Total Asking Price (₹)
            </label>
            <div className="relative">
              <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500 text-xs">₹</span>
              <input
                type="number"
                disabled={readOnly}
                value={plot.askingPrice || 0}
                onChange={(e) => handleAskingPriceChange(Number(e.target.value))}
                className="w-full pl-7 pr-2.5 py-1.5 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white font-mono font-bold focus:outline-none focus:border-emerald-500"
              />
            </div>
            <div className="text-[11px] text-emerald-400 mt-1 font-medium">
              Formatted: {formatINR(plot.askingPrice)}
            </div>
          </div>
        </div>

        {/* Facing Direction */}
        <div>
          <label className="block text-[11px] font-semibold text-slate-300 mb-1">Facing Direction</label>
          <select
            disabled={readOnly}
            value={plot.facing || 'North'}
            onChange={(e) => handleChange('facing', e.target.value as FacingDirection)}
            className="w-full px-2.5 py-1.5 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white focus:outline-none focus:border-emerald-500"
          >
            <option value="North">North Facing</option>
            <option value="East">East Facing (Sun-Facing)</option>
            <option value="West">West Facing</option>
            <option value="South">South Facing</option>
            <option value="North-East">North-East (Ishan Corner)</option>
            <option value="North-West">North-West</option>
            <option value="South-East">South-East</option>
            <option value="South-West">South-West</option>
            <option value="Corner">Corner Plot (Dual Frontage)</option>
            <option value="Commercial Front">Commercial Front (Main Road)</option>
          </select>
        </div>

        {/* Notes */}
        <div>
          <label className="block text-[11px] font-semibold text-slate-300 mb-1">Plot Remarks</label>
          <textarea
            rows={2}
            disabled={readOnly}
            value={plot.notes || ''}
            onChange={(e) => handleChange('notes', e.target.value)}
            placeholder="e.g. Park facing, wide frontage, 40ft road..."
            className="w-full px-2.5 py-1.5 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
          />
        </div>
      </div>

      {/* Footer / Delete Action */}
      {!readOnly && (
        <div className="p-4 border-t border-slate-800 bg-slate-950/60 flex items-center justify-between">
          <button
            type="button"
            onClick={onDeletePlot}
            className="px-3 py-1.5 text-xs font-semibold text-rose-400 hover:text-white hover:bg-rose-950/80 rounded-lg border border-rose-900/60 transition-colors flex items-center gap-1.5"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Delete Plot</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-semibold text-slate-300 hover:text-white hover:bg-slate-800 rounded-lg transition-colors"
          >
            Done
          </button>
        </div>
      )}
    </aside>
  );
};
