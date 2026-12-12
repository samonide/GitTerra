import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ChevronDown,
  ChevronRight,
  KeyRound,
  Loader2,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import type { AestheticMode, FilterOptions, RepoSnapshot } from '../types/gitterra';
import { DEMO_REPOS } from '../data/demoRepos';
import { UI_THEMES } from '../utils/uiTheme';

interface CommandModalProps {
  open: boolean;
  mode: AestheticMode;
  activeDemoId: string | null;
  currentRepoSlug: string;
  loadingMessage: string | null;
  errorMessage: string | null;
  patToken: string;
  filterOptions: FilterOptions;
  onClose: () => void;
  onSelectDemo: (demo: RepoSnapshot) => void;
  onLoadGitHubRepo: (rawInput: string) => Promise<boolean>;
  onSavePat: (token: string) => void;
  onChangeFilters: (next: FilterOptions) => void;
  onDismissError: () => void;
}

const DEMO_META: Record<string, { badge: string; hint: string }> = {
  'demo-ts-framework': { badge: 'TypeScript', hint: 'Stepped glass monoliths & spires' },
  'demo-rust-cli': { badge: 'Rust', hint: 'Chamfered copper brutalist towers' },
  'demo-polyglot-platform': { badge: 'Polyglot', hint: 'TS, Rust, Python, Go & SQL' },
};

