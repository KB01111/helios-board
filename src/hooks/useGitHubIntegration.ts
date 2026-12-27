import { useCallback, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { githubClientAdapter } from '@/integrations/github/clientAdapter';
import { useWorkspaceStore } from '@/store/useWorkspaceStore';
import { toast } from 'sonner';

export const GITHUB_QUERY_KEYS = {
  status: ['github', 'status'] as const,
  repos: ['github', 'repos'] as const,
};

export function useGitHubIntegration() {
  const mode = useWorkspaceStore((s) => s.mode);
  const ingestLiveRepositories = useWorkspaceStore((s) => s.ingestLiveRepositories);
  const ingestLivePullRequests = useWorkspaceStore((s) => s.ingestLivePullRequests);
  const clearLiveGitHubMemory = useWorkspaceStore((s) => s.clearLiveGitHubMemory);
  const queryClient = useQueryClient();
  const [syncing, setSyncing] = useState(false);

  const statusQuery = useQuery({
    queryKey: GITHUB_QUERY_KEYS.status,
    queryFn: ({ signal }) => githubClientAdapter.getStatus(signal),
    enabled: mode === 'live',
    staleTime: 60_000,
    retry: false,
  });

  const refreshLiveGitHub = useCallback(async () => {
    if (mode !== 'live') {
      toast.info('Demo mode uses deterministic local demo PRs. Switch to Live mode to sync GitHub.');
      return;
    }

    setSyncing(true);
    try {
      const status = await githubClientAdapter.getStatus();
      queryClient.setQueryData(GITHUB_QUERY_KEYS.status, status);

      if (!status.configured || !status.authenticated) {
        toast.error(status.errorMessage ?? 'Read-only GitHub adapter is not authenticated.');
        return;
      }

      const repos = await githubClientAdapter.listAuthorizedRepositories();
      ingestLiveRepositories(repos);

      const sequence = Date.now();
      const pages = await Promise.all(
        repos.map((repo) =>
          githubClientAdapter.listPullRequests(repo.repoFullName, { state: 'all', page: 1 }),
        ),
      );
      const allPrs = pages.flatMap((page) => page.items);
      ingestLivePullRequests(allPrs, sequence);
      toast.success(`Synced ${allPrs.length} pull requests across ${repos.length} repositories.`);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to refresh GitHub status.';
      toast.error(message);
    } finally {
      setSyncing(false);
    }
  }, [mode, queryClient, ingestLiveRepositories, ingestLivePullRequests]);

  const disconnectAndClear = useCallback(async () => {
    await githubClientAdapter.logout();
    clearLiveGitHubMemory();
    queryClient.removeQueries({ queryKey: ['github'] });
    queryClient.removeQueries({ queryKey: ['agent-cloud'] });
    await queryClient.invalidateQueries({ queryKey: GITHUB_QUERY_KEYS.status });
    toast.success('Disconnected GitHub session and cleared sensitive cached data.');
  }, [clearLiveGitHubMemory, queryClient]);

  return {
    status: statusQuery.data,
    statusLoading: statusQuery.isLoading,
    syncing,
    refreshLiveGitHub,
    disconnectAndClear,
  };
}
