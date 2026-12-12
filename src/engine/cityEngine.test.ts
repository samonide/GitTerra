import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyFile,
  computeBuildingHeight,
  filterRepoFiles,
  isNoiseFile,
  parseGitHubRepoInput,
} from './filterAndScale';
import { buildCityModel, squarify } from './treemap';
import { computeTimelineFrame } from './timeline';
import { DEMO_REPOS } from '../data/demoRepos';
import type { RepoSnapshot } from '../types/gitterra';

test('parseGitHubRepoInput parses owner/repo and full GitHub URLs', () => {
  assert.deepEqual(parseGitHubRepoInput('vercel/next.js'), {
    owner: 'vercel',
    repo: 'next.js',
    branch: undefined,
  });
  assert.deepEqual(parseGitHubRepoInput('https://github.com/BurntSushi/ripgrep/'), {
    owner: 'BurntSushi',
    repo: 'ripgrep',
    branch: undefined,
  });
  assert.deepEqual(parseGitHubRepoInput('github.com/facebook/react.git'), {
    owner: 'facebook',
    repo: 'react',
    branch: undefined,
  });
  assert.deepEqual(parseGitHubRepoInput('https://github.com/rust-lang/cargo/tree/master'), {
    owner: 'rust-lang',
    repo: 'cargo',
    branch: 'master',
  });
  assert.equal(parseGitHubRepoInput(''), null);
  assert.equal(parseGitHubRepoInput('not-a-repo'), null);
  assert.equal(parseGitHubRepoInput('https://example.com/a/b'), null);
});

test('isNoiseFile filters node_modules, dist, lockfiles, and binaries', () => {
  assert.equal(isNoiseFile('node_modules/react/index.js'), true);
  assert.equal(isNoiseFile('packages/web/dist/bundle.js'), true);
  assert.equal(isNoiseFile('package-lock.json'), true);
  assert.equal(isNoiseFile('Cargo.lock'), true);
  assert.equal(isNoiseFile('assets/logo.png'), true);
  assert.equal(isNoiseFile('src/app.min.js'), true);

  assert.equal(isNoiseFile('src/engine/treemap.ts'), false);
  assert.equal(isNoiseFile('crates/core/src/searcher.rs'), false);
  assert.equal(isNoiseFile('styles/tokens.scss'), false);
  assert.equal(isNoiseFile('README.md'), false);
});

test('classifyFile maps extensions to the 5 architectural archetypes', () => {
  assert.equal(classifyFile('src/App.tsx').archetype, 'ts_js');
  assert.equal(classifyFile('crates/grep/src/main.rs').archetype, 'rust_cpp');
  assert.equal(classifyFile('engine/kernel.cpp').archetype, 'rust_cpp');
  assert.equal(classifyFile('styles/grid.scss').archetype, 'css_scss');
  assert.equal(classifyFile('services/worker.go').archetype, 'py_go_java');
  assert.equal(classifyFile('ml/train.py').archetype, 'py_go_java');
  assert.equal(classifyFile('package.json').archetype, 'config_md');
  assert.equal(classifyFile('README.md').archetype, 'config_md');
});

test('computeBuildingHeight uses monotonic log-scaling with archetype clamping', () => {
  const smallTs = computeBuildingHeight(200, 'ts_js');
  const medTs = computeBuildingHeight(8000, 'ts_js');
  const hugeTs = computeBuildingHeight(9_000_000, 'ts_js');

  assert.ok(smallTs < medTs);
  assert.ok(medTs <= hugeTs);
  assert.ok(hugeTs <= 13.8);

  const hugeDoc = computeBuildingHeight(500_000, 'config_md');
  assert.ok(hugeDoc <= 2.75, 'config/markdown plinths stay low-rise');
});

test('squarify fills bounds deterministically with non-overlapping rects', () => {
  const bounds = { x: -30, z: -30, w: 60, d: 60 };
  const items = [
    { value: 50, data: 'a' },
    { value: 30, data: 'b' },
    { value: 15, data: 'c' },
    { value: 5, data: 'd' },
  ];
  const placed = squarify(items, bounds);
  assert.equal(placed.length, 4);

  const areaSum = placed.reduce((acc, p) => acc + p.rect.w * p.rect.d, 0);
  assert.ok(Math.abs(areaSum - 3600) < 1e-4);

  // Verify deterministic repeatability
  const placedAgain = squarify(items, bounds);
  assert.deepEqual(placed, placedAgain);
});