export function CommandModal({
  open,
  mode,
  activeDemoId,
  currentRepoSlug,
  loadingMessage,
  errorMessage,
  patToken,
  filterOptions,
  onClose,
  onSelectDemo,
  onLoadGitHubRepo,
  onSavePat,
  onChangeFilters,
  onDismissError,
}: CommandModalProps) {
  const [repoInput, setRepoInput] = useState('');
  const [patOpen, setPatOpen] = useState(false);
  const [patDraft, setPatDraft] = useState(patToken);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const t = UI_THEMES[mode];

  useEffect(() => {
    setPatDraft(patToken);
  }, [patToken]);

  useEffect(() => {
    if (open) {
      setRepoInput('');
      window.requestAnimationFrame(() => {
        inputRef.current?.focus();
      });
    }
  }, [open]);

  if (!open) return null;

  const isLoading = Boolean(loadingMessage);
  const hasPat = patToken.trim().length > 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await onLoadGitHubRepo(repoInput);
    if (ok) {
      onClose();
    }
  };

  const handlePickDemo = (demo: RepoSnapshot) => {
    onSelectDemo(demo);
    onClose();
  };

  const handleSavePatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSavePat(patDraft.trim());
  };

  const toggleFilter = (key: keyof FilterOptions) => {
    onChangeFilters({
      ...filterOptions,
      [key]: !filterOptions[key],
    });
  };

  return (
    <div
      data-testid="command-modal-backdrop"
      className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] px-4 bg-black/45 backdrop-blur-[4px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Load GitHub repository or configure filters"
        data-testid="command-modal"
        className={`w-full max-w-[536px] rounded-[14px] ${t.glassClass} ${t.ink} hud-popover-enter origin-top overflow-hidden`}
      >
        {/* Repo URL / owner/repo Command Input */}
        <form onSubmit={handleSubmit} className={`flex items-center gap-2.5 px-4 h-13 border-b ${t.divider}`}>
          {isLoading ? (
            <Loader2 className="w-4 h-4 animate-spin shrink-0 text-[#E85D3F]" aria-hidden="true" />
          ) : (
            <Search className={`w-4 h-4 shrink-0 ${t.inkMuted}`} aria-hidden="true" />
          )}
          <input
            ref={inputRef}
            type="text"
            value={repoInput}
            onChange={(e) => {
              setRepoInput(e.target.value);
              if (errorMessage) onDismissError();
            }}
            placeholder="owner/repo or https://github.com/owner/repo"
            aria-label="GitHub repository URL or owner slash repo"
            spellCheck={false}
            autoComplete="off"
            disabled={isLoading}
            className={`flex-1 min-w-0 bg-transparent text-[13px] font-mono outline-none placeholder:opacity-55 ${t.ink}`}
          />
          <button
            type="submit"
            disabled={isLoading || !repoInput.trim()}
            className={`h-7 px-2.5 rounded-[7px] font-mono text-[11px] font-medium hud-btn cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
              t.isDark
                ? 'bg-white/[0.11] hover:bg-white/[0.16] text-[#F5F7FA]'
                : 'bg-[#0F1115]/[0.09] hover:bg-[#0F1115]/[0.14] text-[#0F1115]'
            }`}
          >
            Load
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close command dialog"
            className={`p-1 rounded-[6px] ${t.inkMuted} ${t.hoverBg} hud-btn cursor-pointer`}
          >
            <X className="w-4 h-4" />
          </button>
        </form>

        {/* Status / Rate-Limit Readout */}
        <div
          className={`flex items-center justify-between gap-2 px-4 py-2 text-[11px] font-mono border-b ${t.divider} ${t.inkMuted}`}
        >
          <span className="truncate">
            {loadingMessage
              ? loadingMessage
              : `Active: ${currentRepoSlug} · Single-call Git Tree API`}
          </span>
          <span className="inline-flex items-center gap-1.5 shrink-0 tabular-nums">
            <span
              className="inline-block w-1.5 h-1.5 rounded-full"
              style={{ backgroundColor: hasPat ? '#34D399' : '#E85D3F' }}
              aria-hidden="true"
            />
            {hasPat ? '5,000 req/hr · PAT' : '60 req/hr · Public'}
          </span>
        </div>

        {/* Inline Error */}
        {errorMessage && (
          <div
            role="alert"
            className="flex items-start gap-2 px-4 py-2.5 text-[12px] bg-[#E85D3F]/14 border-b border-[#E85D3F]/30"
          >
            <AlertCircle className="w-4 h-4 text-[#E85D3F] shrink-0 mt-0.5" aria-hidden="true" />
            <span className="flex-1 leading-snug">{errorMessage}</span>
            <button
              type="button"
              onClick={onDismissError}
              aria-label="Dismiss error"
              className="opacity-70 hover:opacity-100 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <div className="p-4 space-y-4">
          {/* Quick-Switch Demo Presets */}
          <div>
            <div className={`text-[10px] font-mono tracking-[0.12em] uppercase mb-2 ${t.inkMuted}`}>
              Pre-Baked Architectural Snapshots
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {DEMO_REPOS.map((demo) => {
                const isActive = activeDemoId === demo.id;
                const meta = DEMO_META[demo.id] ?? { badge: 'Repo', hint: demo.description };
                return (
                  <button
                    key={demo.id}
                    type="button"
                    data-testid={`preset-${demo.repo}`}
                    onClick={() => handlePickDemo(demo)}
                    className={`text-left p-2.5 rounded-[10px] border hud-btn cursor-pointer ${
                      isActive
                        ? 'border-[#E85D3F]/60 bg-[#E85D3F]/[0.10]'
                        : `${t.borderHairline} ${t.inputBg} ${t.hoverBg}`
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="font-mono text-[11px] font-medium truncate">
                        {demo.repo}
                      </span>
                      <span
                        className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                          isActive ? 'bg-[#E85D3F]' : 'bg-transparent'
                        }`}
                        aria-hidden="true"
                      />
                    </div>
                    <div className={`text-[10px] font-mono mt-0.5 truncate ${t.inkMuted}`}>
                      {demo.owner} · {meta.badge}
                    </div>
                    <div className={`text-[11px] mt-1.5 leading-tight line-clamp-2 ${t.inkMuted}`}>
                      {meta.hint}
                    </div>
                    <div className={`font-mono text-[10px] tabular-nums mt-2 ${t.inkFaint}`}>
                      {demo.files.length} files · {demo.commits.length} commits
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Noise Filter Toggles */}
          <div className={`pt-3 border-t ${t.divider}`}>
            <div className={`flex items-center gap-1.5 text-[10px] font-mono tracking-[0.12em] uppercase mb-2.5 ${t.inkMuted}`}>
              <SlidersHorizontal className="w-3 h-3" aria-hidden="true" />
              <span>Structure Filters</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {(
                [
                  { key: 'ignoreLockAndBinaries', label: 'Ignore lockfiles' },
                  { key: 'ignoreBuildDirs', label: 'Ignore dist / build' },
                  { key: 'ignoreTestsAndDocs', label: 'Hide tests & docs' },
                ] as const
              ).map((item) => {
                const enabled = filterOptions[item.key];
                return (
                  <button
                    key={item.key}
                    type="button"
                    role="switch"
                    aria-checked={enabled}
                    onClick={() => toggleFilter(item.key)}
                    className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-[8px] border text-[11px] font-medium hud-btn cursor-pointer ${
                      enabled
                        ? `${t.borderHairline} ${t.activeBg}`
                        : `${t.borderHairline} opacity-75 ${t.hoverBg}`
                    }`}
                  >
                    <span className="truncate">{item.label}</span>
                    <span
                      className={`w-2 h-2 rounded-full shrink-0 ${
                        enabled
                          ? 'bg-[#E85D3F]'
                          : t.isDark
                          ? 'bg-white/20'
                          : 'bg-[#0F1115]/20'
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Collapsible GitHub PAT (localStorage) */}
          <div className={`pt-3 border-t ${t.divider}`}>
            <button
              type="button"
              onClick={() => setPatOpen((v) => !v)}
              aria-expanded={patOpen}
              className={`w-full flex items-center justify-between text-[12px] py-0.5 ${t.inkMuted} hover:opacity-100 cursor-pointer`}
            >
              <span className="inline-flex items-center gap-1.5 font-medium">
                {patOpen ? (
                  <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
                <span>GitHub Personal Access Token (Optional)</span>
              </span>
              <span className="font-mono text-[10px]">
                {hasPat ? 'Configured' : '5,000 req/hr'}
              </span>
            </button>

            {patOpen && (
              <form onSubmit={handleSavePatSubmit} className="mt-2.5 space-y-2">
                <p className={`text-[11px] leading-relaxed ${t.inkMuted}`}>
                  Stored exclusively in browser <span className="font-mono">localStorage</span> to
                  raise GitHub API limits from 60 to 5,000 req/hr.
                </p>
                <div className="flex items-center gap-2">
                  <input
                    type="password"
                    value={patDraft}
                    onChange={(e) => setPatDraft(e.target.value)}
                    placeholder="ghp_... or github_pat_..."
                    aria-label="GitHub Personal Access Token"
                    className={`flex-1 min-w-0 h-8 px-2.5 rounded-[7px] border ${t.borderHairline} ${t.inputBg} font-mono text-[11px] outline-none`}
                  />
                  <button
                    type="submit"
                    className={`h-8 px-3 rounded-[7px] font-mono text-[11px] font-medium hud-btn cursor-pointer ${
                      t.isDark
                        ? 'bg-white/[0.12] hover:bg-white/[0.18] text-[#F5F7FA]'
                        : 'bg-[#0F1115]/[0.10] hover:bg-[#0F1115]/[0.16] text-[#0F1115]'
                    }`}
                  >
                    Save
                  </button>
                  {hasPat && (
                    <button
                      type="button"
                      onClick={() => {
                        setPatDraft('');
                        onSavePat('');
                      }}
                      className={`h-8 px-2.5 rounded-[7px] border ${t.borderHairline} font-mono text-[11px] ${t.hoverBg} hud-btn cursor-pointer`}
                    >
                      Clear
                    </button>
                  )}
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
