import React, { useState, useRef, useEffect, useMemo } from 'react';
import { Plot, PlotStatus, FacingDirection, MapLayout } from '../../types';
import { formatINR } from '../../utils/currency';
import { api } from '../../services/api';
import {
  ZoomIn,
  ZoomOut,
  Maximize2,
  RotateCcw,
  Search,
  Filter,
  CheckCircle2,
  Clock,
  Ban,
  Shield,
  Layers,
  Sparkles,
  Compass,
  Lock,
  Unlock
} from 'lucide-react';

interface PlotMapProps {
  plots: Plot[];
  selectedPlot: Plot | null;
  onSelectPlot: (plot: Plot) => void;
  onOpenBookingModal: (plot: Plot) => void;
  onNavigateStudio?: () => void;
}

export const PlotMap: React.FC<PlotMapProps> = ({
  plots,
  selectedPlot,
  onSelectPlot,
  onOpenBookingModal,
  onNavigateStudio
}) => {
  // Map viewport transformation state
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isPositionLocked, setIsPositionLocked] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const dragAnchorRef = useRef<{ clientX: number; clientY: number; initialPan: { x: number; y: number } } | null>(null);
  const [activeLayout, setActiveLayout] = useState<MapLayout | null>(null);
  const [backgroundImage, setBackgroundImage] = useState<{ url: string; width: number; height: number } | null>(null);
  const [layouts, setLayouts] = useState<MapLayout[]>([]);

  useEffect(() => {
    // Check if there is an uploaded blueprint layout map
    api.getLayouts().then((fetchedLayouts) => {
      setLayouts(fetchedLayouts);
      if (fetchedLayouts.length > 0) {
        const currentStillExists = activeLayout ? fetchedLayouts.find(l => l.id === activeLayout.id) : null;
        const target = currentStillExists || fetchedLayouts.find((l) => l.mapImage && l.mapImage.url) || fetchedLayouts[0];
        setActiveLayout(target);
        if (target?.mapImage) {
          setBackgroundImage({
            url: target.mapImage.url,
            width: target.canvasWidth || target.mapImage.width || 1200,
            height: target.canvasHeight || target.mapImage.height || 800
          });
        }
      }
    }).catch(() => {});
  }, [plots]);

  const handleSelectLayout = (layoutId: string) => {
    const found = layouts.find(l => l.id === layoutId);
    if (found) {
      setActiveLayout(found);
      if (found.mapImage?.url) {
        setBackgroundImage({
          url: found.mapImage.url,
          width: found.canvasWidth || found.mapImage.width || 1200,
          height: found.canvasHeight || found.mapImage.height || 800
        });
      } else {
        setBackgroundImage(null);
      }
      if (found.colony) {
        setSectorFilter(found.colony);
      }
    }
  };

  const mapWidth = activeLayout?.canvasWidth || activeLayout?.mapImage?.width || backgroundImage?.width || 1200;
  const mapHeight = activeLayout?.canvasHeight || activeLayout?.mapImage?.height || backgroundImage?.height || 800;

  // Filtering & search state
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | PlotStatus>('all');
  const [sectorFilter, setSectorFilter] = useState<'all' | string>('all');
  const [facingFilter, setFacingFilter] = useState<'all' | FacingDirection>('all');
  const [showFilters, setShowFilters] = useState(false);

  // Hover state for tooltip
  const [hoveredPlot, setHoveredPlot] = useState<Plot | null>(null);
  const [tooltipPos, setTooltipPos] = useState<{ x: number; y: number } | null>(null);

  const svgContainerRef = useRef<HTMLDivElement>(null);
  const touchPinchDist = useRef<number | null>(null);
  const touchPinchZoom = useRef<number>(1);

  // Filtered plots
  const filteredPlots = useMemo(() => {
    return plots.filter(p => {
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (sectorFilter !== 'all' && p.sector !== sectorFilter) return false;
      if (facingFilter !== 'all' && p.facing !== facingFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchesNum = p.plotNumber.toLowerCase().includes(q);
        const matchesSec = p.sector.toLowerCase().includes(q);
        return matchesNum || matchesSec;
      }
      return true;
    });
  }, [plots, statusFilter, sectorFilter, facingFilter, searchQuery]);

  // Status counts
  const counts = useMemo(() => {
    return {
      available: plots.filter(p => p.status === 'available').length,
      reserved: plots.filter(p => p.status === 'reserved').length,
      sold: plots.filter(p => p.status === 'sold').length,
      blocked: plots.filter(p => p.status === 'blocked').length
    };
  }, [plots]);

  // Dynamic colonies derived from inventory
  const uniqueColonies = useMemo(() => {
    const set = new Set<string>();
    plots.forEach(p => {
      if (p.sector && p.sector.trim()) {
        set.add(p.sector.trim());
      }
    });
    return Array.from(set).sort();
  }, [plots]);

  // Pan handlers with drag threshold to avoid shifting on simple clicks
  const handleMouseDown = (e: React.MouseEvent) => {
    if (isPositionLocked) return;
    if (e.button !== 0) return; // Primary click only
    dragAnchorRef.current = {
      clientX: e.clientX,
      clientY: e.clientY,
      initialPan: { ...pan }
    };
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (isPositionLocked || !dragAnchorRef.current) return;
    const dx = e.clientX - dragAnchorRef.current.clientX;
    const dy = e.clientY - dragAnchorRef.current.clientY;

    if (!isDragging && Math.hypot(dx, dy) > 4) {
      setIsDragging(true);
    }

    if (isDragging || Math.hypot(dx, dy) > 4) {
      setPan({
        x: dragAnchorRef.current.initialPan.x + dx,
        y: dragAnchorRef.current.initialPan.y + dy
      });
    }
  };

  const handleMouseUp = () => {
    setIsDragging(false);
    dragAnchorRef.current = null;
  };

  // Touchscreen interaction handlers for mobile/tablet pinch & drag
  const handleTouchStart = (e: React.TouchEvent) => {
    if (isPositionLocked) return;
    if (e.touches.length === 1) {
      const touch = e.touches[0];
      dragAnchorRef.current = {
        clientX: touch.clientX,
        clientY: touch.clientY,
        initialPan: { ...pan }
      };
    } else if (e.touches.length === 2) {
      setIsDragging(false);
      dragAnchorRef.current = null;
      const dist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
      touchPinchDist.current = dist;
      touchPinchZoom.current = zoom;
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (isPositionLocked) return;
    if (e.touches.length === 1 && dragAnchorRef.current) {
      const touch = e.touches[0];
      const dx = touch.clientX - dragAnchorRef.current.clientX;
      const dy = touch.clientY - dragAnchorRef.current.clientY;
      if (!isDragging && Math.hypot(dx, dy) > 4) {
        setIsDragging(true);
      }
      if (isDragging || Math.hypot(dx, dy) > 4) {
        setPan({
          x: dragAnchorRef.current.initialPan.x + dx,
          y: dragAnchorRef.current.initialPan.y + dy
        });
      }
    } else if (e.touches.length === 2 && touchPinchDist.current !== null) {
      const dist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
      const factor = dist / touchPinchDist.current;
      const newZoom = Math.min(2.5, Math.max(0.6, touchPinchZoom.current * factor));
      setZoom(newZoom);
    }
  };

  const handleTouchEnd = () => {
    setIsDragging(false);
    dragAnchorRef.current = null;
    touchPinchDist.current = null;
  };

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.15 : -0.15;
    setZoom(prev => Math.min(2.5, Math.max(0.6, prev + delta)));
  };

  const handleZoomIn = () => setZoom(prev => Math.min(2.5, prev + 0.2));
  const handleZoomOut = () => setZoom(prev => Math.max(0.6, prev - 0.2));
  const handleReset = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };
  const handleFit = () => {
    setZoom(0.85);
    setPan({ x: 0, y: 0 });
  };

  const getPlotStyling = (plot: Plot) => {
    const isSelected = selectedPlot?.id === plot.id;
    const isHovered = hoveredPlot?.id === plot.id;
    const isDimmed = searchQuery && !plot.plotNumber.toLowerCase().includes(searchQuery.toLowerCase());

    let fill = '#10b98125'; // Green Available
    let stroke = '#10b981';
    let strokeWidth = 2;

    switch (plot.status) {
      case 'available':
        fill = isHovered ? '#10b98145' : '#10b98120';
        stroke = '#059669';
        break;
      case 'reserved':
        fill = isHovered ? '#f59e0b45' : '#f59e0b25';
        stroke = '#d97706';
        break;
      case 'sold':
        fill = isHovered ? '#ef444445' : '#ef444425';
        stroke = '#dc2626';
        break;
      case 'blocked':
        fill = isHovered ? '#64748b45' : '#64748b25';
        stroke = '#64748b';
        break;
    }

    if (isSelected) {
      stroke = '#38bdf8'; // Cyan focus ring
      strokeWidth = 3.5;
    }

    return {
      fill,
      stroke,
      strokeWidth,
      opacity: isDimmed ? 0.35 : 1,
      cursor: 'pointer',
      transition: 'all 0.15s ease'
    };
  };

  return (
    <div className="relative w-full h-full flex flex-col bg-slate-950 overflow-hidden select-none">
      {/* Top Map Toolbar: Search, Filters, Colony Switcher, Legend Counters */}
      <div className="p-3 bg-slate-900/90 backdrop-blur border-b border-slate-800 flex flex-wrap items-center justify-between gap-3 z-10 shrink-0">
        {/* Search & Sector Filter */}
        <div className="flex items-center gap-2 flex-1 min-w-[240px] max-w-md">
          <div className="relative w-full">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Search plot number (e.g. A-03, B-01)..."
              className="w-full pl-9 pr-3 py-1.5 bg-slate-800 border border-slate-700 rounded-lg text-xs text-white placeholder-slate-400 focus:outline-none focus:border-emerald-500"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white text-xs"
              >
                ×
              </button>
            )}
          </div>

          <button
            onClick={() => setShowFilters(!showFilters)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs transition-colors shrink-0 ${
              showFilters || statusFilter !== 'all' || sectorFilter !== 'all' || facingFilter !== 'all'
                ? 'bg-emerald-950 border-emerald-600 text-emerald-300'
                : 'bg-slate-800 border-slate-700 text-slate-300 hover:text-white'
            }`}
          >
            <Filter className="w-3.5 h-3.5" />
            <span>Filter</span>
          </button>
        </div>

        {/* Colony Map Switcher & Studio Link */}
        <div className="flex items-center gap-2 shrink-0">
          {layouts.length > 0 && (
            <div className="flex items-center gap-1.5 bg-slate-800/90 border border-slate-700/80 rounded-lg px-2.5 py-1.5 shadow-sm">
              <span className="text-[11px] font-semibold text-slate-400 flex items-center gap-1 shrink-0">
                <Layers className="w-3.5 h-3.5 text-emerald-400" />
                <span className="hidden sm:inline">Colony Map:</span>
              </span>
              <select
                value={activeLayout?.id || ''}
                onChange={(e) => handleSelectLayout(e.target.value)}
                className="bg-transparent text-xs text-white font-medium focus:outline-none max-w-[190px] cursor-pointer"
              >
                {layouts.map((l) => (
                  <option key={l.id} value={l.id} className="bg-slate-900 text-white">
                    {l.colony ? `[${l.colony}] ` : ''}{l.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {onNavigateStudio && (
            <button
              onClick={onNavigateStudio}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-emerald-600/50 bg-emerald-950/50 hover:bg-emerald-900/70 text-emerald-300 text-xs font-semibold transition-colors shrink-0 cursor-pointer shadow-sm shadow-emerald-950/40"
              title="Add or edit colony maps in Map Studio"
            >
              <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
              <span className="hidden sm:inline">+ Colony Maps</span>
              <span className="sm:hidden">Studio</span>
            </button>
          )}
        </div>

        {/* Legend Pills / Status Counters */}
        <div className="flex items-center gap-1.5 flex-wrap text-xs">
          <button
            onClick={() => setStatusFilter(statusFilter === 'available' ? 'all' : 'available')}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md border transition-all ${
              statusFilter === 'available'
                ? 'bg-emerald-950 border-emerald-500 text-emerald-300 font-semibold'
                : 'bg-slate-800/80 border-slate-700/80 text-slate-300 hover:border-emerald-600'
            }`}
          >
            <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500 inline-block" />
            <span>Available:</span>
            <span className="font-mono font-medium text-emerald-400">{counts.available}</span>
          </button>

          <button
            onClick={() => setStatusFilter(statusFilter === 'reserved' ? 'all' : 'reserved')}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md border transition-all ${
              statusFilter === 'reserved'
                ? 'bg-amber-950 border-amber-500 text-amber-300 font-semibold'
                : 'bg-slate-800/80 border-slate-700/80 text-slate-300 hover:border-amber-600'
            }`}
          >
            <span className="w-2.5 h-2.5 rounded-sm bg-amber-500 inline-block" />
            <span>Reserved:</span>
            <span className="font-mono font-medium text-amber-400">{counts.reserved}</span>
          </button>

          <button
            onClick={() => setStatusFilter(statusFilter === 'sold' ? 'all' : 'sold')}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md border transition-all ${
              statusFilter === 'sold'
                ? 'bg-red-950 border-red-500 text-red-300 font-semibold'
                : 'bg-slate-800/80 border-slate-700/80 text-slate-300 hover:border-red-600'
            }`}
          >
            <span className="w-2.5 h-2.5 rounded-sm bg-red-500 inline-block" />
            <span>Sold:</span>
            <span className="font-mono font-medium text-red-400">{counts.sold}</span>
          </button>

          <button
            onClick={() => setStatusFilter(statusFilter === 'blocked' ? 'all' : 'blocked')}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md border transition-all ${
              statusFilter === 'blocked'
                ? 'bg-slate-800 border-slate-500 text-slate-200 font-semibold'
                : 'bg-slate-800/80 border-slate-700/80 text-slate-300 hover:border-slate-500'
            }`}
          >
            <span className="w-2.5 h-2.5 rounded-sm bg-slate-500 inline-block" />
            <span>Blocked:</span>
            <span className="font-mono font-medium text-slate-400">{counts.blocked}</span>
          </button>

          {statusFilter !== 'all' && (
            <button
              onClick={() => setStatusFilter('all')}
              className="text-[11px] text-slate-400 hover:text-white px-2 underline"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      {/* Expandable Filter Drawer */}
      {showFilters && (
        <div className="p-3 bg-slate-900 border-b border-slate-800 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs z-10">
          <div>
            <label className="block text-slate-400 mb-1">Colony</label>
            <select
              value={sectorFilter}
              onChange={e => setSectorFilter(e.target.value)}
              className="w-full bg-slate-800 border border-slate-700 rounded-md p-1.5 text-slate-200"
            >
              <option value="all">All Colonies</option>
              {uniqueColonies.map(colony => (
                <option key={colony} value={colony}>{colony}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-slate-400 mb-1">Facing / Orientation</label>
            <select
              value={facingFilter}
              onChange={e => setFacingFilter(e.target.value as any)}
              className="w-full bg-slate-800 border border-slate-700 rounded-md p-1.5 text-slate-200"
            >
              <option value="all">All Facings</option>
              <option value="North">North Facing</option>
              <option value="South">South Facing</option>
              <option value="East">East Facing</option>
              <option value="Corner">Corner Plots</option>
              <option value="Commercial Front">Commercial Arterial</option>
            </select>
          </div>

          <div className="flex items-end">
            <button
              onClick={() => {
                setStatusFilter('all');
                setSectorFilter('all');
                setFacingFilter('all');
                setSearchQuery('');
              }}
              className="w-full py-1.5 bg-slate-800 hover:bg-slate-750 text-slate-300 rounded-md border border-slate-700"
            >
              Reset All Filters
            </button>
          </div>
        </div>
      )}

      {/* SVG Canvas Container */}
      <div
        ref={svgContainerRef}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onWheel={handleWheel}
        className={`relative flex-1 w-full h-full overflow-hidden ${
          isPositionLocked
            ? 'cursor-default'
            : isDragging
            ? 'cursor-grabbing'
            : 'cursor-grab'
        }`}
      >
        <svg
          viewBox={`0 0 ${mapWidth} ${mapHeight}`}
          className="w-full h-full"
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            transformOrigin: '50% 50%',
            transition: 'none'
          }}
        >
          {/* Master Site Background */}
          <rect x="0" y="0" width={mapWidth} height={mapHeight} fill="#090d16" />

          {/* Grid pattern */}
          <defs>
            <pattern id="siteGrid" width="40" height="40" patternUnits="userSpaceOnUse">
              <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#1e293b" strokeWidth="0.6" strokeOpacity="0.4" />
            </pattern>
            {/* Reserved diagonal pattern */}
            <pattern id="reservedPattern" width="8" height="8" patternUnits="userSpaceOnUse">
              <path d="M-1,1 l2,-2 M0,8 l8,-8 M7,9 l2,-2" stroke="#d97706" strokeWidth="1" strokeOpacity="0.4" />
            </pattern>
            {/* Blocked pattern */}
            <pattern id="blockedPattern" width="10" height="10" patternUnits="userSpaceOnUse">
              <path d="M 0 0 L 10 10 M 10 0 L 0 10" stroke="#64748b" strokeWidth="1" strokeOpacity="0.3" />
            </pattern>
          </defs>
          <rect x="0" y="0" width={mapWidth} height={mapHeight} fill="url(#siteGrid)" />

          {/* Planned Township Boundary Wall */}
          <rect
            x="20"
            y="20"
            width={Math.max(100, mapWidth - 40)}
            height={Math.max(100, mapHeight - 40)}
            fill="none"
            stroke="#334155"
            strokeWidth="2.5"
            strokeDasharray="6,4"
          />

          {/* Blueprint image background if loaded */}
          {backgroundImage && backgroundImage.url && (
            <image
              href={backgroundImage.url}
              x="0"
              y="0"
              width={mapWidth}
              height={mapHeight}
              opacity="0.9"
            />
          )}

          {/* INDIVIDUAL PLOT POLYGONS */}
          {filteredPlots.map(plot => {
            const style = getPlotStyling(plot);
            const isSelected = selectedPlot?.id === plot.id;
            
            let pts = plot.geometry?.points || '';
            if (plot.geometry?.type === 'rect') {
              const rx = plot.geometry.x || 0;
              const ry = plot.geometry.y || 0;
              const rw = plot.geometry.width || 80;
              const rh = plot.geometry.height || 60;
              pts = `${rx},${ry} ${rx + rw},${ry} ${rx + rw},${ry + rh} ${rx},${ry + rh}`;
            }
            if (!pts) {
              pts = '50,50 150,50 150,150 50,150';
            }

            // Compute exact bounding box and center of polygon for label positioning
            const coordPairs = pts.split(' ').map(p => {
              const parts = p.split(',').map(Number);
              return [isNaN(parts[0]) ? 100 : parts[0], isNaN(parts[1]) ? 100 : parts[1]];
            });
            const xs = coordPairs.map(c => c[0]);
            const ys = coordPairs.map(c => c[1]);
            const minX = Math.min(...xs);
            const maxX = Math.max(...xs);
            const minY = Math.min(...ys);
            const maxY = Math.max(...ys);
            const boxW = Math.max(12, maxX - minX);
            const boxH = Math.max(12, maxY - minY);
            const centerX = minX + boxW / 2;
            const centerY = minY + boxH / 2;

            // Compute proportional label badge dimensions
            const fontSizeTitle = Math.max(9, Math.min(14, Math.min(boxW / 4.2, boxH / 2.6)));
            const showSubDetails = boxH >= 36 && boxW >= 42;
            const badgeW = Math.max(28, Math.min(boxW - 4, (plot.plotNumber.length * fontSizeTitle * 0.72) + 12));
            const badgeH = showSubDetails ? fontSizeTitle * 2.3 + 4 : fontSizeTitle + 6;

            return (
              <g
                key={plot.id}
                role="button"
                tabIndex={0}
                aria-label={`Plot ${plot.plotNumber}, Colony ${plot.sector}, Status ${plot.status.toUpperCase()}, Area ${plot.areaSqYd} sq yd, Asking Price ${formatINR(plot.askingPrice)}`}
                onMouseDown={e => {
                  e.stopPropagation();
                }}
                onClick={e => {
                  e.stopPropagation();
                  onSelectPlot(plot);
                }}
                onKeyDown={e => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectPlot(plot);
                  }
                }}
                onMouseEnter={e => {
                  setHoveredPlot(plot);
                  const rect = svgContainerRef.current?.getBoundingClientRect();
                  if (rect) {
                    setTooltipPos({
                      x: e.clientX - rect.left,
                      y: e.clientY - rect.top
                    });
                  }
                }}
                onMouseMove={e => {
                  const rect = svgContainerRef.current?.getBoundingClientRect();
                  if (rect) {
                    setTooltipPos({
                      x: e.clientX - rect.left,
                      y: e.clientY - rect.top
                    });
                  }
                }}
                onMouseLeave={() => {
                  setHoveredPlot(null);
                  setTooltipPos(null);
                }}
                className="group cursor-pointer"
              >
                {/* Outer shadow for selected plot */}
                {isSelected && (
                  <polygon
                    points={pts}
                    fill="none"
                    stroke="#38bdf8"
                    strokeWidth={6}
                    strokeOpacity={0.4}
                  />
                )}

                {/* Plot boundary shape */}
                <polygon
                  points={pts}
                  fill={style.fill}
                  stroke={isSelected ? '#38bdf8' : style.stroke}
                  strokeWidth={isSelected ? Math.max(2.5, style.strokeWidth) : style.strokeWidth}
                  opacity={style.opacity}
                />

                {/* Status pattern overlays for non-available */}
                {plot.status === 'reserved' && (
                  <polygon points={pts} fill="url(#reservedPattern)" opacity={0.6} />
                )}
                {plot.status === 'blocked' && (
                  <polygon points={pts} fill="url(#blockedPattern)" opacity={0.6} />
                )}

                {/* Plot Label Center Badge */}
                <g pointerEvents="none">
                  {/* High contrast backdrop pill so label is always 100% readable over any blueprint image */}
                  <rect
                    x={centerX - badgeW / 2}
                    y={centerY - badgeH / 2}
                    width={badgeW}
                    height={badgeH}
                    rx="3.5"
                    fill="#090d16"
                    fillOpacity="0.88"
                    stroke={isSelected ? '#38bdf8' : '#334155'}
                    strokeWidth="0.9"
                  />

                  {/* Plot Number / Label */}
                  <text
                    x={centerX}
                    y={showSubDetails ? centerY - badgeH * 0.22 : centerY}
                    fill="#ffffff"
                    fontSize={fontSizeTitle}
                    fontWeight="bold"
                    fontFamily="system-ui, -apple-system, sans-serif"
                    textAnchor="middle"
                    dominantBaseline="central"
                    className="drop-shadow-sm select-none"
                  >
                    {plot.plotNumber}
                  </text>

                  {/* Area (when space permits) */}
                  {showSubDetails && (
                    <text
                      x={centerX}
                      y={centerY + badgeH * 0.24}
                      fill={
                        plot.status === 'available'
                          ? '#34d399'
                          : plot.status === 'reserved'
                          ? '#fbbf24'
                          : plot.status === 'sold'
                          ? '#f87171'
                          : '#94a3b8'
                      }
                      fontSize={Math.max(7.5, fontSizeTitle * 0.72)}
                      fontWeight="600"
                      fontFamily="system-ui, -apple-system, sans-serif"
                      textAnchor="middle"
                      dominantBaseline="central"
                      className="select-none"
                    >
                      {plot.areaSqYd} Yd²
                    </text>
                  )}
                </g>

                {/* Facing indicator */}
                {plot.facing === 'Corner' && (
                  <circle
                    cx={coordPairs[0][0] + 8}
                    cy={coordPairs[0][1] + 8}
                    r={4}
                    fill="#38bdf8"
                    className="pointer-events-none"
                  />
                )}
              </g>
            );
          })}

          {/* Compass Rose (Top Right) */}
          <g transform="translate(920, 75)">
            <circle cx="0" cy="0" r="18" fill="#1e293b" stroke="#475569" strokeWidth="1" />
            <path d="M 0,-14 L 4,0 L -4,0 Z" fill="#ef4444" />
            <path d="M 0,14 L 4,0 L -4,0 Z" fill="#94a3b8" />
            <text x="0" y="-17" fill="#ef4444" fontSize="8" fontWeight="bold" textAnchor="middle">N</text>
          </g>
        </svg>

        {/* Empty state when no plots are uploaded / demarcated */}
        {plots.length === 0 && (
          <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center pointer-events-none">
            <div className="bg-slate-900/90 backdrop-blur-md border border-slate-800 p-8 rounded-2xl max-w-sm shadow-2xl pointer-events-auto">
              <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-slate-800 border border-slate-700/60 flex items-center justify-center text-emerald-400 shadow-inner">
                <Layers className="w-7 h-7" />
              </div>
              <h3 className="text-base font-bold text-white mb-2">No Demarcated Plots</h3>
              <p className="text-xs text-slate-400 mb-6 leading-relaxed">
                Only maps and plots you upload are displayed. Upload an architectural colony map and draw plots using Map Studio.
              </p>
              {onNavigateStudio && (
                <button
                  type="button"
                  onClick={onNavigateStudio}
                  className="w-full py-2.5 px-4 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-xl shadow-lg shadow-emerald-950/40 transition-colors cursor-pointer"
                >
                  Open Map Studio
                </button>
              )}
            </div>
          </div>
        )}

        {/* Floating Tooltip */}
        {hoveredPlot && tooltipPos && (
          <div
            className="absolute z-20 pointer-events-none bg-slate-900/95 backdrop-blur border border-slate-700 p-2.5 rounded-lg shadow-2xl text-xs min-w-[200px]"
            style={{
              left: Math.min(window.innerWidth - 240, tooltipPos.x + 15),
              top: Math.max(10, tooltipPos.y - 70)
            }}
          >
            <div className="flex items-center justify-between pb-1.5 border-b border-slate-800">
              <span className="font-bold text-white text-sm">Plot {hoveredPlot.plotNumber}</span>
              <span
                className={`px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase ${
                  hoveredPlot.status === 'available'
                    ? 'bg-emerald-950 text-emerald-400 border border-emerald-800'
                    : hoveredPlot.status === 'reserved'
                    ? 'bg-amber-950 text-amber-400 border border-amber-800'
                    : hoveredPlot.status === 'sold'
                    ? 'bg-red-950 text-red-400 border border-red-800'
                    : 'bg-slate-800 text-slate-400 border border-slate-700'
                }`}
              >
                {hoveredPlot.status}
              </span>
            </div>

            <div className="pt-1.5 space-y-1 text-slate-300 text-[11px]">
              <div className="flex justify-between">
                <span className="text-slate-500">Colony:</span>
                <span className="font-medium text-slate-200">{hoveredPlot.sector}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Dimensions:</span>
                <span className="font-medium text-slate-200">
                  {hoveredPlot.dimensions.lengthFt}' × {hoveredPlot.dimensions.widthFt}'
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Area:</span>
                <span className="font-medium text-emerald-400">
                  {hoveredPlot.areaSqYd} Sq Yd ({hoveredPlot.areaSqFt} Sq Ft)
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Facing:</span>
                <span className="font-medium text-slate-200">{hoveredPlot.facing}</span>
              </div>
              <div className="flex justify-between pt-1 border-t border-slate-800/80">
                <span className="text-slate-400 font-medium">Asking Price:</span>
                <span className="font-bold text-emerald-400 font-mono text-xs">
                  {formatINR(hoveredPlot.askingPrice)}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* View Controls Overlay (Bottom Right) */}
        <div className="absolute right-4 bottom-4 flex flex-col gap-1.5 bg-slate-900/90 backdrop-blur border border-slate-800 p-1 rounded-lg shadow-xl z-10">
          <button
            onClick={() => setIsPositionLocked(prev => !prev)}
            className={`p-2 rounded transition-colors ${
              isPositionLocked
                ? 'bg-amber-500/20 text-amber-400 border border-amber-500/40'
                : 'text-slate-300 hover:text-white hover:bg-slate-800'
            }`}
            title={isPositionLocked ? "Map Position Locked (Click to Unlock)" : "Lock Map Position (Freeze in place)"}
          >
            {isPositionLocked ? <Lock className="w-4 h-4 text-amber-400" /> : <Unlock className="w-4 h-4" />}
          </button>
          <div className="h-[1px] bg-slate-800 my-0.5" />
          <button
            onClick={handleZoomIn}
            className="p-2 text-slate-300 hover:text-white hover:bg-slate-800 rounded transition-colors"
            title="Zoom In (+)"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            onClick={handleZoomOut}
            className="p-2 text-slate-300 hover:text-white hover:bg-slate-800 rounded transition-colors"
            title="Zoom Out (-)"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <button
            onClick={handleFit}
            className="p-2 text-slate-300 hover:text-white hover:bg-slate-800 rounded transition-colors"
            title="Center & Fit Layout to Screen"
          >
            <Maximize2 className="w-4 h-4" />
          </button>
          <button
            onClick={handleReset}
            className="p-2 text-slate-300 hover:text-white hover:bg-slate-800 rounded transition-colors"
            title="Reset to Center Origin (Zoom 100%)"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>

        {/* Bottom Left Quick Tip */}
        <div className="absolute left-4 bottom-4 bg-slate-900/80 backdrop-blur border border-slate-800/80 px-2.5 py-1.5 rounded text-[11px] text-slate-400 pointer-events-none hidden sm:block">
          <span>Click plot to inspect details · Drag to pan · Scroll to zoom</span>
        </div>
      </div>
    </div>
  );
};
