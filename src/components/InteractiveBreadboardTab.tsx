import React, { useEffect, useRef, useState } from 'react';
import { CpuState } from '../engine/cpu';
import { Trit, tritsToDecimal, tritsToString } from '../engine/ternary';
import { HardwareBlueprintTab } from './HardwareBlueprintTab';
import {
  BOARD_CONFIGS,
  BoardHoleCoord,
  BoardId,
  RACK_ICS,
  RACK_LEDS,
  RACK_PASSIVES,
  RACK_WIRES,
  RackWireSegment,
  RackWireSpec,
  WireCategory,
} from './multiBoardData';
import {
  Play,
  Pause,
  StepForward,
  FastForward,
  RotateCcw,
  Download,
  Image as ImageIcon,
  Zap,
  CircuitBoard,
  Cpu,
  Cable,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Minimize2,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  Eye,
  EyeOff,
} from 'lucide-react';

interface InteractiveBreadboardTabProps {
  cpu: CpuState;
  notation: 'plusminus' | 'T01';
  isRunning: boolean;
  onStepMicro: () => void;
  onStepInstruction: () => void;
  onToggleRun: () => void;
  onReset: () => void;
  onToggleRegisterTrit: (
    reg: 'AR' | 'PC' | 'DR' | 'AC' | 'IR' | 'TR' | 'INPR' | 'OUTR' | 'SP',
    idx: number
  ) => void;
}

const CANVAS_W = 2460;
const CANVAS_H = 1350;

const BOARD_W = 1045;
const BOARD_H = 495;
const COL_START_X = 48;
const HOLE_DX = 15.4;

const ROW_LOCAL_Y: Record<BoardHoleCoord['row'], number> = {
  TOP_POS: 28,
  TOP_GND: 50,
  J: 102,
  I: 122,
  H: 142,
  G: 162,
  F: 182,
  E: 266,
  D: 286,
  C: 306,
  B: 326,
  A: 346,
  BOT_POS: 404,
  BOT_NEG: 426,
};

function getGlobalHoleXY(coord: BoardHoleCoord): { x: number; y: number } {
  const b = BOARD_CONFIGS[coord.board];
  const clampedCol = Math.max(1, Math.min(63, coord.col));
  return {
    x: b.originX + COL_START_X + (clampedCol - 1) * HOLE_DX,
    y: b.originY + (ROW_LOCAL_Y[coord.row] ?? 182),
  };
}

function getLocalColX(board: BoardId, col: number): number {
  const b = BOARD_CONFIGS[board];
  return b.originX + COL_START_X + (col - 1) * HOLE_DX;
}

function getLocalRowY(board: BoardId, row: BoardHoleCoord['row']): number {
  const b = BOARD_CONFIGS[board];
  return b.originY + ROW_LOCAL_Y[row];
}

function formatTritSymbol(t: Trit, notation: 'plusminus' | 'T01'): string {
  if (t === 1) return notation === 'plusminus' ? '+1' : '1';
  if (t === -1) return notation === 'plusminus' ? '-1' : 'T';
  return '0';
}

function formatTritVoltage(t: Trit): string {
  if (t === 1) return '+5.0V';
  if (t === -1) return '-5.0V';
  return '0.0V';
}

/**
 * Generates a crisp, Safari-compatible Orthogonal (Manhattan 90-degree) SVG Path with rounded corners (r=5px).
 * Eliminates all diagonal spaghetti lines by routing through dedicated horizontal or vertical cable ducts.
 */
