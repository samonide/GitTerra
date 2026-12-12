import type {
  ArchetypeId,
  BlockLayout,
  BuildingLayout,
  CityModel,
  DistrictLayout,
  FilterOptions,
  LanguageStat,
  RawRepoFile,
  Rect2D,
  RepoSnapshot,
  TransitArc,
} from '../types/gitterra';
import {
  ARCHETYPE_DISPLAY,
  classifyFile,
  computeBuildingHeight,
  DEFAULT_FILTER_OPTIONS,
  filterRepoFiles,
  hashString01,
} from './filterAndScale';

export interface TreemapItem<T> {
  value: number;
  data: T;
}

export interface TreemapPlacement<T> {
  rect: Rect2D;
  data: T;
}

/**
 * Deterministic Bruls-Huizing-van Wijk squarified treemap subdivision.
 * Splits a 2D rectangle (`x, z, w, d`) proportionally by item `value` while
 * minimizing worst-case aspect ratios so city districts, blocks, and buildings
 * look architectural rather than thin slivers.
 */
export function squarify<T>(
  items: TreemapItem<T>[],
  bounds: Rect2D
): TreemapPlacement<T>[] {
  if (items.length === 0 || bounds.w <= 0 || bounds.d <= 0) return [];

  const totalValue = items.reduce((acc, item) => acc + Math.max(item.value, 1e-6), 0);
  if (totalValue <= 0) return [];

  const totalArea = bounds.w * bounds.d;
  const normalized = items
    .map((item) => ({
      area: (Math.max(item.value, 1e-6) / totalValue) * totalArea,
      data: item.data,
    }))
    .sort((a, b) => b.area - a.area);

  const placements: TreemapPlacement<T>[] = [];
  let rx = bounds.x;
  let rz = bounds.z;
  let rw = bounds.w;
  let rd = bounds.d;

  let index = 0;

  while (index < normalized.length) {
    const shortSide = Math.min(rw, rd);
    if (shortSide <= 1e-6) break;

    const row: typeof normalized = [];
    let rowSum = 0;

    while (index < normalized.length) {
      const candidate = normalized[index];
      if (row.length === 0) {
        row.push(candidate);
        rowSum += candidate.area;
        index++;
        continue;
      }

      const currentWorst = worstAspectRatio(row, rowSum, shortSide);
      const nextRow = [...row, candidate];
      const nextWorst = worstAspectRatio(nextRow, rowSum + candidate.area, shortSide);

      if (nextWorst <= currentWorst) {
        row.push(candidate);
        rowSum += candidate.area;
        index++;
      } else {
        break;
      }
    }

    // Lay out row along the shorter edge of the remaining rectangle
    if (rw >= rd) {
      const stripW = rowSum / rd;
      let cursorZ = rz;
      for (const item of row) {
        const itemD = item.area / Math.max(stripW, 1e-6);
        placements.push({
          rect: { x: rx, z: cursorZ, w: stripW, d: itemD },
          data: item.data,
        });
        cursorZ += itemD;
      }
      rx += stripW;
      rw = Math.max(0, rw - stripW);
    } else {
      const stripD = rowSum / rw;
      let cursorX = rx;
      for (const item of row) {
        const itemW = item.area / Math.max(stripD, 1e-6);
        placements.push({
          rect: { x: cursorX, z: rz, w: itemW, d: stripD },
          data: item.data,
        });
        cursorX += itemW;
      }
      rz += stripD;
      rd = Math.max(0, rd - stripD);
    }
  }

  return placements;
}

function worstAspectRatio<T>(
  row: { area: number; data: T }[],
  rowSum: number,
  sideLength: number
): number {
  if (row.length === 0 || rowSum <= 0 || sideLength <= 0) return Infinity;
  let maxArea = 0;
  let minArea = Infinity;
  for (const item of row) {
    if (item.area > maxArea) maxArea = item.area;
    if (item.area < minArea) minArea = item.area;
  }
  const s2 = sideLength * sideLength;
  const sum2 = rowSum * rowSum;
  return Math.max((s2 * maxArea) / sum2, sum2 / (s2 * Math.max(minArea, 1e-9)));
}

function insetRect(rect: Rect2D, margin: number): Rect2D {
  const maxMarginX = Math.max(0, rect.w * 0.35);
  const maxMarginZ = Math.max(0, rect.d * 0.35);
  const mx = Math.min(margin, maxMarginX);
  const mz = Math.min(margin, maxMarginZ);
  return {
    x: rect.x + mx,
    z: rect.z + mz,
    w: Math.max(0.1, rect.w - mx * 2),
    d: Math.max(0.1, rect.d - mz * 2),
  };
}

/**
 * Compute footprint weight from file size so big files get wider architectural plots
 * while small files still remain readable solid buildings rather than paper-thin slivers.
 */
function footprintWeight(sizeBytes: number): number {
  return 1.2 + Math.pow(Math.max(sizeBytes, 120), 0.34);
}

/**
 * Build the complete deterministic 3D city diorama layout from a repository snapshot.
 */
