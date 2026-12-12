import type {
  CommitFileDelta,
  FileChangeStatus,
  RawRepoFile,
  RepoCommit,
  RepoSnapshot,
} from '../types/gitterra';
import { parseGitHubRepoInput } from '../engine/filterAndScale';

const PAT_STORAGE_KEY = 'gitterra_github_pat_v1';
const SESSION_CACHE_PREFIX = 'gitterra_repo_cache_v1:';

export function getStoredGitHubPat(): string {
  try {
    return window.localStorage.getItem(PAT_STORAGE_KEY) ?? '';
  } catch {
    return '';
  }
}

export function setStoredGitHubPat(token: string): void {
  try {
    const trimmed = token.trim();
    if (!trimmed) {
      window.localStorage.removeItem(PAT_STORAGE_KEY);
    } else {
      window.localStorage.setItem(PAT_STORAGE_KEY, trimmed);
    }
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

interface GitHubTreeEntry {
  path: string;
  mode: string;
  type: 'blob' | 'tree' | 'commit';
  size?: number;
}

interface GitHubCommitSummary {
  sha: string;
  commit: {
    message: string;
    author: {
      name: string;
      date: string;
    };
  };
}

interface GitHubCommitDetail {
  sha: string;
  files?: {
    filename: string;
    status: string;
    additions?: number;
    deletions?: number;
    changes?: number;
  }[];
}

function buildHeaders(pat: string): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
  };
  if (pat.trim()) {
    headers.Authorization = `Bearer ${pat.trim()}`;
  }
  return headers;
}

function mapGitHubFileStatus(status: string): FileChangeStatus {
  if (status === 'added') return 'added';
  if (status === 'removed') return 'deleted';
  return 'modified';
}

export interface FetchRepoProgress {
  stage: 'metadata' | 'tree' | 'commits';
  message: string;
}

/**
 * Single-call GitHub tree ingestion (`GET /repos/{owner}/{repo}/git/trees/{branch}?recursive=1`)
 * with sessionStorage caching, optional PAT auth, and recent commit diff hydration.
 */
