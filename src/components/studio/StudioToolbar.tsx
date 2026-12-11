import React, { useState, useRef, useEffect } from 'react';
import {
  MousePointer,
  Square,
  Pentagon,
  Hand,
  Ruler,
  Undo2,
  Redo2,
  ZoomIn,
  ZoomOut,
  Maximize2,
  RotateCcw,
  Save,
  Layers,
  UploadCloud,
  CheckCircle2,
  Loader2,
  AlertCircle,
  Eye,
  Sliders,
  RefreshCw,
  Compass,
  ChevronDown,
  Check,
  Plus
} from 'lucide-react';

export type StudioTool = 'select' | 'rect' | 'polygon' | 'pan' | 'measure';

interface StudioToolbarProps {
  currentTool: StudioTool;
  onSelectTool: (tool: StudioTool) => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  zoom: number;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onFitToCanvas: () => void;
  onResetZoom: () => void;
  bgOpacity: number;
  onChangeBgOpacity: (opacity: number) => void;
  snapGrid: number;
  onChangeSnapGrid: (grid: number) => void;
  saveStatus: 'saved' | 'saving' | 'unsaved';
  onManualSave: () => void;
  onSyncInventory: () => void;
  onOpenUploadModal: () => void;
  onOpenLayoutsModal: () => void;
  activeLayoutName: string;
  activeColonyName?: string;
  onOpenNewColonyMapModal?: () => void;
  totalPlots: number;
}

