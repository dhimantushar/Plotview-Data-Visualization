import React from 'react';
import { X, ShieldAlert, CheckCircle2 } from 'lucide-react';

interface LegalDisclaimerModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const LegalDisclaimerModal: React.FC<LegalDisclaimerModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="bg-slate-900 border border-slate-800 rounded-xl max-w-xl w-full p-6 space-y-4 shadow-2xl text-xs text-slate-300">
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <div className="flex items-center gap-2 text-amber-400 font-bold text-sm">
            <ShieldAlert className="w-5 h-5 text-amber-400" />
            <span>Important Statutory Real Estate Notice</span>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-3 leading-relaxed">
          <p>
            <strong className="text-white">PlotView</strong> is a proprietary digital layout visualization, inventory tracking, and reservation management system designed exclusively for property dealers, layout developers, and real estate agencies.
          </p>

          <div className="p-3 bg-slate-850 rounded-lg border border-slate-800 space-y-2">
            <h4 className="font-semibold text-slate-200">Legal Boundaries &amp; Land Title Limitation:</h4>
            <ul className="list-disc list-inside space-y-1 text-slate-400 text-[11px]">
              <li>The vector site maps, plot boundaries, and dimension annotations provided within this application are graphic visualizations intended for commercial inventory allocation and sales planning.</li>
              <li>PlotView <strong>does not claim</strong> to verify statutory land titles, revenue ownership records, or cadastral boundaries unless authorized by government registry integrations.</li>
              <li>All plot reservations and token entries recorded herein are administrative bookings and are strictly subject to executed agreements and government revenue registrar clearance.</li>
            </ul>
          </div>

          <p className="text-[11px] text-slate-400">
            Buyers and agents should independently verify title deeds, encumbrance certificates, and local town planning layout approvals with competent revenue and municipal authorities prior to deed execution.
          </p>
        </div>

        <div className="flex justify-end pt-3 border-t border-slate-800">
          <button
            onClick={onClose}
            className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded-lg shadow-md transition-colors flex items-center gap-1.5"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>I Understand &amp; Acknowledge</span>
          </button>
        </div>
      </div>
    </div>
  );
};
