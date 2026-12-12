export type ArchetypeId =
  | 'ts_js'
  | 'rust_cpp'
  | 'css_scss'
  | 'py_go_java'
  | 'config_md';

export type AestheticMode = 'obsidian' | 'gallery' | 'blueprint' | 'risograph';

export type CameraPreset = 'iso_nw' | 'iso_ne' | 'top_plan' | 'low_brutalist';

export interface FilterOptions {
  ignoreLockAndBinaries: boolean;
  ignoreBuildDirs: boolean;
  ignoreTestsAndDocs: boolean;
}

export type FileChangeStatus = 'added' | 'modified' | 'deleted';

export type BuildingTimelineState =
  | 'present'
  | 'added'
  | 'modified'
  | 'deleted'
  | 'future';

export interface RawRepoFile {
  path: string;
  size: number;
}

export interface CommitFileDelta {
  path: string;
  status: FileChangeStatus;
  sizeDelta?: number;
}

export interface RepoCommit {
  sha: string;
  shortSha: string;
  message: string;
  author: string;
  date: string; // ISO date string
  files: CommitFileDelta[];
}

export interface RepoSnapshot {
  id: string;
  owner: string;
  repo: string;
  branch: string;
  description: string;
  source: 'demo' | 'github';
  fetchedAt: string;
  totalRawFiles: number;
  files: RawRepoFile[];
  commits: RepoCommit[]; // Ordered chronologically: oldest (0) -> latest (length - 1)
}

export interface Rect2D {
  x: number;
  z: number;
  w: number;
  d: number;
}

export interface DistrictLayout {
  id: string;
  name: string;
  rect: Rect2D;
  plinthHeight: number;
  fileCount: number;
  totalBytes: number;
  blocks: BlockLayout[];
}

export interface BlockLayout {
  id: string;
  districtId: string;
  name: string;
  rect: Rect2D;
  fileCount: number;
}

export interface BuildingLayout {
  id: string; // file path
  path: string;
  fileName: string;
  districtId: string;
  districtName: string;
  blockName: string;
  extension: string;
  language: string;
  archetype: ArchetypeId;
  archetypeLabel: string;
  sizeBytes: number;
  x: number; // world center X
  z: number; // world center Z
  w: number; // footprint width
  d: number; // footprint depth
  height: number; // log-scaled architectural height
  baseY: number; // top of district plinth
  seed: number; // deterministic hash [0, 1)
  githubUrl: string;
}

export interface TransitArc {
  id: string;
  fromPath: string;
  toPath: string;
  weight: number; // co-edit count across commits
  commits: string[]; // short shas
  from: { x: number; y: number; z: number };
  to: { x: number; y: number; z: number };
  apexHeight: number;
}

export interface LanguageStat {
  archetype: ArchetypeId;
  label: string;
  archetypeLabel: string;
  fileCount: number;
  totalBytes: number;
  share: number; // 0..1
}

export interface CityModel {
  snapshot: RepoSnapshot;
  boardSize: number;
  districts: DistrictLayout[];
  buildings: BuildingLayout[];
  buildingByPath: Record<string, BuildingLayout>;
  transitArcs: TransitArc[];
  languageStats: LanguageStat[];
  totalBytes: number;
}

export interface TimelineBuildingState {
  path: string;
  state: BuildingTimelineState;
  heightMultiplier: number; // 0 for future/deleted, 1 for present, scaled for modified
  visible: boolean;
}

export interface TimelineFrame {
  commitIndex: number;
  commit: RepoCommit;
  states: Record<string, TimelineBuildingState>;
  addedCount: number;
  modifiedCount: number;
  deletedCount: number;
  activeBuildingCount: number;
}

export interface HoveredBuildingInfo {
  building: BuildingLayout;
  screenX: number;
  screenY: number;
  timelineState: BuildingTimelineState;
  coEditCount: number;
}
