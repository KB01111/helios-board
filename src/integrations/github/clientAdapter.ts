import type {
  GitHubConnectionStatus,
  GitHubIntegrationAdapter,
  GitHubPullRequestPage,
} from '@/integrations/contracts';
import type { EvidenceRecord, LinkedPullRequest, Project } from '@/domain/types';

export class GitHubApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'GitHubApiError';
    this.status = status;
    this.code = code;
  }
}

/**
 * Browser-side read-only GitHub client adapter.
 * - Never embeds or persists GitHub tokens in localStorage or bundles.
 * - Holds the optional local server session header in memory only and clears it on logout.
 * - Surfaces API and authorization failures explicitly instead of pretending results are empty.
 */
export class BrowserGitHubClientAdapter implements GitHubIntegrationAdapter {
  private sessionBearer: string | null = null;
  private sessionRevision = 0;
  private sessionListeners = new Set<() => void>();

  public subscribeSession = (listener: () => void): (() => void) => {
    this.sessionListeners.add(listener);
    return () => this.sessionListeners.delete(listener);
  };

  public getSessionRevision = (): number => this.sessionRevision;

  public setInMemorySessionToken(token: string | null): void {
    const next = token?.trim() || null;
    if (next === this.sessionBearer) return;
    this.sessionBearer = next;
    this.sessionRevision += 1;
    this.sessionListeners.forEach((listener) => listener());
  }

  public hasSessionToken(): boolean {
    return Boolean(this.sessionBearer);
  }

  public getSessionHeaders(): Record<string, string> {
    const headers: Record<string, string> = {
      Accept: 'application/json',
    };
    if (this.sessionBearer) {
      headers.Authorization = `Bearer ${this.sessionBearer}`;
    }
    return headers;
  }

  private async requestJson<T>(url: string, init?: RequestInit): Promise<T> {
    const res = await fetch(url, {
      ...init,
      headers: {
        ...this.getSessionHeaders(),
        ...(init?.headers ?? {}),
      },
    });

    const contentType = res.headers.get('content-type') ?? '';
    const isJson = contentType.includes('application/json');
    const data = isJson ? await res.json().catch(() => null) : null;

    if (!res.ok) {
      const code =
        data && typeof data === 'object' && 'error' in data
          ? String((data as { error: unknown }).error)
          : `http_${res.status}`;
      const message =
        data && typeof data === 'object' && 'message' in data
          ? String((data as { message: unknown }).message)
          : `GitHub adapter request failed (${res.status}).`;
      throw new GitHubApiError(res.status, code, message);
    }

    if (!isJson || data === null) {
      throw new GitHubApiError(
        503,
        'adapter_unreachable',
        'Read-only GitHub server adapter is not running in this environment.',
      );
    }

    return data as T;
  }

  public async getStatus(signal?: AbortSignal): Promise<GitHubConnectionStatus> {
    try {
      return await this.requestJson<GitHubConnectionStatus>('/api/github/status', { signal });
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        throw err;
      }
      return {
        configured: false,
        authenticated: false,
        readOnly: true,
        allowedRepos: [],
        rateLimitRemaining: null,
        rateLimitResetAt: null,
        lastSyncedAt: null,
        errorMessage:
          err instanceof Error
            ? err.message
            : 'GitHub read-only adapter unavailable in this browser session.',
      };
    }
  }

  public async listAuthorizedRepositories(signal?: AbortSignal): Promise<Project[]> {
    const data = await this.requestJson<{ repositories: Project[] }>('/api/github/repos', {
      signal,
    });
    return data.repositories;
  }

  public async listPullRequests(
    repoFullName: string,
    options?: { state?: 'open' | 'closed' | 'all'; page?: number; signal?: AbortSignal },
  ): Promise<GitHubPullRequestPage> {
    const params = new URLSearchParams();
    params.set('state', options?.state ?? 'all');
    params.set('page', String(options?.page ?? 1));
    return this.requestJson<GitHubPullRequestPage>(
      `/api/github/repos/${repoFullName}/pulls?${params.toString()}`,
      { signal: options?.signal },
    );
  }

  public async getPullRequestDetail(
    repoFullName: string,
    prNumber: number,
    signal?: AbortSignal,
  ): Promise<{ pr: LinkedPullRequest; evidence: EvidenceRecord[] }> {
    return this.requestJson<{ pr: LinkedPullRequest; evidence: EvidenceRecord[] }>(
      `/api/github/repos/${repoFullName}/pulls/${prNumber}`,
      { signal },
    );
  }

  public async logout(): Promise<void> {
    this.setInMemorySessionToken(null);
    try {
      await fetch('/api/github/logout', { method: 'POST' });
    } catch {
      // Clear local session regardless of server availability
    }
  }
}

export const githubClientAdapter = new BrowserGitHubClientAdapter();
