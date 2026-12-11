import React, { useRef, useState, useEffect, useCallback } from 'react';
import { LayoutPlotMapping, PlotStatus, MapLayout } from '../../types';
import { StudioTool } from './StudioToolbar';

interface StudioCanvasProps {
  layout: MapLayout;
  plots: LayoutPlotMapping[];
  selectedPlotIndex: number | null;
  currentTool: StudioTool;
  zoom: number;
  pan: { x: number; y: number };
  bgOpacity: number;
  snapGrid: number;
  onSelectPlot: (index: number | null) => void;
  onPlotsChange: (newPlots: LayoutPlotMapping[]) => void;
  onPanChange: (pan: { x: number; y: number }) => void;
  onZoomChange: (zoom: number) => void;
  onScaleCalibrated: (pixelsPerFoot: number) => void;
}

type ResizeHandle = 'nw' | 'ne' | 'se' | 'sw';

export const StudioCanvas: React.FC<StudioCanvasProps> = ({
  layout,
  plots,
  selectedPlotIndex,
  currentTool,
  zoom,
  pan,
  bgOpacity,
  snapGrid,
  onSelectPlot,
  onPlotsChange,
  onPanChange,
  onZoomChange,
  onScaleCalibrated
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  // Dragging / Moving / Drawing state
  const [isMouseDown, setIsMouseDown] = useState(false);
  const [dragStartCanvas, setDragStartCanvas] = useState<{ x: number; y: number } | null>(null);
  const [dragStartScreen, setDragStartScreen] = useState<{ x: number; y: number } | null>(null);

  // Rect drawing preview
  const [drawingRect, setDrawingRect] = useState<{ x: number; y: number; w: number; h: number } | null>(null);

  // Polygon drawing vertices
  const [polygonPoints, setPolygonPoints] = useState<{ x: number; y: number }[]>([]);
  const [mouseCanvasPos, setMouseCanvasPos] = useState<{ x: number; y: number } | null>(null);

  // Resizing state
  const [activeResizeHandle, setActiveResizeHandle] = useState<ResizeHandle | null>(null);
  const [initialPlotGeometry, setInitialPlotGeometry] = useState<LayoutPlotMapping['geometry'] | null>(null);

  // Moving existing plot state
  const [isMovingPlot, setIsMovingPlot] = useState(false);

  // Scale calibration reference line
  const [calibratingLine, setCalibratingLine] = useState<{ x1: number; y1: number; x2: number; y2: number } | null>(null);
  const isSpacePressed = useRef(false);
  const handleMouseMoveRef = useRef<((clientX: number, clientY: number, buttons?: number) => void) | null>(null);
  const handleMouseUpRef = useRef<((e?: MouseEvent | React.MouseEvent) => void) | null>(null);

  // Synchronized refs for fast 60fps wheel and touchpad zooming
  const zoomRef = useRef(zoom);
  const panRef = useRef(pan);
  zoomRef.current = zoom;
  panRef.current = pan;

  const [isWheelZooming, setIsWheelZooming] = useState(false);
  const wheelTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Touchpad pinch & touchscreen gesture tracking
  const touchPinchDist = useRef<number | null>(null);
  const touchPinchZoom = useRef<number>(1);
  const touchPinchCenter = useRef<{ x: number; y: number } | null>(null);
  const touchPinchPan = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  // Canvas dimensions
  const canvasWidth = layout.mapImage?.width || layout.canvasWidth || 1200;
  const canvasHeight = layout.mapImage?.height || layout.canvasHeight || 800;

  // Convert screen coordinates to SVG canvas coordinates with sub-pixel SVG matrix precision
  const screenToCanvas = useCallback(
    (clientX: number, clientY: number) => {
      if (!svgRef.current) return { x: 0, y: 0 };
      const svg = svgRef.current;
      let rawX = 0;
      let rawY = 0;

      try {
        const ctm = svg.getScreenCTM();
        if (ctm) {
          const pt = svg.createSVGPoint();
          pt.x = clientX;
          pt.y = clientY;
          const svgPt = pt.matrixTransform(ctm.inverse());
          rawX = svgPt.x;
          rawY = svgPt.y;
        } else {
          const rect = svg.getBoundingClientRect();
          rawX = (clientX - rect.left) / zoom;
          rawY = (clientY - rect.top) / zoom;
        }
      } catch {
        const rect = svg.getBoundingClientRect();
        rawX = (clientX - rect.left) / zoom;
        rawY = (clientY - rect.top) / zoom;
      }

      let x = Math.max(0, Math.min(canvasWidth, rawX));
      let y = Math.max(0, Math.min(canvasHeight, rawY));

      if (snapGrid > 0) {
        x = Math.round(x / snapGrid) * snapGrid;
        y = Math.round(y / snapGrid) * snapGrid;
      } else {
        x = Math.round(x);
        y = Math.round(y);
      }

      return { x, y };
    },
    [canvasWidth, canvasHeight, snapGrid, zoom]
  );

  // Auto-generate next plot ID like A-01, A-02
  const getNextPlotNumber = useCallback(() => {
    const existingNums = plots.map((p) => p.plotNumber);
    const prefix = 'A';
    for (let i = 1; i <= 999; i++) {
      const formatted = `${prefix}-${i < 10 ? '0' + i : i}`;
      if (!existingNums.includes(formatted)) {
        return formatted;
      }
    }
    return `PLOT-${plots.length + 1}`;
  }, [plots]);

  // Handle Mouse Down
  const handleMouseDown = (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    if (e.button !== 0) return; // Only primary button
    setIsMouseDown(true);
    const canvasPos = screenToCanvas(e.clientX, e.clientY);
    setDragStartCanvas(canvasPos);
    setDragStartScreen({ x: e.clientX, y: e.clientY });

    // 1. Pan tool
    if (currentTool === 'pan' || isSpacePressed.current) {
      return;
    }

    // 2. Rect drawing tool
    if (currentTool === 'rect') {
      setDrawingRect({ x: canvasPos.x, y: canvasPos.y, w: 0, h: 0 });
      return;
    }

    // 3. Polygon drawing tool
    if (currentTool === 'polygon') {
      if (polygonPoints.length >= 3) {
        // Check if close to first point to finish
        const first = polygonPoints[0];
        const dist = Math.hypot(canvasPos.x - first.x, canvasPos.y - first.y);
        if (dist < 15) {
          finishPolygon();
          return;
        }
      }
      setPolygonPoints((prev) => [...prev, canvasPos]);
      return;
    }

    // 4. Measure / Scale calibration
    if (currentTool === 'measure') {
      setCalibratingLine({ x1: canvasPos.x, y1: canvasPos.y, x2: canvasPos.x, y2: canvasPos.y });
      return;
    }
  };

  // Internal Mouse Move Logic (can be called from canvas or window during drag)
  const handleMouseMoveInternal = (clientX: number, clientY: number, buttons?: number) => {
    const canvasPos = screenToCanvas(clientX, clientY);
    setMouseCanvasPos(canvasPos);

    if (!isMouseDown) return;

    // Pan canvas
    if (currentTool === 'pan' || (isMouseDown && buttons === 4)) {
      if (dragStartScreen) {
        const dx = clientX - dragStartScreen.x;
        const dy = clientY - dragStartScreen.y;
        onPanChange({ x: pan.x + dx, y: pan.y + dy });
        setDragStartScreen({ x: clientX, y: clientY });
      }
      return;
    }

    // Rect drawing preview
    if (currentTool === 'rect' && dragStartCanvas) {
      const x = Math.min(dragStartCanvas.x, canvasPos.x);
      const y = Math.min(dragStartCanvas.y, canvasPos.y);
      const w = Math.abs(canvasPos.x - dragStartCanvas.x);
      const h = Math.abs(canvasPos.y - dragStartCanvas.y);
      setDrawingRect({ x, y, w, h });
      return;
    }

    // Scale measure line preview
    if (currentTool === 'measure' && calibratingLine) {
      setCalibratingLine((prev) => (prev ? { ...prev, x2: canvasPos.x, y2: canvasPos.y } : null));
      return;
    }

    // Resize active plot handle
    if (activeResizeHandle && selectedPlotIndex !== null && initialPlotGeometry && dragStartCanvas) {
      const plot = plots[selectedPlotIndex];
      if (plot.geometry.type === 'rect') {
        const initX = initialPlotGeometry.x || 0;
        const initY = initialPlotGeometry.y || 0;
        const initW = initialPlotGeometry.width || 60;
        const initH = initialPlotGeometry.height || 60;

        let newX = initX;
        let newY = initY;
        let newW = initW;
        let newH = initH;

        const dx = canvasPos.x - dragStartCanvas.x;
        const dy = canvasPos.y - dragStartCanvas.y;

        if (activeResizeHandle === 'se') {
          newW = Math.max(20, initW + dx);
          newH = Math.max(20, initH + dy);
        } else if (activeResizeHandle === 'sw') {
          newX = Math.min(initX + initW - 20, initX + dx);
          newW = Math.max(20, initW - dx);
          newH = Math.max(20, initH + dy);
        } else if (activeResizeHandle === 'ne') {
          newY = Math.min(initY + initH - 20, initY + dy);
          newW = Math.max(20, initW + dx);
          newH = Math.max(20, initH - dy);
        } else if (activeResizeHandle === 'nw') {
          newX = Math.min(initX + initW - 20, initX + dx);
          newY = Math.min(initY + initH - 20, initY + dy);
          newW = Math.max(20, initW - dx);
          newH = Math.max(20, initH - dy);
        }

        const pixelsPerFoot = layout.scaleConfig?.pixelsPerFoot || 1.5;
        const lengthFt = Math.max(10, Math.round(newH / pixelsPerFoot));
        const widthFt = Math.max(10, Math.round(newW / pixelsPerFoot));
        const areaSqFt = lengthFt * widthFt;
        const areaSqYd = Math.round((areaSqFt / 9) * 10) / 10;
        const rate = plot.ratePerUnit || 25000;

        const updatedPlots = [...plots];
        updatedPlots[selectedPlotIndex] = {
          ...plot,
          geometry: {
            type: 'rect',
            x: newX,
            y: newY,
            width: newW,
            height: newH
          },
          dimensions: { lengthFt, widthFt },
          areaSqFt,
          areaSqYd,
          askingPrice: Math.round(areaSqYd * rate)
        };
        onPlotsChange(updatedPlots);
      }
      return;
    }

    // Move existing plot
    if (isMovingPlot && selectedPlotIndex !== null && initialPlotGeometry && dragStartCanvas) {
      const plot = plots[selectedPlotIndex];
      const dx = canvasPos.x - dragStartCanvas.x;
      const dy = canvasPos.y - dragStartCanvas.y;

      const updatedPlots = [...plots];
      if (plot.geometry.type === 'rect') {
        updatedPlots[selectedPlotIndex] = {
          ...plot,
          geometry: {
            ...plot.geometry,
            x: Math.max(0, (initialPlotGeometry.x || 0) + dx),
            y: Math.max(0, (initialPlotGeometry.y || 0) + dy)
          }
        };
      } else if (plot.geometry.type === 'polygon' && initialPlotGeometry.points) {
        const pts = initialPlotGeometry.points.split(' ').map((p) => {
          const [px, py] = p.split(',').map(Number);
          return `${Math.round(px + dx)},${Math.round(py + dy)}`;
        });
        updatedPlots[selectedPlotIndex] = {
          ...plot,
          geometry: {
            ...plot.geometry,
            points: pts.join(' ')
          }
        };
      }
      onPlotsChange(updatedPlots);
      return;
    }
  };

  // Handle Mouse Move on canvas
  const handleMouseMove = (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    handleMouseMoveInternal(e.clientX, e.clientY, e.buttons);
  };

  // Handle Mouse Up
  const handleMouseUp = (e?: React.MouseEvent | MouseEvent) => {
    if (e) {
      e.stopPropagation();
      if ('preventDefault' in e && typeof e.preventDefault === 'function') {
        e.preventDefault();
      }
    }
    setIsMouseDown(false);
    setDragStartCanvas(null);
    setDragStartScreen(null);
    setActiveResizeHandle(null);
    setIsMovingPlot(false);
    setInitialPlotGeometry(null);

    // Finalize rectangle drawing
    if (currentTool === 'rect' && drawingRect) {
      if (drawingRect.w > 5 && drawingRect.h > 5) {
        const pixelsPerFoot = layout.scaleConfig?.pixelsPerFoot || 1.5;
        const lengthFt = Math.max(10, Math.round(drawingRect.h / pixelsPerFoot));
        const widthFt = Math.max(10, Math.round(drawingRect.w / pixelsPerFoot));
        const areaSqFt = lengthFt * widthFt;
        const areaSqYd = Math.round((areaSqFt / 9) * 10) / 10;
        const askingPrice = Math.round(areaSqYd * 25000);

        const newPlot: LayoutPlotMapping = {
          plotNumber: getNextPlotNumber(),
          sector: layout.projectName || 'Green Valley',
          geometry: {
            type: 'rect',
            x: drawingRect.x,
            y: drawingRect.y,
            width: drawingRect.w,
            height: drawingRect.h
          },
          dimensions: { lengthFt, widthFt },
          areaSqFt,
          areaSqYd,
          askingPrice,
          ratePerUnit: 25000,
          status: 'available',
          facing: 'North'
        };

        const updated = [...plots, newPlot];
        onPlotsChange(updated);
        onSelectPlot(updated.length - 1);
      }
      setDrawingRect(null);
    }

    // Finalize Scale Measure
    if (currentTool === 'measure' && calibratingLine) {
      const distPx = Math.hypot(
        calibratingLine.x2 - calibratingLine.x1,
        calibratingLine.y2 - calibratingLine.y1
      );
      if (distPx > 20) {
        const inputFt = prompt(
          `Measured reference line length: ${Math.round(distPx)} pixels.\nEnter actual real-world length in feet (e.g. 40 for a 40ft road):`,
          '40'
        );
        const feet = parseFloat(inputFt || '');
        if (!isNaN(feet) && feet > 0) {
          const ppf = Math.round((distPx / feet) * 100) / 100;
          onScaleCalibrated(ppf);
        }
      }
      setCalibratingLine(null);
    }
  };

  // Keep refs synchronized to latest functions
  handleMouseMoveRef.current = handleMouseMoveInternal;
  handleMouseUpRef.current = handleMouseUp;

  // Window-level mouse listeners when dragging/drawing to prevent event leakage to outer UI (like Sidebar)
  useEffect(() => {
    if (!isMouseDown) return;

    const onWindowMouseMove = (e: MouseEvent) => {
      if (handleMouseMoveRef.current) {
        handleMouseMoveRef.current(e.clientX, e.clientY, e.buttons);
      }
    };

    const onWindowMouseUp = (e: MouseEvent) => {
      e.stopPropagation();
      e.preventDefault();
      if (handleMouseUpRef.current) {
        handleMouseUpRef.current(e);
      }
    };

    window.addEventListener('mousemove', onWindowMouseMove);
    window.addEventListener('mouseup', onWindowMouseUp, { capture: true });

    return () => {
      window.removeEventListener('mousemove', onWindowMouseMove);
      window.removeEventListener('mouseup', onWindowMouseUp, { capture: true });
    };
  }, [isMouseDown]);

  // Finish polygon drawing
  const finishPolygon = () => {
    if (polygonPoints.length < 3) return;
    const ptsString = polygonPoints.map((p) => `${p.x},${p.y}`).join(' ');

    const xs = polygonPoints.map((p) => p.x);
    const ys = polygonPoints.map((p) => p.y);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);
    const w = maxX - minX;
    const h = maxY - minY;

    const pixelsPerFoot = layout.scaleConfig?.pixelsPerFoot || 1.5;
    const lengthFt = Math.max(10, Math.round(h / pixelsPerFoot));
    const widthFt = Math.max(10, Math.round(w / pixelsPerFoot));
    const areaSqFt = Math.round(lengthFt * widthFt * 0.9);
    const areaSqYd = Math.round((areaSqFt / 9) * 10) / 10;
    const askingPrice = Math.round(areaSqYd * 25000);

    const newPlot: LayoutPlotMapping = {
      plotNumber: getNextPlotNumber(),
      sector: layout.projectName || 'Green Valley',
      geometry: {
        type: 'polygon',
        points: ptsString
      },
      dimensions: { lengthFt, widthFt },
      areaSqFt,
      areaSqYd,
      askingPrice,
      ratePerUnit: 25000,
      status: 'available',
      facing: 'North'
    };

    const updated = [...plots, newPlot];
    onPlotsChange(updated);
    onSelectPlot(updated.length - 1);
    setPolygonPoints([]);
  };

  // Double click finishes polygon
  const handleDoubleClick = () => {
    if (currentTool === 'polygon') {
      finishPolygon();
    }
  };

  // Keyboard Delete & Escape & Spacebar Pan
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement).tagName)) {
        e.preventDefault();
        isSpacePressed.current = true;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        setPolygonPoints([]);
        setDrawingRect(null);
        setCalibratingLine(null);
        onSelectPlot(null);
      }
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        isSpacePressed.current = false;
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [onSelectPlot]);

  // Color mapper for statuses
  const getStatusColor = (status: PlotStatus) => {
    switch (status) {
      case 'available':
        return { fill: '#10b981', stroke: '#059669', border: '#34d399' };
      case 'reserved':
        return { fill: '#f59e0b', stroke: '#d97706', border: '#fbbf24' };
      case 'sold':
        return { fill: '#ef4444', stroke: '#dc2626', border: '#f87171' };
      case 'blocked':
        return { fill: '#64748b', stroke: '#475569', border: '#94a3b8' };
    }
  };

  // Mouse wheel and precision touchpad zooming centered on cursor
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();

      setIsWheelZooming(true);
      if (wheelTimeoutRef.current) {
        clearTimeout(wheelTimeoutRef.current);
      }
      wheelTimeoutRef.current = setTimeout(() => {
        setIsWheelZooming(false);
      }, 140);

      const rect = container.getBoundingClientRect();
      const offsetX = e.clientX - (rect.left + rect.width / 2);
      const offsetY = e.clientY - (rect.top + rect.height / 2);

      let scaleFactor: number;
      if (e.ctrlKey) {
        // Touchpad pinch-to-zoom (browsers set ctrlKey=true on trackpad pinch)
        scaleFactor = Math.exp(-e.deltaY * 0.012);
      } else {
        // Mouse scroll wheel up (zoom in) / down (zoom out) or smooth trackpad two-finger scroll
        if (Math.abs(e.deltaY) < 40) {
          scaleFactor = Math.exp(-e.deltaY * 0.006);
        } else {
          scaleFactor = e.deltaY < 0 ? 1.15 : 0.87;
        }
      }

      const MIN_ZOOM = 0.2;
      const MAX_ZOOM = 5.0;
      const currentZoom = zoomRef.current;
      const currentPan = panRef.current;

      const newZoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, currentZoom * scaleFactor));
      if (Math.abs(newZoom - currentZoom) < 0.001) return;

      const actualFactor = newZoom / currentZoom;
      const newPan = {
        x: Math.round(currentPan.x - (offsetX - currentPan.x) * (actualFactor - 1)),
        y: Math.round(currentPan.y - (offsetY - currentPan.y) * (actualFactor - 1))
      };

      onZoomChange(newZoom);
      onPanChange(newPan);
    };

    container.addEventListener('wheel', handleWheel, { passive: false });
    return () => {
      container.removeEventListener('wheel', handleWheel);
      if (wheelTimeoutRef.current) {
        clearTimeout(wheelTimeoutRef.current);
      }
    };
  }, [onZoomChange, onPanChange]);

  // Touchscreen two-finger pinch-to-zoom handlers (mobile/tablet/touch displays)
  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 2) {
      e.preventDefault();
      const t1 = e.touches[0];
      const t2 = e.touches[1];
      const dist = Math.hypot(t1.clientX - t2.clientX, t1.clientY - t2.clientY);
      touchPinchDist.current = dist;
      touchPinchZoom.current = zoom;
      touchPinchPan.current = pan;
      if (containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect();
        touchPinchCenter.current = {
          x: (t1.clientX + t2.clientX) / 2 - (rect.left + rect.width / 2),
          y: (t1.clientY + t2.clientY) / 2 - (rect.top + rect.height / 2)
        };
      }
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (e.touches.length === 2 && touchPinchDist.current !== null && touchPinchCenter.current) {
      e.preventDefault();
      const t1 = e.touches[0];
      const t2 = e.touches[1];
      const dist = Math.hypot(t1.clientX - t2.clientX, t1.clientY - t2.clientY);
      const factor = dist / touchPinchDist.current;
      const MIN_ZOOM = 0.2;
      const MAX_ZOOM = 5.0;
      const newZoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, touchPinchZoom.current * factor));
      const actualFactor = newZoom / touchPinchZoom.current;
      const center = touchPinchCenter.current;
      const initPan = touchPinchPan.current;

      const newPan = {
        x: Math.round(initPan.x - (center.x - initPan.x) * (actualFactor - 1)),
        y: Math.round(initPan.y - (center.y - initPan.y) * (actualFactor - 1))
      };

      onZoomChange(newZoom);
      onPanChange(newPan);
    }
  };

  const handleTouchEnd = () => {
    touchPinchDist.current = null;
    touchPinchCenter.current = null;
  };

  return (
    <div
      ref={containerRef}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onClick={(e) => {
        e.stopPropagation();
        e.preventDefault();
      }}
      onDoubleClick={handleDoubleClick}
      onDragStart={(e) => e.preventDefault()}
      className={`relative flex-1 w-full h-full overflow-hidden bg-slate-950 select-none touch-none overscroll-contain ${
        currentTool === 'pan'
          ? isMouseDown
            ? 'cursor-grabbing'
            : 'cursor-grab'
          : currentTool === 'rect' || currentTool === 'polygon'
          ? 'cursor-crosshair'
          : 'cursor-default'
      }`}
    >
      {/* SVG Canvas */}
      <svg
        ref={svgRef}
        viewBox={`0 0 ${canvasWidth} ${canvasHeight}`}
        className="w-full h-full"
        onDragStart={(e) => e.preventDefault()}
        onClick={(e) => {
          e.stopPropagation();
          e.preventDefault();
        }}
        style={{
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
          transformOrigin: '50% 50%',
          transition: 'none'
        }}
      >
        <defs>
          {/* Grid pattern */}
          <pattern id="studioGrid" width="40" height="40" patternUnits="userSpaceOnUse">
            <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#1e293b" strokeWidth="0.7" strokeOpacity="0.35" />
          </pattern>
          {/* Reserved diagonal pattern */}
          <pattern id="studioReserved" width="8" height="8" patternUnits="userSpaceOnUse">
            <path d="M-1,1 l2,-2 M0,8 l8,-8 M7,9 l2,-2" stroke="#d97706" strokeWidth="1" strokeOpacity="0.45" />
          </pattern>
          {/* Sold cross pattern */}
          <pattern id="studioSold" width="8" height="8" patternUnits="userSpaceOnUse">
            <path d="M 0 0 L 8 8 M 8 0 L 0 8" stroke="#ef4444" strokeWidth="0.8" strokeOpacity="0.3" />
          </pattern>
        </defs>

        {/* Canvas background base */}
        <rect x="0" y="0" width={canvasWidth} height={canvasHeight} fill="#0b0f19" />
        <rect x="0" y="0" width={canvasWidth} height={canvasHeight} fill="url(#studioGrid)" />

        {/* Blueprint image background if loaded */}
        {layout.mapImage && layout.mapImage.url && (
          <image
            href={layout.mapImage.url}
            x="0"
            y="0"
            width={canvasWidth}
            height={canvasHeight}
            opacity={bgOpacity}
            preserveAspectRatio="none"
            onDragStart={(e) => e.preventDefault()}
          />
        )}

        {/* Drawn Plots */}
        {plots.map((plot, idx) => {
          const isSelected = idx === selectedPlotIndex;
          const colors = getStatusColor(plot.status);

          let rectX = 0;
          let rectY = 0;
          let rectW = 0;
          let rectH = 0;

          if (plot.geometry.type === 'rect') {
            rectX = plot.geometry.x || 0;
            rectY = plot.geometry.y || 0;
            rectW = plot.geometry.width || 80;
            rectH = plot.geometry.height || 60;
          }

          const isRect = plot.geometry.type === 'rect';

          return (
            <g
              key={plot.id || `plot_${idx}`}
              style={{ pointerEvents: currentTool === 'select' ? 'auto' : 'none' }}
              onClick={(e) => {
                e.stopPropagation();
                e.preventDefault();
                if (currentTool === 'select') {
                  onSelectPlot(idx);
                }
              }}
              onMouseDown={(e) => {
                e.stopPropagation();
                e.preventDefault();
                if (e.button !== 0) return;
                const canvasPos = screenToCanvas(e.clientX, e.clientY);
                if (currentTool === 'select') {
                  onSelectPlot(idx);
                  setIsMovingPlot(true);
                  setInitialPlotGeometry(JSON.parse(JSON.stringify(plot.geometry)));
                  setDragStartCanvas(canvasPos);
                  setDragStartScreen({ x: e.clientX, y: e.clientY });
                  setIsMouseDown(true);
                }
              }}
              className="cursor-pointer group"
            >
              {isRect ? (
                <rect
                  x={rectX}
                  y={rectY}
                  width={rectW}
                  height={rectH}
                  fill={colors.fill}
                  fillOpacity={isSelected ? 0.45 : 0.28}
                  stroke={isSelected ? '#38bdf8' : colors.stroke}
                  strokeWidth={isSelected ? 2.5 : 1.5}
                  strokeDasharray={plot.status === 'blocked' ? '4,3' : 'none'}
                  rx="3"
                />
              ) : (
                <polygon
                  points={plot.geometry.points || ''}
                  fill={colors.fill}
                  fillOpacity={isSelected ? 0.45 : 0.28}
                  stroke={isSelected ? '#38bdf8' : colors.stroke}
                  strokeWidth={isSelected ? 2.5 : 1.5}
                  strokeDasharray={plot.status === 'blocked' ? '4,3' : 'none'}
                />
              )}

              {/* Status overlay pattern */}
              {plot.status === 'reserved' && isRect && (
                <rect
                  x={rectX}
                  y={rectY}
                  width={rectW}
                  height={rectH}
                  fill="url(#studioReserved)"
                  pointerEvents="none"
                />
              )}
              {plot.status === 'sold' && isRect && (
                <rect
                  x={rectX}
                  y={rectY}
                  width={rectW}
                  height={rectH}
                  fill="url(#studioSold)"
                  pointerEvents="none"
                />
              )}

              {/* Plot label in center */}
              {(() => {
                let pMinX = 0, pMaxX = 0, pMinY = 0, pMaxY = 0;
                if (isRect) {
                  pMinX = rectX;
                  pMaxX = rectX + rectW;
                  pMinY = rectY;
                  pMaxY = rectY + rectH;
                } else if (plot.geometry.points) {
                  const pts = plot.geometry.points.split(' ').map((p) => p.split(',').map(Number));
                  const xs = pts.map((p) => (isNaN(p[0]) ? 0 : p[0]));
                  const ys = pts.map((p) => (isNaN(p[1]) ? 0 : p[1]));
                  pMinX = Math.min(...xs);
                  pMaxX = Math.max(...xs);
                  pMinY = Math.min(...ys);
                  pMaxY = Math.max(...ys);
                }
                const pW = Math.max(12, pMaxX - pMinX);
                const pH = Math.max(12, pMaxY - pMinY);
                const pCenterX = pMinX + pW / 2;
                const pCenterY = pMinY + pH / 2;

                const labelFontSize = Math.max(9, Math.min(14, Math.min(pW / 4.2, pH / 2.6)));
                const showSub = pH >= 36 && pW >= 42;
                const badgeW = Math.max(28, Math.min(pW - 4, (plot.plotNumber.length * labelFontSize * 0.72) + 12));
                const badgeH = showSub ? labelFontSize * 2.3 + 4 : labelFontSize + 6;

                return (
                  <g pointerEvents="none">
                    {/* Backdrop pill for crystal-clear readability */}
                    <rect
                      x={pCenterX - badgeW / 2}
                      y={pCenterY - badgeH / 2}
                      width={badgeW}
                      height={badgeH}
                      rx="3.5"
                      fill="#090d16"
                      fillOpacity="0.88"
                      stroke={isSelected ? '#38bdf8' : '#334155'}
                      strokeWidth="0.9"
                    />

                    <text
                      x={pCenterX}
                      y={showSub ? pCenterY - badgeH * 0.22 : pCenterY}
                      fill="#ffffff"
                      fontSize={labelFontSize}
                      fontWeight="bold"
                      fontFamily="system-ui, -apple-system, sans-serif"
                      textAnchor="middle"
                      dominantBaseline="central"
                      className="select-none"
                    >
                      {plot.plotNumber}
                    </text>

                    {showSub && (
                      <text
                        x={pCenterX}
                        y={pCenterY + badgeH * 0.24}
                        fill={
                          plot.status === 'available'
                            ? '#34d399'
                            : plot.status === 'reserved'
                            ? '#fbbf24'
                            : plot.status === 'sold'
                            ? '#f87171'
                            : '#94a3b8'
                        }
                        fontSize={Math.max(7.5, labelFontSize * 0.72)}
                        fontWeight="600"
                        fontFamily="monospace"
                        textAnchor="middle"
                        dominantBaseline="central"
                        className="select-none"
                      >
                        {plot.areaSqYd} yd²
                      </text>
                    )}
                  </g>
                );
              })()}

              {/* Selection Bounding Box & Corner Handles for Rect */}
              {isSelected && isRect && (
                <g>
                  {/* Selection border */}
                  <rect
                    x={rectX - 2}
                    y={rectY - 2}
                    width={rectW + 4}
                    height={rectH + 4}
                    fill="none"
                    stroke="#0284c7"
                    strokeWidth="1.5"
                    strokeDasharray="4,2"
                    pointerEvents="none"
                  />
                  {/* NW handle */}
                  <rect
                    x={rectX - 5}
                    y={rectY - 5}
                    width="10"
                    height="10"
                    fill="#38bdf8"
                    stroke="#0f172a"
                    strokeWidth="1.5"
                    className="cursor-nwse-resize"
                    onMouseDown={(e) => {
                      e.stopPropagation();
                      e.preventDefault();
                      setActiveResizeHandle('nw');
                      setInitialPlotGeometry(JSON.parse(JSON.stringify(plot.geometry)));
                      setDragStartCanvas(screenToCanvas(e.clientX, e.clientY));
                      setIsMouseDown(true);
                    }}
                  />
                  {/* NE handle */}
                  <rect
                    x={rectX + rectW - 5}
                    y={rectY - 5}
                    width="10"
                    height="10"
                    fill="#38bdf8"
                    stroke="#0f172a"
                    strokeWidth="1.5"
                    className="cursor-nesw-resize"
                    onMouseDown={(e) => {
                      e.stopPropagation();
                      e.preventDefault();
                      setActiveResizeHandle('ne');
                      setInitialPlotGeometry(JSON.parse(JSON.stringify(plot.geometry)));
                      setDragStartCanvas(screenToCanvas(e.clientX, e.clientY));
                      setIsMouseDown(true);
                    }}
                  />
                  {/* SE handle */}
                  <rect
                    x={rectX + rectW - 5}
                    y={rectY + rectH - 5}
                    width="10"
                    height="10"
                    fill="#38bdf8"
                    stroke="#0f172a"
                    strokeWidth="1.5"
                    className="cursor-nwse-resize"
                    onMouseDown={(e) => {
                      e.stopPropagation();
                      e.preventDefault();
                      setActiveResizeHandle('se');
                      setInitialPlotGeometry(JSON.parse(JSON.stringify(plot.geometry)));
                      setDragStartCanvas(screenToCanvas(e.clientX, e.clientY));
                      setIsMouseDown(true);
                    }}
                  />
                  {/* SW handle */}
                  <rect
                    x={rectX - 5}
                    y={rectY + rectH - 5}
                    width="10"
                    height="10"
                    fill="#38bdf8"
                    stroke="#0f172a"
                    strokeWidth="1.5"
                    className="cursor-nesw-resize"
                    onMouseDown={(e) => {
                      e.stopPropagation();
                      e.preventDefault();
                      setActiveResizeHandle('sw');
                      setInitialPlotGeometry(JSON.parse(JSON.stringify(plot.geometry)));
                      setDragStartCanvas(screenToCanvas(e.clientX, e.clientY));
                      setIsMouseDown(true);
                    }}
                  />
                </g>
              )}
            </g>
          );
        })}

        {/* Rectangle Drawing Preview */}
        {drawingRect && (
          <g pointerEvents="none">
            <rect
              x={drawingRect.x}
              y={drawingRect.y}
              width={drawingRect.w}
              height={drawingRect.h}
              fill="#10b981"
              fillOpacity="0.3"
              stroke="#10b981"
              strokeWidth="2"
              strokeDasharray="4,2"
              rx="2"
            />
            <text
              x={drawingRect.x + drawingRect.w / 2}
              y={drawingRect.y + drawingRect.h / 2}
              fill="#ffffff"
              fontSize="11"
              fontWeight="bold"
              textAnchor="middle"
              dominantBaseline="middle"
            >
              {Math.round(drawingRect.w)} × {Math.round(drawingRect.h)}
            </text>
          </g>
        )}

        {/* Polygon Drawing In-Progress Vertices */}
        {polygonPoints.length > 0 && (
          <g pointerEvents="none">
            {/* Completed segments */}
            <polyline
              points={polygonPoints.map((p) => `${p.x},${p.y}`).join(' ')}
              fill="none"
              stroke="#38bdf8"
              strokeWidth="2"
            />
            {/* Guide to cursor */}
            {mouseCanvasPos && (
              <line
                x1={polygonPoints[polygonPoints.length - 1].x}
                y1={polygonPoints[polygonPoints.length - 1].y}
                x2={mouseCanvasPos.x}
                y2={mouseCanvasPos.y}
                stroke="#38bdf8"
                strokeWidth="1.5"
                strokeDasharray="4,3"
              />
            )}
            {/* Vertices */}
            {polygonPoints.map((pt, i) => (
              <circle
                key={i}
                cx={pt.x}
                cy={pt.y}
                r={i === 0 ? 5 : 3.5}
                fill={i === 0 ? '#10b981' : '#38bdf8'}
                stroke="#0f172a"
                strokeWidth="1.5"
              />
            ))}
          </g>
        )}

        {/* Scale Calibration Reference Line */}
        {calibratingLine && (
          <g pointerEvents="none">
            <line
              x1={calibratingLine.x1}
              y1={calibratingLine.y1}
              x2={calibratingLine.x2}
              y2={calibratingLine.y2}
              stroke="#f59e0b"
              strokeWidth="2.5"
            />
            <circle cx={calibratingLine.x1} cy={calibratingLine.y1} r="4" fill="#f59e0b" />
            <circle cx={calibratingLine.x2} cy={calibratingLine.y2} r="4" fill="#f59e0b" />
          </g>
        )}
      </svg>

      {/* Floating Instructions Banner when drawing polygon */}
      {currentTool === 'polygon' && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 bg-slate-900/90 border border-slate-700 text-xs text-slate-200 px-4 py-1.5 rounded-full shadow-xl pointer-events-none backdrop-blur-md">
          {polygonPoints.length === 0 ? (
            <span>Click on canvas to place initial vertex</span>
          ) : (
            <span>
              Placed {polygonPoints.length} vertices. Click initial vertex or double-click to close. (Esc to cancel)
            </span>
          )}
        </div>
      )}

      {/* Floating Instructions Banner when measuring scale */}
      {currentTool === 'measure' && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 bg-amber-950/90 border border-amber-600 text-xs text-amber-200 px-4 py-1.5 rounded-full shadow-xl pointer-events-none backdrop-blur-md">
          Drag along a known dimension (e.g. road width = 40 ft) to calibrate layout scale
        </div>
      )}

      {/* Canvas Dimensions & Scale Pill in bottom left */}
      <div className="absolute bottom-3 left-3 bg-slate-900/80 border border-slate-800 text-[11px] text-slate-400 px-3 py-1 rounded-lg backdrop-blur-sm pointer-events-none flex items-center gap-3">
        <span>Canvas: {canvasWidth} × {canvasHeight} px</span>
        <span>•</span>
        <span>Scale: {layout.scaleConfig?.pixelsPerFoot || 1.5} px/ft</span>
      </div>
    </div>
  );
};
