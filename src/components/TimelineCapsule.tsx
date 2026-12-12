import React, { useState } from 'react';
import { Pause, Play, SkipBack, SkipForward } from 'lucide-react';
import type { AestheticMode, CityModel, TimelineFrame } from '../types/gitterra';
import { UI_THEMES } from '../utils/uiTheme';

interface TimelineCapsuleProps {
  mode: AestheticMode;
  city: CityModel;
  timelineFrame: TimelineFrame;
  commitIndex: number;
  isPlaying: boolean;
  onScrubCommit: (index: number) => void;
  onTogglePlay: () => void;
}

export function TimelineCapsule({
  mode,
  city,
  timelineFrame,
  commitIndex,
  isPlaying,
  onScrubCommit,
  onTogglePlay,
}: TimelineCapsuleProps) {
  const [scrubberActive, setScrubberActive] = useState(false);
  const [hoveredCommitIdx, setHoveredCommitIdx] = useState<number | null>(null);
  const t = UI_THEMES[mode];

  const commits = city.snapshot.commits;
  const totalCommits = commits.length;
  const maxIndex = Math.max(0, totalCommits - 1);
  const progressRatio = maxIndex > 0 ? commitIndex / maxIndex : 1;

  const previewIndex = hoveredCommitIdx ?? commitIndex;
  const previewCommit = commits[previewIndex] ?? timelineFrame.commit;
  const previewRatio = maxIndex > 0 ? previewIndex / maxIndex : 1;
  const previewDate = previewCommit.date ? previewCommit.date.slice(0, 10) : '';

  const showTooltip = scrubberActive || hoveredCommitIdx !== null;

  const handleTrackPointerMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (maxIndex <= 0) {
      setHoveredCommitIdx(0);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const frac = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(rect.width, 1)));
    setHoveredCommitIdx(Math.round(frac * maxIndex));
  };

  return (
    <section
      aria-label="Commit history timeline"
      data-testid="timeline-capsule"
      className={`fixed bottom-4 left-1/2 -translate-x-1/2 z-30 w-[min(540px,calc(100vw-32px))] h-11 px-2.5 rounded-[12px] ${t.glassClass} ${t.ink} flex items-center gap-2`}
      style={{ '--thumb-border': t.thumbBorder } as React.CSSProperties}
    >
      {/* Transport Controls */}
      <div className="flex items-center gap-0.5 shrink-0">
        <button
          type="button"
          onClick={onTogglePlay}
          aria-label={isPlaying ? 'Pause commit playback' : 'Play commit history'}
          data-testid="timeline-play-btn"
          className={`w-7 h-7 rounded-[7px] flex items-center justify-center hud-btn cursor-pointer ${
            isPlaying ? 'bg-[#E85D3F] text-white' : `${t.hoverBg} ${t.ink}`
          }`}
        >
          {isPlaying ? (
            <Pause className="w-3.5 h-3.5" aria-hidden="true" />
          ) : (
            <Play className="w-3.5 h-3.5 ml-0.5" aria-hidden="true" />
          )}
        </button>

        <button
          type="button"
          onClick={() => onScrubCommit(Math.max(0, commitIndex - 1))}
          disabled={commitIndex <= 0}
          aria-label="Previous commit"
          className={`w-6 h-7 rounded-[6px] flex items-center justify-center ${t.inkMuted} ${t.hoverBg} hud-btn cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed`}
        >
          <SkipBack className="w-3 h-3" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={() => onScrubCommit(Math.min(maxIndex, commitIndex + 1))}
          disabled={commitIndex >= maxIndex}
          aria-label="Next commit"
          className={`w-6 h-7 rounded-[6px] flex items-center justify-center ${t.inkMuted} ${t.hoverBg} hud-btn cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed`}
        >
          <SkipForward className="w-3 h-3" aria-hidden="true" />
        </button>
      </div>

      {/* Precision Horizontal Scrubber with Commit Tick Markers & Hover Tooltip */}
      <div
        className="relative flex-1 min-w-0 h-full flex items-center px-1"
        onMouseMove={handleTrackPointerMove}
        onMouseLeave={() => setHoveredCommitIdx(null)}
      >
        {/* Floating Commit Message Tooltip above Thumb */}
        {showTooltip && (
          <div
            role="tooltip"
            data-testid="timeline-hover-tooltip"
            style={{
              left: `${Math.max(12, Math.min(88, previewRatio * 100))}%`,
            }}
            className={`pointer-events-none absolute bottom-[calc(100%+12px)] -translate-x-1/2 w-max max-w-[320px] px-3 py-2 rounded-[10px] ${t.glassClass} ${t.ink} hud-popover-enter origin-bottom`}
          >
            <div className="flex items-center justify-between gap-3 font-mono text-[10px] tabular-nums">
              <span className="text-[#E85D3F] font-semibold">
                {previewCommit.shortSha}
              </span>
              <span className={t.inkMuted}>
                {previewDate} · {previewIndex + 1}/{Math.max(totalCommits, 1)}
              </span>
            </div>
            <p className="font-sans text-[12px] font-medium leading-snug mt-0.5 line-clamp-2">
              {previewCommit.message}
            </p>
          </div>
        )}

        {/* Base Rail + Tick Markers + Active Fill */}
        <div className="relative w-full h-5 flex items-center">
          <div className={`absolute inset-x-0 h-[2px] rounded-full ${t.trackBg}`} />
          <div
            className="absolute left-0 h-[2px] rounded-full bg-[#E85D3F]"
            style={{ width: `${progressRatio * 100}%` }}
          />

          {/* Subtle Commit Tick Markers */}
          {totalCommits > 1 && totalCommits <= 30 && (
            <div
              className="pointer-events-none absolute inset-x-0 flex items-center justify-between px-[6px]"
              aria-hidden="true"
            >
              {commits.map((c, idx) => (
                <span
                  key={c.sha}
                  className={`w-[2px] rounded-full ${
                    idx === commitIndex
                      ? 'h-2.5 bg-[#E85D3F]'
                      : idx < commitIndex
                      ? 'h-1.5 bg-[#E85D3F]/55'
                      : t.isDark
                      ? 'h-1.5 bg-white/20'
                      : 'h-1.5 bg-[#0F1115]/20'
                  }`}
                />
              ))}
            </div>
          )}

          <input
            type="range"
            min={0}
            max={maxIndex}
            step={1}
            value={commitIndex}
            onChange={(e) => onScrubCommit(Number(e.target.value))}
            onPointerDown={() => setScrubberActive(true)}
            onPointerUp={() => setScrubberActive(false)}
            onBlur={() => setScrubberActive(false)}
            aria-label="Commit history scrubber"
            data-testid="commit-scrubber"
            className="gitterra-scrubber relative z-10 w-full cursor-pointer"
          />
        </div>
      </div>

      {/* Right-Side Commit Hash + Colored Tabular Diff Counts */}
      <div
        className={`flex items-center gap-2 pl-2 border-l ${t.divider} font-mono text-[11px] tabular-nums shrink-0`}
      >
        <span className={t.inkMuted}>{timelineFrame.commit.shortSha}</span>
        <span className="flex items-center gap-1.5 text-[10px]">
          <span
            className={t.isDark ? 'text-emerald-400' : 'text-emerald-700'}
            title="Added files"
          >
            +{timelineFrame.addedCount}
          </span>
          <span
            className={t.isDark ? 'text-amber-400' : 'text-amber-700'}
            title="Modified files"
          >
            ~{timelineFrame.modifiedCount}
          </span>
          <span
            className={t.isDark ? 'text-rose-400' : 'text-rose-700'}
            title="Deleted files"
          >
            -{timelineFrame.deletedCount}
          </span>
        </span>
      </div>
    </section>
  );
}
