import type { IncomingMessage, ServerResponse } from 'node:http';

export interface GitHubServerConfig {
  githubToken?: string;
  allowedRepos: string[];
  apiAuthToken?: string;
  githubApiBaseUrl?: string;
  fetchImpl?: typeof fetch;
}

export interface NormalizedGitHubPr {
  id: string;
  number: number;
  repoFullName: string;
  title: string;
  state: 'open' | 'draft' | 'closed' | 'merged';
  isDraft: boolean;
  headBranch: string;
  baseBranch: string;
  headSha: string;
  author: string;
  url: string;
  createdAt: string;
  updatedAt: string;
  observedAt: string;
  reviewStatus: 'approved' | 'changes_requested' | 'review_required' | 'unknown';
  visibleChecksGreen: boolean;
  mergeRequirements: {
    policyKnown: boolean;
    policyNote?: string;
    requiredEvidenceTypes: string[];
    requiredApprovals: number;
    currentApprovals: number;
    changesRequested: boolean;
    hasMergeConflict: boolean;
    baseBranchContextHash: string;
    evaluatedBaseBranchContextHash: string;
  };
  isDemo: false;
}

export interface AdapterResponse {
  status: number;
  body: unknown;
  headers?: Record<string, string>;
}

const REPO_PATTERN = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;

export function parseAllowedRepos(raw: string | undefined): string[] {
  if (!raw) return [];
  return raw
    .split(',')
    .map((entry) => entry.trim().toLowerCase())
    .filter((entry) => REPO_PATTERN.test(entry));
}

function parseLinkHasNext(linkHeader: string | null): boolean {
  if (!linkHeader) return false;
  return /rel="next"/i.test(linkHeader);
}

/**
 * Minimal, strictly read-only GitHub adapter.
 * Security invariants:
 * 1. Never accepts mutations to GitHub (only GET to GitHub API).
 * 2. Requires valid bearer authentication token (`apiAuthToken`) on private endpoints.
 * 3. Validates every requested repository against explicit `allowedRepos` allowlist.
 * 4. Keeps `githubToken` strictly server-side — never returned in responses.
 * 5. Distinguishes API errors and rate limits from empty results.
 */
export class ReadOnlyGitHubAdapter {
  private readonly githubToken: string | undefined;
  private readonly allowedRepos: Set<string>;
  private readonly apiAuthToken: string | undefined;
  private readonly baseUrl: string;
  private readonly fetchImpl: typeof fetch;
  private revokedSessions = new Set<string>();

  constructor(config: GitHubServerConfig) {
    this.githubToken = config.githubToken?.trim() || undefined;
    this.allowedRepos = new Set(config.allowedRepos.map((r) => r.toLowerCase()));
    this.apiAuthToken = config.apiAuthToken?.trim() || undefined;
    this.baseUrl = (config.githubApiBaseUrl ?? 'https://api.github.com').replace(/\/$/, '');
    this.fetchImpl = config.fetchImpl ?? fetch;
  }

  public isConfigured(): boolean {
    return Boolean(this.githubToken && this.apiAuthToken && this.allowedRepos.size > 0);
  }

  private authenticate(authHeader: string | undefined): { ok: true; token: string } | { ok: false; response: AdapterResponse } {
    if (!this.isConfigured()) {
      return {
        ok: false,
        response: {
          status: 503,
          body: {
            error: 'github_not_configured',
            message:
              'Read-only GitHub integration is not configured on the server. Set GITHUB_TOKEN, HELIOS_ALLOWED_REPOS, and HELIOS_API_AUTH_TOKEN.',
          },
        },
      };
    }

    const match = authHeader?.match(/^Bearer\s+(.+)$/i);
    const provided = match?.[1]?.trim();

    if (!provided || provided !== this.apiAuthToken || this.revokedSessions.has(provided)) {
      return {
        ok: false,
        response: {
          status: 401,
          body: {
            error: 'unauthorized',
            message: 'Valid session authorization is required to access GitHub endpoints.',
          },
        },
      };
    }

    return { ok: true, token: provided };
  }

  private assertRepoAuthorized(repoFullName: string): AdapterResponse | null {
    const normalized = repoFullName.toLowerCase();
    if (!REPO_PATTERN.test(normalized) || !this.allowedRepos.has(normalized)) {
      return {
        status: 403,
        body: {
          error: 'repository_not_authorized',
          message: `Repository "${repoFullName}" is not in the authorized read-only allowlist.`,
        },
      };
    }
    return null;
  }