function buildOrthogonalPath(seg: RackWireSegment): {
  d: string;
  labelX: number;
  labelY: number;
  p1: { x: number; y: number };
  p2: { x: number; y: number };
} {
  const p1 = getGlobalHoleXY(seg.from);
  const p2 = getGlobalHoleXY(seg.to);

  let pts: Array<{ x: number; y: number }> = [];

  if (seg.routingMode === 'direct-ortho') {
    if (Math.abs(p1.x - p2.x) < 1 || Math.abs(p1.y - p2.y) < 1) {
      pts = [p1, p2];
    } else {
      const midY = (p1.y + p2.y) / 2;
      pts = [p1, { x: p1.x, y: midY }, { x: p2.x, y: midY }, p2];
    }
  } else if (seg.routingMode === 'vertical-duct') {
    const dx = seg.ductX ?? 28;
    pts = [p1, { x: dx, y: p1.y }, { x: dx, y: p2.y }, p2];
  } else if (seg.routingMode === 'local-channel') {
    const channelY = p1.y + (seg.localOffsetPx ?? -12);
    pts = [p1, { x: p1.x, y: channelY }, { x: p2.x, y: channelY }, p2];
  } else {
    // 'horizontal-duct' (Default for 9-Trit Bus Trunk & Inter-Board Control Duct)
    const dy = seg.ductY ?? 640;
    pts = [p1, { x: p1.x, y: dy }, { x: p2.x, y: dy }, p2];
  }

  // Convert polyline points into a smooth 90-degree orthogonal SVG path with small corner radius r=5
  if (pts.length === 2) {
    return {
      d: `M ${pts[0].x} ${pts[0].y} L ${pts[1].x} ${pts[1].y}`,
      labelX: (pts[0].x + pts[1].x) / 2,
      labelY: (pts[0].y + pts[1].y) / 2,
      p1,
      p2,
    };
  }

  const r = 5;
  let d = `M ${pts[0].x} ${pts[0].y}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const prev = pts[i - 1];
    const curr = pts[i];
    const next = pts[i + 1];

    const v1x = curr.x - prev.x;
    const v1y = curr.y - prev.y;
    const len1 = Math.hypot(v1x, v1y);

    const v2x = next.x - curr.x;
    const v2y = next.y - curr.y;
    const len2 = Math.hypot(v2x, v2y);

    if (len1 < r * 2 || len2 < r * 2) {
      d += ` L ${curr.x} ${curr.y}`;
    } else {
      const startArcX = curr.x - (v1x / len1) * r;
      const startArcY = curr.y - (v1y / len1) * r;
      const endArcX = curr.x + (v2x / len2) * r;
      const endArcY = curr.y + (v2y / len2) * r;
      d += ` L ${startArcX.toFixed(1)} ${startArcY.toFixed(1)} Q ${curr.x.toFixed(
        1
      )} ${curr.y.toFixed(1)} ${endArcX.toFixed(1)} ${endArcY.toFixed(1)}`;
    }
  }
  const last = pts[pts.length - 1];
  d += ` L ${last.x} ${last.y}`;

  // Label position on the middle trunk segment
  const midA = pts[1];
  const midB = pts[2];
  return {
    d,
    labelX: (midA.x + midB.x) / 2,
    labelY: (midA.y + midB.y) / 2,
    p1,
    p2,
  };
}

export const InteractiveBreadboardTab: React.FC<InteractiveBreadboardTabProps> = ({
  cpu,
  notation,
  isRunning,
  onStepMicro,
  onStepInstruction,
  onToggleRun,
  onReset,
  onToggleRegisterTrit,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const fullscreenContainerRef = useRef<HTMLDivElement | null>(null);

  const [viewMode, setViewMode] = useState<'breadboard' | 'schematic'>('breadboard');
  const [wireCategory, setWireCategory] = useState<WireCategory>('ALL');
  const [selectedWireId, setSelectedWireId] = useState<string>('BUS-00');
  const [focusedBoard, setFocusedBoard] = useState<'ALL' | BoardId>('ALL');
  const [showInspectorPanel, setShowInspectorPanel] = useState<boolean>(true);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

  // Zoom & Pan state for the 2460x1350 4-Breadboard Workbench SVG
  const [zoom, setZoom] = useState<number>(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [dragStart, setDragStart] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  // Touch Pinch-to-Zoom & Swipe state for Mobile / Tablet
  const touchStartDistRef = useRef<number | null>(null);
  const touchStartZoomRef = useRef<number>(1);
  const touchSwipeStartXRef = useRef<number | null>(null);

  // Sync mobile default board focus on narrow viewports (< 768px)
  useEffect(() => {
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      handleFocusBoard('BB1');
    }
  }, []);

  // Fullscreen ESC & HTML5 fullscreenchange listener
  useEffect(() => {
    const handleFsChange = () => {
      const docAny = document as Document & { webkitFullscreenElement?: Element };
      const fsEl = document.fullscreenElement || docAny.webkitFullscreenElement;
      if (!fsEl && isFullscreen) {
        // Keep CSS fullscreen if triggered fallback, or exit if exited via ESC from native fullscreen
        setIsFullscreen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isFullscreen) {
        exitFullscreenMode();
      }
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    document.addEventListener('webkitfullscreenchange', handleFsChange);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('fullscreenchange', handleFsChange);
      document.removeEventListener('webkitfullscreenchange', handleFsChange);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isFullscreen]);

  const enterFullscreenMode = async () => {
    setIsFullscreen(true);
    try {
      const el = fullscreenContainerRef.current as
        | (HTMLDivElement & { webkitRequestFullscreen?: () => Promise<void> })
        | null;
      if (el?.requestFullscreen) {
        await el.requestFullscreen();
      } else if (el?.webkitRequestFullscreen) {
        await el.webkitRequestFullscreen();
      }
    } catch {
      // Fallback CSS 100vw x 100vh mode is already active via isFullscreen = true
    }
  };

  const exitFullscreenMode = async () => {
    setIsFullscreen(false);
    try {
      const docAny = document as Document & {
        webkitExitFullscreen?: () => Promise<void>;
        webkitFullscreenElement?: Element;
      };
      if (document.fullscreenElement && document.exitFullscreen) {
        await document.exitFullscreen();
      } else if (docAny.webkitFullscreenElement && docAny.webkitExitFullscreen) {
        await docAny.webkitExitFullscreen();
      }
    } catch {
      // Ignore
    }
  };

  const toggleFullscreenMode = () => {
    if (isFullscreen) exitFullscreenMode();
    else enterFullscreenMode();
  };

  const filteredWires = RACK_WIRES.filter(
    (w) => wireCategory === 'ALL' || w.category === wireCategory
  );

  const selectedWire: RackWireSpec =
    RACK_WIRES.find((w) => w.id === selectedWireId) || RACK_WIRES[0];

  const handleFocusBoard = (target: 'ALL' | BoardId) => {
    setFocusedBoard(target);
    if (target === 'ALL') {
      setZoom(1);
      setPan({ x: 0, y: 0 });
      return;
    }
    const cfg = BOARD_CONFIGS[target];
    setZoom(2.15);
    setPan({
      x: Math.max(0, Math.min(CANVAS_W - CANVAS_W / 2.15, cfg.originX - 35)),
      y: Math.max(0, Math.min(CANVAS_H - CANVAS_H / 2.15, cfg.originY - 45)),
    });
  };

  const handleCycleMobileBoard = (dir: -1 | 1) => {
    const order: BoardId[] = ['BB1', 'BB2', 'BB3', 'BB4'];
    const currentIdx = focusedBoard === 'ALL' ? 0 : order.indexOf(focusedBoard);
    const nextIdx = (currentIdx + dir + order.length) % order.length;
    handleFocusBoard(order[nextIdx]);
  };

  const handleZoomIn = () => setZoom((z) => Math.min(4.5, +(z + 0.35).toFixed(2)));
  const handleZoomOut = () => {
    setZoom((z) => {
      const next = Math.max(1, +(z - 0.35).toFixed(2));
      if (next === 1) setPan({ x: 0, y: 0 });
      return next;
    });
  };
  const handleResetZoom = () => {
    setFocusedBoard('ALL');
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (e.ctrlKey || e.metaKey || zoom > 1 || isFullscreen) {
      e.preventDefault();
      if (e.deltaY < 0) handleZoomIn();
      else handleZoomOut();
    }
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    setIsDragging(true);
    setDragStart({ x: e.clientX - pan.x, y: e.clientY - pan.y });
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    const dx = e.clientX - dragStart.x;
    const dy = e.clientY - dragStart.y;
    setPan({
      x: Math.max(0, Math.min(CANVAS_W - CANVAS_W / zoom, dx)),
      y: Math.max(0, Math.min(CANVAS_H - CANVAS_H / zoom, dy)),
    });
  };

  const handleMouseUp = () => setIsDragging(false);

  // Touch Pinch-to-Zoom & Pan / Swipe handlers for Mobile & Tablet
  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2) {
      const dist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
      touchStartDistRef.current = dist;
      touchStartZoomRef.current = zoom;
    } else if (e.touches.length === 1) {
      touchSwipeStartXRef.current = e.touches[0].clientX;
      setIsDragging(true);
      setDragStart({
        x: e.touches[0].clientX - pan.x,
        y: e.touches[0].clientY - pan.y,
      });
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2 && touchStartDistRef.current !== null) {
      const dist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
      const scale = dist / touchStartDistRef.current;
      const nextZoom = Math.max(1, Math.min(4.5, +(touchStartZoomRef.current * scale).toFixed(2)));
      setZoom(nextZoom);
    } else if (e.touches.length === 1 && isDragging && zoom > 1) {
      const dx = e.touches[0].clientX - dragStart.x;
      const dy = e.touches[0].clientY - dragStart.y;
      setPan({
        x: Math.max(0, Math.min(CANVAS_W - CANVAS_W / zoom, dx)),
        y: Math.max(0, Math.min(CANVAS_H - CANVAS_H / zoom, dy)),
      });
    }
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (
      touchSwipeStartXRef.current !== null &&
      e.changedTouches.length === 1 &&
      typeof window !== 'undefined' &&
      window.innerWidth < 768
    ) {
      const deltaX = e.changedTouches[0].clientX - touchSwipeStartXRef.current;
      if (Math.abs(deltaX) > 75) {
        handleCycleMobileBoard(deltaX < 0 ? 1 : -1);
      }
    }
    touchStartDistRef.current = null;
    touchSwipeStartXRef.current = null;
    setIsDragging(false);
  };

  const handlePrevWire = () => {
    const list = filteredWires.length > 0 ? filteredWires : RACK_WIRES;
    const idx = list.findIndex((w) => w.id === selectedWire.id);
    const prevIdx = idx <= 0 ? list.length - 1 : idx - 1;
    setSelectedWireId(list[prevIdx].id);
  };

  const handleNextWire = () => {
    const list = filteredWires.length > 0 ? filteredWires : RACK_WIRES;
    const idx = list.findIndex((w) => w.id === selectedWire.id);
    const nextIdx = idx >= list.length - 1 ? 0 : idx + 1;
    setSelectedWireId(list[nextIdx].id);
  };

  const handleExportSvg = () => {
    if (!svgRef.current) return;
    const clone = svgRef.current.cloneNode(true) as SVGSVGElement;
    clone.setAttribute('viewBox', `0 0 ${CANVAS_W} ${CANVAS_H}`);
    clone.setAttribute('width', '3840');
    clone.setAttribute('height', '2160');
    const serializer = new XMLSerializer();
    let source = serializer.serializeToString(clone);
    if (!source.match(/^<svg[^>]+xmlns="http:\/\/www\.w3\.org\/2000\/svg"/)) {
      source = source.replace(/^<svg/, '<svg xmlns="http://www.w3.org/2000/svg"');
    }
    const blob = new Blob(['<?xml version="1.0" standalone="no"?>\r\n', source], {
      type: 'image/svg+xml;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mano_ternary_4x_mb102_orthogonal_${viewMode}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExport4KPng = () => {
    if (!svgRef.current) return;
    const clone = svgRef.current.cloneNode(true) as SVGSVGElement;
    clone.setAttribute('viewBox', `0 0 ${CANVAS_W} ${CANVAS_H}`);
    clone.setAttribute('width', '3840');
    clone.setAttribute('height', '2160');

    const serializer = new XMLSerializer();
    const svgString = serializer.serializeToString(clone);
    const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);

    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 3840;
      canvas.height = 2160;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const pngUrl = canvas.toDataURL('image/png');
        const a = document.createElement('a');
        a.href = pngUrl;
        a.download = `mano_ternary_4x_mb102_4K_poster_${viewMode}.png`;
        a.click();
      }
      URL.revokeObjectURL(url);
    };
    img.src = url;
  };

  // Compute SVG viewBox from zoom & pan
  const vbWidth = CANVAS_W / zoom;
  const vbHeight = CANVAS_H / zoom;
  const vbX = Math.max(0, Math.min(CANVAS_W - vbWidth, pan.x));
  const vbY = Math.max(0, Math.min(CANVAS_H - vbHeight, pan.y));

  return (
    <div className="space-y-4">
      {/* =========================================================================
       * MOBILE / TABLET (< 768px) SWIPEABLE BOARD CAROUSEL BAR
       * ========================================================================= */}
      <div className="md:hidden bg-white rounded-2xl border border-slate-200 p-3 shadow-xs space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
            <CircuitBoard className="w-4 h-4 text-[#059669]" />
            Mobil Pano Geçişi (Kaydırın veya Seçin)
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => handleCycleMobileBoard(-1)}
              className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700"
              aria-label="Önceki Pano"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => handleCycleMobileBoard(1)}
              className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700"
              aria-label="Sonraki Pano"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {(['BB1', 'BB2', 'BB3', 'BB4'] as BoardId[]).map((bid) => {
            const bCfg = BOARD_CONFIGS[bid];
            const active = focusedBoard === bid;
            return (
              <button
                key={bid}
                type="button"
                onClick={() => handleFocusBoard(bid)}
                className={`px-2.5 py-2 rounded-xl text-left font-mono text-xs border transition ${
                  active
                    ? 'bg-emerald-50 border-[#059669] text-slate-900 font-bold shadow-xs'
                    : 'bg-slate-50 border-slate-200 text-slate-600'
                }`}
              >
                <div className="truncate">{bCfg.shortTitle}</div>
              </button>
            );
          })}
        </div>
        <button
          type="button"
          onClick={() => handleFocusBoard('ALL')}
          className={`w-full py-1.5 rounded-xl font-mono text-xs border transition ${
            focusedBoard === 'ALL'
              ? 'bg-slate-900 text-white border-slate-900 font-bold'
              : 'bg-white text-slate-700 border-slate-200'
          }`}
        >
          4× MB-102 Tüm Tezgah Görünümü
        </button>
      </div>

      {/* =========================================================================
       * MAIN CIRCUIT WORKSPACE & FULLSCREEN CONTAINER
       * When isFullscreen is true, covers 100vw x 100vh and hides all sidebars!
       * ========================================================================= */}
      <div
        ref={fullscreenContainerRef}
        className={
          isFullscreen
            ? 'fixed inset-0 z-50 w-screen h-screen bg-[#f8fafc] flex flex-col p-3 overflow-hidden'
            : 'grid grid-cols-1 xl:grid-cols-12 gap-4 items-start'
        }
      >
        <figure
          className={`${
            isFullscreen
              ? 'w-full h-full flex-1 flex flex-col'
              : showInspectorPanel
              ? 'xl:col-span-9'
              : 'xl:col-span-12'
          } rounded-2xl border border-slate-200 bg-white p-2.5 shadow-sm overflow-hidden relative flex flex-col`}
          aria-label="4x MB-102 Birleşik Çoklu Breadboard Tezgahı ve Ortogonal Kablo Kanalı Şeması"
        >
          {/* MINIMALIST FLOATING TOOLBAR (Apple / Linear / Vercel Style) */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 mb-2 border-b border-slate-200/90 bg-white/95 backdrop-blur z-20">
            {/* Left: View Switcher + Quick Board Focus Pills */}
            <div className="flex flex-wrap items-center gap-1.5">
              <div className="inline-flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200">
                <button
                  type="button"
                  onClick={() => setViewMode('breadboard')}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    viewMode === 'breadboard'
                      ? 'bg-white text-slate-900 shadow-xs border border-slate-200/80'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <CircuitBoard className="w-3.5 h-3.5 text-[#059669]" />
                  4× Breadboard
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('schematic')}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    viewMode === 'schematic'
                      ? 'bg-white text-slate-900 shadow-xs border border-slate-200/80'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Cpu className="w-3.5 h-3.5 text-sky-600" />
                  EDA Şematik
                </button>
              </div>

              {viewMode === 'breadboard' && (
                <div className="hidden sm:inline-flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200 gap-0.5">
                  {[
                    { id: 'ALL' as const, label: 'Tüm Tezgah' },
                    { id: 'BB1' as const, label: 'Pano #1 (Saat)' },
                    { id: 'BB2' as const, label: 'Pano #2 (PC/AR)' },
                    { id: 'BB3' as const, label: 'Pano #3 (AC/DR)' },
                    { id: 'BB4' as const, label: 'Pano #4 (ALU)' },
                  ].map((b) => {
                    const active = focusedBoard === b.id;
                    return (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => handleFocusBoard(b.id)}
                        className={`px-2 py-1 rounded-lg font-mono text-[11px] transition cursor-pointer ${
                          active
                            ? 'bg-white text-slate-900 font-bold shadow-xs border border-slate-200/80'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {b.label}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Wire Duct Category Filter Pills */}
              {viewMode === 'breadboard' && (
                <div className="inline-flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200 gap-0.5 flex-wrap">
                  {[
                    { id: 'ALL' as WireCategory, label: `Tüm Hatlar (${RACK_WIRES.length})` },
                    { id: 'BUS' as WireCategory, label: '9-Hatlı Veri Yolu (BUS[0..8])' },
                    { id: 'ALU_AC' as WireCategory, label: '9-Trit ALU↔AC/DR (T0..T8)' },
                    { id: 'POWER' as WireCategory, label: 'Güç (±5V/GND)' },
                    { id: 'CONTROL' as WireCategory, label: 'Kontrol & CLK' },
                    { id: 'INTRA' as WireCategory, label: 'T0→T8 Elde & Hold' },
                  ].map((cat) => {
                    const active = wireCategory === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => {
                          setWireCategory(cat.id);
                          const first = RACK_WIRES.find(
                            (w) => cat.id === 'ALL' || w.category === cat.id
                          );
                          if (first) setSelectedWireId(first.id);
                        }}
                        className={`px-2 py-1 rounded-lg font-mono text-[11px] transition cursor-pointer ${
                          active
                            ? 'bg-[#059669] text-white font-bold shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {cat.label}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Quick 9-Trit BUS[0..8] Individual Line Highlighter Pills */}
              {viewMode === 'breadboard' && (
                <div className="inline-flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200 gap-0.5 flex-wrap">
                  <span className="text-[10px] font-mono font-bold text-slate-500 px-1.5">
                    9-Trit BUS:
                  </span>
                  {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((k) => {
                    const busId = `BUS-0${k}`;
                    const isSel = selectedWire.id === busId;
                    return (
                      <button
                        key={busId}
                        type="button"
                        onClick={() => {
                          setWireCategory('ALL');
                          setSelectedWireId(busId);
                        }}
                        className={`px-1.5 py-0.5 rounded-md font-mono text-[10px] transition cursor-pointer ${
                          isSel
                            ? 'bg-slate-900 text-amber-300 font-extrabold shadow-xs'
                            : 'bg-white text-slate-700 hover:bg-emerald-50 hover:text-[#059669] border border-slate-200/80'
                        }`}
                      >
                        BUS[{k}]
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Right: Clock Stepper, Zoom Controls, Export & Prominent Fullscreen Button */}
            <div className="flex flex-wrap items-center gap-1.5">
              {/* Compact Clock Step Controls */}
              <div className="inline-flex items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200">
                <button
                  type="button"
                  onClick={onStepMicro}
                  disabled={isRunning}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#059669] hover:bg-emerald-700 disabled:opacity-40 text-white font-mono text-xs font-bold transition cursor-pointer shadow-xs"
                >
                  <StepForward className="w-3.5 h-3.5" />
                  T{cpu.SC} Darbe
                </button>
                <button
                  type="button"
                  onClick={onStepInstruction}
                  disabled={isRunning}
                  className="flex items-center gap-1 px-2 py-1 rounded-lg bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 font-mono text-xs font-semibold transition cursor-pointer"
                >
                  <FastForward className="w-3.5 h-3.5 text-sky-600" />
                  Buyruk
                </button>
                <button
                  type="button"
                  onClick={onToggleRun}
                  className={`flex items-center gap-1 px-2 py-1 rounded-lg font-mono text-xs font-semibold transition cursor-pointer ${
                    isRunning
                      ? 'bg-[#d97706] text-white'
                      : 'bg-white hover:bg-slate-50 text-slate-700 border border-slate-200'
                  }`}
                >
                  {isRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 text-[#059669]" />}
                  {isRunning ? 'Durdur' : 'Oto'}
                </button>
                <button
                  type="button"
                  onClick={onReset}
                  className="p-1 rounded-lg bg-white hover:bg-slate-50 text-slate-600 border border-slate-200 transition cursor-pointer"
                  aria-label="Sistemi Sıfırla"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Zoom & Fit Controls */}
              {viewMode === 'breadboard' && (
                <div className="inline-flex items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200">
                  <button
                    type="button"
                    onClick={handleZoomOut}
                    className="p-1 rounded-lg bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 cursor-pointer"
                    aria-label="Uzaklaştır"
                  >
                    <ZoomOut className="w-3.5 h-3.5" />
                  </button>
                  <span className="text-[11px] font-mono font-bold text-slate-700 px-1.5 min-w-[44px] text-center">
                    {Math.round(zoom * 100)}%
                  </span>
                  <button
                    type="button"
                    onClick={handleZoomIn}
                    className="p-1 rounded-lg bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 cursor-pointer"
                    aria-label="Yakınlaştır"
                  >
                    <ZoomIn className="w-3.5 h-3.5" />
                  </button>
                  {zoom > 1 && (
                    <button
                      type="button"
                      onClick={handleResetZoom}
                      className="px-2 py-0.5 rounded-lg bg-white hover:bg-slate-50 text-[11px] font-mono font-semibold text-slate-700 border border-slate-200 cursor-pointer"
                    >
                      Sığdır
                    </button>
                  )}
                </div>
              )}

              {/* Toggle Inspector Drawer (Desktop non-fullscreen) */}
              {!isFullscreen && (
                <button
                  type="button"
                  onClick={() => setShowInspectorPanel((s) => !s)}
                  className="hidden xl:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 text-xs font-semibold transition cursor-pointer"
                >
                  {showInspectorPanel ? (
                    <>
                      <EyeOff className="w-3.5 h-3.5" />
                      Denetçiyi Gizle
                    </>
                  ) : (
                    <>
                      <Eye className="w-3.5 h-3.5" />
                      Denetçiyi Aç
                    </>
                  )}
                </button>
              )}

              {/* 4K Export Buttons */}
              <button
                type="button"
                onClick={handleExport4KPng}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 font-mono text-xs font-bold transition cursor-pointer"
              >
                <ImageIcon className="w-3.5 h-3.5 text-[#059669]" />
                4K PNG
              </button>
              <button
                type="button"
                onClick={handleExportSvg}
                className="inline-flex items-center gap-1 px-2 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 font-mono text-xs font-semibold transition cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                SVG
              </button>

              {/* PROMINENT FULLSCREEN WORKSPACE BUTTON */}
              <button
                type="button"
                onClick={toggleFullscreenMode}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-mono text-xs font-extrabold transition cursor-pointer shadow-xs ${
                  isFullscreen
                    ? 'bg-[#e11d48] hover:bg-rose-700 text-white'
                    : 'bg-slate-900 hover:bg-slate-800 text-white'
                }`}
              >
                {isFullscreen ? (
                  <>
                    <Minimize2 className="w-3.5 h-3.5" />
                    Tam Ekrandan Çık (ESC)
                  </>
                ) : (
                  <>
                    <Maximize2 className="w-3.5 h-3.5" />
                    Tam Ekran Modu
                  </>
                )}
              </button>
            </div>
          </div>

          {/* =========================================================================
           * SAFARI-COMPATIBLE, ORTHOGONAL ROUTED 4× MB-102 SVG WORKBENCH CANVAS
           * ========================================================================= */}
          <div
            onWheel={handleWheel}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseUp}
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
            className={`w-full flex-1 overflow-hidden rounded-xl bg-[#f1f5f9] border border-slate-200/80 select-none flex items-center justify-center ${
              zoom > 1 ? 'cursor-grab active:cursor-grabbing' : 'cursor-default'
            }`}
          >
            {viewMode === 'breadboard' ? (
              <svg
                ref={svgRef}
                xmlns="http://www.w3.org/2000/svg"
                viewBox={`${vbX} ${vbY} ${vbWidth} ${vbHeight}`}
                preserveAspectRatio="xMidYMid meet"
                className="w-full h-full max-h-full block"
                role="img"
                aria-label="4 Adet MB-102 Breadboard Üzerinde Ortogonal Kablo Kanallı 9-Trit Dengeli Üçlü Mano Bilgisayar Montaj Şeması"
              >
                <defs>
                  <pattern
                    id="cleanLabGrid"
                    width="24"
                    height="24"
                    patternUnits="userSpaceOnUse"
                  >
                    <path
                      d="M 24 0 L 0 0 0 24"
                      fill="none"
                      stroke="#e2e8f0"
                      strokeWidth="1"
                    />
                  </pattern>
                </defs>

                {/* Clean Light Laboratory Mat Background */}
                <rect x="0" y="0" width={CANVAS_W} height={CANVAS_H} fill="#f1f5f9" />
                <rect
                  x="0"
                  y="0"
                  width={CANVAS_W}
                  height={CANVAS_H}
                  fill="url(#cleanLabGrid)"
                />

                {/* TOP MINIMALIST ARCHITECTURAL STATUS BAR INSIDE SVG */}
                <rect
                  x="55"
                  y="12"
                  width={CANVAS_W - 110}
                  height="38"
                  rx="8"
                  fill="#ffffff"
                  stroke="#cbd5e1"
                  strokeWidth="1.5"
                />
                <text
                  x="75"
                  y="35"
                  fill="#0f172a"
                  fontSize="13.5"
                  fontFamily="monospace"
                  fontWeight="bold"
                >
                  4× MB-102 DENGELİ ÜÇLÜ MANO BİLGİSAYAR TEZGAHI — Mikroişlem (T{cpu.SC}):{' '}
                  {cpu.nextRtlPreview}
                </text>
                <text
                  x={CANVAS_W - 75}
                  y="35"
                  fill="#334155"
                  fontSize="12"
                  fontFamily="monospace"
                  fontWeight="bold"
                  textAnchor="end"
                >
                  BUS[8..0]: {tritsToString(cpu.signals.busValue, notation)} (
                  {tritsToDecimal(cpu.signals.busValue)}) | AC: {tritsToDecimal(cpu.AC)} | OUTR:{' '}
                  {tritsToDecimal(cpu.OUTR)} | SP: {tritsToDecimal(cpu.SP)} | PC:{' '}
                  {tritsToDecimal(cpu.PC)} | AR: {tritsToDecimal(cpu.AR)} | E:{' '}
                  {formatTritSymbol(cpu.E, notation)}
                </text>

                {/* =========================================================================
                 * SANAL KABLO KANALI / ORTAK VERİ YOLU OMURGASI (ORTHOGONAL BUS TRUNK DUCT)
                 * ========================================================================= */}
                {/* Left Vertical Power Duct (X = 10..45) */}
                <rect
                  x="10"
                  y="85"
                  width="36"
                  height="1190"
                  rx="6"
                  fill="#e2e8f0"
                  fillOpacity="0.65"
                  stroke="#cbd5e1"
                  strokeWidth="1"
                />

                {/* Central Horizontal Cable Duct / 9-Trit Ribbon Bus Trunk (Y = 594..768) */}
                <rect
                  x="55"
                  y="594"
                  width={CANVAS_W - 110}
                  height="174"
                  rx="8"
                  fill="#e2e8f0"
                  fillOpacity="0.7"
                  stroke="#cbd5e1"
                  strokeWidth="1.5"
                />
                {/* Sub-zone inside duct for 9-Trit Ribbon Cable (Y = 602..686) */}
                <rect
                  x="68"
                  y="601"
                  width={CANVAS_W - 136}
                  height="86"
                  rx="5"
                  fill="#ffffff"
                  fillOpacity="0.8"
                  stroke="#94a3b8"
                  strokeDasharray="6 4"
                  strokeWidth="1"
                />
                <text
                  x={CANVAS_W / 2}
                  y="614"
                  fill="#059669"
                  fontSize="10.5"
                  fontFamily="monospace"
                  fontWeight="bold"
                  textAnchor="middle"
                >
                  ORTA SANAL KABLO KANALI — 9-TRİT ŞERİT VERİ YOLU DEMETİ (BUS[0]..BUS[8] ORTOGONAL 90° ROTALAMA)
                </text>
                <text
                  x={CANVAS_W / 2}
                  y="704"
                  fill="#475569"
                  fontSize="10"
                  fontFamily="monospace"
                  fontWeight="bold"
                  textAnchor="middle"
                >
                  KONTROL HATTI KANALI (CLK, LD_AR, LD_PC, BUS_SEL, LD_AC, LD_DR, ALU_SUB, COUT_E) & ALU↔AC VERİ KÖPRÜLERİ
                </text>

                {/* =========================================================================
                 * RENDER ALL 4 MB-102 BREADBOARDS (BB1, BB2, BB3, BB4)
                 * ========================================================================= */}
                {(['BB1', 'BB2', 'BB3', 'BB4'] as BoardId[]).map((boardId) => {
                  const cfg = BOARD_CONFIGS[boardId];
                  const bx = cfg.originX;
                  const by = cfg.originY;
                  const boardICs = RACK_ICS.filter((ic) => ic.board === boardId);
                  const boardPassives = RACK_PASSIVES.filter((p) => p.board === boardId);
                  const boardLeds = RACK_LEDS.filter((l) => l.board === boardId);

                  return (
                    <g key={boardId} className="mb102-board-group">
                      {/* Clean Single-Line Top-Left Card Label (No Purple Frame Overlap) */}
                      <rect
                        x={bx}
                        y={by - 29}
                        width="560"
                        height="24"
                        rx="6"
                        fill="#ffffff"
                        stroke="#cbd5e1"
                        strokeWidth="1.5"
                      />
                      <circle cx={bx + 14} cy={by - 17} r="4.2" fill={cfg.badgeColor} />
                      <text
                        x={bx + 25}
                        y={by - 13}
                        fill="#0f172a"
                        fontSize="11.5"
                        fontFamily="monospace"
                        fontWeight="bold"
                      >
                        {cfg.title}
                      </text>

                      {/* Physical MB-102 White ABS Plastic Body */}
                      <rect
                        x={bx}
                        y={by}
                        width={BOARD_W}
                        height={BOARD_H}
                        rx="12"
                        fill="#ffffff"
                        stroke="#cbd5e1"
                        strokeWidth="2.5"
                      />

                      {/* Top Power Distribution Strips (+5.0V Red & 0.0V GND Slate) */}
                      <rect
                        x={bx + 12}
                        y={by + 12}
                        width={BOARD_W - 24}
                        height="54"
                        rx="4"
                        fill="#f8fafc"
                        stroke="#e2e8f0"
                        strokeWidth="1"
                      />
                      <line
                        x1={bx + 32}
                        y1={by + 19}
                        x2={bx + BOARD_W - 32}
                        y2={by + 19}
                        stroke="#e11d48"
                        strokeWidth="2.2"
                      />
                      <text
                        x={bx + 15}
                        y={by + 32}
                        fill="#e11d48"
                        fontSize="9.5"
                        fontFamily="monospace"
                        fontWeight="bold"
                      >
                        +5V
                      </text>
                      <line
                        x1={bx + 32}
                        y1={by + 59}
                        x2={bx + BOARD_W - 32}
                        y2={by + 59}
                        stroke="#334155"
                        strokeWidth="2.2"
                      />
                      <text
                        x={bx + 15}
                        y={by + 54}
                        fill="#334155"
                        fontSize="9.5"
                        fontFamily="monospace"
                        fontWeight="bold"
                      >
                        GND
                      </text>

                      {/* Center DIP Isolation Trench (Between Row F and Row E) */}
                      <rect
                        x={bx + 12}
                        y={by + 198}
                        width={BOARD_W - 24}
                        height="52"
                        fill="#f1f5f9"
                        stroke="#cbd5e1"
                        strokeWidth="1"
                      />
                      <line
                        x1={bx + 12}
                        y1={by + 224}
                        x2={bx + BOARD_W - 12}
                        y2={by + 224}
                        stroke="#cbd5e1"
                        strokeDasharray="8 6"
                        strokeWidth="1.2"
                      />

                      {/* Bottom Power Distribution Strips (+5V Backup Red & -5.0V VEE Blue) */}
                      <rect
                        x={bx + 12}
                        y={by + 386}
                        width={BOARD_W - 24}
                        height="56"
                        rx="4"
                        fill="#f8fafc"
                        stroke="#e2e8f0"
                        strokeWidth="1"
                      />
                      <line
                        x1={bx + 32}
                        y1={by + 394}
                        x2={bx + BOARD_W - 32}
                        y2={by + 394}
                        stroke="#e11d48"
                        strokeWidth="2"
                      />
                      <text
                        x={bx + 15}
                        y={by + 408}
                        fill="#e11d48"
                        fontSize="9.5"
                        fontFamily="monospace"
                        fontWeight="bold"
                      >
                        +5V
                      </text>
                      <line
                        x1={bx + 32}
                        y1={by + 436}
                        x2={bx + BOARD_W - 32}
                        y2={by + 436}
                        stroke="#2563eb"
                        strokeWidth="2.5"
                      />
                      <text
                        x={bx + 15}
                        y={by + 430}
                        fill="#2563eb"
                        fontSize="9.5"
                        fontFamily="monospace"
                        fontWeight="bold"
                      >
                        -5V
                      </text>

                      {/* Bottom Clean Info Strip + 4-Digit 7-Segment Decimal Display Module Inside Each Board */}
                      <rect
                        x={bx + 12}
                        y={by + 448}
                        width={BOARD_W - 24}
                        height="35"
                        rx="5"
                        fill="#f8fafc"
                        stroke="#e2e8f0"
                        strokeWidth="1"
                      />
                      <text
                        x={bx + 24}
                        y={by + 470}
                        fill="#334155"
                        fontSize="10.2"
                        fontFamily="monospace"
                        fontWeight="bold"
                      >
                        {boardId}: Sütun 1..63 • Satır A..J • Üst Ray: +5.0V (Kırmızı) / 0V GND (Antrasit) • Alt Ray: +5.0V / -5.0V VEE (Mavi)
                      </text>

                      {/* 4-Digit 7-Segment Decimal Readout Module Mounted on Breadboard Right Corner */}
                      {(() => {
                        const fmt = (n: number) => (n > 0 ? `+${n}` : `${n}`);
                        const segText =
                          boardId === 'BB3'
                            ? `7-SEG AC: ${fmt(tritsToDecimal(cpu.AC)).padStart(4, ' ')} | DR: ${fmt(tritsToDecimal(cpu.DR))}`
                            : boardId === 'BB4'
                            ? `7-SEG OUTR: ${fmt(tritsToDecimal(cpu.OUTR)).padStart(4, ' ')} | ALU: ${cpu.signals.aluOp}`
                            : boardId === 'BB2'
                            ? `7-SEG PC: ${fmt(tritsToDecimal(cpu.PC))} | AR: ${fmt(tritsToDecimal(cpu.AR))} | SP: ${fmt(tritsToDecimal(cpu.SP))}`
                            : `7-SEG CLK: T${cpu.SC} | S:${cpu.S} E:${fmt(cpu.E)}`;
                        const isNeg =
                          (boardId === 'BB3' && tritsToDecimal(cpu.AC) < 0) ||
                          (boardId === 'BB4' && tritsToDecimal(cpu.OUTR) < 0);
                        return (
                          <g transform={`translate(${bx + BOARD_W - 315}, ${by + 451})`}>
                            <rect
                              x="0"
                              y="0"
                              width="295"
                              height="29"
                              rx="4"
                              fill="#0f172a"
                              stroke={isNeg ? '#e11d48' : '#059669'}
                              strokeWidth="1.5"
                            />
                            <text
                              x="147"
                              y="19"
                              fill={isNeg ? '#fda4af' : '#6ee7b7'}
                              fontSize="11"
                              fontFamily="monospace"
                              fontWeight="bold"
                              textAnchor="middle"
                            >
                              {segText}
                            </text>
                          </g>
                        );
                      })()}

                      {/* Row Coordinate Letters (J..F and E..A) on Left & Right Margins */}
                      {(['J', 'I', 'H', 'G', 'F', 'E', 'D', 'C', 'B', 'A'] as const).map((r) => {
                        const ry = by + ROW_LOCAL_Y[r];
                        return (
                          <g key={r}>
                            <text
                              x={bx + 24}
                              y={ry + 4}
                              fill="#475569"
                              fontSize="10"
                              fontFamily="monospace"
                              fontWeight="bold"
                              textAnchor="middle"
                            >
                              {r}
                            </text>
                            <text
                              x={bx + BOARD_W - 18}
                              y={ry + 4}
                              fill="#475569"
                              fontSize="10"
                              fontFamily="monospace"
                              fontWeight="bold"
                              textAnchor="middle"
                            >
                              {r}
                            </text>
                          </g>
                        );
                      })}

                      {/* All 63 Columns of Breadboard Holes (1..63) */}
                      {Array.from({ length: 63 }, (_, i) => i + 1).map((col) => {
                        const cx = getLocalColX(boardId, col);
                        const showColNum = col === 1 || col % 5 === 0 || col === 63;
                        return (
                          <g key={col}>
                            {showColNum && (
                              <>
                                <text
                                  x={cx}
                                  y={by + 84}
                                  fill="#64748b"
                                  fontSize="9"
                                  fontFamily="monospace"
                                  fontWeight="bold"
                                  textAnchor="middle"
                                >
                                  {col}
                                </text>
                                <text
                                  x={cx}
                                  y={by + 372}
                                  fill="#64748b"
                                  fontSize="9"
                                  fontFamily="monospace"
                                  fontWeight="bold"
                                  textAnchor="middle"
                                >
                                  {col}
                                </text>
                              </>
                            )}

                            {/* Top & Bottom Power Rail Holes */}
                            {(['TOP_POS', 'TOP_GND', 'BOT_POS', 'BOT_NEG'] as const).map((r) => (
                              <rect
                                key={r}
                                x={cx - 2.4}
                                y={by + ROW_LOCAL_Y[r] - 2.4}
                                width="4.8"
                                height="4.8"
                                rx="1"
                                fill="#475569"
                              />
                            ))}

                            {/* Terminal Strip Holes (A..J) */}
                            {(['J', 'I', 'H', 'G', 'F', 'E', 'D', 'C', 'B', 'A'] as const).map(
                              (r) => (
                                <rect
                                  key={r}
                                  x={cx - 2.6}
                                  y={by + ROW_LOCAL_Y[r] - 2.6}
                                  width="5.2"
                                  height="5.2"
                                  rx="1"
                                  fill="#334155"
                                  stroke="#cbd5e1"
                                  strokeWidth="0.4"
                                />
                              )
                            )}
                          </g>
                        );
                      })}

                      {/* Local IC Power Supply Jumpers (Pin 16/14 -> +5V, Pin 8 -> GND, Pin 7 -> -5V) */}
                      {boardICs.map((ic) => {
                        if (ic.packageType === 'SW-4' || ic.packageType === 'DIP-8') return null;
                        const vddCol = ic.startCol;
                        const veeCol = ic.startCol + 6;
                        const gndCol = ic.packageType === 'DIP-16' ? ic.endCol : null;

                        const vddX = getLocalColX(boardId, vddCol);
                        const veeX = getLocalColX(boardId, veeCol);
                        const gndX = gndCol ? getLocalColX(boardId, gndCol) : null;

                        return (
                          <g key={`${ic.id}-pwr`} opacity={0.75}>
                            <line
                              x1={vddX}
                              y1={getLocalRowY(boardId, 'J')}
                              x2={vddX}
                              y2={getLocalRowY(boardId, 'TOP_POS')}
                              stroke="#e11d48"
                              strokeWidth="2"
                              strokeLinecap="round"
                            />
                            <line
                              x1={veeX}
                              y1={getLocalRowY(boardId, 'A')}
                              x2={veeX}
                              y2={getLocalRowY(boardId, 'BOT_NEG')}
                              stroke="#2563eb"
                              strokeWidth="2"
                              strokeLinecap="round"
                            />
                            {gndX && (
                              <line
                                x1={gndX}
                                y1={getLocalRowY(boardId, 'J')}
                                x2={gndX}
                                y2={getLocalRowY(boardId, 'TOP_GND')}
                                stroke="#334155"
                                strokeWidth="2"
                                strokeLinecap="round"
                              />
                            )}
                          </g>
                        );
                      })}

                      {/* Render DIP Integrated Circuits & Tactile Switch Across E-F Channel */}
                      {boardICs.map((ic) => {
                        const x1 = getLocalColX(boardId, ic.startCol) - 6;
                        const x2 = getLocalColX(boardId, ic.endCol) + 6;
                        const icW = x2 - x1;
                        const icY = by + 190;
                        const icH = 68;
                        const numCols = ic.endCol - ic.startCol + 1;
                        const totalPins = numCols * 2;

                        if (ic.packageType === 'SW-4') {
                          return (
                            <g
                              key={ic.id}
                              onClick={onStepMicro}
                              className="cursor-pointer"
                            >
                              <rect
                                x={x1}
                                y={icY + 4}
                                width={icW}
                                height={icH - 8}
                                rx="6"
                                fill="#ffffff"
                                stroke="#ea580c"
                                strokeWidth="2"
                              />
                              <circle
                                cx={x1 + icW / 2}
                                cy={icY + icH / 2}
                                r="14"
                                fill="#ea580c"
                                stroke="#fed7aa"
                                strokeWidth="2"
                              />
                              <text
                                x={x1 + icW / 2}
                                y={icY + icH / 2 + 3.5}
                                fill="#ffffff"
                                fontSize="8.5"
                                fontFamily="monospace"
                                fontWeight="bold"
                                textAnchor="middle"
                              >
                                STEP
                              </text>
                            </g>
                          );
                        }

                        return (
                          <g key={ic.id}>
                            {Array.from({ length: numCols }, (_, idx) => {
                              const colNum = ic.startCol + idx;
                              const px = getLocalColX(boardId, colNum);
                              const bottomPin = idx + 1;
                              const topPin = totalPins - idx;
                              return (
                                <g key={colNum}>
                                  <rect
                                    x={px - 2.4}
                                    y={by + ROW_LOCAL_Y.F - 2}
                                    width="4.8"
                                    height="12"
                                    fill="#94a3b8"
                                    stroke="#475569"
                                    strokeWidth="0.6"
                                  />
                                  <rect
                                    x={px - 2.4}
                                    y={by + ROW_LOCAL_Y.E - 10}
                                    width="4.8"
                                    height="12"
                                    fill="#94a3b8"
                                    stroke="#475569"
                                    strokeWidth="0.6"
                                  />
                                  <text
                                    x={px}
                                    y={icY + 11}
                                    fill="#475569"
                                    fontSize="7.5"
                                    fontFamily="monospace"
                                    fontWeight="bold"
                                    textAnchor="middle"
                                  >
                                    {topPin}
                                  </text>
                                  <text
                                    x={px}
                                    y={icY + icH - 4}
                                    fill="#475569"
                                    fontSize="7.5"
                                    fontFamily="monospace"
                                    fontWeight="bold"
                                    textAnchor="middle"
                                  >
                                    {bottomPin}
                                  </text>
                                </g>
                              );
                            })}

                            {/* Clean Anthracite DIP Body */}
                            <rect
                              x={x1}
                              y={icY + 13}
                              width={icW}
                              height={icH - 26}
                              rx="3"
                              fill="#1e293b"
                              stroke={ic.accentColor}
                              strokeWidth="1.6"
                            />
                            <path
                              d={`M ${x1} ${icY + icH / 2 - 7} A 7 7 0 0 1 ${x1} ${icY + icH / 2 + 7}`}
                              fill="#475569"
                            />
                            <circle cx={x1 + 8} cy={icY + icH - 19} r="2.2" fill="#f8fafc" />

                            <text
                              x={x1 + icW / 2}
                              y={icY + 29}
                              fill="#ffffff"
                              fontSize="9.5"
                              fontFamily="monospace"
                              fontWeight="bold"
                              textAnchor="middle"
                            >
                              {ic.label}
                            </text>
                            <text
                              x={x1 + icW / 2}
                              y={icY + 41}
                              fill="#cbd5e1"
                              fontSize="8.5"
                              fontFamily="monospace"
                              fontWeight="bold"
                              textAnchor="middle"
                            >
                              {ic.subLabel}
                            </text>
                          </g>
                        );
                      })}

                      {/* Render Passive Components (10kΩ, 100kΩ, 330Ω Color-Coded Resistors & 10µF Cap) */}
                      {boardPassives.map((p) => {
                        const x1 = getLocalColX(boardId, p.from.col);
                        const y1 = getLocalRowY(boardId, p.from.row);
                        const x2 = getLocalColX(boardId, p.to.col);
                        const y2 = getLocalRowY(boardId, p.to.row);
                        const mx = (x1 + x2) / 2;
                        const my = (y1 + y2) / 2;

                        if (p.type === 'cap-10uf') {
                          return (
                            <g key={p.id}>
                              <line
                                x1={x1}
                                y1={y1}
                                x2={mx}
                                y2={my}
                                stroke="#64748b"
                                strokeWidth="2"
                              />
                              <line
                                x1={x2}
                                y1={y2}
                                x2={mx}
                                y2={my}
                                stroke="#64748b"
                                strokeWidth="2"
                              />
                              <circle
                                cx={mx}
                                cy={my}
                                r="8.5"
                                fill="#0284c7"
                                stroke="#ffffff"
                                strokeWidth="1.5"
                              />
                              <text
                                x={mx}
                                y={my + 3}
                                fill="#ffffff"
                                fontSize="7"
                                fontFamily="monospace"
                                fontWeight="bold"
                                textAnchor="middle"
                              >
                                10µF
                              </text>
                            </g>
                          );
                        }

                        const angle = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
                        const bands =
                          p.type === 'resistor-330'
                            ? ['#ea580c', '#ea580c', '#78350f', '#d97706']
                            : p.type === 'resistor-100k'
                            ? ['#78350f', '#0f172a', '#eab308', '#d97706']
                            : ['#78350f', '#0f172a', '#ea580c', '#d97706'];

                        return (
                          <g key={p.id}>
                            <line
                              x1={x1}
                              y1={y1}
                              x2={x2}
                              y2={y2}
                              stroke="#64748b"
                              strokeWidth="2"
                            />
                            <circle cx={x1} cy={y1} r="2.5" fill="#334155" />
                            <circle cx={x2} cy={y2} r="2.5" fill="#334155" />
                            <g transform={`translate(${mx}, ${my}) rotate(${angle})`}>
                              <rect
                                x="-11"
                                y="-4"
                                width="22"
                                height="8"
                                rx="2.5"
                                fill="#fef3c7"
                                stroke="#b45309"
                                strokeWidth="1"
                              />
                              {bands.map((bColor, bi) => (
                                <rect
                                  key={bi}
                                  x={-7.5 + bi * 4.5}
                                  y="-4"
                                  width="2.2"
                                  height="8"
                                  fill={bColor}
                                />
                              ))}
                            </g>
                          </g>
                        );
                      })}

                      {/* Render 3-Pin Bi-Color LEDs Across 3 Distinct Holes (Col K-1: Green Anode, Col K: Middle GND Cathode, Col K+1: Red Anode) */}
                      {boardLeds.map((led) => {
                        const colLeft = Math.max(1, led.col - 1);
                        const colMid = led.col;
                        const colRight = Math.min(63, led.col + 1);

                        const xLeft = getLocalColX(boardId, colLeft);
                        const xMid = getLocalColX(boardId, colMid);
                        const xRight = getLocalColX(boardId, colRight);

                        const isTop = led.placement === 'top';
                        const ly = isTop
                          ? getLocalRowY(boardId, 'J') - 27
                          : getLocalRowY(boardId, 'A') + 19;
                        const tritVal: Trit = led.getTrit ? led.getTrit(cpu) : 1;

                        // Clean Pastel Palette: +1=#059669, -1=#e11d48, 0=#94a3b8, CLK=#d97706
                        const fillHex =
                          led.kind === 'clock'
                            ? '#d97706'
                            : tritVal === 1
                            ? '#059669'
                            : tritVal === -1
                            ? '#e11d48'
                            : '#94a3b8';

                        const symbolTxt =
                          led.kind === 'clock'
                            ? `T${cpu.SC}`
                            : formatTritSymbol(tritVal, notation);

                        // Target hole Y for the 3 LED legs (Row 'I' on top, Row 'B' on bottom)
                        const legHoleY = isTop
                          ? getLocalRowY(boardId, 'I')
                          : getLocalRowY(boardId, 'B');
                        // Knee Y where the Left (K-1) and Right (K+1) legs spread out from the LED base
                        const kneeY = isTop ? ly + 9 : ly - 9;

                        // Black GND Bridge Wire from Middle Cathode Column (K) to 0V GND Rail
                        const gndBridgeStartY = isTop
                          ? getLocalRowY(boardId, 'J')
                          : getLocalRowY(boardId, 'A');
                        const gndBridgeEndY = isTop
                          ? getLocalRowY(boardId, 'TOP_GND')
                          : getLocalRowY(boardId, 'BOT_POS');

                        // Signal & Negative Polarity Mini Bridges connecting IC Channel (K) to K-1 (330Ω) and K+1 (Red Anode)
                        const posBridgeY = isTop
                          ? getLocalRowY(boardId, 'F')
                          : getLocalRowY(boardId, 'E');
                        const negBridgeY = isTop
                          ? getLocalRowY(boardId, 'H')
                          : getLocalRowY(boardId, 'C');

                        // Label placed directly BELOW the LED dome in dark gray font
                        const badgeRectY = ly + 9.5;
                        const badgeTextY = ly + 18;

                        return (
                          <g key={led.id}>
                            {/* Mini Signal Bridge: Channel K -> Left Leg Column (K-1) for 330Ω Resistor */}
                            <line
                              x1={xMid}
                              y1={posBridgeY}
                              x2={xLeft}
                              y2={posBridgeY}
                              stroke="#059669"
                              strokeWidth="1.5"
                              strokeOpacity="0.85"
                            />
                            {/* Mini Negative Polarity Bridge: Channel K -> Right Leg Column (K+1) for Red Anode */}
                            <line
                              x1={xMid}
                              y1={negBridgeY}
                              x2={xRight}
                              y2={negBridgeY}
                              stroke="#e11d48"
                              strokeWidth="1.5"
                              strokeOpacity="0.85"
                            />

                            {/* Black 0V GND Bridge Wire from Middle Cathode Column (K) to Breadboard GND Rail */}
                            <line
                              x1={xMid}
                              y1={gndBridgeStartY}
                              x2={xMid}
                              y2={gndBridgeEndY}
                              stroke="#0f172a"
                              strokeWidth="2.2"
                              strokeLinecap="round"
                            />
                            <circle cx={xMid} cy={gndBridgeEndY} r="2.6" fill="#0f172a" />

                            {/* LEFT LEG (Green Anode +5V -> Column K-1, connected to 330Ω resistor) */}
                            <path
                              d={`M ${xMid - 4.5} ${ly} L ${xLeft} ${kneeY} L ${xLeft} ${legHoleY}`}
                              fill="none"
                              stroke="#059669"
                              strokeWidth="1.9"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                            {/* MIDDLE LEG (Long Cathode 0V GND -> Column K) */}
                            <line
                              x1={xMid}
                              y1={ly}
                              x2={xMid}
                              y2={legHoleY}
                              stroke="#0f172a"
                              strokeWidth="2.1"
                              strokeLinecap="round"
                            />
                            {/* RIGHT LEG (Red Anode -5V -> Column K+1, connected to negative polarity path) */}
                            <path
                              d={`M ${xMid + 4.5} ${ly} L ${xRight} ${kneeY} L ${xRight} ${legHoleY}`}
                              fill="none"
                              stroke="#e11d48"
                              strokeWidth="1.9"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />

                            {/* 3 METAL PIN HEADER PADS AT THE 3 SEPARATE BREADBOARD HOLES (K-1, K, K+1) */}
                            {[
                              { hx: xLeft, color: '#059669' },
                              { hx: xMid, color: '#0f172a' },
                              { hx: xRight, color: '#e11d48' },
                            ].map((pad, pi) => (
                              <g key={pi}>
                                <rect
                                  x={pad.hx - 3.3}
                                  y={legHoleY - 3.3}
                                  width="6.6"
                                  height="6.6"
                                  rx="1.4"
                                  fill="#e2e8f0"
                                  stroke="#0f172a"
                                  strokeWidth="1.2"
                                />
                                <circle cx={pad.hx} cy={legHoleY} r="1.9" fill={pad.color} />
                              </g>
                            ))}

                            {/* Safari-safe concentric vector glow halo */}
                            {(tritVal !== 0 || led.kind === 'clock') && (
                              <circle
                                cx={xMid}
                                cy={ly}
                                r="11.5"
                                fill={fillHex}
                                fillOpacity="0.22"
                              />
                            )}
                            {/* LED Dome Centered Above the 3 Legs */}
                            <circle
                              cx={xMid}
                              cy={ly}
                              r="8.2"
                              fill={fillHex}
                              stroke="#ffffff"
                              strokeWidth="1.6"
                            />
                            <text
                              x={xMid}
                              y={ly + 2.8}
                              fill="#ffffff"
                              fontSize="7.2"
                              fontFamily="monospace"
                              fontWeight="bold"
                              textAnchor="middle"
                            >
                              {symbolTxt}
                            </text>

                            {/* Readable Dark-Gray Label Directly Below Every LED (AC[0..8], DR[0..8], etc.) */}
                            <rect
                              x={xMid - 15.5}
                              y={badgeRectY}
                              width="31"
                              height="11.5"
                              rx="3"
                              fill="#ffffff"
                              fillOpacity="0.94"
                              stroke="#94a3b8"
                              strokeWidth="0.9"
                            />
                            <text
                              x={xMid}
                              y={badgeTextY}
                              fill="#1e293b"
                              fontSize="7"
                              fontFamily="monospace"
                              fontWeight="bold"
                              textAnchor="middle"
                            >
                              {led.label}
                            </text>
                          </g>
                        );
                      })}
                    </g>
                  );
                })}

                {/* =========================================================================
                 * RENDER ALL ORTHOGONAL / MANHATTAN ROUTED WIRES IN DEDICATED CABLE DUCTS
                 * ========================================================================= */}
                {RACK_WIRES.map((wire) => {
                  const isVisible =
                    wireCategory === 'ALL' || wire.category === wireCategory;
                  const isSelected = wire.id === selectedWire.id;

                  const busTrit: Trit | null =
                    wire.busTritIndex !== undefined
                      ? (cpu.signals.busValue[wire.busTritIndex] ?? 0)
                      : null;

                  return (
                    <g
                      key={wire.id}
                      onClick={() => setSelectedWireId(wire.id)}
                      className="cursor-pointer"
                      opacity={!isVisible ? 0.08 : isSelected ? 1 : 0.85}
                    >
                      {wire.segments.map((seg, sIdx) => {
                        const ortho = buildOrthogonalPath(seg);
                        const baseWidth = wire.thickness ?? 2.3;

                        return (
                          <g key={`${wire.id}-seg-${sIdx}`}>
                            {/* Safari-compatible pure vector highlight halo when wire is selected */}
                            {isSelected && (
                              <path
                                d={ortho.d}
                                fill="none"
                                stroke="#f59e0b"
                                strokeOpacity="0.38"
                                strokeWidth={baseWidth + 7}
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              />
                            )}

                            {/* White Crisp Casing Border for Clean Separation in Ribbon Trunk */}
                            <path
                              d={ortho.d}
                              fill="none"
                              stroke="#ffffff"
                              strokeWidth={baseWidth + 1.4}
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />

                            {/* Colored Orthogonal Jumper Wire */}
                            <path
                              d={ortho.d}
                              fill="none"
                              stroke={wire.colorHex}
                              strokeWidth={isSelected ? baseWidth + 1.2 : baseWidth}
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />

                            {/* Pin Header Terminals Entering Exact Breadboard Holes */}
                            <circle
                              cx={ortho.p1.x}
                              cy={ortho.p1.y}
                              r={isSelected ? 5.5 : 3.6}
                              fill={isSelected ? '#f59e0b' : '#ffffff'}
                              stroke={wire.colorHex}
                              strokeWidth="2"
                            />
                            <circle
                              cx={ortho.p2.x}
                              cy={ortho.p2.y}
                              r={isSelected ? 5.5 : 3.6}
                              fill={isSelected ? '#f59e0b' : '#ffffff'}
                              stroke={wire.colorHex}
                              strokeWidth="2"
                            />

                            {/* Callout Pill on Selected Wire */}
                            {isSelected && (
                              <g transform={`translate(${ortho.labelX}, ${ortho.labelY})`}>
                                <rect
                                  x="-98"
                                  y="-11"
                                  width="196"
                                  height="22"
                                  rx="6"
                                  fill="#0f172a"
                                  stroke="#f59e0b"
                                  strokeWidth="1.8"
                                />
                                <text
                                  x="0"
                                  y="4"
                                  fill="#ffffff"
                                  fontSize="10"
                                  fontFamily="monospace"
                                  fontWeight="bold"
                                  textAnchor="middle"
                                >
                                  {wire.id}: {seg.from.board}:{seg.from.row}
                                  {seg.from.col} → {seg.to.board}:{seg.to.row}
                                  {seg.to.col}
                                  {busTrit !== null ? ` (${formatTritVoltage(busTrit)})` : ''}
                                </text>
                              </g>
                            )}
                          </g>
                        );
                      })}
                    </g>
                  );
                })}
              </svg>
            ) : (
              /* =========================================================================
               * GÖRÜNÜM B: CLEAN LIGHT IEEE / EDA ELEKTRONİK DEVRE ŞEMATİĞİ
               * ========================================================================= */
              <svg
                ref={svgRef}
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 1200 660"
                preserveAspectRatio="xMidYMid meet"
                className="w-full h-full max-h-full block bg-[#f8fafc]"
                role="img"
                aria-label="Dengeli Üçlü Mano Bilgisayar IEEE/EDA Elektronik Devre Şematiği"
              >
                <defs>
                  <pattern
                    id="edaLightGrid"
                    width="24"
                    height="24"
                    patternUnits="userSpaceOnUse"
                  >
                    <path
                      d="M 24 0 L 0 0 0 24"
                      fill="none"
                      stroke="#e2e8f0"
                      strokeWidth="0.8"
                    />
                  </pattern>
                </defs>
                <rect x="0" y="0" width="1200" height="660" fill="#f8fafc" />
                <rect x="0" y="0" width="1200" height="660" fill="url(#edaLightGrid)" />

                <rect
                  x="20"
                  y="14"
                  width="1160"
                  height="44"
                  rx="8"
                  fill="#ffffff"
                  stroke="#cbd5e1"
                  strokeWidth="1.5"
                />
                <text
                  x="36"
                  y="34"
                  fill="#0f172a"
                  fontSize="14"
                  fontFamily="monospace"
                  fontWeight="bold"
                >
                  IEEE / EDA ELEKTRONİK DEVRE ŞEMATİĞİ — 4× MB-102 SİSTEM MİMARİSİ (STI, TAM TOPLAYICI VE TRIT-FLOP)
                </text>
                <text x="36" y="50" fill="#475569" fontSize="11" fontFamily="monospace">
                  VDD = +5.0V (+1) | GND = 0.0V (0) | VEE/VSS = -5.0V (-1) | Ortogonal 9-Trit Veri Yolu Bağlantı Şeması
                </text>

                {/* SCHEMATIC 1: FULL 9-TRIT STI INVERTER ARRAY (U16, U17, U18) */}
                <g transform="translate(25, 72)">
                  <rect
                    x="0"
                    y="0"
                    width="370"
                    height="560"
                    rx="8"
                    fill="#ffffff"
                    stroke="#cbd5e1"
                    strokeWidth="1.5"
                  />
                  <text
                    x="16"
                    y="26"
                    fill="#059669"
                    fontSize="12.5"
                    fontFamily="monospace"
                    fontWeight="bold"
                  >
                    ŞEMA 1: 9-TRİT STI EVİRİCİ DİZİSİ (BB4 U16..U18)
                  </text>
                  <text x="16" y="44" fill="#475569" fontSize="10" fontFamily="monospace">
                    3× CD4007UBE + 9× 10kΩ GND Bias (T0..T8 Eksiksiz)
                  </text>
                  {[
                    { ic: 'U16: CD4007UBE', range: 'STI[0..2] (T0, T1, T2)', cols: 'Sütun 3..9 (Delik H4, H6, H8)', y: 68 },
                    { ic: 'U17: CD4007UBE', range: 'STI[3..5] (T3, T4, T5)', cols: 'Sütun 11..17 (Delik H12, H14, H16)', y: 224 },
                    { ic: 'U18: CD4007UBE', range: 'STI[6..8] (T6, T7, T8)', cols: 'Sütun 19..25 (Delik H20, H22, H24)', y: 380 },
                  ].map((b, idx) => (
                    <g key={b.ic} transform={`translate(18, ${b.y})`}>
                      <rect
                        x="0"
                        y="0"
                        width="334"
                        height="142"
                        rx="6"
                        fill="#f8fafc"
                        stroke="#059669"
                        strokeWidth="1.5"
                      />
                      <text x="12" y="22" fill="#0f172a" fontSize="11.5" fontFamily="monospace" fontWeight="bold">
                        {b.ic} — {b.range}
                      </text>
                      <text x="12" y="40" fill="#059669" fontSize="10" fontFamily="monospace" fontWeight="bold">
                        • Yerleşim: {b.cols}
                      </text>
                      <text x="12" y="58" fill="#e11d48" fontSize="9.5" fontFamily="monospace">
                        • Pin 14 (+5V VDD) | Pin 7 (-5V VSS)
                      </text>
                      <text x="12" y="76" fill="#334155" fontSize="9.5" fontFamily="monospace">
                        • 3× 10kΩ PMOS/NMOS Bölücü + 3× 10kΩ TOP_GND
                      </text>
                      {[0, 1, 2].map((ch) => {
                        const tIdx = idx * 3 + ch;
                        const stiCol = [4, 6, 8, 12, 14, 16, 20, 22, 24][tIdx];
                        const aluCol = [29, 32, 35, 39, 42, 45, 49, 52, 55][tIdx];
                        return (
                          <text
                            key={tIdx}
                            x="12"
                            y={96 + ch * 15}
                            fill="#0284c7"
                            fontSize="9.2"
                            fontFamily="monospace"
                            fontWeight="bold"
                          >
                            T{tIdx}: DR[{tIdx}] → BB4:I{stiCol} → STI[{tIdx}] (G{stiCol}) → ALU[{tIdx}] (I{aluCol})
                          </text>
                        );
                      })}
                    </g>
                  ))}
                </g>

                {/* SCHEMATIC 2: FULL 9-TRIT FULL ADDER & RIPPLE-CARRY CASCADE (U19..U22) */}
                <g transform="translate(415, 72)">
                  <rect
                    x="0"
                    y="0"
                    width="370"
                    height="560"
                    rx="8"
                    fill="#ffffff"
                    stroke="#cbd5e1"
                    strokeWidth="1.5"
                  />
                  <text
                    x="16"
                    y="26"
                    fill="#0284c7"
                    fontSize="12.5"
                    fontFamily="monospace"
                    fontWeight="bold"
                  >
                    ŞEMA 2: 9-TRİT TAM TOPLAYICI & MUL (BB4 U19..U22)
                  </text>
                  <text x="16" y="44" fill="#475569" fontSize="10" fontFamily="monospace">
                    T0→T8 Dalgalı Elde Zinciri (Ripple-Carry C0..C8 → E)
                  </text>
                  {[
                    { ic: 'U19: CD4053BE', range: 'ALU[0..2] (Sütun 28..35)', carry: 'C29 → C32 → C35 → C39', y: 68 },
                    { ic: 'U20: CD4053BE', range: 'ALU[3..5] (Sütun 38..45)', carry: 'C39 → C42 → C45 → C49', y: 192 },
                    { ic: 'U21: CD4053BE', range: 'ALU[6..8] (Sütun 48..55)', carry: 'C49 → C52 → C55 → C61', y: 316 },
                    { ic: 'U22: CD4053BE', range: 'MUL Çarpıcı & COUT(E) (Sütun 57..63)', carry: 'Cout (J61) → BB1 E Latch (A45)', y: 440 },
                  ].map((u) => (
                    <g key={u.ic} transform={`translate(18, ${u.y})`}>
                      <rect
                        x="0"
                        y="0"
                        width="334"
                        height="108"
                        rx="6"
                        fill="#f8fafc"
                        stroke="#0284c7"
                        strokeWidth="1.5"
                      />
                      <text x="12" y="22" fill="#0f172a" fontSize="11" fontFamily="monospace" fontWeight="bold">
                        {u.ic} — {u.range}
                      </text>
                      <text x="12" y="42" fill="#059669" fontSize="9.5" fontFamily="monospace" fontWeight="bold">
                        • Besleme: Pin 16 (+5V), Pin 8 (0V GND), Pin 7 (-5V VEE)
                      </text>
                      <text x="12" y="62" fill="#d97706" fontSize="9.5" fontFamily="monospace" fontWeight="bold">
                        • Elde Zinciri: {u.carry}
                      </text>
                      <text x="12" y="82" fill="#7c3aed" fontSize="9.5" fontFamily="monospace" fontWeight="bold">
                        • Çıkış: SUM[k] (H29..H55) → BB3 AC[k] (H6..H32)
                      </text>
                      <text x="12" y="98" fill="#334155" fontSize="9" fontFamily="monospace">
                        • Alt Sıra LED: ALU0..ALU8 + COUT(E) (330Ω Korumalı)
                      </text>
                    </g>
                  ))}
                </g>

                {/* SCHEMATIC 3: FULL 9-TRIT AC (U10..U12), DR (U13..U15) & BUS[0..8] HARNESS */}
                <g transform="translate(805, 72)">
                  <rect
                    x="0"
                    y="0"
                    width="370"
                    height="560"
                    rx="8"
                    fill="#ffffff"
                    stroke="#cbd5e1"
                    strokeWidth="1.5"
                  />
                  <text
                    x="16"
                    y="26"
                    fill="#7c3aed"
                    fontSize="12.5"
                    fontFamily="monospace"
                    fontWeight="bold"
                  >
                    ŞEMA 3: 9-TRİT AC/DR (U10..U15) & BUS[0..8]
                  </text>
                  <text x="16" y="44" fill="#475569" fontSize="10" fontFamily="monospace">
                    Pano #3 Tam 9-Trit Yazaç Dizilimi ve 9-Hatlı Veri Yolu
                  </text>
                  <g transform="translate(16, 62)">
                    <rect x="0" y="0" width="338" height="225" rx="6" fill="#f8fafc" stroke="#7c3aed" strokeWidth="1.5" />
                    <text x="10" y="20" fill="#7c3aed" fontSize="11" fontFamily="monospace" fontWeight="bold">
                      AC[0..8]: U10 (5..12), U11 (15..22), U12 (25..32)
                    </text>
                    <text x="10" y="36" fill="#e11d48" fontSize="11" fontFamily="monospace" fontWeight="bold">
                      DR[0..8]: U13 (36..43), U14 (46..53), U15 (56..63)
                    </text>
                    {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((k) => {
                      const muxCol = [41, 43, 45, 47, 49, 51, 53, 55, 57][k];
                      const acCol = [6, 9, 12, 16, 19, 22, 26, 29, 32][k];
                      const drCol = [37, 40, 43, 47, 50, 53, 57, 60, 63][k];
                      const aluCol = [29, 32, 35, 39, 42, 45, 49, 52, 55][k];
                      return (
                        <text
                          key={k}
                          x="10"
                          y={58 + k * 18}
                          fill="#0f172a"
                          fontSize="9.2"
                          fontFamily="monospace"
                          fontWeight="bold"
                        >
                          BUS[{k}]: BB2:A{muxCol} → BB3:J{acCol}(AC{k}) → BB3:J{drCol}(DR{k}) → BB4:J{aluCol}
                        </text>
                      );
                    })}
                  </g>
                  <g transform="translate(16, 300)">
                    <rect x="0" y="0" width="338" height="240" rx="6" fill="#f8fafc" stroke="#059669" strokeWidth="1.5" />
                    <text x="10" y="22" fill="#059669" fontSize="11" fontFamily="monospace" fontWeight="bold">
                      PANO #3 LED & HOLD GERİ BESLEME DİZİLİMİ
                    </text>
                    <text x="10" y="44" fill="#334155" fontSize="9.5" fontFamily="monospace">
                      • Üst Sıra 9× Bi-Color LED: AC0..AC8 (Sütun 6..32)
                    </text>
                    <text x="10" y="64" fill="#334155" fontSize="9.5" fontFamily="monospace">
                      • Alt Sıra 9× Bi-Color LED: DR0..DR8 (Sütun 37..63)
                    </text>
                    <text x="10" y="84" fill="#334155" fontSize="9.5" fontFamily="monospace">
                      • 18× 330Ω Akım Sınırlama Direnci (G–I ve D–B)
                    </text>
                    <text x="10" y="104" fill="#7c3aed" fontSize="9.5" fontFamily="monospace" fontWeight="bold">
                      • 18× Hold Köprüsü: E(col-1) → E(col) (AC0..8 & DR0..8)
                    </text>
                    <text x="10" y="128" fill="#d97706" fontSize="9.5" fontFamily="monospace" fontWeight="bold">
                      • U10: AC[0..2] | U11: AC[3..5] | U12: AC[6..8]
                    </text>
                    <text x="10" y="148" fill="#e11d48" fontSize="9.5" fontFamily="monospace" fontWeight="bold">
                      • U13: DR[0..2] | U14: DR[3..5] | U15: DR[6..8]
                    </text>
                    <text x="10" y="172" fill="#0284c7" fontSize="9.5" fontFamily="monospace" fontWeight="bold">
                      • U16..U18: STI[0..8] | U19..U21: ALU[0..8]
                    </text>
                  </g>
                </g>
              </svg>
            )}
          </div>

          <figcaption className="text-xs font-mono text-slate-600 mt-2 px-1 flex flex-wrap items-center justify-between gap-2">
            <span>
              Ortogonal (90°) Kablo Kanalı: Tüm kablolar orta veri yolu omurgasından (Y=608..765) birbirini kesmeden paralel şeritler halinde ilerler.
            </span>
            <span className="text-slate-900 font-bold">
              Seçili Hat: <span className="text-[#059669]">{selectedWire.id}</span> —{' '}
              {selectedWire.netName}
            </span>
          </figcaption>
        </figure>

        {/* RIGHT 3 COLUMNS: MINIMALIST WHITE WIRE INSPECTOR & STEP-BY-STEP HARNESS GUIDE (Hidden in Fullscreen) */}
        {!isFullscreen && showInspectorPanel && (
          <aside className="xl:col-span-3 space-y-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-slate-900 font-mono text-xs font-bold uppercase tracking-wider">
                  <Cable className="w-4 h-4 text-[#059669] shrink-0" aria-hidden="true" />
                  <span>Ortogonal Hat Denetçisi</span>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={handlePrevWire}
                    className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 text-xs font-mono font-bold cursor-pointer"
                    aria-label="Önceki Tel"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={handleNextWire}
                    className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-mono font-bold cursor-pointer"
                  >
                    Sonraki
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Active Wire Details Card */}
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5 font-mono text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="px-2 py-0.5 rounded bg-slate-900 text-white font-bold">
                    {selectedWire.id} ({selectedWire.stepNum}/{RACK_WIRES.length})
                  </span>
                  <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded border border-slate-200 bg-white text-slate-800 font-bold">
                    <span
                      className="w-2.5 h-2.5 rounded-full"
                      style={{ backgroundColor: selectedWire.colorHex }}
                    />
                    {selectedWire.colorName}
                  </span>
                </div>

                <div className="text-xs font-bold text-slate-900 leading-snug">
                  {selectedWire.netName}
                </div>

                <div className="space-y-1.5">
                  {selectedWire.segments.map((seg, idx) => (
                    <div
                      key={idx}
                      className="p-2 rounded-lg bg-white border border-slate-200 space-y-1 text-[11px]"
                    >
                      <div className="text-[#059669] font-bold">
                        Köprü #{idx + 1}: {seg.from.board}:{seg.from.row}
                        {seg.from.col} → {seg.to.board}:{seg.to.row}
                        {seg.to.col}
                      </div>
                      <div className="text-slate-700">
                        <strong className="text-slate-900">Çıkış:</strong> {seg.fromPinLabel}
                      </div>
                      <div className="text-slate-700">
                        <strong className="text-slate-900">Giriş:</strong> {seg.toPinLabel}
                      </div>
                    </div>
                  ))}
                </div>

                <p className="text-slate-600 leading-relaxed pt-1 border-t border-slate-200 font-sans text-xs">
                  <strong className="text-slate-900 font-mono">Görev:</strong>{' '}
                  {selectedWire.functionDesc}
                </p>
              </div>

              {/* Interactive Scrollable List of All Multi-Board Wires */}
              <div className="space-y-1.5">
                <div className="text-xs font-mono font-bold text-slate-700 flex items-center justify-between">
                  <span>Kablo Kanalı Hatları:</span>
                  <span className="text-[11px] text-[#059669] font-bold">
                    {filteredWires.length} hat
                  </span>
                </div>

                <div className="max-h-[300px] overflow-y-auto space-y-1 pr-1">
                  {filteredWires.map((w) => {
                    const active = w.id === selectedWire.id;
                    const firstSeg = w.segments[0];
                    const lastSeg = w.segments[w.segments.length - 1];
                    return (
                      <button
                        key={w.id}
                        type="button"
                        onClick={() => setSelectedWireId(w.id)}
                        className={`w-full text-left px-2.5 py-2 rounded-xl border font-mono text-[11px] transition flex items-center justify-between gap-1.5 cursor-pointer ${
                          active
                            ? 'bg-emerald-50 border-[#059669] text-slate-900 font-bold shadow-xs'
                            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 truncate">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: w.colorHex }}
                          />
                          <span className="text-slate-900 font-bold shrink-0">{w.id}:</span>
                          <span className="truncate">{w.netName}</span>
                        </div>
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200 shrink-0">
                          {firstSeg.from.board}→{lastSeg.to.board}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Interactive 9-Trit Injection Panel for Live Testing */}
            <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono font-bold text-slate-900 flex items-center gap-1.5">
                  <Zap className="w-3.5 h-3.5 text-[#d97706]" aria-hidden="true" />
                  Canlı Pano #3 (9-Trit AC & DR) Testi
                </span>
                <span className="text-[10px] font-mono text-slate-500">T0..T8 (-5V / 0V / +5V)</span>
              </div>
              <div className="space-y-2 text-xs font-mono">
                <div className="p-2 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-[11px] text-slate-700 mb-1 font-bold flex items-center justify-between">
                    <span>AC[0..8] (U10..U12):</span>
                    <span className="text-[#059669]">{tritsToDecimal(cpu.AC)}</span>
                  </div>
                  <div className="grid grid-cols-9 gap-1">
                    {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((idx) => {
                      const v = cpu.AC[idx] ?? 0;
                      return (
                        <button
                          key={idx}
                          type="button"
                          title={`AC[${idx}] (Trit ${idx})`}
                          onClick={() => onToggleRegisterTrit('AC', idx)}
                          className={`py-1 rounded font-bold border text-[10px] cursor-pointer ${
                            v === 1
                              ? 'bg-[#059669] border-emerald-700 text-white'
                              : v === -1
                              ? 'bg-[#e11d48] border-rose-700 text-white'
                              : 'bg-white border-slate-300 text-slate-700'
                          }`}
                        >
                          {formatTritSymbol(v, notation)}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div className="p-2 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-[11px] text-slate-700 mb-1 font-bold flex items-center justify-between">
                    <span>DR[0..8] (U13..U15):</span>
                    <span className="text-[#e11d48]">{tritsToDecimal(cpu.DR)}</span>
                  </div>
                  <div className="grid grid-cols-9 gap-1">
                    {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((idx) => {
                      const v = cpu.DR[idx] ?? 0;
                      return (
                        <button
                          key={idx}
                          type="button"
                          title={`DR[${idx}] (Trit ${idx})`}
                          onClick={() => onToggleRegisterTrit('DR', idx)}
                          className={`py-1 rounded font-bold border text-[10px] cursor-pointer ${
                            v === 1
                              ? 'bg-[#059669] border-emerald-700 text-white'
                              : v === -1
                              ? 'bg-[#e11d48] border-rose-700 text-white'
                              : 'bg-white border-slate-300 text-slate-700'
                          }`}
                        >
                          {formatTritSymbol(v, notation)}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </aside>
        )}
      </div>

      {/* MASTER MULTI-BOARD PIN-TO-HOLE WIRING TABLE */}
      <section
        aria-label="4x MB-102 Panolar Arası ve Pano-İçi Eksiksiz Kablolama Çizelgesi"
        className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4 shadow-sm"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-[#059669]" aria-hidden="true" />
            <div>
              <h3 className="text-base font-bold text-slate-900">
                4× MB-102 Ortogonal Kablo Kanalı ve Delik–Pin Montaj Çizelgesi (35 Hat • 23 DIP Entegre)
              </h3>
              <p className="text-xs text-slate-600">
                Tablodaki herhangi bir satıra tıkladığınızda ilgili şerit veya köprü hattı yukarıdaki 4&apos;lü breadboard tezgahında vurgulanır.
              </p>
            </div>
          </div>
          <span className="px-3 py-1 rounded-lg bg-emerald-50 text-[#059669] border border-emerald-200 font-mono text-xs font-bold">
            90° Manhattan Rotalama • Spagetti Yok
          </span>
        </div>

        <div
          tabIndex={0}
          role="region"
          aria-label="Panolar Arası Kablolama Tablosu"
          className="table-wrapper max-h-[380px] rounded-xl border border-slate-200 bg-white"
        >
          <table className="text-left text-xs font-mono">
            <thead className="bg-slate-50 text-slate-700">
              <tr>
                <th className="p-2.5 border-b border-slate-200">Hat Kodu</th>
                <th className="p-2.5 border-b border-slate-200">Kategori</th>
                <th className="p-2.5 border-b border-slate-200">Sinyal / Köprü Adı</th>
                <th className="p-2.5 border-b border-slate-200">Başlangıç (Pano & Delik)</th>
                <th className="p-2.5 border-b border-slate-200">Bitiş (Pano & Delik)</th>
                <th className="p-2.5 border-b border-slate-200">Renk</th>
                <th className="p-2.5 border-b border-slate-200">Montaj Açıklaması</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-slate-700">
              {RACK_WIRES.map((w) => {
                const isSelected = w.id === selectedWire.id;
                const firstSeg = w.segments[0];
                const lastSeg = w.segments[w.segments.length - 1];
                return (
                  <tr
                    key={w.id}
                    onClick={() => setSelectedWireId(w.id)}
                    className={`cursor-pointer transition-colors ${
                      isSelected ? 'bg-emerald-50/80' : 'hover:bg-slate-50'
                    }`}
                  >
                    <th className="p-2.5 bg-white text-slate-900 font-bold whitespace-nowrap border-r border-slate-100">
                      {w.id}
                    </th>
                    <td className="p-2.5 whitespace-nowrap text-sky-700 font-semibold">
                      {w.category}
                    </td>
                    <td className="p-2.5 font-bold text-slate-900 whitespace-nowrap">
                      {w.netName}
                    </td>
                    <td className="p-2.5 text-[#059669] font-semibold">{firstSeg.fromPinLabel}</td>
                    <td className="p-2.5 text-sky-700 font-semibold">{lastSeg.toPinLabel}</td>
                    <td className="p-2.5 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5">
                        <span
                          className="w-3 h-3 rounded-full"
                          style={{ backgroundColor: w.colorHex }}
                        />
                        <span>{w.colorName}</span>
                      </span>
                    </td>
                    <td className="p-2.5 text-slate-600">{w.functionDesc}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Collapsible Gate Sandbox */}
      <details className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <summary className="cursor-pointer font-mono text-sm font-bold text-slate-900 flex items-center justify-between">
          <span>
            ▼ Tekil Kapı (STI / PTI / NTI / Tam Toplayıcı) İnteraktif Gerilim Test Laboratuvarını Aç / Kapat
          </span>
          <span className="text-xs text-slate-500 font-normal">
            (-5V / 0V / +5V canlı anahtar testi)
          </span>
        </summary>
        <div className="mt-4 pt-4 border-t border-slate-200">
          <HardwareBlueprintTab />
        </div>
      </details>
    </div>
  );
};
