import type { IncomingMessage, ServerResponse } from 'node:http';
import { describe, expect, it, vi } from 'vitest';
import { ReadOnlyGitHubAdapter, writeNodeAdapterResponse } from '../../server/githubAdapter';

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...headers },
  });
}

describe('ReadOnlyGitHubAdapter security and fixture integration', () => {
  const createAdapter = (fetchImpl: typeof fetch) =>
    new ReadOnlyGitHubAdapter({
      githubToken: 'ghp_super_secret_server_only_token',
      allowedRepos: ['helios-labs/helios-board', 'helios-labs/helios-desktop'],
      apiAuthToken: 'session-secret-123',
      fetchImpl,
    });

  it('rejects unauthenticated requests to private endpoints with 401', async () => {
    const fetchSpy = vi.fn();
    const adapter = createAdapter(fetchSpy as unknown as typeof fetch);

    const res = await adapter.handleRequest('GET', '/api/github/repos', undefined);
    expect(res.status).toBe(401);
    expect(fetchSpy).not.toHaveBeenCalled();

    const pullsRes = await adapter.handleRequest(
      'GET',
      '/api/github/repos/helios-labs/helios-board/pulls',
      'Bearer wrong-token',
    );
    expect(pullsRes.status).toBe(401);
  });

  it('uses the verified repository default branch instead of assuming main', async () => {
    const fetchMock = vi.fn(async (url: string) => url.endsWith('/helios-board')
      ? jsonResponse({ full_name: 'helios-labs/helios-board', default_branch: 'master' })
      : jsonResponse({ message: 'Not Found' }, 404));
    const res = await createAdapter(fetchMock as unknown as typeof fetch).handleRequest('GET', '/api/github/repos', 'Bearer session-secret-123');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ repositories: [
      { repoFullName: 'helios-labs/helios-board', defaultBaseBranch: 'master' },
      { repoFullName: 'helios-labs/helios-desktop', defaultBaseBranch: '' },
    ] });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('returns a controlled HTTP error when the GitHub request times out', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockRejectedValue(new DOMException('Private upstream details', 'TimeoutError'));
    const req = {
      method: 'GET',
      url: '/api/github/repos/helios-labs/helios-board/pulls',
      headers: { authorization: 'Bearer session-secret-123' },
    } as IncomingMessage;
    const res = { writeHead: vi.fn(), end: vi.fn() };

    await writeNodeAdapterResponse(req, res as unknown as ServerResponse, createAdapter(fetchMock));

    expect(fetchMock).toHaveBeenCalledWith(expect.any(String), expect.objectContaining({
      signal: expect.any(AbortSignal),
      redirect: 'error',
    }));
    expect(res.writeHead).toHaveBeenCalledWith(502, expect.objectContaining({ 'Cache-Control': 'no-store' }));
    expect(res.end).toHaveBeenCalledWith(JSON.stringify({
      error: 'github_api_error',
      message: 'GitHub API request could not be completed.',
    }));
  });

  it('rejects unauthorized repositories outside the allowlist with 403', async () => {
    const fetchSpy = vi.fn();
    const adapter = createAdapter(fetchSpy as unknown as typeof fetch);

    const res = await adapter.handleRequest(
      'GET',
      '/api/github/repos/other-org/private-repo/pulls',
      'Bearer session-secret-123',
    );
    expect(res.status).toBe(403);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('enforces strictly read-only access by rejecting write HTTP methods with 405', async () => {
    const fetchSpy = vi.fn();
    const adapter = createAdapter(fetchSpy as unknown as typeof fetch);

    for (const method of ['POST', 'PATCH', 'PUT', 'DELETE']) {
      const res = await adapter.handleRequest(
        method,
        '/api/github/repos/helios-labs/helios-board/pulls/42/merge',
        'Bearer session-secret-123',
      );
      expect(res.status).toBe(405);
    }
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('lists and normalizes pull requests with pagination and never leaks server token', async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse(
        [
          {
            number: 42,
            title: 'Verify conservative merge readiness',
            state: 'open',
            draft: false,
            merged_at: null,
            head: { ref: 'feat/readiness', sha: 'abc1234567890' },
            base: { ref: 'main', sha: 'def0987654321' },
            user: { login: 'k-lindholm' },
            html_url: 'https://github.com/helios-labs/helios-board/pull/42',
            created_at: '2026-12-13T10:00:00Z',
            updated_at: '2026-12-14T01:00:00Z',
          },
          {
            number: 41,
            title: 'Closed unmerged experiment',
            state: 'closed',
            draft: false,
            merged_at: null,
            head: { ref: 'exp/old', sha: '111222333' },
            base: { ref: 'main', sha: 'def0987654321' },
            user: { login: 'k-lindholm' },
            html_url: 'https://github.com/helios-labs/helios-board/pull/41',
            created_at: '2026-12-10T10:00:00Z',
            updated_at: '2026-12-11T01:00:00Z',
          },
        ],
        200,
        {
          link: '<https://api.github.com/repos/helios-labs/helios-board/pulls?page=2>; rel="next"',
          'x-ratelimit-remaining': '4982',
        },
      ),
    );

    const adapter = createAdapter(fetchMock as unknown as typeof fetch);
    const res = await adapter.handleRequest(
      'GET',
      '/api/github/repos/helios-labs/helios-board/pulls?state=all&page=1',
      'Bearer session-secret-123',
    );

    expect(res.status).toBe(200);
    const serialized = JSON.stringify(res.body);
    expect(serialized).not.toContain('ghp_super_secret_server_only_token');

    const body = res.body as {
      items: Array<{ number: number; state: string; mergeRequirements: { policyKnown: boolean } }>;
      hasNextPage: boolean;
      rateLimitRemaining: number;
    };
    expect(body.hasNextPage).toBe(true);
    expect(body.rateLimitRemaining).toBe(4982);
    expect(body.items).toHaveLength(2);
    expect(body.items[0]?.state).toBe('open');
    expect(body.items[0]?.mergeRequirements.policyKnown).toBe(false);
    expect(body.items[1]?.state).toBe('closed');
  });

  it('surfaces GitHub rate limit errors as 429 and never treats errors as empty arrays', async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse(
        { message: 'API rate limit exceeded' },
        403,
        {
          'x-ratelimit-remaining': '0',
          'x-ratelimit-reset': String(Math.floor(Date.now() / 1000) + 600),
        },
      ),
    );

    const adapter = createAdapter(fetchMock as unknown as typeof fetch);
    const res = await adapter.handleRequest(
      'GET',
      '/api/github/repos/helios-labs/helios-board/pulls',
      'Bearer session-secret-123',
    );

    expect(res.status).toBe(429);
    expect((res.body as { error: string }).error).toBe('rate_limited');
  });

  it('loads PR details with normalized check-runs and review status', async () => {
    const fetchMock = vi.fn(async (url: string) => {
      if (url.endsWith('/pulls/42')) {
        return jsonResponse({
          number: 42,
          title: 'PR with green checks',
          state: 'open',
          draft: false,
          merged_at: null,
          mergeable_state: 'clean',
          head: { ref: 'feat/checks', sha: 'deadbeef1234' },
          base: { ref: 'main', sha: 'cafebabe1234' },
          user: { login: 'k-lindholm' },
          html_url: 'https://github.com/helios-labs/helios-board/pull/42',
          created_at: '2026-12-13T10:00:00Z',
          updated_at: '2026-12-14T01:00:00Z',
        });
      }
      if (url.includes('/check-runs')) {
        return jsonResponse({
          check_runs: [
            {
              id: 1,
              name: 'Build & Vitest',
              status: 'completed',
              conclusion: 'success',
              head_sha: 'deadbeef1234',
              html_url: 'https://github.com/helios-labs/helios-board/runs/1',
            },
          ],
        });
      }
      return jsonResponse([{ user: { login: 'reviewer-1' }, state: 'APPROVED' }]);
    });

    const adapter = createAdapter(fetchMock as unknown as typeof fetch);
    const res = await adapter.handleRequest(
      'GET',
      '/api/github/repos/helios-labs/helios-board/pulls/42',
      'Bearer session-secret-123',
    );

    expect(res.status).toBe(200);
    const body = res.body as {
      pr: { visibleChecksGreen: boolean; reviewStatus: string };
      evidence: Array<{ status: string; subjectCommitSha: string }>;
    };
    expect(body.pr.visibleChecksGreen).toBe(true);
    expect(body.pr.reviewStatus).toBe('approved');
    expect(body.evidence[0]?.status).toBe('passed');
    expect(body.evidence[0]?.subjectCommitSha).toBe('deadbeef1234');
  });
});