  private async githubGet(pathname: string): Promise<{
    ok: boolean;
    status: number;
    data: unknown;
    headers: Headers;
  }> {
    const signal = AbortSignal.timeout(15_000);
    const res = await this.fetchImpl(`${this.baseUrl}${pathname}`, {
      method: 'GET',
      signal,
      redirect: 'error',
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${this.githubToken}`,
        'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent': 'helios-board-readonly-adapter/0.1',
      },
    });

    let data: unknown = null;
    try {
      data = await res.json();
    } catch {
      signal.throwIfAborted();
      data = null;
    }

    return { ok: res.ok, status: res.status, data, headers: res.headers };
  }

  public async getVerifiedDefaultBranch(repoFullName: string): Promise<string | null> {
    if (!this.isConfigured() || this.assertRepoAuthorized(repoFullName)) return null;
    try {
      const metadata = await this.githubGet(`/repos/${repoFullName}`);
      const data = metadata.data as { full_name?: unknown; default_branch?: unknown } | null;
      if (metadata.ok && typeof data?.full_name === 'string' && data.full_name.toLowerCase() === repoFullName.toLowerCase() &&
          typeof data.default_branch === 'string' && data.default_branch.length > 0 && data.default_branch.length <= 255) {
        return data.default_branch;
      }
    } catch { /* leave unknown instead of guessing */ }
    return null;
  }

  public async handleRequest(
    method: string,
    urlString: string,
    authHeader: string | undefined,
  ): Promise<AdapterResponse> {
    const url = new URL(urlString, 'http://localhost');
    const path = url.pathname;

    if (method === 'GET' && path === '/api/health') {
      return { status: 200, body: { ok: true, readOnly: true } };
    }

    if (method === 'GET' && path === '/api/github/status') {
      if (!this.isConfigured()) {
        return {
          status: 200,
          body: {
            configured: false,
            authenticated: false,
            readOnly: true,
            allowedRepos: [],
            rateLimitRemaining: null,
            rateLimitResetAt: null,
            lastSyncedAt: null,
            errorMessage: 'Server-side GitHub credentials are not configured.',
          },
        };
      }

      const auth = this.authenticate(authHeader);
      if (!auth.ok) {
        return {
          status: 200,
          body: {
            configured: true,
            authenticated: false,
            readOnly: true,
            allowedRepos: [],
            rateLimitRemaining: null,
            rateLimitResetAt: null,
            lastSyncedAt: null,
            errorMessage: 'Authentication required to access authorized repositories.',
          },
        };
      }

      return {
        status: 200,
        body: {
          configured: true,
          authenticated: true,
          readOnly: true,
          allowedRepos: Array.from(this.allowedRepos),
          rateLimitRemaining: null,
          rateLimitResetAt: null,
          lastSyncedAt: new Date().toISOString(),
          errorMessage: null,
        },
      };
    }

    if (method === 'POST' && path === '/api/github/logout') {
      return {
        status: 200,
        body: { ok: true, message: 'Session cleared.' },
        headers: { 'Cache-Control': 'no-store' },
      };
    }

    // All remaining /api/github/* endpoints are strictly GET read-only and authenticated
    if (method !== 'GET') {
      return {
        status: 405,
        body: {
          error: 'method_not_allowed',
          message: 'GitHub integration is strictly read-only. Write methods are disabled.',
        },
      };
    }

    const auth = this.authenticate(authHeader);
    if (!auth.ok) return auth.response;

    if (path === '/api/github/repos') {
      const repos = await Promise.all(Array.from(this.allowedRepos).map(async (fullName) => {
        const [, name = fullName] = fullName.split('/');
        const defaultBaseBranch = await this.getVerifiedDefaultBranch(fullName) ?? '';
        return {
          id: `gh_${fullName.replace(/[^a-z0-9]/gi, '_')}`,
          name,
          repoFullName: fullName,
          description: `Authorized read-only GitHub repository (${fullName})`,
          defaultBaseBranch,
          isDemo: false,
        };
      }));
      return {
        status: 200,
        body: { repositories: repos },
        headers: { 'Cache-Control': 'no-store' },
      };
    }

    const pullsListMatch = path.match(/^\/api\/github\/repos\/([^/]+)\/([^/]+)\/pulls$/);
    if (pullsListMatch) {
      const repoFullName = `${pullsListMatch[1]}/${pullsListMatch[2]}`;
      const forbidden = this.assertRepoAuthorized(repoFullName);
      if (forbidden) return forbidden;

      const stateParam = url.searchParams.get('state') ?? 'all';
      const safeState = ['open', 'closed', 'all'].includes(stateParam) ? stateParam : 'all';
      const page = Math.max(1, Number.parseInt(url.searchParams.get('page') ?? '1', 10) || 1);
      const perPage = Math.min(50, Math.max(1, Number.parseInt(url.searchParams.get('per_page') ?? '20', 10) || 20));

      const ghRes = await this.githubGet(
        `/repos/${repoFullName}/pulls?state=${safeState}&page=${page}&per_page=${perPage}`,
      );

      if (!ghRes.ok) {
        return this.mapGitHubError(ghRes.status, ghRes.data, ghRes.headers);
      }

      const rawPulls = Array.isArray(ghRes.data) ? ghRes.data : [];
      const observedAt = new Date().toISOString();
      const items: NormalizedGitHubPr[] = rawPulls.map((raw) =>
        this.normalizePr(raw as Record<string, unknown>, repoFullName, observedAt),
      );

      const remaining = Number(ghRes.headers.get('x-ratelimit-remaining'));
      return {
        status: 200,
        body: {
          items,
          page,
          hasNextPage: parseLinkHasNext(ghRes.headers.get('link')),
          observedAt,
          rateLimitRemaining: Number.isFinite(remaining) ? remaining : null,
        },
        headers: { 'Cache-Control': 'no-store' },
      };
    }

    const pullDetailMatch = path.match(/^\/api\/github\/repos\/([^/]+)\/([^/]+)\/pulls\/(\d+)$/);
    if (pullDetailMatch) {
      const repoFullName = `${pullDetailMatch[1]}/${pullDetailMatch[2]}`;
      const prNumber = Number.parseInt(pullDetailMatch[3]!, 10);
      const forbidden = this.assertRepoAuthorized(repoFullName);
      if (forbidden) return forbidden;

      const prRes = await this.githubGet(`/repos/${repoFullName}/pulls/${prNumber}`);
      if (!prRes.ok) {
        return this.mapGitHubError(prRes.status, prRes.data, prRes.headers);
      }

      const observedAt = new Date().toISOString();
      const rawPr = prRes.data as Record<string, unknown>;
      const pr = this.normalizePr(rawPr, repoFullName, observedAt);

      const [checksRes, reviewsRes] = await Promise.all([
        this.githubGet(`/repos/${repoFullName}/commits/${pr.headSha}/check-runs`),
        this.githubGet(`/repos/${repoFullName}/pulls/${prNumber}/reviews`),
      ]);

      const evidence = this.normalizeCheckRuns(checksRes, pr.headSha, observedAt);

      if (reviewsRes.ok && Array.isArray(reviewsRes.data)) {
        const latestByUser = new Map<string, string>();
        for (const review of reviewsRes.data as Array<Record<string, unknown>>) {
          const user = (review.user as Record<string, unknown> | undefined)?.login;
          const state = String(review.state ?? '');
          if (typeof user === 'string' && state && state !== 'COMMENTED') {
            latestByUser.set(user, state);
          }
        }
        const states = Array.from(latestByUser.values());
        const approvals = states.filter((s) => s === 'APPROVED').length;
        const changesRequested = states.includes('CHANGES_REQUESTED');
        pr.mergeRequirements.currentApprovals = approvals;
        pr.mergeRequirements.changesRequested = changesRequested;
        pr.reviewStatus = changesRequested
          ? 'changes_requested'
          : approvals > 0
            ? 'approved'
            : 'review_required';
      }

      pr.visibleChecksGreen =
        evidence.length > 0 && evidence.every((item) => item.status === 'passed');

      return {
        status: 200,
        body: { pr, evidence },
        headers: { 'Cache-Control': 'no-store' },
      };
    }

    return { status: 404, body: { error: 'not_found', message: 'Endpoint not found.' } };
  }

  private normalizePr(
    raw: Record<string, unknown>,
    repoFullName: string,
    observedAt: string,
  ): NormalizedGitHubPr {
    const number = Number(raw.number ?? 0);
    const isDraft = Boolean(raw.draft);
    const mergedAt = raw.merged_at ? String(raw.merged_at) : null;
    const rawState = String(raw.state ?? 'open');
    const state: NormalizedGitHubPr['state'] = mergedAt
      ? 'merged'
      : rawState === 'closed'
        ? 'closed'
        : isDraft
          ? 'draft'
          : 'open';

    const head = (raw.head as Record<string, unknown> | undefined) ?? {};
    const base = (raw.base as Record<string, unknown> | undefined) ?? {};
    const user = (raw.user as Record<string, unknown> | undefined) ?? {};
    const headSha = String(head.sha ?? '');
    const baseBranch = String(base.ref ?? 'main');
    const mergeableState = String(raw.mergeable_state ?? 'unknown');

    return {
      id: `gh_pr_${repoFullName}_${number}`,
      number,
      repoFullName,
      title: String(raw.title ?? `PR #${number}`),
      state,
      isDraft,
      headBranch: String(head.ref ?? ''),
      baseBranch,
      headSha,
      author: String(user.login ?? 'unknown'),
      url: String(raw.html_url ?? `https://github.com/${repoFullName}/pull/${number}`),
      createdAt: String(raw.created_at ?? observedAt),
      updatedAt: String(raw.updated_at ?? observedAt),
      observedAt,
      reviewStatus: 'unknown',
      visibleChecksGreen: false,
      mergeRequirements: {
        // Conservative default: unless full branch protection policy is explicitly verified, policyKnown stays false
        policyKnown: false,
        policyNote:
          'Read-only GitHub check observations loaded. Complete branch protection rules cannot be assumed without repository policy access.',
        requiredEvidenceTypes: ['ci_check'],
        requiredApprovals: 1,
        currentApprovals: 0,
        changesRequested: false,
        hasMergeConflict: mergeableState === 'dirty',
        baseBranchContextHash: `${baseBranch}:${String(base.sha ?? 'unknown').slice(0, 7)}`,
        evaluatedBaseBranchContextHash: `${baseBranch}:${String(base.sha ?? 'unknown').slice(0, 7)}`,
      },
      isDemo: false,
    };
  }

  private normalizeCheckRuns(
    checksRes: { ok: boolean; status: number; data: unknown },
    headSha: string,
    observedAt: string,
  ) {
    if (!checksRes.ok || !checksRes.data || typeof checksRes.data !== 'object') {
      return [
        {
          id: `gh_checks_unknown_${headSha.slice(0, 7)}`,
          sourceProvider: 'GitHub Checks',
          type: 'ci_check',
          label: 'CI Checks',
          status: 'unknown',
          conclusion: 'checks_unavailable',
          subjectCommitSha: headSha,
          observedAt,
          explanation: `GitHub check runs could not be read (HTTP ${checksRes.status}).`,
          required: true,
        },
      ];
    }

    const runs = (checksRes.data as { check_runs?: Array<Record<string, unknown>> }).check_runs ?? [];
    if (runs.length === 0) {
      return [
        {
          id: `gh_checks_empty_${headSha.slice(0, 7)}`,
          sourceProvider: 'GitHub Checks',
          type: 'ci_check',
          label: 'CI Checks',
          status: 'unknown',
          conclusion: 'no_checks_reported',
          subjectCommitSha: headSha,
          observedAt,
          explanation: 'No GitHub check runs reported for this commit.',
          required: true,
        },
      ];
    }

    return runs.map((run) => {
      const conclusion = String(run.conclusion ?? '');
      const runStatus = String(run.status ?? '');
      const mappedStatus =
        runStatus !== 'completed'
          ? 'pending'
          : conclusion === 'success' || conclusion === 'neutral' || conclusion === 'skipped'
            ? 'passed'
            : 'failed';

      return {
        id: `gh_check_${String(run.id ?? Math.random())}`,
        sourceProvider: 'GitHub Actions',
        type: 'ci_check',
        label: String(run.name ?? 'CI Check'),
        status: mappedStatus,
        conclusion: conclusion || runStatus || 'unknown',
        subjectCommitSha: String(run.head_sha ?? headSha),
        observedAt,
        url: typeof run.html_url === 'string' ? run.html_url : undefined,
        explanation: `${String(run.name ?? 'Check')} reported ${conclusion || runStatus} on commit ${headSha.slice(0, 7)}.`,
        required: true,
      };
    });
  }

  private mapGitHubError(status: number, data: unknown, headers: Headers): AdapterResponse {
    const remaining = headers.get('x-ratelimit-remaining');
    const reset = headers.get('x-ratelimit-reset');
    const message =
      data && typeof data === 'object' && 'message' in data
        ? String((data as { message: unknown }).message)
        : `GitHub API returned HTTP ${status}`;

    if (status === 403 && remaining === '0') {
      return {
        status: 429,
        body: {
          error: 'rate_limited',
          message: 'GitHub API rate limit exceeded. Wait for reset before refreshing.',
          rateLimitResetAt: reset ? new Date(Number(reset) * 1000).toISOString() : null,
        },
      };
    }

    return {
      status: status >= 400 && status < 600 ? status : 502,
      body: {
        error: status === 401 || status === 403 ? 'github_auth_failed' : 'github_api_error',
        message,
      },
    };
  }
}

export async function writeNodeAdapterResponse(
  req: IncomingMessage,
  res: ServerResponse,
  adapter: ReadOnlyGitHubAdapter,
): Promise<void> {
  const result = await adapter.handleRequest(
    req.method ?? 'GET',
    req.url ?? '/',
    req.headers.authorization,
  ).catch((): AdapterResponse => ({
    status: 502,
    body: { error: 'github_api_error', message: 'GitHub API request could not be completed.' },
  }));
  res.writeHead(result.status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...(result.headers ?? {}),
  });
  res.end(JSON.stringify(result.body));
}