export const StudioToolbar: React.FC<StudioToolbarProps> = ({
  currentTool,
  onSelectTool,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  zoom,
  onZoomIn,
  onZoomOut,
  onFitToCanvas,
  onResetZoom,
  bgOpacity,
  onChangeBgOpacity,
  snapGrid,
  onChangeSnapGrid,
  saveStatus,
  onManualSave,
  onSyncInventory,
  onOpenUploadModal,
  onOpenLayoutsModal,
  activeLayoutName,
  activeColonyName,
  onOpenNewColonyMapModal,
  totalPlots
}) => {
  const [isSnapOpen, setIsSnapOpen] = useState(false);
  const snapDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (snapDropdownRef.current && !snapDropdownRef.current.contains(e.target as Node)) {
        setIsSnapOpen(false);
      }
    };
    if (isSnapOpen) {
      document.addEventListener('mousedown', handleOutsideClick);
    }
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
    };
  }, [isSnapOpen]);

  const snapOptions = [
    { value: 0, label: 'Off' },
    { value: 5, label: '5px' },
    { value: 10, label: '10px' },
    { value: 20, label: '20px' }
  ];

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      className="border-b border-slate-800 bg-slate-900/90 backdrop-blur-md px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-slate-200 shrink-0"
    >
      {/* Left: Layout switcher & Drawing tools */}
      <div className="flex items-center gap-2.5 flex-wrap">
        {/* Layout & Colony selector button */}
        <button
          type="button"
          onClick={onOpenLayoutsModal}
          className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700/80 border border-slate-700 text-xs font-semibold text-white transition-colors"
          title="Switch colony blueprint map layout"
        >
          <Layers className="w-4 h-4 text-emerald-400" />
          <div className="flex items-center gap-1.5 max-w-[220px] truncate">
            <span className="truncate">{activeLayoutName || 'Select Layout'}</span>
            <span className="px-1.5 py-0.5 rounded text-[10px] bg-emerald-950 text-emerald-300 border border-emerald-800/80 font-medium truncate">
              {activeColonyName || 'Colony'}
            </span>
          </div>
          <span className="text-[10px] text-slate-400 font-mono">({totalPlots})</span>
          <ChevronDown className="w-3 h-3 text-slate-400" />
        </button>

        {/* Quick + Add Colony Map button */}
        <button
          type="button"
          onClick={onOpenNewColonyMapModal || onOpenUploadModal}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-700/80 hover:bg-emerald-600 border border-emerald-600/80 text-xs font-semibold text-white transition-colors shadow-sm cursor-pointer"
          title="Add a new map for this or another colony"
        >
          <Plus className="w-3.5 h-3.5 text-emerald-200" />
          <span className="hidden sm:inline">Add Colony Map</span>
        </button>

        <div className="h-5 w-px bg-slate-800 hidden md:block" />

        {/* Drawing Tools Palette */}
        <div className="flex items-center gap-1 p-1 bg-slate-950/80 border border-slate-800 rounded-xl">
          <button
            type="button"
            title="Select & Move Tool (V)"
            onClick={() => onSelectTool('select')}
            className={`p-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors ${
              currentTool === 'select'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
          >
            <MousePointer className="w-4 h-4" />
            <span className="hidden md:inline">Select</span>
          </button>

          <button
            type="button"
            title="Draw Rectangular Plot (R)"
            onClick={() => onSelectTool('rect')}
            className={`p-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors ${
              currentTool === 'rect'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
          >
            <Square className="w-4 h-4" />
            <span className="hidden md:inline">Rectangle</span>
          </button>

          <button
            type="button"
            title="Draw Polygon Plot (P) - Click vertices, double-click to close"
            onClick={() => onSelectTool('polygon')}
            className={`p-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors ${
              currentTool === 'polygon'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
          >
            <Pentagon className="w-4 h-4" />
            <span className="hidden md:inline">Polygon</span>
          </button>

          <button
            type="button"
            title="Pan Hand Tool (H / Spacebar)"
            onClick={() => onSelectTool('pan')}
            className={`p-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors ${
              currentTool === 'pan'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
          >
            <Hand className="w-4 h-4" />
            <span className="hidden md:inline">Pan</span>
          </button>

          <button
            type="button"
            title="Calibrate Scale (Click & drag reference measurement)"
            onClick={() => onSelectTool('measure')}
            className={`p-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors ${
              currentTool === 'measure'
                ? 'bg-amber-600 text-white shadow-sm'
                : 'text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
          >
            <Ruler className="w-4 h-4" />
            <span className="hidden md:inline">Scale</span>
          </button>
        </div>

        {/* Undo / Redo */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={!canUndo}
            onClick={onUndo}
            title="Undo (Ctrl+Z)"
            className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg disabled:opacity-30 disabled:hover:bg-transparent"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            disabled={!canRedo}
            onClick={onRedo}
            title="Redo (Ctrl+Y)"
            className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg disabled:opacity-30 disabled:hover:bg-transparent"
          >
            <Redo2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Center/Right: View controls, Map upload & Actions */}
      <div className="flex items-center gap-3">
        {/* Background Opacity Slider */}
        <div className="hidden lg:flex items-center gap-2 text-xs text-slate-400 bg-slate-950/60 px-2.5 py-1 rounded-xl border border-slate-800">
          <Eye className="w-3.5 h-3.5 text-slate-400" />
          <span className="text-[11px]">Map Opacity</span>
          <input
            type="range"
            min={20}
            max={100}
            step={5}
            value={Math.round(bgOpacity * 100)}
            onChange={(e) => onChangeBgOpacity(Number(e.target.value) / 100)}
            className="w-16 accent-emerald-500 h-1.5 cursor-pointer bg-slate-800 rounded-lg"
          />
          <span className="font-mono text-[10px] w-6">{Math.round(bgOpacity * 100)}%</span>
        </div>

        {/* Snap to grid custom accessible dropdown */}
        <div
          ref={snapDropdownRef}
          className="relative hidden sm:flex items-center text-xs text-slate-400"
          onClick={(e) => e.stopPropagation()}
          onMouseDown={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            id="snap-grid-button"
            aria-haspopup="listbox"
            aria-expanded={isSnapOpen}
            aria-label="Snap to grid"
            onClick={() => setIsSnapOpen(!isSnapOpen)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                setIsSnapOpen(false);
              } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                e.preventDefault();
                setIsSnapOpen(true);
              }
            }}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-slate-950/80 hover:bg-slate-800/80 border border-slate-800 hover:border-slate-700 text-xs text-slate-200 transition-colors focus:outline-none focus:ring-1 focus:ring-emerald-500 cursor-pointer"
          >
            <span className="text-[11px] text-slate-400">Snap:</span>
            <span className="font-mono font-medium text-white">
              {snapGrid === 0 ? 'Off' : `${snapGrid}px`}
            </span>
            <ChevronDown className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-150 ${isSnapOpen ? 'rotate-180' : ''}`} />
          </button>

          {isSnapOpen && (
            <div
              role="listbox"
              aria-labelledby="snap-grid-button"
              className="absolute left-0 top-full mt-1.5 w-28 bg-slate-900 border border-slate-700/90 rounded-xl shadow-2xl py-1 z-50 animate-in fade-in zoom-in-95 duration-100 backdrop-blur-md"
            >
              {snapOptions.map((opt) => {
                const isSelected = snapGrid === opt.value;
                return (
                  <button
                    key={opt.value}
                    role="option"
                    type="button"
                    aria-selected={isSelected}
                    onClick={() => {
                      onChangeSnapGrid(opt.value);
                      setIsSnapOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-3 py-1.5 text-xs text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-emerald-950/60 text-emerald-300 font-semibold'
                        : 'text-slate-200 hover:bg-slate-800 hover:text-white'
                    }`}
                  >
                    <span className="font-mono">{opt.label}</span>
                    {isSelected && <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Zoom controls */}
        <div className="flex items-center gap-1 bg-slate-950/80 border border-slate-800 rounded-xl p-1">
          <button
            type="button"
            onClick={onZoomOut}
            title="Zoom Out"
            className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <span className="text-xs font-mono font-medium px-1 text-slate-300 min-w-[42px] text-center">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={onZoomIn}
            title="Zoom In"
            className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onFitToCanvas}
            title="Fit to Screen"
            className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg ml-0.5"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Upload Map Button */}
        <button
          type="button"
          onClick={onOpenUploadModal}
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700/80 border border-slate-700 rounded-xl transition-colors"
        >
          <UploadCloud className="w-4 h-4 text-cyan-400" />
          <span className="hidden sm:inline">Upload Blueprint</span>
        </button>

        {/* Sync with Inventory */}
        <button
          type="button"
          onClick={onSyncInventory}
          title="Synchronize layout plots with PlotView inventory"
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-emerald-300 hover:text-white bg-emerald-950/60 hover:bg-emerald-900/60 border border-emerald-800/80 rounded-xl transition-colors"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Sync Inventory</span>
        </button>

        {/* Save & Autosave status */}
        <div className="flex items-center gap-2">
          {saveStatus === 'saving' ? (
            <div className="flex items-center gap-1 text-[11px] text-slate-400">
              <Loader2 className="w-3.5 h-3.5 text-emerald-400 animate-spin" />
              <span className="hidden md:inline">Saving...</span>
            </div>
          ) : saveStatus === 'unsaved' ? (
            <div className="flex items-center gap-1 text-[11px] text-amber-400">
              <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
              <span className="hidden md:inline">Unsaved</span>
            </div>
          ) : (
            <div className="flex items-center gap-1 text-[11px] text-emerald-400">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Saved</span>
            </div>
          )}

          <button
            type="button"
            onClick={onManualSave}
            className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-xl shadow-lg shadow-emerald-950/40 transition-colors"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Save</span>
          </button>
        </div>
      </div>
    </div>
  );
};
