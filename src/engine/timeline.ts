import type {
  BuildingTimelineState,
  CityModel,
  TimelineBuildingState,
  TimelineFrame,
} from '../types/gitterra';

/**
 * Compute per-building visibility, scale multiplier, and lifecycle status at a given commit index.
 *
 * Commits are ordered chronologically: index 0 (oldest in window) -> commits.length - 1 (HEAD).
 * Buildings that are introduced in a later commit (`added` at k > commitIndex) are marked `future`
 * (heightMultiplier = 0) so scrubbing forward animates them rising out of the concrete plinth.
 * Buildings modified at commitIndex get a crisp height scale delta & `modified` pulse state.
 * Buildings deleted at commitIndex show a dismantling `deleted` state; after that commit they
 * stay dismantled (heightMultiplier = 0).
 */
export function computeTimelineFrame(
  city: CityModel,
  commitIndex: number
): TimelineFrame {
  const commits = city.snapshot.commits;
  if (commits.length === 0) {
    const states: Record<string, TimelineBuildingState> = {};
    for (const b of city.buildings) {
      states[b.path] = {
        path: b.path,
        state: 'present',
        heightMultiplier: 1,
        visible: true,
      };
    }
    return {
      commitIndex: 0,
      commit: {
        sha: '0000000000000000000000000000000000000000',
        shortSha: 'HEAD',
        message: 'Initial repository snapshot',
        author: city.snapshot.owner,
        date: city.snapshot.fetchedAt,
        files: [],
      },
      states,
      addedCount: 0,
      modifiedCount: 0,
      deletedCount: 0,
      activeBuildingCount: city.buildings.length,
    };
  }

  const clampedIndex = Math.max(0, Math.min(commitIndex, commits.length - 1));
  const activeCommit = commits[clampedIndex];

  // Track first-added index, deleted index, and cumulative size multipliers across history
  const firstAddedAt = new Map<string, number>();
  const deletedAt = new Map<string, number>();

  for (let i = 0; i < commits.length; i++) {
    for (const delta of commits[i].files) {
      if (delta.status === 'added' && !firstAddedAt.has(delta.path)) {
        firstAddedAt.set(delta.path, i);
      }
      if (delta.status === 'deleted') {
        deletedAt.set(delta.path, i);
      }
    }
  }

  // Build map of direct deltas in the active commit
  const activeDeltaByPath = new Map<string, { status: string; sizeDelta?: number }>();
  for (const delta of activeCommit.files) {
    activeDeltaByPath.set(delta.path, delta);
  }

  // Compute cumulative growth progress per building up to clampedIndex
  const growthOffset = new Map<string, number>();
  for (let i = clampedIndex + 1; i < commits.length; i++) {
    for (const delta of commits[i].files) {
      if (delta.status === 'modified') {
        const prev = growthOffset.get(delta.path) ?? 0;
        // Earlier commits were slightly shorter before later edits expanded the file
        growthOffset.set(delta.path, prev + 0.08);
      }
    }
  }

  const states: Record<string, TimelineBuildingState> = {};
  let addedCount = 0;
  let modifiedCount = 0;
  let deletedCount = 0;
  let activeBuildingCount = 0;

  for (const building of city.buildings) {
    const path = building.path;
    const addedIdx = firstAddedAt.get(path);
    const delIdx = deletedAt.get(path);
    const activeDelta = activeDeltaByPath.get(path);

    let state: BuildingTimelineState = 'present';
    let heightMultiplier = Math.max(0.62, 1 - (growthOffset.get(path) ?? 0));
    let visible = true;

    if (addedIdx !== undefined && clampedIndex < addedIdx) {
      state = 'future';
      heightMultiplier = 0;
      visible = false;
    } else if (delIdx !== undefined && clampedIndex > delIdx) {
      state = 'deleted';
      heightMultiplier = 0;
      visible = false;
    } else if (activeDelta) {
      if (activeDelta.status === 'added') {
        state = 'added';
        addedCount += 1;
        heightMultiplier = Math.max(0.78, heightMultiplier);
        visible = true;
      } else if (activeDelta.status === 'modified') {
        state = 'modified';
        modifiedCount += 1;
        // Give modified files a clear architectural scale boost/pulse
        const deltaBoost = activeDelta.sizeDelta
          ? Math.max(-0.18, Math.min(0.24, activeDelta.sizeDelta / Math.max(building.sizeBytes, 1000)))
          : 0.14;
        heightMultiplier = Math.max(0.65, Math.min(1.25, heightMultiplier + deltaBoost));
        visible = true;
      } else if (activeDelta.status === 'deleted') {
        state = 'deleted';
        deletedCount += 1;
        heightMultiplier = 0.04; // Dismantling down into foundation slab
        visible = true;
      }
    }

    if (visible && state !== 'deleted') {
      activeBuildingCount += 1;
    }

    states[path] = {
      path,
      state,
      heightMultiplier,
      visible,
    };
  }

  return {
    commitIndex: clampedIndex,
    commit: activeCommit,
    states,
    addedCount,
    modifiedCount,
    deletedCount,
    activeBuildingCount,
  };
}
