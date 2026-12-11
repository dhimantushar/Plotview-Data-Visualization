import React, { useState } from 'react';
import { X, Calculator, ArrowRightLeft, IndianRupee } from 'lucide-react';
import { formatINR, formatIndianDenomination } from '../../utils/currency';

interface AreaCalculatorModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AreaCalculatorModal: React.FC<AreaCalculatorModalProps> = ({ isOpen, onClose }) => {
  const [lengthFt, setLengthFt] = useState('60');
  const [widthFt, setWidthFt] = useState('35');
  const [ratePerSqYd, setRatePerSqYd] = useState('25000');

  if (!isOpen) return null;

  const l = Math.max(0, Number(lengthFt) || 0);
  const w = Math.max(0, Number(widthFt) || 0);
  const sqFt = l * w;
  const sqYd = Math.round((sqFt / 9) * 100) / 100;
  const sqM = Math.round((sqFt / 10.76391) * 100) / 100;
  const marla = Math.round((sqFt / 225) * 100) / 100; // Common North Indian measurement (1 Marla ~ 25 sq yd / 225 sq ft)

  const rate = Math.max(0, Number(ratePerSqYd) || 0);
  const totalValue = Math.round(sqYd * rate);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="bg-slate-900 border border-slate-800 rounded-xl max-w-lg w-full p-6 space-y-5 shadow-2xl text-xs text-slate-200">
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <div className="flex items-center gap-2 font-bold text-white text-sm">
            <Calculator className="w-5 h-5 text-emerald-400" />
            <span>Plot Dimensions &amp; Area Conversion Calculator</span>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Input Dimensions */}
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-300 font-medium mb-1">Length (Feet)</label>
              <input
                type="number"
                min="0"
                value={lengthFt}
                onChange={e => setLengthFt(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2 text-white font-mono text-sm"
              />
            </div>

            <div>
              <label className="block text-slate-300 font-medium mb-1">Width (Feet)</label>
              <input
                type="number"
                min="0"
                value={widthFt}
                onChange={e => setWidthFt(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2 text-white font-mono text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-slate-300 font-medium mb-1">Rate per Square Yard (Gaj) (₹)</label>
            <input
              type="number"
              min="0"
              value={ratePerSqYd}
              onChange={e => setRatePerSqYd(e.target.value)}
              className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2 text-white font-mono text-sm"
            />
          </div>
        </div>

        {/* Real-time Conversions Grid */}
        <div className="p-4 bg-slate-850 rounded-xl border border-slate-800 space-y-3">
          <span className="font-semibold text-slate-300 block text-[11px] uppercase tracking-wider">
            Standard Unit Calculations:
          </span>

          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="p-2.5 bg-slate-800 rounded-lg">
              <span className="text-[10px] text-slate-400 block font-medium">Square Yards (Gaj)</span>
              <span className="font-bold text-emerald-400 font-mono text-base block mt-0.5">
                {sqYd.toLocaleString('en-IN')}
              </span>
              <span className="text-[9px] text-slate-500">1 Gaj = 9 Sq Ft</span>
            </div>

            <div className="p-2.5 bg-slate-800 rounded-lg">
              <span className="text-[10px] text-slate-400 block font-medium">Square Feet</span>
              <span className="font-bold text-white font-mono text-base block mt-0.5">
                {sqFt.toLocaleString('en-IN')}
              </span>
              <span className="text-[9px] text-slate-500">Length × Width</span>
            </div>

            <div className="p-2.5 bg-slate-800 rounded-lg">
              <span className="text-[10px] text-slate-400 block font-medium">Square Metres</span>
              <span className="font-bold text-blue-400 font-mono text-base block mt-0.5">
                {sqM.toLocaleString('en-IN')}
              </span>
              <span className="text-[9px] text-slate-500">1 M² ≈ 10.764 Sq Ft</span>
            </div>
          </div>

          <div className="pt-2 border-t border-slate-800 flex justify-between items-baseline">
            <div>
              <span className="text-slate-400 font-medium block">Estimated Valuation:</span>
              <span className="text-[10px] text-emerald-500 font-medium">{formatIndianDenomination(totalValue)}</span>
            </div>
            <span className="font-mono text-xl font-bold text-emerald-400">
              {formatINR(totalValue)}
            </span>
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-slate-800 hover:bg-slate-750 text-slate-200 rounded-lg font-medium"
          >
            Close Calculator
          </button>
        </div>
      </div>
    </div>
  );
};
