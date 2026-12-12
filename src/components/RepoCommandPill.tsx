import React from 'react';
import type { AestheticMode } from '../types/gitterra';
import { UI_THEMES } from '../utils/uiTheme';

interface RepoCommandPillProps {
  mode: AestheticMode;
  owner: string;
  repo: string;
  loading: boolean;
  onOpenModal: () => void;
}

export function RepoCommandPill({
  mode,
  owner,
  repo,
  loading,
  onOpenModal,
}: RepoCommandPillProps) {
  const t = UI_THEMES[mode];

  return (
    <button
      type="button"
      data-testid="repo-command-pill"
      onClick={onOpenModal}
      aria-label={`Switch repository (${owner}/${repo}). Press Command K to open.`}
      className={`fixed top-4 left-4 z-30 h-10 px-3 rounded-[10px] ${t.glassClass} ${t.ink} ${t.hoverBg} hud-btn flex items-center gap-2.5 cursor-pointer max-w-[calc(100vw-220px)]`}
    >
      {/* Geometric GitTerra Brutalist Monolith Mark */}
      <svg
        width="16"
        height="16"
        viewBox="0 0 18 18"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect x="2" y="9" width="4" height="7" fill="currentColor" fillOpacity="0.55" />
        <rect x="7" y="4" width="4" height="12" fill="currentColor" />
        <rect x="12" y="2" width="4" height="14" fill="#E85D3F" />
      </svg>

      <span className={`h-3.5 w-px ${t.isDark ? 'bg-white/[0.12]' : 'bg-[#0F1115]/[0.14]'}`} />

      <span className="font-sans text-[13px] font-medium tracking-[-0.01em] truncate">
        <span className={t.inkMuted}>{owner}/</span>
        <span>{repo}</span>
      </span>

      {loading ? (
        <span
          className="inline-block w-3 h-3 rounded-full border-[1.5px] border-current border-t-transparent animate-spin shrink-0 opacity-75"
          aria-hidden="true"
        />
      ) : (
        <kbd
          className={`font-mono text-[10px] leading-none px-1.5 py-1 rounded-[5px] shrink-0 ${t.keycapClass}`}
        >
          ⌘K
        </kbd>
      )}
    </button>
  );
}
