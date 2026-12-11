import React, { useState } from 'react';
import { PdfPagePreview } from '../../utils/pdfRenderer';
import { FileText, CheckCircle2, X, Loader2, ArrowRight } from 'lucide-react';

interface PdfPageSelectorModalProps {
  isOpen: boolean;
  fileName: string;
  pages: PdfPagePreview[];
  totalPages: number;
  loading: boolean;
  onSelectPage: (pageNumber: number) => void;
  onClose: () => void;
}

export const PdfPageSelectorModal: React.FC<PdfPageSelectorModalProps> = ({
  isOpen,
  fileName,
  pages,
  totalPages,
  loading,
  onSelectPage,
  onClose
}) => {
  const [selectedPageNum, setSelectedPageNum] = useState<number>(1);
  const [isProcessing, setIsProcessing] = useState(false);

  if (!isOpen) return null;

  const handleConfirm = () => {
    setIsProcessing(true);
    onSelectPage(selectedPageNum);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdf-selector-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-150"
    >
      <div className="relative w-full max-w-4xl bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h2 id="pdf-selector-title" className="text-base font-bold text-white tracking-tight">
                Select Blueprint Page
              </h2>
              <p className="text-xs text-slate-400">
                Found {totalPages} {totalPages === 1 ? 'page' : 'pages'} in <span className="text-slate-300 font-medium">{fileName}</span>. Select the colony layout page to load into Map Studio.
              </p>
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

        {/* Content */}
        <div className="p-6 overflow-y-auto flex-1">
          {loading ? (
            <div className="py-20 flex flex-col items-center justify-center gap-3 text-slate-400">
              <Loader2 className="w-8 h-8 text-emerald-400 animate-spin" />
              <p className="text-sm font-medium">Rasterizing PDF blueprint pages...</p>
              <p className="text-xs text-slate-500">Generating crisp layout previews</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              {pages.map((p) => {
                const isSelected = p.pageNumber === selectedPageNum;
                return (
                  <button
                    key={p.pageNumber}
                    type="button"
                    onClick={() => setSelectedPageNum(p.pageNumber)}
                    className={`group relative text-left rounded-xl border p-3 transition-all duration-200 flex flex-col gap-2.5 focus:outline-none ${
                      isSelected
                        ? 'border-emerald-500 bg-emerald-950/20 ring-2 ring-emerald-500/30'
                        : 'border-slate-800 bg-slate-950/60 hover:border-slate-700 hover:bg-slate-800/40'
                    }`}
                  >
                    <div className="relative w-full aspect-[4/3] bg-white rounded-lg overflow-hidden border border-slate-700/60 shadow-inner flex items-center justify-center">
                      <img
                        src={p.dataUrl}
                        alt={`Page ${p.pageNumber}`}
                        className="w-full h-full object-contain"
                      />
                      {isSelected && (
                        <div className="absolute top-2 right-2 w-7 h-7 rounded-full bg-emerald-500 text-slate-950 flex items-center justify-center shadow-lg">
                          <CheckCircle2 className="w-4 h-4" />
                        </div>
                      )}
                    </div>
                    <div className="flex items-center justify-between text-xs font-medium">
                      <span className={isSelected ? 'text-emerald-400 font-semibold' : 'text-slate-300'}>
                        Page {p.pageNumber}
                      </span>
                      <span className="text-[11px] text-slate-500 font-mono">
                        {p.width} × {p.height} px
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-800/80 bg-slate-950/40 flex items-center justify-between shrink-0">
          <div className="text-xs text-slate-400">
            Selected: <span className="text-white font-medium">Page {selectedPageNum}</span> of {totalPages}
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={isProcessing}
              className="px-4 py-2 text-xs font-semibold text-slate-300 hover:text-white hover:bg-slate-800 rounded-xl transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirm}
              disabled={loading || isProcessing}
              className="px-5 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-xl shadow-lg shadow-emerald-950/40 transition-all flex items-center gap-1.5 disabled:opacity-50"
            >
              {isProcessing ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Loading Blueprint...</span>
                </>
              ) : (
                <>
                  <span>Load Selected Page</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
