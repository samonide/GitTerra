import React, { useEffect, useRef, useState } from 'react';
import {
  Box,
  Compass,
  Eye,
  EyeOff,
  GitFork,
  Grid2x2,
  Layers,
  Moon,
  RotateCcw,
  Square,
  Sun,
} from 'lucide-react';
import type { AestheticMode, CameraPreset } from '../types/gitterra';
import { UI_THEMES } from '../utils/uiTheme';

interface RightMicroRailProps {
  mode: AestheticMode;
  cameraPreset: CameraPreset;
  showArcs: boolean;
  onChangeMode: (mode: AestheticMode) => void;
  onChangeCamera: (preset: CameraPreset) => void;
  onResetCamera: () => void;
  onToggleArcs: () => void;
  onEnterZen: () => void;
}

interface RailItem {
  id: string;
  label: string;
  keycap?: string;
  active: boolean;
  icon: React.ReactNode;
  onClick: () => void;
  testId: string;
}

export function RightMicroRail({
  mode,
  cameraPreset,
  showArcs,
  onChangeMode,
  onChangeCamera,
  onResetCamera,
  onToggleArcs,
  onEnterZen,
}: RightMicroRailProps) {
  const t = UI_THEMES[mode];
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [visibleTooltipId, setVisibleTooltipId] = useState<string | null>(null);
  const warmRef = useRef(false);
  const openTimerRef = useRef<number | null>(null);
  const cooldownTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (openTimerRef.current !== null) window.clearTimeout(openTimerRef.current);
      if (cooldownTimerRef.current !== null) window.clearTimeout(cooldownTimerRef.current);
    };
  }, []);

  const handleEnterItem = (id: string) => {
    if (cooldownTimerRef.current !== null) {
      window.clearTimeout(cooldownTimerRef.current);
      cooldownTimerRef.current = null;
    }
    if (openTimerRef.current !== null) {
      window.clearTimeout(openTimerRef.current);
      openTimerRef.current = null;
    }
    setHoveredId(id);
    if (warmRef.current) {
      // Instant sweep across adjacent rail icons
      setVisibleTooltipId(id);
    } else {
      openTimerRef.current = window.setTimeout(() => {
        warmRef.current = true;
        setVisibleTooltipId(id);
      }, 150);
    }
  };

  const handleLeaveItem = () => {
    if (openTimerRef.current !== null) {
      window.clearTimeout(openTimerRef.current);
      openTimerRef.current = null;
    }
    setHoveredId(null);
    setVisibleTooltipId(null);
    cooldownTimerRef.current = window.setTimeout(() => {
      warmRef.current = false;
    }, 320);
  };

  const modeItems: RailItem[] = [
    {
      id: 'mode-obsidian',
      label: 'Obsidian',
      keycap: '1',
      active: mode === 'obsidian',
      icon: <Moon className="w-[15px] h-[15px]" strokeWidth={1.7} />,
      onClick: () => onChangeMode('obsidian'),
      testId: 'mode-obsidian',
    },
    {
      id: 'mode-gallery',
      label: 'Gallery',
      keycap: '2',
      active: mode === 'gallery',
      icon: <Sun className="w-[15px] h-[15px]" strokeWidth={1.7} />,
      onClick: () => onChangeMode('gallery'),
      testId: 'mode-gallery',
    },
    {
      id: 'mode-blueprint',
      label: 'Blueprint',
      keycap: '3',
      active: mode === 'blueprint',
      icon: <Grid2x2 className="w-[15px] h-[15px]" strokeWidth={1.7} />,
      onClick: () => onChangeMode('blueprint'),
      testId: 'mode-blueprint',
    },
    {
      id: 'mode-risograph',
      label: 'Risograph',
      keycap: '4',
      active: mode === 'risograph',
      icon: <Layers className="w-[15px] h-[15px]" strokeWidth={1.7} />,
      onClick: () => onChangeMode('risograph'),
      testId: 'mode-risograph',
    },
  ];

  const cameraItems: RailItem[] = [
    {
      id: 'cam-iso-nw',
      label: 'ISO NW',
      active: cameraPreset === 'iso_nw',
      icon: <Box className="w-[15px] h-[15px]" strokeWidth={1.7} />,
      onClick: () => onChangeCamera('iso_nw'),
      testId: 'cam-iso_nw',
    },
    {
      id: 'cam-iso-ne',
      label: 'ISO NE',
      active: cameraPreset === 'iso_ne',
      icon: <Compass className="w-[15px] h-[15px]" strokeWidth={1.7} />,
      onClick: () => onChangeCamera('iso_ne'),
      testId: 'cam-iso_ne',
    },
    {
      id: 'cam-top',
      label: 'TOP Plan',
      active: cameraPreset === 'top_plan',
      icon: <Square className="w-[14px] h-[14px]" strokeWidth={1.7} />,
      onClick: () => onChangeCamera('top_plan'),
      testId: 'cam-top_plan',
    },
    {
      id: 'cam-low',
      label: 'LOW Brutalist',
      active: cameraPreset === 'low_brutalist',
      icon: <Eye className="w-[15px] h-[15px]" strokeWidth={1.7} />,
      onClick: () => onChangeCamera('low_brutalist'),
      testId: 'cam-low_brutalist',
    },
    {
      id: 'cam-reset',
      label: 'Reset View',
      keycap: 'R',
      active: false,
      icon: <RotateCcw className="w-[14px] h-[14px]" strokeWidth={1.7} />,
      onClick: onResetCamera,
      testId: 'cam-reset',
    },
  ];

  const utilityItems: RailItem[] = [
    {
      id: 'toggle-arcs',
      label: showArcs ? 'Transit Arcs On' : 'Transit Arcs Off',
      active: showArcs,
      icon: <GitFork className="w-[15px] h-[15px]" strokeWidth={1.7} />,
      onClick: onToggleArcs,
      testId: 'toggle-arcs',
    },
    {
      id: 'toggle-zen',
      label: 'Zen Mode',
      keycap: 'H',
      active: false,
      icon: <EyeOff className="w-[15px] h-[15px]" strokeWidth={1.7} />,
      onClick: onEnterZen,
      testId: 'toggle-zen',
    },
  ];

  const renderGroup = (items: RailItem[]) =>
    items.map((item) => {
      const showTip = visibleTooltipId === item.id || (hoveredId === item.id && warmRef.current);
      return (
        <div
          key={item.id}
          className="relative flex items-center justify-center"
          onMouseEnter={() => handleEnterItem(item.id)}
          onMouseLeave={handleLeaveItem}
        >
          <button
            type="button"
            data-testid={item.testId}
            aria-label={item.keycap ? `${item.label} (${item.keycap})` : item.label}
            aria-pressed={item.active}
            onClick={item.onClick}
            className={`relative w-[32px] h-[32px] rounded-[8px] flex items-center justify-center hud-btn cursor-pointer ${
              item.active
                ? `${t.activeBg} ${t.ink}`
                : `${t.inkMuted} ${t.hoverBg} hover:${t.ink}`
            }`}
          >
            {item.icon}
            {item.active && (
              <span
                className="absolute right-[2px] top-1/2 -translate-y-1/2 w-[3px] h-[10px] rounded-full bg-[#E85D3F]"
                aria-hidden="true"
              />
            )}
          </button>

          {showTip && (
            <div
              role="tooltip"
              className={`pointer-events-none absolute right-[46px] top-1/2 -translate-y-1/2 px-2.5 py-1.5 rounded-[8px] ${t.glassClass} ${t.ink} flex items-center gap-2 whitespace-nowrap origin-right hud-popover-enter`}
            >
              <span className="font-sans text-[11px] font-medium">{item.label}</span>
              {item.keycap && (
                <kbd
                  className={`font-mono text-[10px] leading-none px-1.5 py-0.5 rounded-[4px] ${t.keycapClass}`}
                >
                  {item.keycap}
                </kbd>
              )}
            </div>
          )}
        </div>
      );
    });

  return (
    <nav
      aria-label="Viewport tools"
      data-testid="right-micro-rail"
      className={`fixed right-4 top-1/2 -translate-y-1/2 z-30 w-[42px] py-1.5 rounded-[12px] ${t.glassClass} ${t.ink} flex flex-col items-center gap-0.5`}
    >
      {renderGroup(modeItems)}
      <div className={`w-5 h-px my-1 ${t.isDark ? 'bg-white/[0.10]' : 'bg-[#0F1115]/[0.12]'}`} />
      {renderGroup(cameraItems)}
      <div className={`w-5 h-px my-1 ${t.isDark ? 'bg-white/[0.10]' : 'bg-[#0F1115]/[0.12]'}`} />
      {renderGroup(utilityItems)}
    </nav>
  );
}
