import type { ArchetypeId, FilterOptions, RawRepoFile } from '../types/gitterra';

export const DEFAULT_FILTER_OPTIONS: FilterOptions = {
  ignoreLockAndBinaries: true,
  ignoreBuildDirs: true,
  ignoreTestsAndDocs: false,
};

export interface ParsedRepoRef {
  owner: string;
  repo: string;
  branch?: string;
}

const IGNORED_DIR_SEGMENTS = new Set([
  'node_modules',
  'dist',
  '.git',
  '.next',
  '.nuxt',
  '.turbo',
  '.cache',
  '.venv',
  'venv',
  '__pycache__',
  'target',
  'vendor',
  'coverage',
  '.pytest_cache',
  '.mypy_cache',
  '.idea',
  '.vscode',
  'bower_components',
  'jspm_packages',
  'tmp',
]);

const IGNORED_ROOT_ONLY_DIRS = new Set(['build', 'out']);

const IGNORED_FILENAMES = new Set([
  'package-lock.json',
  'yarn.lock',
  'pnpm-lock.yaml',
  'cargo.lock',
  'poetry.lock',
  'composer.lock',
  'gemfile.lock',
  'pipfile.lock',
  'bun.lockb',
  'bun.lock',
  'flake.lock',
  '.ds_store',
  'thumbs.db',
  'desktop.ini',
]);

const IGNORED_EXTENSIONS = new Set([
  'png',
  'jpg',
  'jpeg',
  'gif',
  'webp',
  'bmp',
  'ico',
  'avif',
  'tiff',
  'svgz',
  'mp4',
  'mov',
  'webm',
  'mp3',
  'wav',
  'ogg',
  'woff',
  'woff2',
  'ttf',
  'otf',
  'eot',
  'pdf',
  'zip',
  'tar',
  'gz',
  'tgz',
  'bz2',
  'xz',
  '7z',
  'rar',
  'wasm',
  'exe',
  'dll',
  'so',
  'dylib',
  'a',
  'o',
  'obj',
  'class',
  'jar',
  'pyc',
  'pyo',
  'map',
  'snap',
  'bin',
  'dat',
  'sqlite',
  'db',
]);

export interface LanguageMeta {
  archetype: ArchetypeId;
  language: string;
  archetypeLabel: string;
  shortLabel: string;
}

export const ARCHETYPE_DISPLAY: Record<
  ArchetypeId,
  { label: string; archetypeLabel: string; description: string }
> = {
  ts_js: {
    label: 'TypeScript / JS',
    archetypeLabel: 'Stepped Monolith',
    description: 'Stepped glass-and-concrete monoliths with recessed floor plates',
  },
  rust_cpp: {
    label: 'Rust / C / C++',
    archetypeLabel: 'Brutalist Buttress Tower',
    description: 'Heavy chamfered brutalist towers with oxidized copper accents',
  },
  css_scss: {
    label: 'CSS / Styling',
    archetypeLabel: 'Lit Utility Spire',
    description: 'Slender lit utility spires and glowing antenna conduits',
  },
  py_go_java: {
    label: 'Python / Go / JVM',
    archetypeLabel: 'Modular Civic Block',
    description: 'Terraced modular civic blocks with rooftop mechanical vents',
  },
  config_md: {
    label: 'Docs / Config',
    archetypeLabel: 'Architectural Plinth',
    description: 'Low-rise architectural plinths and recessed courtyard slabs',
  },
};

