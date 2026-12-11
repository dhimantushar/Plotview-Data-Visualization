import React, { useState } from 'react';
import { Plot, FacingDirection, MeasurementUnit } from '../../types';
import { api } from '../../services/api';
import { formatINR } from '../../utils/currency';
import { X, Calculator, Plus, Save } from 'lucide-react';

interface PlotFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onPlotCreated: (plot: Plot) => void;
  projectId: string;
}

export const PlotFormModal: React.FC<PlotFormModalProps> = ({
  isOpen,
  onClose,
  onPlotCreated,
  projectId
}) => {
  const [plotNumber, setPlotNumber] = useState('');
  const [sector, setSector] = useState('Green Valley');
  const [lengthFt, setLengthFt] = useState('50');
  const [widthFt, setWidthFt] = useState('30');
  const [ratePerUnit, setRatePerUnit] = useState('25000');
  const [askingPriceOverride, setAskingPriceOverride] = useState('');
  const [useCustomPrice, setUseCustomPrice] = useState(false);
  const [facing, setFacing] = useState<FacingDirection>('North');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  // Real-time calculations
  const l = Math.max(1, Number(lengthFt) || 0);
  const w = Math.max(1, Number(widthFt) || 0);
  const sqFt = l * w;
  const sqYd = Math.round((sqFt / 9) * 10) / 10;
  const sqM = Math.round((sqFt / 10.7639) * 10) / 10;
  const rate = Math.max(0, Number(ratePerUnit) || 0);
  const calculatedPrice = Math.round(sqYd * rate);
  const finalPrice = useCustomPrice && askingPriceOverride ? Number(askingPriceOverride) : calculatedPrice;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!plotNumber.trim()) {
      setError('Plot number is required (e.g. A-09, E-01)');
      return;
    }
    if (!sector.trim()) {
      setError('Colony name is required (e.g. Green Valley, Phase 1)');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const created = await api.createPlot({
        plotNumber: plotNumber.trim(),
        projectId,
        sector: sector.trim(),
        dimensions: { lengthFt: l, widthFt: w },
        ratePerUnit: rate,
        askingPrice: finalPrice,
        displayUnit: 'sq_yd',
        facing,
        notes: notes.trim(),
        geometry: {
          type: 'polygon',
          points: '100,100 190,100 190,200 100,200'
        }
      });
      onPlotCreated(created);
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to create plot');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="bg-slate-900 border border-slate-800 rounded-xl max-w-lg w-full p-5 space-y-4 shadow-2xl my-8">
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <div>
            <h2 className="text-base font-bold text-white">Add New Plot Record</h2>
            <p className="text-xs text-slate-400">Configure dimensions, colony, and auto-calculated asking price</p>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="p-3 bg-red-950/80 border border-red-800 rounded-lg text-xs text-red-200">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-300 font-medium mb-1">Plot Number *</label>
              <input
                type="text"
                required
                value={plotNumber}
                onChange={e => setPlotNumber(e.target.value)}
                placeholder="e.g. A-09"
                className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2 text-white font-mono"
              />
            </div>
            <div>
              <label className="block text-slate-300 font-medium mb-1">Colony *</label>
              <input
                type="text"
                required
                value={sector}
                onChange={e => setSector(e.target.value)}
                placeholder="e.g. Green Valley, Phase 1"
                className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2 text-white placeholder-slate-500 font-medium"
              />
            </div>
          </div>

          {/* Dimensions */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-300 font-medium mb-1">Length (Feet) *</label>
              <input
                type="number"
                min="1"
                required
                value={lengthFt}
                onChange={e => setLengthFt(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2 text-white font-mono"
              />
            </div>
            <div>
              <label className="block text-slate-300 font-medium mb-1">Width (Feet) *</label>
              <input
                type="number"
                min="1"
                required
                value={widthFt}
                onChange={e => setWidthFt(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2 text-white font-mono"
              />
            </div>
          </div>

          {/* Real-time Computed Area Card */}
          <div className="p-3 bg-slate-850 rounded-lg border border-slate-800 space-y-1.5">
            <span className="text-[11px] text-slate-400 font-medium flex items-center gap-1">
              <Calculator className="w-3.5 h-3.5 text-emerald-400" />
              Calculated Area Conversion:
            </span>
            <div className="grid grid-cols-3 gap-2 text-center pt-1">
              <div className="p-1.5 bg-slate-800 rounded">
                <span className="text-[10px] text-slate-400 block">Sq. Yards (Gaj)</span>
                <span className="font-bold text-emerald-400 font-mono text-sm">{sqYd}</span>
              </div>
              <div className="p-1.5 bg-slate-800 rounded">
                <span className="text-[10px] text-slate-400 block">Sq. Feet</span>
                <span className="font-semibold text-slate-200 font-mono text-sm">{sqFt.toLocaleString()}</span>
              </div>
              <div className="p-1.5 bg-slate-800 rounded">
                <span className="text-[10px] text-slate-400 block">Sq. Metres</span>
                <span className="font-semibold text-slate-200 font-mono text-sm">{sqM}</span>
              </div>
            </div>
          </div>

          {/* Rate per Unit */}
          <div>
            <label className="block text-slate-300 font-medium mb-1">Rate per Sq. Yd (₹) *</label>
            <input
              type="number"
              min="1"
              required
              value={ratePerUnit}
              onChange={e => setRatePerUnit(e.target.value)}
              className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2 text-white font-mono"
            />
          </div>

          {/* Prominent Auto-Calculated Asking Price Card */}
          <div className="p-3.5 bg-emerald-950/40 border border-emerald-800/80 rounded-xl space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-300">
                <Calculator className="w-4 h-4 text-emerald-400" />
                <span>Auto-Calculated Asking Price</span>
              </div>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-900/80 text-emerald-300 border border-emerald-700/60 uppercase tracking-wider">
                Live Auto-Calculated
              </span>
            </div>

            <div className="flex items-baseline justify-between pt-0.5">
              <div className="text-2xl font-extrabold text-white font-mono tracking-tight">
                {formatINR(calculatedPrice)}
              </div>
              <div className="text-[11px] text-slate-400 text-right font-mono">
                {sqYd} Sq. Yd × ₹{rate.toLocaleString('en-IN')}/Yd
              </div>
            </div>

            <div className="pt-2 border-t border-emerald-900/60 flex items-center justify-between text-[11px]">
              <label className="flex items-center gap-2 cursor-pointer text-slate-300 hover:text-white select-none">
                <input
                  type="checkbox"
                  checked={useCustomPrice}
                  onChange={e => {
                    setUseCustomPrice(e.target.checked);
                    if (!e.target.checked) setAskingPriceOverride('');
                  }}
                  className="rounded bg-slate-800 border-slate-700 text-emerald-500 focus:ring-0 w-3.5 h-3.5"
                />
                <span>Set custom price override</span>
              </label>
              {useCustomPrice && (
                <span className="text-[10px] text-amber-400 font-medium">Custom override active</span>
              )}
            </div>

            {useCustomPrice && (
              <div className="pt-1">
                <input
                  type="number"
                  min="1"
                  value={askingPriceOverride}
                  onChange={e => setAskingPriceOverride(e.target.value)}
                  placeholder={`Custom asking price (Auto: ${calculatedPrice})`}
                  className="w-full bg-slate-900 border border-emerald-600 rounded-lg p-2 text-white font-mono text-xs focus:outline-none focus:border-emerald-400"
                />
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-300 font-medium mb-1">Facing / Orientation</label>
              <select
                value={facing}
                onChange={e => setFacing(e.target.value as any)}
                className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2 text-white"
              >
                <option value="North">North Facing</option>
                <option value="South">South Facing</option>
                <option value="East">East Facing</option>
                <option value="West">West Facing</option>
                <option value="Corner">Corner Plot</option>
                <option value="Commercial Front">Commercial Front</option>
              </select>
            </div>
            <div>
              <label className="block text-slate-300 font-medium mb-1">Notes / Highlights</label>
              <input
                type="text"
                value={notes}
                onChange={e => setNotes(e.target.value)}
                placeholder="e.g. Park facing, wide road..."
                className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2 text-white"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-slate-800 hover:bg-slate-750 text-slate-300 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded-lg flex items-center gap-1.5"
            >
              <Save className="w-4 h-4" />
              <span>{loading ? 'Creating...' : 'Create Plot'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
