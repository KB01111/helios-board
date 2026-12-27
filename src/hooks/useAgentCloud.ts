import { useSyncExternalStore } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { agentCloudClient, type CloudJobInput } from '@/integrations/agent-cloud/client';
import { githubClientAdapter } from '@/integrations/github/clientAdapter';
import { useWorkspaceStore } from '@/store/useWorkspaceStore';

function useCloudSession() {
  const mode = useWorkspaceStore((s) => s.mode);
  const revision = useSyncExternalStore(githubClientAdapter.subscribeSession, githubClientAdapter.getSessionRevision);
  return { enabled: mode === 'live' && githubClientAdapter.hasSessionToken(), revision };
}
export function useAgentCloudJobs() {
  const { enabled, revision } = useCloudSession();
  const query = useQuery({ queryKey: ['agent-cloud', revision, 'jobs'],
    queryFn: ({ signal }) => agentCloudClient.jobs(signal), enabled, retry: false,
    refetchInterval: enabled ? 10_000 : false, refetchIntervalInBackground: false, gcTime: 0 });
  return { ...query, jobs: enabled && !query.isError ? query.data : undefined, enabled };
}
export function useAgentCloudStatus() {
  const { enabled, revision } = useCloudSession();
  const query = useQuery({ queryKey: ['agent-cloud', revision, 'status'],
    queryFn: ({ signal }) => agentCloudClient.status(signal), enabled, retry: false,
    refetchInterval: enabled ? 15_000 : false, refetchIntervalInBackground: false, gcTime: 0 });
  return { ...query, status: enabled && !query.isError ? query.data : undefined, enabled };
}
export function useAgentCloudActions() {
  const { enabled, revision } = useCloudSession();
  const client = useQueryClient();
  const refresh = () => client.invalidateQueries({ queryKey: ['agent-cloud', revision] });
  const enqueue = useMutation({ mutationFn: (input: CloudJobInput) => {
    if (!enabled || useWorkspaceStore.getState().mode !== 'live') throw new Error('Live authenticated session required.');
    return agentCloudClient.enqueue(input);
  }, retry: false, onSettled: refresh });
  const cancel = useMutation({ mutationFn: (id: string) => {
    if (!enabled || useWorkspaceStore.getState().mode !== 'live') throw new Error('Live authenticated session required.');
    return agentCloudClient.cancel(id);
  }, retry: false, onSettled: refresh });
  return { enqueue, cancel };
}
