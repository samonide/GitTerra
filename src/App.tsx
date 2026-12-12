import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Eye } from 'lucide-react';
import type {
  AestheticMode,
  CameraPreset,
  FilterOptions,
  HoveredBuildingInfo,
  RepoSnapshot,
} from './types/gitterra';
import { DEMO_REPOS } from './data/demoRepos';
import { DEFAULT_FILTER_OPTIONS } from './engine/filterAndScale';
import { buildCityModel } from './engine/treemap';
import { computeTimelineFrame } from './engine/timeline';
import {
  fetchGitHubRepository,
  getStoredGitHubPat,
  setStoredGitHubPat,
} from './services/github';
import { CityViewportController } from './scene/CityViewport';
import { exportPosterPng } from './utils/posterExport';
import { UI_THEMES } from './utils/uiTheme';
import { RepoCommandPill } from './components/RepoCommandPill';
import { CommandModal } from './components/CommandModal';
import { TopRightCluster } from './components/TopRightCluster';
import { RightMicroRail } from './components/RightMicroRail';
import { TimelineCapsule } from './components/TimelineCapsule';
import { SpecCard } from './components/SpecCard';

export default function App() {
  const [snapshot, setSnapshot] = useState<RepoSnapshot>(DEMO_REPOS[0]);
  const [mode, setMode] = useState<AestheticMode>('obsidian');
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('iso_nw');
  const [showArcs, setShowArcs] = useState<boolean>(true);
  const [zenMode, setZenMode] = useState<boolean>(false);
  const [commandModalOpen, setCommandModalOpen] = useState<boolean>(false);
  const [filterOptions, setFilterOptions] = useState<FilterOptions>(DEFAULT_FILTER_OPTIONS);

  const [commitIndex, setCommitIndex] = useState<number>(
    Math.max(0, DEMO_REPOS[0].commits.length - 1)
  );
  const [isPlaying, setIsPlaying] = useState<boolean>(false);

  const [hoveredInfo, setHoveredInfo] = useState<HoveredBuildingInfo | null>(null);
  const [selectedInfo, setSelectedInfo] = useState<HoveredBuildingInfo | null>(null);

  const [patToken, setPatToken] = useState<string>(() => getStoredGitHubPat());
  const [loadingMessage, setLoadingMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [exporting, setExporting] = useState<boolean>(false);
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<CityViewportController | null>(null);

  // Build deterministic squarified city layout whenever snapshot or noise filters change
  const city = useMemo(
    () => buildCityModel(snapshot, 44, filterOptions),
    [snapshot, filterOptions]
  );

  // Compute active commit timeline frame
  const timelineFrame = useMemo(
    () => computeTimelineFrame(city, commitIndex),
    [city, commitIndex]
  );

  // Latest callbacks in refs so Three.js mounts ONCE and never resets on React state changes
  const hoverCbRef = useRef(setHoveredInfo);
  const selectCbRef = useRef(setSelectedInfo);
  hoverCbRef.current = setHoveredInfo;
  selectCbRef.current = setSelectedInfo;

  // Mount WebGL scene once
  useEffect(() => {
    const mountEl = canvasMountRef.current;
    if (!mountEl) return;

    const controller = new CityViewportController(mountEl, {
      onHoverBuilding: (info) => hoverCbRef.current(info),
      onSelectBuilding: (info) => selectCbRef.current(info),
    });
    controllerRef.current = controller;

    return () => {
      controller.dispose();
      controllerRef.current = null;
    };
  }, []);

  // Load new city into viewport whenever `city` changes
  useEffect(() => {
    const ctrl = controllerRef.current;
    if (!ctrl) return;
    const latestIdx = Math.max(0, city.snapshot.commits.length - 1);
    const frame = computeTimelineFrame(city, latestIdx);
    ctrl.loadCity(city, frame);
  }, [city]);

  // Sync timeline frame transitions into Three.js
  useEffect(() => {
    controllerRef.current?.setTimelineFrame(timelineFrame);
  }, [timelineFrame]);

  // Sync aesthetic mode
  useEffect(() => {
    controllerRef.current?.setAestheticMode(mode);
  }, [mode]);

  // Sync transit arcs visibility
  useEffect(() => {
    controllerRef.current?.setShowArcs(showArcs);
  }, [showArcs]);

  // Timeline playback timer
  useEffect(() => {
    if (!isPlaying) return;
    const totalCommits = city.snapshot.commits.length;
    if (totalCommits <= 1) {
      setIsPlaying(false);
      return;
    }

    const timer = window.setInterval(() => {
      setCommitIndex((prev) => (prev >= totalCommits - 1 ? 0 : prev + 1));
    }, 1350);

    return () => window.clearInterval(timer);
  }, [isPlaying, city.snapshot.commits.length]);

  const handleChangeCamera = useCallback((preset: CameraPreset) => {
    setCameraPreset(preset);
    controllerRef.current?.setCameraPreset(preset);
  }, []);

  const handleResetCamera = useCallback(() => {
    setCameraPreset('iso_nw');
    controllerRef.current?.setCameraPreset('iso_nw');
  }, []);

  // Global keyboard shortcuts: ⌘K/Ctrl+K/Slash = Command Modal, 1-4 = Modes, R = Reset, H = Zen, Space = Play, Esc = Close/Clear
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandModalOpen((open) => !open);
        return;
      }

      if (e.key === 'Escape') {
        if (commandModalOpen) {
          setCommandModalOpen(false);
        } else {
          controllerRef.current?.clearSelection();
        }
        return;
      }

      const target = e.target as HTMLElement | null;
      const inInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable);
      if (inInput || commandModalOpen) return;

      if (e.key === '/') {
        e.preventDefault();
        setCommandModalOpen(true);
      } else if (e.key === '1') {
        setMode('obsidian');
      } else if (e.key === '2') {
        setMode('gallery');
      } else if (e.key === '3') {
        setMode('blueprint');
      } else if (e.key === '4') {
        setMode('risograph');
      } else if (e.key === 'r' || e.key === 'R') {
        handleResetCamera();
      } else if (e.key === 'h' || e.key === 'H') {
        setZenMode((v) => !v);
      } else if (e.key === ' ') {
        e.preventDefault();
        setIsPlaying((p) => !p);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [commandModalOpen, handleResetCamera]);

  const handleSelectDemo = useCallback((demo: RepoSnapshot) => {
    setErrorMessage(null);
    setLoadingMessage(null);
    setIsPlaying(false);
    setSelectedInfo(null);
    setHoveredInfo(null);
    setSnapshot(demo);
    setCommitIndex(Math.max(0, demo.commits.length - 1));
  }, []);

  const handleLoadGitHubRepo = useCallback(async (rawInput: string): Promise<boolean> => {
    setErrorMessage(null);
    setExportNotice(null);
    setIsPlaying(false);

    if (!rawInput.trim()) {
      setErrorMessage('Enter a public GitHub repository such as owner/repo or a full GitHub URL.');
      return false;
    }

    setLoadingMessage('Connecting to GitHub…');
    try {
      const fetched = await fetchGitHubRepository(rawInput, (prog) => {
        setLoadingMessage(prog.message);
      });
      setSelectedInfo(null);
      setHoveredInfo(null);
      setSnapshot(fetched);
      setCommitIndex(Math.max(0, fetched.commits.length - 1));
      return true;
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Unable to load repository from GitHub.';
      setErrorMessage(message);
      return false;
    } finally {
      setLoadingMessage(null);
    }
  }, []);

  const handleSavePat = useCallback((token: string) => {
    setStoredGitHubPat(token);
    setPatToken(token);
  }, []);

  const handleScrubCommit = useCallback((index: number) => {
    setIsPlaying(false);
    setCommitIndex(index);
  }, []);

  const handleTogglePlay = useCallback(() => {
    setIsPlaying((prev) => {
      if (!prev && commitIndex >= city.snapshot.commits.length - 1) {
        setCommitIndex(0);
      }
      return !prev;
    });
  }, [commitIndex, city.snapshot.commits.length]);

  const handleExportPoster = useCallback(async () => {
    const ctrl = controllerRef.current;
    if (!ctrl || exporting) return;

    setExporting(true);
    setErrorMessage(null);
    setExportNotice('Rendering 3840 × 2160 architectural sheet…');

    await new Promise((r) => window.setTimeout(r, 40));

    try {
      const snapCanvas = ctrl.capturePosterSnapshot(3648, 1620);
      const result = await exportPosterPng(
        snapCanvas,
        city,
        timelineFrame,
        mode,
        ctrl.getCameraAzimuth()
      );
      setExportNotice(`Saved ${result.filename} (${result.width}×${result.height})`);
      window.setTimeout(() => setExportNotice(null), 4500);
    } catch (err) {
      setExportNotice(null);
      setErrorMessage(
        err instanceof Error ? err.message : 'Failed to render 4K architectural poster.'
      );
    } finally {
      setExporting(false);
    }
  }, [city, timelineFrame, mode, exporting]);

  const activeDemoId = snapshot.source === 'demo' ? snapshot.id : null;
  const activeSpecInfo = selectedInfo ?? hoveredInfo;
  const t = UI_THEMES[mode];

  return (
    <main
      className={`relative w-screen h-screen overflow-hidden select-none ${t.canvasBg}`}
      data-mode={mode}
      data-repo={`${snapshot.owner}/${snapshot.repo}`}
      data-commit={timelineFrame.commit.shortSha}
      data-zen={zenMode ? 'true' : 'false'}
    >
      {/* Full-Bleed 100vw × 100vh Interactive 3D Diorama Canvas */}
      <div
        ref={canvasMountRef}
        className="absolute inset-0 w-full h-full"
        aria-label={`3D architectural diorama of ${snapshot.owner}/${snapshot.repo}`}
      />

      {/* Transient Top-Center Status Toast (Only while loading or exporting) */}
      {(exportNotice || (loadingMessage && !commandModalOpen)) && (
        <div
          role="status"
          className={`fixed top-4 left-1/2 -translate-x-1/2 z-40 px-3.5 py-2 rounded-[10px] ${t.glassClass} ${t.ink} font-mono text-[11px] whitespace-nowrap hud-popover-enter origin-top`}
        >
          {exportNotice ?? loadingMessage}
        </div>
      )}

      {/* 4 Spatial Floating HUD Modules (hidden cleanly in Zen Mode) */}
      {!zenMode && (
        <>
          <RepoCommandPill
            mode={mode}
            owner={snapshot.owner}
            repo={snapshot.repo}
            loading={Boolean(loadingMessage)}
            onOpenModal={() => setCommandModalOpen(true)}
          />

          <TopRightCluster
            mode={mode}
            city={city}
            timelineFrame={timelineFrame}
            exporting={exporting}
            onExportPoster={handleExportPoster}
          />

          <RightMicroRail
            mode={mode}
            cameraPreset={cameraPreset}
            showArcs={showArcs}
            onChangeMode={setMode}
            onChangeCamera={handleChangeCamera}
            onResetCamera={handleResetCamera}
            onToggleArcs={() => setShowArcs((v) => !v)}
            onEnterZen={() => setZenMode(true)}
          />

          <TimelineCapsule
            mode={mode}
            city={city}
            timelineFrame={timelineFrame}
            commitIndex={commitIndex}
            isPlaying={isPlaying}
            onScrubCommit={handleScrubCommit}
            onTogglePlay={handleTogglePlay}
          />
        </>
      )}

      {/* Minimal Low-Opacity Corner Restore Hint in Zen Mode */}
      {zenMode && (
        <button
          type="button"
          data-testid="zen-restore-btn"
          onClick={() => setZenMode(false)}
          aria-label="Restore HUD (H)"
          className={`fixed bottom-4 right-4 z-30 h-8 px-2.5 rounded-[8px] ${t.glassClass} ${t.ink} opacity-45 hover:opacity-100 hud-btn flex items-center gap-1.5 font-mono text-[11px] cursor-pointer`}
        >
          <Eye className="w-3.5 h-3.5" aria-hidden="true" />
          <span>HUD</span>
          <kbd className={`text-[10px] px-1 py-0.5 rounded-[4px] ${t.keycapClass}`}>H</kbd>
        </button>
      )}

      {/* Floating Frosted-Glass Building Spec Card on Hover / Click */}
      <SpecCard
        mode={mode}
        info={activeSpecInfo}
        locked={Boolean(selectedInfo)}
        onClose={() => controllerRef.current?.clearSelection()}
      />

      {/* Centered Command & Repo Modal (⌘K / Ctrl+K / /) */}
      <CommandModal
        open={commandModalOpen}
        mode={mode}
        activeDemoId={activeDemoId}
        currentRepoSlug={`${snapshot.owner}/${snapshot.repo}`}
        loadingMessage={loadingMessage}
        errorMessage={errorMessage}
        patToken={patToken}
        filterOptions={filterOptions}
        onClose={() => setCommandModalOpen(false)}
        onSelectDemo={handleSelectDemo}
        onLoadGitHubRepo={handleLoadGitHubRepo}
        onSavePat={handleSavePat}
        onChangeFilters={setFilterOptions}
        onDismissError={() => setErrorMessage(null)}
      />
    </main>
  );
}