export function buildCityModel(
  snapshot: RepoSnapshot,
  boardSize = 62,
  filterOptions: FilterOptions = DEFAULT_FILTER_OPTIONS
): CityModel {
  const usableFiles = filterRepoFiles(snapshot.files, 260, filterOptions);

  // 1. Group files into top-level Districts -> subfolder Blocks
  const districtMap = new Map<
    string,
    {
      name: string;
      files: RawRepoFile[];
      blocks: Map<string, RawRepoFile[]>;
      totalWeight: number;
      totalBytes: number;
    }
  >();

  for (const file of usableFiles) {
    const parts = file.path.split('/');
    const districtName = parts.length > 1 ? parts[0] : 'root';
    const blockName = parts.length > 2 ? parts[1] : parts.length === 2 ? 'core' : 'plaza';

    let district = districtMap.get(districtName);
    if (!district) {
      district = {
        name: districtName,
        files: [],
        blocks: new Map(),
        totalWeight: 0,
        totalBytes: 0,
      };
      districtMap.set(districtName, district);
    }

    district.files.push(file);
    district.totalBytes += file.size;
    district.totalWeight += footprintWeight(file.size);

    const blockList = district.blocks.get(blockName) ?? [];
    blockList.push(file);
    district.blocks.set(blockName, blockList);
  }

  // Deterministic ordering before squarify
  const districtItems = Array.from(districtMap.values())
    .sort((a, b) => b.totalWeight - a.totalWeight || a.name.localeCompare(b.name))
    .map((d) => ({
      value: d.totalWeight + d.files.length * 1.4,
      data: d,
    }));

  const half = boardSize / 2;
  const cityBounds: Rect2D = { x: -half, z: -half, w: boardSize, d: boardSize };

  // 2. Squarify top-level districts separated by wide concrete avenues
  const districtPlacements = squarify(districtItems, cityBounds);
  const avenueHalfGap = 1.25; // 2.5 units between adjacent districts

  const districts: DistrictLayout[] = [];
  const buildings: BuildingLayout[] = [];
  const buildingByPath: Record<string, BuildingLayout> = {};

  const archetypeCounters: Record<ArchetypeId, { count: number; bytes: number }> = {
    ts_js: { count: 0, bytes: 0 },
    rust_cpp: { count: 0, bytes: 0 },
    css_scss: { count: 0, bytes: 0 },
    py_go_java: { count: 0, bytes: 0 },
    config_md: { count: 0, bytes: 0 },
  };

  let totalBytes = 0;

  for (let di = 0; di < districtPlacements.length; di++) {
    const dp = districtPlacements[di];
    const dData = dp.data;
    const districtRect = insetRect(dp.rect, avenueHalfGap);
    const plinthHeight = 0.72 + (di % 3) * 0.14; // Subtle architectural elevation terracing

    // Inner buildable district zone (leaves concrete curb/sidewalk edge)
    const innerDistrictRect = insetRect(districtRect, 0.75);

    const blockItems = Array.from(dData.blocks.entries())
      .map(([blockName, blockFiles]) => ({
        value:
          blockFiles.reduce((acc, f) => acc + footprintWeight(f.size), 0) +
          blockFiles.length * 0.6,
        data: { blockName, blockFiles },
      }))
      .sort((a, b) => b.value - a.value || a.data.blockName.localeCompare(b.data.blockName));

    const blockPlacements = squarify(blockItems, innerDistrictRect);
    const blocks: BlockLayout[] = [];

    for (const bp of blockPlacements) {
      const blockRect = insetRect(bp.rect, 0.38); // Secondary street between blocks
      const blockId = `${dData.name}/${bp.data.blockName}`;

      blocks.push({
        id: blockId,
        districtId: dData.name,
        name: bp.data.blockName,
        rect: blockRect,
        fileCount: bp.data.blockFiles.length,
      });

      const fileItems = [...bp.data.blockFiles]
        .sort((a, b) => b.size - a.size || a.path.localeCompare(b.path))
        .map((file) => ({
          value: footprintWeight(file.size),
          data: file,
        }));

      const filePlacements = squarify(fileItems, blockRect);

      for (const fp of filePlacements) {
        const file = fp.data;
        const meta = classifyFile(file.path);
        const lot = insetRect(fp.rect, 0.22);

        // Clamp extreme aspect ratios inside building plot so monoliths look well-proportioned
        let bw = lot.w;
        let bd = lot.d;
        const maxRatio = 2.15;
        if (bw / bd > maxRatio) {
          bw = bd * maxRatio;
        } else if (bd / bw > maxRatio) {
          bd = bw * maxRatio;
        }

        // Slender spires for CSS/SCSS
        if (meta.archetype === 'css_scss') {
          bw = Math.min(bw, Math.max(0.75, bd * 0.72));
          bd = Math.min(bd, Math.max(0.75, bw * 1.12));
        }

        // Clamp absolute building footprint so giant sparse files don't sprawl unnaturally
        bw = Math.min(Math.max(bw, 0.58), 5.4);
        bd = Math.min(Math.max(bd, 0.58), 5.4);

        const cx = lot.x + lot.w / 2;
        const cz = lot.z + lot.d / 2;
        const height = computeBuildingHeight(file.size, meta.archetype);
        const fileName = file.path.split('/').pop() ?? file.path;
        const dotIdx = fileName.lastIndexOf('.');
        const extension = dotIdx > 0 ? fileName.slice(dotIdx + 1).toLowerCase() : '';

        const building: BuildingLayout = {
          id: file.path,
          path: file.path,
          fileName,
          districtId: dData.name,
          districtName: dData.name,
          blockName: bp.data.blockName,
          extension,
          language: meta.language,
          archetype: meta.archetype,
          archetypeLabel: meta.archetypeLabel,
          sizeBytes: file.size,
          x: cx,
          z: cz,
          w: bw,
          d: bd,
          height,
          baseY: plinthHeight,
          seed: hashString01(file.path),
          githubUrl: `https://github.com/${snapshot.owner}/${snapshot.repo}/blob/${snapshot.branch}/${file.path}`,
        };

        buildings.push(building);
        buildingByPath[file.path] = building;

        archetypeCounters[meta.archetype].count += 1;
        archetypeCounters[meta.archetype].bytes += file.size;
        totalBytes += file.size;
      }
    }

    districts.push({
      id: dData.name,
      name: dData.name,
      rect: districtRect,
      plinthHeight,
      fileCount: dData.files.length,
      totalBytes: dData.totalBytes,
      blocks,
    });
  }

  // 3. Derive co-edit transit arcs from recent commits
  const transitArcs = buildCoEditTransitArcs(snapshot, buildingByPath, 18);

  // 4. Language / archetype breakdown for legend & 4K poster
  const totalCount = Math.max(buildings.length, 1);
  const languageStats: LanguageStat[] = (Object.keys(archetypeCounters) as ArchetypeId[])
    .map((archetype) => ({
      archetype,
      label: ARCHETYPE_DISPLAY[archetype].label,
      archetypeLabel: ARCHETYPE_DISPLAY[archetype].archetypeLabel,
      fileCount: archetypeCounters[archetype].count,
      totalBytes: archetypeCounters[archetype].bytes,
      share: archetypeCounters[archetype].count / totalCount,
    }))
    .filter((stat) => stat.fileCount > 0)
    .sort((a, b) => b.fileCount - a.fileCount);

  return {
    snapshot,
    boardSize,
    districts,
    buildings,
    buildingByPath,
    transitArcs,
    languageStats,
    totalBytes,
  };
}