test('buildCityModel creates districts, buildings, transit arcs, and timeline states', () => {
  const snapshot: RepoSnapshot = {
    id: 'test-repo',
    owner: 'acme',
    repo: 'city',
    branch: 'main',
    description: 'Test repo',
    source: 'demo',
    fetchedAt: '2026-01-01T00:00:00Z',
    totalRawFiles: 6,
    files: [
      { path: 'src/core/router.ts', size: 14000 },
      { path: 'src/core/compiler.rs', size: 22000 },
      { path: 'src/ui/theme.css', size: 4200 },
      { path: 'services/api/server.go', size: 11000 },
      { path: 'README.md', size: 3200 },
      { path: 'node_modules/ignored/index.js', size: 99999 },
    ],
    commits: [
      {
        sha: '1111111111',
        shortSha: '1111111',
        message: 'Initial core modules',
        author: 'Ada',
        date: '2026-01-01T10:00:00Z',
        files: [
          { path: 'src/core/router.ts', status: 'modified' },
          { path: 'src/core/compiler.rs', status: 'modified' },
        ],
      },
      {
        sha: '2222222222',
        shortSha: '2222222',
        message: 'Add CSS theme and update router',
        author: 'Ada',
        date: '2026-01-02T10:00:00Z',
        files: [
          { path: 'src/ui/theme.css', status: 'added' },
          { path: 'src/core/router.ts', status: 'modified' },
          { path: 'src/core/compiler.rs', status: 'modified' },
        ],
      },
      {
        sha: '3333333333',
        shortSha: '3333333',
        message: 'Retire legacy server',
        author: 'Ada',
        date: '2026-01-03T10:00:00Z',
        files: [{ path: 'services/api/server.go', status: 'deleted' }],
      },
    ],
  };

  assert.equal(filterRepoFiles(snapshot.files).length, 5);

  const city = buildCityModel(snapshot);
  assert.equal(city.buildings.length, 5);
  assert.equal(city.districts.length, 3); // src, services, root
  assert.ok(city.transitArcs.length >= 1);
  assert.equal(city.transitArcs[0].weight, 2); // router.ts <-> compiler.rs co-edited twice

  // Timeline check at commit 0: theme.css should be 'future' (not yet added)
  const frame0 = computeTimelineFrame(city, 0);
  assert.equal(frame0.states['src/ui/theme.css'].state, 'future');
  assert.equal(frame0.states['src/ui/theme.css'].visible, false);

  // Timeline check at commit 1: theme.css is 'added', router.ts is 'modified'
  const frame1 = computeTimelineFrame(city, 1);
  assert.equal(frame1.states['src/ui/theme.css'].state, 'added');
  assert.equal(frame1.states['src/core/router.ts'].state, 'modified');
  assert.equal(frame1.addedCount, 1);
  assert.equal(frame1.modifiedCount, 2);

  // Timeline check at commit 2: server.go is 'deleted'
  const frame2 = computeTimelineFrame(city, 2);
  assert.equal(frame2.states['services/api/server.go'].state, 'deleted');
  assert.equal(frame2.deletedCount, 1);
});

test('all commits across all 3 demo repos have valid building targets and non-zero diffs', () => {
  assert.equal(isNoiseFile('build/output.js'), true);
  assert.equal(isNoiseFile('packages/next/build/index.ts'), false);

  for (const demo of DEMO_REPOS) {
    const city = buildCityModel(demo);
    assert.ok(demo.commits.length >= 7, `${demo.id} has rich commit history`);

    demo.commits.forEach((commit, idx) => {
      for (const delta of commit.files) {
        assert.ok(
          city.buildingByPath[delta.path],
          `Demo ${demo.id} commit ${idx + 1} (${commit.shortSha}) references missing building: ${delta.path}`
        );
      }

      const frame = computeTimelineFrame(city, idx);
      const totalChanges = frame.addedCount + frame.modifiedCount + frame.deletedCount;
      assert.ok(
        totalChanges > 0,
        `Demo ${demo.id} commit ${idx + 1}/${demo.commits.length} (${commit.shortSha}) must have non-zero diff counts`
      );
    });
  }

  // Explicitly verify vercel/next.js commit 8/11 (18d278a)
  const nextCity = buildCityModel(DEMO_REPOS[0]);
  const commit8 = computeTimelineFrame(nextCity, 7);
  assert.equal(commit8.commit.shortSha, '18d278a');
  assert.equal(commit8.deletedCount, 1);
  assert.equal(commit8.modifiedCount, 2);
});