export async function fetchGitHubRepository(
  rawInput: string,
  onProgress?: (progress: FetchRepoProgress) => void
): Promise<RepoSnapshot> {
  const parsed = parseGitHubRepoInput(rawInput);
  if (!parsed) {
    throw new Error('Enter a valid GitHub repository like owner/repo or https://github.com/owner/repo.');
  }

  const { owner, repo } = parsed;
  const cacheKey = `${SESSION_CACHE_PREFIX}${owner.toLowerCase()}/${repo.toLowerCase()}${parsed.branch ? `@${parsed.branch}` : ''}`;

  // 1. Check sessionStorage cache first
  try {
    const cachedRaw = window.sessionStorage.getItem(cacheKey);
    if (cachedRaw) {
      const cached = JSON.parse(cachedRaw) as RepoSnapshot;
      if (cached && Array.isArray(cached.files) && cached.files.length > 0) {
        return cached;
      }
    }
  } catch {
    // Ignore malformed cache
  }

  const pat = getStoredGitHubPat();
  const headers = buildHeaders(pat);

  // 2. Resolve repo metadata & default branch
  onProgress?.({ stage: 'metadata', message: `Inspecting ${owner}/${repo}...` });
  const repoResp = await fetch(`https://api.github.com/repos/${owner}/${repo}`, { headers });

  if (repoResp.status === 404) {
    throw new Error(`Repository "${owner}/${repo}" was not found or is private.`);
  }
  if (repoResp.status === 403) {
    const remaining = repoResp.headers.get('x-ratelimit-remaining');
    if (remaining === '0') {
      throw new Error(
        'GitHub API rate limit reached (60 req/hr unauthenticated). Add an optional Personal Access Token for 5,000 req/hr.'
      );
    }
    throw new Error('GitHub API denied access to this repository.');
  }
  if (!repoResp.ok) {
    throw new Error(`GitHub returned HTTP ${repoResp.status} while reading repository metadata.`);
  }

  const repoMeta = (await repoResp.json()) as {
    default_branch?: string;
    description?: string | null;
    owner?: { login?: string };
    name?: string;
  };

  const canonicalOwner = repoMeta.owner?.login ?? owner;
  const canonicalRepo = repoMeta.name ?? repo;
  const branch = parsed.branch || repoMeta.default_branch || 'main';
  const description = repoMeta.description ?? `Public GitHub repository ${canonicalOwner}/${canonicalRepo}`;

  // 3. Pull the entire file tree in ONE recursive API call
  onProgress?.({ stage: 'tree', message: `Loading recursive tree (${branch})...` });
  const treeResp = await fetch(
    `https://api.github.com/repos/${canonicalOwner}/${canonicalRepo}/git/trees/${encodeURIComponent(branch)}?recursive=1`,
    { headers }
  );

  if (!treeResp.ok) {
    throw new Error(`Failed to fetch git tree for branch "${branch}" (HTTP ${treeResp.status}).`);
  }

  const treeJson = (await treeResp.json()) as {
    tree?: GitHubTreeEntry[];
    truncated?: boolean;
  };

  const blobs = (treeJson.tree ?? []).filter((entry) => entry.type === 'blob');
  const files: RawRepoFile[] = blobs.map((entry) => ({
    path: entry.path,
    size: typeof entry.size === 'number' ? entry.size : 512,
  }));

  if (files.length === 0) {
    throw new Error(`No source files were found on branch "${branch}".`);
  }

  // 4. Fetch recent commits (`per_page=25`) and hydrate file deltas for co-edit transit lines & scrubber
  onProgress?.({ stage: 'commits', message: 'Fetching recent commits & co-edit transit arcs...' });
  const commits: RepoCommit[] = [];

  try {
    const commitsResp = await fetch(
      `https://api.github.com/repos/${canonicalOwner}/${canonicalRepo}/commits?sha=${encodeURIComponent(branch)}&per_page=25`,
      { headers }
    );

    if (commitsResp.ok) {
      const commitList = (await commitsResp.json()) as GitHubCommitSummary[];
      // Fetch detailed file diffs for a bounded set of commits (more generous when PAT is set)
      const detailLimit = pat.trim() ? Math.min(commitList.length, 14) : Math.min(commitList.length, 7);
      const detailTargets = commitList.slice(0, detailLimit);

      const details = await Promise.all(
        detailTargets.map(async (c) => {
          try {
            const resp = await fetch(
              `https://api.github.com/repos/${canonicalOwner}/${canonicalRepo}/commits/${c.sha}`,
              { headers }
            );
            if (!resp.ok) return null;
            return (await resp.json()) as GitHubCommitDetail;
          } catch {
            return null;
          }
        })
      );

      const detailBySha = new Map<string, CommitFileDelta[]>();
      for (const det of details) {
        if (!det || !det.files) continue;
        detailBySha.set(
          det.sha,
          det.files.map((f) => ({
            path: f.filename,
            status: mapGitHubFileStatus(f.status),
            sizeDelta: ((f.additions ?? 0) - (f.deletions ?? 0)) * 32,
          }))
        );
      }

      // Reverse so commits are chronological: oldest -> latest (HEAD)
      const chronological = [...commitList].reverse();
      for (const c of chronological) {
        const firstLine = (c.commit?.message ?? 'Commit').split('\n')[0].trim();
        commits.push({
          sha: c.sha,
          shortSha: c.sha.slice(0, 7),
          message: firstLine,
          author: c.commit?.author?.name ?? canonicalOwner,
          date: c.commit?.author?.date ?? new Date().toISOString(),
          files: detailBySha.get(c.sha) ?? [],
        });
      }
    }
  } catch {
    // Non-fatal: city still renders cleanly without commit diffs
  }

  const snapshot: RepoSnapshot = {
    id: `gh-${canonicalOwner}-${canonicalRepo}-${branch}`,
    owner: canonicalOwner,
    repo: canonicalRepo,
    branch,
    description,
    source: 'github',
    fetchedAt: new Date().toISOString(),
    totalRawFiles: files.length,
    files,
    commits,
  };

  try {
    window.sessionStorage.setItem(cacheKey, JSON.stringify(snapshot));
  } catch {
    // Ignore sessionStorage quota overflow on very large trees
  }

  return snapshot;
}