/**
 * Connect frequently co-edited files across commits with elevated catenary transit arcs.
 */
export function buildCoEditTransitArcs(
  snapshot: RepoSnapshot,
  buildingByPath: Record<string, BuildingLayout>,
  maxArcs = 18
): TransitArc[] {
  const pairCounts = new Map<
    string,
    { a: string; b: string; weight: number; commits: string[] }
  >();

  for (const commit of snapshot.commits) {
    const presentPaths = Array.from(
      new Set(
        commit.files
          .map((f) => f.path)
          .filter((p) => Boolean(buildingByPath[p]))
      )
    ).sort();

    // Limit pairwise explosion on huge single commits
    const capped = presentPaths.slice(0, 14);
    for (let i = 0; i < capped.length; i++) {
      for (let j = i + 1; j < capped.length; j++) {
        const a = capped[i];
        const b = capped[j];
        const key = `${a}::${b}`;
        const existing = pairCounts.get(key);
        if (existing) {
          existing.weight += 1;
          existing.commits.push(commit.shortSha);
        } else {
          pairCounts.set(key, { a, b, weight: 1, commits: [commit.shortSha] });
        }
      }
    }
  }

  const sortedPairs = Array.from(pairCounts.values())
    .sort((p1, p2) => {
      if (p2.weight !== p1.weight) return p2.weight - p1.weight;
      // Prefer longer cross-district transit spans when tied
      const b1a = buildingByPath[p1.a];
      const b1b = buildingByPath[p1.b];
      const b2a = buildingByPath[p2.a];
      const b2b = buildingByPath[p2.b];
      const dist1 = Math.hypot(b1a.x - b1b.x, b1a.z - b1b.z);
      const dist2 = Math.hypot(b2a.x - b2b.x, b2a.z - b2b.z);
      return dist2 - dist1;
    })
    .slice(0, maxArcs);

  return sortedPairs.map((pair, idx) => {
    const fromB = buildingByPath[pair.a];
    const toB = buildingByPath[pair.b];
    const fromY = fromB.baseY + fromB.height * 0.88;
    const toY = toB.baseY + toB.height * 0.88;
    const span = Math.hypot(fromB.x - toB.x, fromB.z - toB.z);
    const apexHeight =
      Math.max(fromY, toY) + Math.min(11.5, Math.max(2.6, span * 0.24)) + (idx % 3) * 0.45;

    return {
      id: `${pair.a}<->${pair.b}`,
      fromPath: pair.a,
      toPath: pair.b,
      weight: pair.weight,
      commits: pair.commits,
      from: { x: fromB.x, y: fromY, z: fromB.z },
      to: { x: toB.x, y: toY, z: toB.z },
      apexHeight,
    };
  });
}
