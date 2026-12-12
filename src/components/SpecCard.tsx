import React from 'react';
import { ExternalLink, X } from 'lucide-react';
import type { AestheticMode, HoveredBuildingInfo } from '../types/gitterra';
import { formatBytes } from '../engine/filterAndScale';
import { UI_THEMES } from '../utils/uiTheme';

interface SpecCardProps {
  mode: AestheticMode;
  info: HoveredBuildingInfo | null;
  locked: boolean;
  onClose: () => void;
}

const TIMELINE_LABELS: Record<string, string> = {
  present: 'Active Structure',
  added: 'Added in Commit',
  modified: 'Modified in Commit',
  deleted: 'Dismantled',
  future: 'Unbuilt',
};

/**
 * Truncate long repository paths cleanly at directory segment boundaries so paths
 * never wrap mid-word, while preserving the parent folder and full filename.
 */
function formatDisplayDirectoryPath(fullPath: string, maxChars = 42): string {
  if (fullPath.length <= maxChars) return fullPath;

  const segments = fullPath.split('/');
  if (segments.length <= 2) {
    return fullPath;
  }

  const fileName = segments[segments.length - 1];
  const parent = segments[segments.length - 2];
  const first = segments[0];

  const candidate = `${first}/…/${parent}/${fileName}`;
  if (candidate.length <= maxChars) {
    return candidate;
  }

  const shortCandidate = `…/${parent}/${fileName}`;
  if (shortCandidate.length <= maxChars) {
    return shortCandidate;
  }

  return `…/${fileName}`;
}

export function SpecCard({ mode, info, locked, onClose }: SpecCardProps) {
  if (!info) return null;

  const { building, screenX, screenY, timelineState, coEditCount } = info;
  const t = UI_THEMES[mode];
  const swatch = t.archetypeSwatches[building.archetype];
  const displayPath = formatDisplayDirectoryPath(building.path, 42);

  // Keep floating card cleanly inside viewport without colliding with right micro-rail or timeline capsule
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1440;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 900;
  const cardW = 328;
  const cardH = 210;

  const clampedX = locked
    ? Math.max(16, vw - cardW - 74)
    : Math.max(16, Math.min(screenX + 20, vw - cardW - 74));
  const clampedY = locked
    ? 68
    : Math.max(68, Math.min(screenY - 24, vh - cardH - 76));

  return (
    <aside
      data-testid="building-spec-card"
      aria-label={`Specification for ${building.fileName}`}
      style={{
        transform: `translate3d(${Math.round(clampedX)}px, ${Math.round(clampedY)}px, 0)`,
        transition: 'transform 140ms cubic-bezier(0.23, 1, 0.32, 1)',
      }}
      className={`fixed top-0 left-0 z-30 w-[328px] min-w-[290px] max-w-[340px] rounded-[12px] overflow-hidden ${t.glassClass} ${t.ink} ${
        locked ? 'pointer-events-auto' : 'pointer-events-none'
      }`}
    >
      {/* Crisp Top Language Accent Hairline */}
      <div className="h-[2.5px] w-full" style={{ backgroundColor: swatch }} />

      <div className="p-3.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <h2
              title={building.fileName}
              className="font-sans text-[13px] font-semibold leading-snug tracking-[-0.01em] truncate"
            >
              {building.fileName}
            </h2>
            <p
              title={building.path}
              className={`font-mono text-[11px] leading-tight mt-0.5 truncate whitespace-nowrap ${t.inkMuted}`}
            >
              {displayPath}
            </p>
          </div>
          {locked && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close structure specification"
              className={`p-1 rounded-[6px] ${t.inkMuted} ${t.hoverBg} hud-btn cursor-pointer shrink-0`}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div
          className={`grid grid-cols-2 gap-x-4 gap-y-2.5 mt-3 pt-2.5 border-t ${t.divider} text-[12px]`}
        >
          <div>
            <div className={`text-[10px] font-mono tracking-[0.08em] uppercase ${t.inkFaint}`}>
              District
            </div>
            <div className="font-medium truncate mt-0.5">{building.districtName}</div>
          </div>
          <div>
            <div className={`text-[10px] font-mono tracking-[0.08em] uppercase ${t.inkFaint}`}>
              Language
            </div>
            <div className="flex items-center gap-1.5 font-medium mt-0.5">
              <span
                className="inline-block w-2 h-2 rounded-[2px] shrink-0"
                style={{ backgroundColor: swatch }}
                aria-hidden="true"
              />
              <span className="truncate">{building.language}</span>
            </div>
          </div>
          <div>
            <div className={`text-[10px] font-mono tracking-[0.08em] uppercase ${t.inkFaint}`}>
              Size · Height
            </div>
            <div className="font-mono text-[11px] tabular-nums mt-0.5 whitespace-nowrap">
              {formatBytes(building.sizeBytes)} · {building.height.toFixed(1)}m
            </div>
          </div>
          <div>
            <div className={`text-[10px] font-mono tracking-[0.08em] uppercase ${t.inkFaint}`}>
              Typology
            </div>
            <div className="truncate mt-0.5">{building.archetypeLabel}</div>
          </div>
        </div>

        <div
          className={`flex items-center justify-between gap-2 mt-3 pt-2.5 border-t ${t.divider} text-[11px] whitespace-nowrap`}
        >
          <span className={`font-mono truncate ${t.inkMuted}`}>
            {TIMELINE_LABELS[timelineState] ?? 'Active Structure'}
            {coEditCount > 0
              ? ` · ${coEditCount} ${coEditCount === 1 ? 'link' : 'links'}`
              : ''}
          </span>

          {locked ? (
            <a
              href={building.githubUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-medium text-[#E85D3F] hover:opacity-85 whitespace-nowrap shrink-0"
            >
              GitHub
              <ExternalLink className="w-3 h-3" aria-hidden="true" />
            </a>
          ) : (
            <span className={`font-mono whitespace-nowrap shrink-0 ${t.inkFaint}`}>
              Click to pin
            </span>
          )}
        </div>
      </div>
    </aside>
  );
}