const EXT_TO_LANGUAGE: Record<string, { archetype: ArchetypeId; language: string }> = {
  // TypeScript / JavaScript
  ts: { archetype: 'ts_js', language: 'TypeScript' },
  tsx: { archetype: 'ts_js', language: 'TSX' },
  mts: { archetype: 'ts_js', language: 'TypeScript' },
  cts: { archetype: 'ts_js', language: 'TypeScript' },
  js: { archetype: 'ts_js', language: 'JavaScript' },
  jsx: { archetype: 'ts_js', language: 'JSX' },
  mjs: { archetype: 'ts_js', language: 'JavaScript' },
  cjs: { archetype: 'ts_js', language: 'JavaScript' },
  vue: { archetype: 'ts_js', language: 'Vue' },
  svelte: { archetype: 'ts_js', language: 'Svelte' },
  astro: { archetype: 'ts_js', language: 'Astro' },

  // Rust / C / C++ / Systems
  rs: { archetype: 'rust_cpp', language: 'Rust' },
  c: { archetype: 'rust_cpp', language: 'C' },
  h: { archetype: 'rust_cpp', language: 'C Header' },
  cc: { archetype: 'rust_cpp', language: 'C++' },
  cpp: { archetype: 'rust_cpp', language: 'C++' },
  cxx: { archetype: 'rust_cpp', language: 'C++' },
  hpp: { archetype: 'rust_cpp', language: 'C++ Header' },
  hh: { archetype: 'rust_cpp', language: 'C++ Header' },
  zig: { archetype: 'rust_cpp', language: 'Zig' },
  wgsl: { archetype: 'rust_cpp', language: 'WGSL' },
  glsl: { archetype: 'rust_cpp', language: 'GLSL' },
  s: { archetype: 'rust_cpp', language: 'Assembly' },
  asm: { archetype: 'rust_cpp', language: 'Assembly' },

  // CSS / SCSS
  css: { archetype: 'css_scss', language: 'CSS' },
  scss: { archetype: 'css_scss', language: 'SCSS' },
  sass: { archetype: 'css_scss', language: 'Sass' },
  less: { archetype: 'css_scss', language: 'Less' },
  styl: { archetype: 'css_scss', language: 'Stylus' },
  pcss: { archetype: 'css_scss', language: 'PostCSS' },

  // Python / Go / Java / Backend
  py: { archetype: 'py_go_java', language: 'Python' },
  pyi: { archetype: 'py_go_java', language: 'Python' },
  go: { archetype: 'py_go_java', language: 'Go' },
  java: { archetype: 'py_go_java', language: 'Java' },
  kt: { archetype: 'py_go_java', language: 'Kotlin' },
  kts: { archetype: 'py_go_java', language: 'Kotlin' },
  scala: { archetype: 'py_go_java', language: 'Scala' },
  rb: { archetype: 'py_go_java', language: 'Ruby' },
  php: { archetype: 'py_go_java', language: 'PHP' },
  cs: { archetype: 'py_go_java', language: 'C#' },
  swift: { archetype: 'py_go_java', language: 'Swift' },
  ex: { archetype: 'py_go_java', language: 'Elixir' },
  exs: { archetype: 'py_go_java', language: 'Elixir' },
  sh: { archetype: 'py_go_java', language: 'Shell' },
  bash: { archetype: 'py_go_java', language: 'Shell' },
  sql: { archetype: 'py_go_java', language: 'SQL' },
  proto: { archetype: 'py_go_java', language: 'Protobuf' },
  graphql: { archetype: 'py_go_java', language: 'GraphQL' },
  gql: { archetype: 'py_go_java', language: 'GraphQL' },
  lua: { archetype: 'py_go_java', language: 'Lua' },

  // Markdown / JSON / Config / Docs
  md: { archetype: 'config_md', language: 'Markdown' },
  mdx: { archetype: 'config_md', language: 'MDX' },
  json: { archetype: 'config_md', language: 'JSON' },
  jsonc: { archetype: 'config_md', language: 'JSONC' },
  yaml: { archetype: 'config_md', language: 'YAML' },
  yml: { archetype: 'config_md', language: 'YAML' },
  toml: { archetype: 'config_md', language: 'TOML' },
  ini: { archetype: 'config_md', language: 'INI' },
  xml: { archetype: 'config_md', language: 'XML' },
  html: { archetype: 'config_md', language: 'HTML' },
  htm: { archetype: 'config_md', language: 'HTML' },
  svg: { archetype: 'config_md', language: 'SVG' },
  txt: { archetype: 'config_md', language: 'Text' },
  cfg: { archetype: 'config_md', language: 'Config' },
  conf: { archetype: 'config_md', language: 'Config' },
  env: { archetype: 'config_md', language: 'Env' },
  dockerfile: { archetype: 'config_md', language: 'Dockerfile' },
};

