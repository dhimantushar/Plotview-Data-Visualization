import React, { useState, useEffect, useRef, useCallback } from 'react';
import { MapLayout, LayoutPlotMapping, Project, Plot } from '../../types';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { StudioToolbar, StudioTool } from './StudioToolbar';
import { StudioCanvas } from './StudioCanvas';
import { PlotInspector } from './PlotInspector';
import { UploadMapModal } from './UploadMapModal';
import { LayoutsManagerModal } from './LayoutsManagerModal';
import {
  Loader2,
  AlertCircle,
  Layers,
  UploadCloud,
  CheckCircle2,
  Clock,
  Ban,
  Tag
} from 'lucide-react';

interface MapStudioViewProps {
  onNavigateToAllPlots?: (plotNumber: string) => void;
  onSelectStudioPlot?: (plotNumber: string) => void;
}

export const MapStudioView: React.FC<MapStudioViewProps> = ({
  onNavigateToAllPlots,
  onSelectStudioPlot
}) => {
  const { role } = useAuth();
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [layouts, setLayouts] = useState<MapLayout[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [existingPlots, setExistingPlots] = useState<Plot[]>([]);

  // Active layout state
  const [activeLayoutId, setActiveLayoutId] = useState<string | null>(null);
  const [plots, setPlots] = useState<LayoutPlotMapping[]>([]);
  const [selectedPlotIndex, setSelectedPlotIndex] = useState<number | null>(null);

  // Studio Tools & Viewport
  const [currentTool, setCurrentTool] = useState<StudioTool>('select');
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [bgOpacity, setBgOpacity] = useState(0.85);
  const [snapGrid, setSnapGrid] = useState<number>(0);

  // Autosave & History state
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'unsaved'>('saved');
  const historyRef = useRef<LayoutPlotMapping[][]>([]);
  const historyIndexRef = useRef<number>(-1);
  const autosaveTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Modals state
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [isLayoutsModalOpen, setIsLayoutsModalOpen] = useState(false);

  const activeLayout = layouts.find((l) => l.id === activeLayoutId) || null;

  // Initial Data Load
  const loadData = async () => {
    setLoading(true);
    try {
      const [fetchedLayouts, fetchedProjects, fetchedPlots] = await Promise.all([
        api.getLayouts(),
        api.getProjects(),
        api.getPlots()
      ]);
      setLayouts(fetchedLayouts);
      setProjects(fetchedProjects);
      setExistingPlots(fetchedPlots);

      if (fetchedLayouts.length > 0) {
        const targetLayout = activeLayoutId
          ? (fetchedLayouts.find((l) => l.id === activeLayoutId) || fetchedLayouts[0])
          : fetchedLayouts[0];
        setActiveLayoutId(targetLayout.id);

        // Authoritative reconciliation: preserve booked ('reserved'/'sold') or unavailable ('blocked') status from inventory
        const reconciledPlots = (targetLayout.plots || []).map((lp) => {
          const live = fetchedPlots.find(
            (p) => (lp.plotId && p.id === lp.plotId) || (p.plotNumber && lp.plotNumber && p.plotNumber.toLowerCase() === lp.plotNumber.toLowerCase())
          );
          if (live) {
            return {
              ...lp,
              plotId: live.id,
              status: live.status,
              askingPrice: live.askingPrice,
              sector: live.sector || lp.sector,
              activeBookingId: live.activeBookingId
            };
          }
          return lp;
        });

        setPlots(reconciledPlots);
        historyRef.current = [JSON.parse(JSON.stringify(reconciledPlots))];
        historyIndexRef.current = 0;
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to load Map Studio data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Switch Active Layout
  const handleSelectLayout = (layoutId: string) => {
    const found = layouts.find((l) => l.id === layoutId);
    if (found) {
      setActiveLayoutId(found.id);
      const reconciled = (found.plots || []).map((lp) => {
        const live = existingPlots.find(
          (p) => (lp.plotId && p.id === lp.plotId) || (p.plotNumber && lp.plotNumber && p.plotNumber.toLowerCase() === lp.plotNumber.toLowerCase())
        );
        if (live) {
          return {
            ...lp,
            plotId: live.id,
            status: live.status,
            askingPrice: live.askingPrice,
            sector: live.sector || lp.sector,
            activeBookingId: live.activeBookingId
          };
        }
        return lp;
      });
      setPlots(reconciled);
      setSelectedPlotIndex(null);
      setPan({ x: 0, y: 0 });
      setZoom(1);
      historyRef.current = [JSON.parse(JSON.stringify(reconciled))];
      historyIndexRef.current = 0;
      setSaveStatus('saved');
    }
  };

  // Push to undo history stack
  const pushHistory = (newPlots: LayoutPlotMapping[]) => {
    const trimmed = historyRef.current.slice(0, historyIndexRef.current + 1);
    trimmed.push(JSON.parse(JSON.stringify(newPlots)));
    if (trimmed.length > 30) trimmed.shift();
    historyRef.current = trimmed;
    historyIndexRef.current = trimmed.length - 1;
  };

  // Debounced Autosave Trigger with auto-sync to All Plots inventory
  const triggerAutosave = useCallback(
    (updatedPlots: LayoutPlotMapping[]) => {
      setSaveStatus('unsaved');
      if (autosaveTimerRef.current) {
        clearTimeout(autosaveTimerRef.current);
      }

      autosaveTimerRef.current = setTimeout(async () => {
        if (!activeLayoutId) return;
        setSaveStatus('saving');
        try {
          await api.updateLayout(activeLayoutId, { plots: updatedPlots });
          // Automatically synchronize newly drawn or edited plots with central inventory
          await api.syncLayout(activeLayoutId);
          setSaveStatus('saved');
        } catch (err) {
          setSaveStatus('unsaved');
        }
      }, 1000);
    },
    [activeLayoutId]
  );

  // Update Plots from canvas or inspector
  const handlePlotsChange = (newPlots: LayoutPlotMapping[]) => {
    setPlots(newPlots);
    pushHistory(newPlots);
    triggerAutosave(newPlots);
  };

  // Select plot and notify parent / sync
  const handleSelectPlot = async (idx: number | null) => {
    setSelectedPlotIndex(idx);
    if (idx !== null && plots[idx]) {
      const p = plots[idx];
      onSelectStudioPlot?.(p.plotNumber);
      if (activeLayoutId) {
        try {
          await api.syncLayout(activeLayoutId);
          const refreshed = await api.getPlots();
          setExistingPlots(refreshed);
        } catch {
          // silent sync
        }
      }
    }
  };

  // Manual Save
  const handleManualSave = async () => {
    if (!activeLayoutId) return;
    if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
    setSaveStatus('saving');
    try {
      await api.updateLayout(activeLayoutId, { plots });
      await api.syncLayout(activeLayoutId);
      const refreshedPlots = await api.getPlots();
      setExistingPlots(refreshedPlots);
      setSaveStatus('saved');
      toast.success('Layout saved and synced with All Plots');
    } catch (err: any) {
      setSaveStatus('unsaved');
      toast.error(err.message || 'Failed to save layout');
    }
  };

  // Synchronize layout plots with the real inventory in PlotView
  const handleSyncInventory = async () => {
    if (!activeLayoutId) return;
    try {
      // First ensure current layout plots are saved
      await api.updateLayout(activeLayoutId, { plots });
      const result = await api.syncLayout(activeLayoutId);
      toast.success(
        `Synchronized to inventory: ${result.createdCount} new plots created, ${result.updatedCount} plots updated.`
      );
      // Refresh inventory plots
      const refreshedPlots = await api.getPlots();
      setExistingPlots(refreshedPlots);
    } catch (err: any) {
      toast.error(err.message || 'Failed to synchronize with inventory');
    }
  };

  // Undo / Redo
  const handleUndo = () => {
    if (historyIndexRef.current > 0) {
      historyIndexRef.current -= 1;
      const prev = historyRef.current[historyIndexRef.current];
      setPlots(JSON.parse(JSON.stringify(prev)));
      triggerAutosave(prev);
    }
  };

  const handleRedo = () => {
    if (historyIndexRef.current < historyRef.current.length - 1) {
      historyIndexRef.current += 1;
      const next = historyRef.current[historyIndexRef.current];
      setPlots(JSON.parse(JSON.stringify(next)));
      triggerAutosave(next);
    }
  };

  // Create new blank layout for colony
  const handleCreateNewLayout = async (name: string, colony: string, projectId: string) => {
    try {
      const created = await api.createLayout({
        name,
        colony: colony.trim() || undefined,
        projectId,
        canvasWidth: 1200,
        canvasHeight: 800,
        plots: []
      });
      setLayouts((prev) => [created, ...prev]);
      setActiveLayoutId(created.id);
      setPlots([]);
      setSelectedPlotIndex(null);
      historyRef.current = [[]];
      historyIndexRef.current = 0;
      toast.success(`Created layout "${created.name}" for colony "${created.colony || colony}"`);
    } catch (err: any) {
      toast.error(err.message || 'Failed to create new layout');
    }
  };

  // Duplicate layout
  const handleDuplicateLayout = async (layoutId: string) => {
    try {
      const duplicated = await api.duplicateLayout(layoutId);
      setLayouts((prev) => [duplicated, ...prev]);
      toast.success(`Duplicated layout "${duplicated.name}"`);
    } catch (err: any) {
      toast.error(err.message || 'Failed to duplicate layout');
    }
  };

  // Delete layout
  const handleDeleteLayout = async (layoutId: string) => {
    try {
      await api.deleteLayout(layoutId);
      const remaining = layouts.filter((l) => l.id !== layoutId);
      setLayouts(remaining);
      toast.success('Layout deleted successfully');
      if (activeLayoutId === layoutId) {
        if (remaining.length > 0) {
          handleSelectLayout(remaining[0].id);
        } else {
          setActiveLayoutId(null);
          setPlots([]);
        }
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to delete layout');
    }
  };

  // Rename layout & colony
  const handleRenameLayout = async (layoutId: string, newName: string, newColony?: string) => {
    try {
      const updates: Partial<MapLayout> = { name: newName };
      if (newColony !== undefined) updates.colony = newColony.trim();
      const updated = await api.updateLayout(layoutId, updates);
      setLayouts((prev) =>
        prev.map((l) =>
          l.id === layoutId
            ? { ...l, name: newName, ...(newColony ? { colony: newColony.trim() } : {}) }
            : l
        )
      );
      toast.success('Map and colony details updated');
    } catch (err: any) {
      toast.error(err.message || 'Failed to rename layout');
    }
  };

  // Background Map Loaded (from image or PDF)
  const handleMapLoaded = async (mapData: {
    url: string;
    originalFileName: string;
    fileType: string;
    width: number;
    height: number;
    pdfPageNumber?: number;
    totalPdfPages?: number;
    mapName?: string;
    colony?: string;
    createNewLayout?: boolean;
  }) => {
    const projId = projects[0]?.id || 'proj_colony';
    const chosenName = mapData.mapName?.trim() || mapData.originalFileName.replace(/\.[^/.]+$/, '') || 'Colony Layout';
    const chosenColony = mapData.colony?.trim() || projects[0]?.name || 'Green Valley';

    if (!activeLayoutId || !activeLayout || mapData.createNewLayout) {
      try {
        const created = await api.createLayout({
          name: chosenName,
          colony: chosenColony,
          projectId: projId,
          mapImage: mapData,
          canvasWidth: mapData.width || 1200,
          canvasHeight: mapData.height || 800,
          plots: []
        });
        setLayouts((prev) => [created, ...prev]);
        setActiveLayoutId(created.id);
        setPlots([]);
        setSelectedPlotIndex(null);
        historyRef.current = [[]];
        historyIndexRef.current = 0;
        toast.success(`New colony map "${created.name}" (${chosenColony}) created!`);
      } catch (err: any) {
        toast.error(err.message || 'Failed to create layout for uploaded map');
        throw err;
      }
      return;
    }
    try {
      const updated = await api.updateLayout(activeLayoutId, {
        name: mapData.mapName?.trim() || activeLayout.name,
        colony: mapData.colony?.trim() || activeLayout.colony || chosenColony,
        mapImage: mapData,
        canvasWidth: mapData.width,
        canvasHeight: mapData.height
      });
      setLayouts((prev) => prev.map((l) => (l.id === activeLayoutId ? updated : l)));
      toast.success(`Blueprint map loaded onto "${updated.name}"`);
    } catch (err: any) {
      toast.error(err.message || 'Failed to attach map image to layout');
      throw err;
    }
  };

  // Calibrate Scale
  const handleScaleCalibrated = async (pixelsPerFoot: number) => {
    if (!activeLayoutId) return;
    try {
      await api.updateLayout(activeLayoutId, {
        scaleConfig: { pixelsPerFoot, unit: 'sq_yd' }
      });
      setLayouts((prev) =>
        prev.map((l) =>
          l.id === activeLayoutId
            ? { ...l, scaleConfig: { pixelsPerFoot, unit: 'sq_yd' } }
            : l
        )
      );
      toast.success(`Scale calibrated: ${pixelsPerFoot} pixels = 1.0 ft`);
    } catch (err: any) {
      toast.error('Failed to save scale calibration');
    }
  };

  // Delete selected plot
  const handleDeleteSelectedPlot = () => {
    if (selectedPlotIndex === null) return;
    const updated = plots.filter((_, i) => i !== selectedPlotIndex);
    handlePlotsChange(updated);
    setSelectedPlotIndex(null);
    toast.info('Plot deleted from layout');
  };

  // Update selected plot from inspector
  const handleUpdateSelectedPlot = (updatedPlot: LayoutPlotMapping) => {
    if (selectedPlotIndex === null) return;
    const updated = [...plots];
    updated[selectedPlotIndex] = updatedPlot;
    handlePlotsChange(updated);
  };

  // Keyboard Shortcuts (Delete, Undo, Redo, Esc)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement).tagName)) {
        return;
      }
      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        if (selectedPlotIndex !== null) {
          handleDeleteSelectedPlot();
        }
      } else if (e.key === 'z' && (e.ctrlKey || e.metaKey) && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
      } else if (
        (e.key === 'y' && (e.ctrlKey || e.metaKey)) ||
        (e.key === 'z' && (e.ctrlKey || e.metaKey) && e.shiftKey)
      ) {
        e.preventDefault();
        handleRedo();
      } else if ((e.key === 'v' || e.key === 'V') && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        setCurrentTool('select');
      } else if ((e.key === 'r' || e.key === 'R') && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        setCurrentTool('rect');
      } else if ((e.key === 'p' || e.key === 'P') && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        setCurrentTool('polygon');
      } else if ((e.key === 'h' || e.key === 'H') && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        setCurrentTool('pan');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedPlotIndex, plots, activeLayoutId]);

  if (loading) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-8 bg-slate-950 text-slate-400 gap-3">
        <Loader2 className="w-8 h-8 text-emerald-400 animate-spin" />
        <p className="text-sm font-semibold text-slate-200">Loading Map Studio...</p>
        <p className="text-xs text-slate-500">Preparing architectural blueprint canvas</p>
      </div>
    );
  }

  if (!activeLayout) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-8 bg-slate-950 text-slate-400 gap-4 relative">
        <div className="w-16 h-16 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-center text-slate-500 shadow-inner">
          <Layers className="w-8 h-8 text-emerald-400" />
        </div>
        <div className="text-center max-w-sm">
          <h2 className="text-lg font-bold text-white">No Colony Layout Selected</h2>
          <p className="text-xs text-slate-400 mt-1">
            Upload your architectural blueprint map or create a blank layout to begin demarcating residential and commercial plots.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3 mt-2">
          <button
            type="button"
            onClick={() => setIsUploadModalOpen(true)}
            className="flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-xl shadow-lg shadow-emerald-950/40 transition-colors cursor-pointer"
          >
            <UploadCloud className="w-4 h-4" />
            Upload Blueprint Map
          </button>
          <button
            type="button"
            onClick={() => handleCreateNewLayout('Colony Layout 1', 'Green Valley', projects[0]?.id || 'proj_colony')}
            className="px-4 py-2.5 text-xs font-semibold text-slate-200 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-xl transition-colors cursor-pointer"
          >
            Create Blank Canvas
          </button>
          <button
            type="button"
            onClick={() => setIsLayoutsModalOpen(true)}
            className="px-4 py-2.5 text-xs font-semibold text-slate-400 hover:text-white bg-slate-900 hover:bg-slate-800 border border-slate-800 rounded-xl transition-colors cursor-pointer"
          >
            Browse Layouts
          </button>
        </div>

        {/* Upload Map Modal */}
        <UploadMapModal
          isOpen={isUploadModalOpen}
          onClose={() => setIsUploadModalOpen(false)}
          onMapLoaded={handleMapLoaded}
          defaultColony="Green Valley"
        />

        {/* Layouts Manager Modal */}
        <LayoutsManagerModal
          isOpen={isLayoutsModalOpen}
          layouts={layouts}
          projects={projects}
          activeLayoutId={activeLayoutId}
          onSelectLayout={handleSelectLayout}
          onCreateNewLayout={handleCreateNewLayout}
          onDuplicateLayout={handleDuplicateLayout}
          onDeleteLayout={handleDeleteLayout}
          onRenameLayout={handleRenameLayout}
          onClose={() => setIsLayoutsModalOpen(false)}
        />
      </div>
    );
  }

  const selectedPlot = selectedPlotIndex !== null ? plots[selectedPlotIndex] || null : null;

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className="flex-1 flex flex-col h-full bg-slate-950 overflow-hidden select-none"
    >
      {/* Studio Top Control Toolbar */}
      <StudioToolbar
        currentTool={currentTool}
        onSelectTool={setCurrentTool}
        canUndo={historyIndexRef.current > 0}
        canRedo={historyIndexRef.current < historyRef.current.length - 1}
        onUndo={handleUndo}
        onRedo={handleRedo}
        zoom={zoom}
        onZoomIn={() => setZoom((z) => Math.min(3, z + 0.2))}
        onZoomOut={() => setZoom((z) => Math.max(0.4, z - 0.2))}
        onFitToCanvas={() => {
          setZoom(0.85);
          setPan({ x: 0, y: 0 });
        }}
        onResetZoom={() => {
          setZoom(1);
          setPan({ x: 0, y: 0 });
        }}
        bgOpacity={bgOpacity}
        onChangeBgOpacity={setBgOpacity}
        snapGrid={snapGrid}
        onChangeSnapGrid={setSnapGrid}
        saveStatus={saveStatus}
        onManualSave={handleManualSave}
        onSyncInventory={handleSyncInventory}
        onOpenUploadModal={() => setIsUploadModalOpen(true)}
        onOpenLayoutsModal={() => setIsLayoutsModalOpen(true)}
        activeLayoutName={activeLayout.name}
        activeColonyName={activeLayout.colony || activeLayout.projectName || 'Green Valley'}
        onOpenNewColonyMapModal={() => setIsUploadModalOpen(true)}
        totalPlots={plots.length}
      />

      {/* Main Studio Viewport (Canvas + Inspector) */}
      <div className="flex-1 flex overflow-hidden relative">
        <StudioCanvas
          layout={activeLayout}
          plots={plots}
          selectedPlotIndex={selectedPlotIndex}
          currentTool={currentTool}
          zoom={zoom}
          pan={pan}
          bgOpacity={bgOpacity}
          snapGrid={snapGrid}
          onSelectPlot={handleSelectPlot}
          onPlotsChange={handlePlotsChange}
          onPanChange={setPan}
          onZoomChange={setZoom}
          onScaleCalibrated={handleScaleCalibrated}
        />

        {/* Right Plot Inspector Panel */}
        {selectedPlot && (
          <div className="absolute top-0 right-0 bottom-0 z-20 pointer-events-auto flex shadow-2xl">
            <PlotInspector
              plot={selectedPlot}
              existingPlots={existingPlots}
              onUpdatePlot={handleUpdateSelectedPlot}
              onDeletePlot={handleDeleteSelectedPlot}
              onClose={() => setSelectedPlotIndex(null)}
              onNavigateToAllPlots={onNavigateToAllPlots}
              readOnly={role === 'customer'}
            />
          </div>
        )}
      </div>

      {/* Status Legend Footer */}
      <div className="border-t border-slate-800/80 bg-slate-900/95 px-4 py-2 flex flex-wrap items-center justify-between gap-3 text-xs shrink-0">
        <div className="flex items-center gap-4">
          <span className="text-[11px] font-semibold text-slate-400">Legend:</span>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" />
            <span className="text-slate-300">Available</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-amber-500" />
            <span className="text-slate-300">Reserved</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-rose-500" />
            <span className="text-slate-300">Sold</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-slate-500" />
            <span className="text-slate-300">Blocked</span>
          </div>
        </div>

        <div className="flex items-center gap-3 text-slate-400 text-[11px]">
          <span>
            Shortcut: <span className="text-slate-200 font-mono">V</span> Select,{' '}
            <span className="text-slate-200 font-mono">R</span> Rect,{' '}
            <span className="text-slate-200 font-mono">P</span> Polygon,{' '}
            <span className="text-slate-200 font-mono">H</span> Pan
          </span>
          <span>•</span>
          <span>
            Colony: <span className="text-white font-medium">{activeLayout.colony || activeLayout.projectName}</span>
          </span>
        </div>
      </div>

      {/* Upload Map Modal */}
      <UploadMapModal
        isOpen={isUploadModalOpen}
        onClose={() => setIsUploadModalOpen(false)}
        onMapLoaded={handleMapLoaded}
        defaultColony={activeLayout.colony || activeLayout.projectName || 'Green Valley'}
      />

      {/* Layouts Manager Modal */}
      <LayoutsManagerModal
        isOpen={isLayoutsModalOpen}
        layouts={layouts}
        projects={projects}
        activeLayoutId={activeLayoutId}
        onSelectLayout={handleSelectLayout}
        onCreateNewLayout={handleCreateNewLayout}
        onDuplicateLayout={handleDuplicateLayout}
        onDeleteLayout={handleDeleteLayout}
        onRenameLayout={handleRenameLayout}
        onClose={() => setIsLayoutsModalOpen(false)}
      />
    </div>
  );
};
