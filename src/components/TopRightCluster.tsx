import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Download, Loader2 } from 'lucide-react';
import type {
  AestheticMode,
  ArchetypeId,
  CityModel,
  LanguageStat,
  TimelineFrame,
} from '../types/gitterra';
import { formatBytes } from '../engine/filterAndScale';
import { UI_THEMES } from '../utils/uiTheme';

interface TopRightClusterProps {
  mode: AestheticMode;
  city: CityModel;
  timelineFrame: TimelineFrame;
  exporting: boolean;
  onExportPoster: () => void;
}

const COMPACT_TYPOLOGY_META: Record<
  ArchetypeId,
  { label: string; archetypeLabel: string }
> = {
  ts_js: { label: 'TypeScript / JS', archetypeLabel: 'Stepped Monolith' },
  rust_cpp: { label: 'Rust / C++', archetypeLabel: 'Buttress Tower' },
  css_scss: { label: 'CSS / Styling', archetypeLabel: 'Lit Utility Spire' },
  py_go_java: { label: 'Py / Go / Java', archetypeLabel: 'Civic Block' },
  config_md: { label: 'Docs / Config', archetypeLabel: 'Courtyard Plinth' },
};

const ARCHETYPE_ORDER: ArchetypeId[] = [
  'ts_js',
  'rust_cpp',
  'css_scss',
  'py_go_java',
  'config_md',
];