/**
 * Parse a GitHub repository reference from either `owner/repo` or a GitHub URL.
 */
export function parseGitHubRepoInput(raw: string): ParsedRepoRef | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // Strip protocol and github.com prefix if present
  let cleaned = trimmed
    .replace(/^https?:\/\//i, '')
    .replace(/^www\./i, '');

  if (/^github\.com\//i.test(cleaned)) {
    cleaned = cleaned.replace(/^github\.com\//i, '');
  } else if (cleaned.includes('://') || cleaned.includes(' ')) {
    return null;
  }

  // Remove query/hash and trailing slash
  cleaned = cleaned.split(/[?#]/)[0].replace(/\/+$/, '');
  const parts = cleaned.split('/').filter(Boolean);
  if (parts.length < 2) return null;

  const owner = parts[0];
  let repo = parts[1].replace(/\.git$/i, '');

  // GitHub owner/repo character rules
  const validOwner = /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,38})$/;
  const validRepo = /^[a-zA-Z0-9._-]{1,100}$/;

  if (!validOwner.test(owner) || !validRepo.test(repo) || repo === '.' || repo === '..') {
    return null;
  }

  let branch: string | undefined;
  if (parts.length >= 4 && (parts[2] === 'tree' || parts[2] === 'blob')) {
    branch = parts[3];
  }

  return { owner, repo, branch };
}

const TEST_AND_DOC_DIRS = new Set(['test', 'tests', '__tests__', 'docs', 'doc', 'benchsuite']);

/**
 * Determine whether a file path should be filtered out as build/dependency/binary noise.
 */
export function isNoiseFile(
  path: string,
  options: FilterOptions = DEFAULT_FILTER_OPTIONS
): boolean {
  const normalized = path.replace(/^\/+/, '');
  if (!normalized) return true;

  const segments = normalized.split('/');
  const fileName = segments[segments.length - 1].toLowerCase();

  if (options.ignoreBuildDirs) {
    // Check directory segments (root-only build/out never hides real packages/*/build source dirs)
    for (let i = 0; i < segments.length - 1; i++) {
      const seg = segments[i].toLowerCase();
      if (IGNORED_DIR_SEGMENTS.has(seg)) return true;
      if (i === 0 && IGNORED_ROOT_ONLY_DIRS.has(seg)) return true;
    }
  } else {
    // Always exclude node_modules and .git even if build dir filter is relaxed
    for (let i = 0; i < segments.length - 1; i++) {
      const seg = segments[i].toLowerCase();
      if (seg === 'node_modules' || seg === '.git') return true;
    }
  }

  if (options.ignoreTestsAndDocs) {
    for (let i = 0; i < segments.length - 1; i++) {
      if (TEST_AND_DOC_DIRS.has(segments[i].toLowerCase())) return true;
    }
    if (
      fileName.endsWith('.md') ||
      fileName.endsWith('.mdx') ||
      fileName.includes('.test.') ||
      fileName.includes('.spec.')
    ) {
      return true;
    }
  }

  if (options.ignoreLockAndBinaries) {
    if (IGNORED_FILENAMES.has(fileName)) return true;
    if (fileName.endsWith('.min.js') || fileName.endsWith('.min.css')) return true;
    if (fileName.endsWith('.d.ts.map') || fileName.endsWith('.js.map')) return true;
    if (fileName.endsWith('.lock')) return true;

    const dotIdx = fileName.lastIndexOf('.');
    if (dotIdx > 0) {
      const ext = fileName.slice(dotIdx + 1);
      if (IGNORED_EXTENSIONS.has(ext)) return true;
    }
  }

  return false;
}

/**
 * Filter noise files and cap to a clean architectural budget while preserving diversity across districts.
 */
export function filterRepoFiles(
  files: RawRepoFile[],
  maxFiles = 320,
  options: FilterOptions = DEFAULT_FILTER_OPTIONS
): RawRepoFile[] {
  const filtered = files.filter(
    (f) => f.path && !isNoiseFile(f.path, options) && Number.isFinite(f.size) && f.size >= 0
  );

  if (filtered.length <= maxFiles) {
    return filtered;
  }

  // Group by top-level district so capping preserves proportional city districts
  const byDistrict = new Map<string, RawRepoFile[]>();
  for (const file of filtered) {
    const segs = file.path.split('/');
    const district = segs.length > 1 ? segs[0] : 'root';
    const list = byDistrict.get(district) ?? [];
    list.push(file);
    byDistrict.set(district, list);
  }

  // Sort each district descending by size, then allocate quota proportionally
  const total = filtered.length;
  const selected: RawRepoFile[] = [];

  for (const [, list] of byDistrict) {
    list.sort((a, b) => b.size - a.size || a.path.localeCompare(b.path));
    const quota = Math.max(2, Math.round((list.length / total) * maxFiles));
    selected.push(...list.slice(0, quota));
  }

  if (selected.length > maxFiles) {
    selected.sort((a, b) => b.size - a.size || a.path.localeCompare(b.path));
    return selected.slice(0, maxFiles);
  }

  return selected;
}

/**
 * Classify a file path into one of the 5 architectural archetypes.
 */
export function classifyFile(path: string): LanguageMeta {
  const fileName = path.split('/').pop() ?? path;
  const lower = fileName.toLowerCase();

  if (lower === 'dockerfile' || lower.startsWith('dockerfile.')) {
    return {
      archetype: 'config_md',
      language: 'Dockerfile',
      archetypeLabel: ARCHETYPE_DISPLAY.config_md.archetypeLabel,
      shortLabel: ARCHETYPE_DISPLAY.config_md.label,
    };
  }
  if (lower === 'makefile' || lower === 'justfile') {
    return {
      archetype: 'config_md',
      language: 'Makefile',
      archetypeLabel: ARCHETYPE_DISPLAY.config_md.archetypeLabel,
      shortLabel: ARCHETYPE_DISPLAY.config_md.label,
    };
  }

  const dotIdx = lower.lastIndexOf('.');
  const ext = dotIdx > 0 ? lower.slice(dotIdx + 1) : '';
  const match = EXT_TO_LANGUAGE[ext];

  if (match) {
    return {
      archetype: match.archetype,
      language: match.language,
      archetypeLabel: ARCHETYPE_DISPLAY[match.archetype].archetypeLabel,
      shortLabel: ARCHETYPE_DISPLAY[match.archetype].label,
    };
  }

  return {
    archetype: 'config_md',
    language: ext ? ext.toUpperCase() : 'Config',
    archetypeLabel: ARCHETYPE_DISPLAY.config_md.archetypeLabel,
    shortLabel: ARCHETYPE_DISPLAY.config_md.label,
  };
}

/**
 * Deterministic log-scale height calculation with archetype-appropriate architectural bounds.
 */
export function computeBuildingHeight(sizeBytes: number, archetype: ArchetypeId): number {
  const safeBytes = Math.max(sizeBytes, 80);
  // log10(80) ~= 1.90, log10(100_000) = 5.0 -> normalized roughly in [0, 3.3]
  const logFactor = Math.max(0, Math.log10(safeBytes) - 1.85);

  switch (archetype) {
    case 'ts_js':
      return clamp(1.8 + logFactor * 3.45, 1.8, 13.8);
    case 'rust_cpp':
      return clamp(2.1 + logFactor * 3.65, 2.1, 14.6);
    case 'css_scss':
      return clamp(2.6 + logFactor * 3.25, 2.6, 12.8);
    case 'py_go_java':
      return clamp(1.6 + logFactor * 2.85, 1.6, 11.2);
    case 'config_md':
      return clamp(0.65 + logFactor * 0.72, 0.65, 2.75);
  }
}

export function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

/**
 * Deterministic 32-bit FNV-1a hash normalized to [0, 1).
 */
export function hashString01(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0) / 4294967296;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