export function TopRightCluster({
  mode,
  city,
  timelineFrame,
  exporting,
  onExportPoster,
}: TopRightClusterProps) {
  const [popoverOpen, setPopoverOpen] = useState(false);
  const [pinned, setPinned] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const closeTimerRef = useRef<number | null>(null);
  const t = UI_THEMES[mode];

  // Derive both telemetry chip file count and language breakdown from the exact same active building list
  const { activeFileCount, activeTotalBytes, activeLanguageStats } = useMemo(() => {
    const activeBuildings = city.buildings.filter((b) => {
      const st = timelineFrame.states[b.path];
      return st ? st.visible && st.state !== 'deleted' : true;
    });

    const counters: Record<ArchetypeId, { count: number; bytes: number }> = {
      ts_js: { count: 0, bytes: 0 },
      rust_cpp: { count: 0, bytes: 0 },
      css_scss: { count: 0, bytes: 0 },
      py_go_java: { count: 0, bytes: 0 },
      config_md: { count: 0, bytes: 0 },
    };

    let bytesSum = 0;
    for (const b of activeBuildings) {
      counters[b.archetype].count += 1;
      counters[b.archetype].bytes += b.sizeBytes;
      bytesSum += b.sizeBytes;
    }

    const totalCount = activeBuildings.length;
    const stats: LanguageStat[] = ARCHETYPE_ORDER.filter(
      (arch) => counters[arch].count > 0
    )
      .map((arch) => ({
        archetype: arch,
        label: COMPACT_TYPOLOGY_META[arch].label,
        archetypeLabel: COMPACT_TYPOLOGY_META[arch].archetypeLabel,
        fileCount: counters[arch].count,
        totalBytes: counters[arch].bytes,
        share: totalCount > 0 ? counters[arch].count / totalCount : 0,
      }))
      .sort((a, b) => b.fileCount - a.fileCount || b.totalBytes - a.totalBytes);

    return {
      activeFileCount: totalCount,
      activeTotalBytes: bytesSum,
      activeLanguageStats: stats,
    };
  }, [city.buildings, timelineFrame.states]);

  useEffect(() => {
    if (!pinned) return;
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setPinned(false);
        setPopoverOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, [pinned]);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
      }
    };
  }, []);

  const handleMouseEnter = () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    setPopoverOpen(true);
  };

  const handleMouseLeave = () => {
    if (pinned) return;
    closeTimerRef.current = window.setTimeout(() => {
      setPopoverOpen(false);
    }, 140);
  };

  const handleClickStats = () => {
    setPinned((prev) => {
      const next = !prev;
      setPopoverOpen(next);
      return next;
    });
  };

  return (
    <div
      ref={containerRef}
      className="fixed top-4 right-4 z-30 flex items-center gap-2"
    >
      {/* Telemetry Stats Chip + Origin-Aware Language Breakdown Popover */}
      <div
        className="relative"
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
      >
        <button
          type="button"
          data-testid="telemetry-stats-chip"
          onClick={handleClickStats}
          aria-expanded={popoverOpen}
          aria-haspopup="true"
          className={`h-10 px-3 rounded-[10px] ${t.glassClass} ${t.ink} ${t.hoverBg} hud-btn flex items-center gap-2 cursor-pointer`}
        >
          <span className="flex items-center gap-1" aria-hidden="true">
            {activeLanguageStats.slice(0, 3).map((stat) => (
              <span
                key={stat.archetype}
                className="w-1.5 h-1.5 rounded-full"
                style={{ backgroundColor: t.archetypeSwatches[stat.archetype] }}
              />
            ))}
          </span>
          <span className="font-mono text-[11px] tabular-nums whitespace-nowrap">
            {activeFileCount} files
            <span className={`mx-1.5 ${t.inkFaint}`}>·</span>
            {city.districts.length} districts
          </span>
        </button>

        {popoverOpen && (
          <div
            role="region"
            aria-label="Language breakdown and architectural legend"
            data-testid="language-breakdown-popover"
            className={`absolute right-0 top-[calc(100%+8px)] w-[336px] rounded-[12px] p-3.5 ${t.glassClass} ${t.ink} hud-popover-enter origin-top-right`}
          >
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <span className={`font-mono text-[10px] tracking-[0.12em] uppercase ${t.inkMuted}`}>
                Typology Breakdown
              </span>
              <span className={`font-mono text-[10px] tabular-nums ${t.inkMuted}`}>
                {formatBytes(activeTotalBytes)} · {city.transitArcs.length} arcs
              </span>
            </div>

            {/* Thin Proportional Stacked Bar */}
            <div className={`flex h-1.5 w-full rounded-full overflow-hidden gap-px mb-3.5 ${t.trackBg}`}>
              {activeLanguageStats.map((stat) => (
                <div
                  key={stat.archetype}
                  style={{
                    width: `${Math.max(stat.share * 100, 3)}%`,
                    backgroundColor: t.archetypeSwatches[stat.archetype],
                  }}
                  title={`${stat.label}: ${Math.round(stat.share * 100)}%`}
                />
              ))}
            </div>

            {/* Language Rows with Thin Proportional Bars */}
            <div className="space-y-2.5">
              {activeLanguageStats.map((stat) => {
                const pct = Math.round(stat.share * 100);
                const swatch = t.archetypeSwatches[stat.archetype];
                return (
                  <div key={stat.archetype} data-testid={`typology-row-${stat.archetype}`}>
                    <div className="flex items-baseline justify-between gap-2 text-[11px]">
                      <div className="flex items-center gap-2 whitespace-nowrap">
                        <span
                          className="w-2 h-2 rounded-[2px] shrink-0"
                          style={{ backgroundColor: swatch }}
                          aria-hidden="true"
                        />
                        <span className="font-medium whitespace-nowrap">{stat.label}</span>
                        <span className={`text-[10px] whitespace-nowrap ${t.inkFaint}`}>
                          {stat.archetypeLabel}
                        </span>
                      </div>
                      <span className={`font-mono text-[10px] tabular-nums shrink-0 whitespace-nowrap ${t.inkMuted}`}>
                        {stat.fileCount} ({pct}%)
                      </span>
                    </div>
                    <div className={`h-[3px] w-full rounded-full mt-1 overflow-hidden ${t.trackBg}`}>
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${Math.max(pct, 2)}%`,
                          backgroundColor: swatch,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Minimalist Monochrome Frosted-Glass Export 4K Button */}
      <button
        type="button"
        data-testid="export-4k-btn"
        onClick={onExportPoster}
        disabled={exporting}
        aria-label="Export 4K architectural poster PNG"
        className={`h-10 px-3 rounded-[10px] ${t.glassClass} ${t.ink} ${t.hoverBg} hud-btn flex items-center gap-1.5 text-[12px] font-medium cursor-pointer disabled:opacity-55`}
      >
        {exporting ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin text-[#E85D3F]" aria-hidden="true" />
        ) : (
          <Download className="w-3.5 h-3.5 opacity-85" aria-hidden="true" />
        )}
        <span className="whitespace-nowrap">{exporting ? 'Exporting…' : 'Export 4K'}</span>
      </button>
    </div>
  );
}
