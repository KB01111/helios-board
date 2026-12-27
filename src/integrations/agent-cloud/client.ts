import { z } from 'zod';
import type { Project, WorkItem, WorkspaceMode } from '@/domain/types';
import { githubClientAdapter } from '@/integrations/github/clientAdapter';

const jobSchema = z.object({
  id: z.string().min(1), workItemId: z.string().min(1), repoFullName: z.string().min(1),
  state: z.enum(['queued', 'allocating', 'running', 'awaiting_approval', 'completed', 'failed', 'cancelled', 'blocked']),
  provider: z.literal('upstash'), agentKind: z.string().min(1),
  workspaceId: z.string().optional(), turnId: z.string().optional(),
  message: z.string(), createdAt: z.string(), updatedAt: z.string(),
});
const statusSchema = z.object({
  configured: z.boolean(), enabled: z.boolean(), availability: z.enum(['available', 'busy', 'unavailable']),
  provider: z.literal('upstash'), agentKind: z.string(), message: z.string(),
});
export type CloudJob = z.infer<typeof jobSchema>;
export type CloudStatus = z.infer<typeof statusSchema>;
export interface CloudJobInput {
  workItemId: string; repoFullName: string; baseBranch: string;
  title: string; objective: string; description: string; acceptanceCriteria: string[];
}

/** A Ready card is not a real run until the user explicitly queues it. Never send demo data or PR payloads. */
export function createCloudJobInput(mode: WorkspaceMode, item: WorkItem, project?: Project): CloudJobInput | null {
  if (mode !== 'live' || item.isDemo || project?.isDemo || !project || project.id !== item.projectId ||
      project.repoFullName !== item.repoFullName || item.repoFullName === 'local/unlinked' || !project.defaultBaseBranch ||
      item.planningStage !== 'ready' || item.linkedPrId) return null;
  return { workItemId: item.id, repoFullName: item.repoFullName, baseBranch: project.defaultBaseBranch,
    title: item.title, objective: item.objective, description: item.description,
    acceptanceCriteria: item.acceptanceCriteria.map((c) => c.text) };
}
export function cloudJobLabel(state: CloudJob['state']): string {
  return ({ queued: 'Queued · waiting for capacity', allocating: 'Allocating sandbox', running: 'Cloud turn pending or running',
    awaiting_approval: 'Waiting for Cloud approval', completed: 'Run completed · verification required',
    failed: 'Run failed', cancelled: 'Cancelled', blocked: 'Blocked · check Agent Cloud' } as const)[state];
}

async function call<T>(path: string, schema: z.ZodType<T>, init?: RequestInit): Promise<T> {
  if (!githubClientAdapter.hasSessionToken()) throw new Error('Authenticate in Settings first.');
  const revision = githubClientAdapter.getSessionRevision();
  const res = await fetch(`/api/agent-cloud/${path}`, { ...init, credentials: 'same-origin', cache: 'no-store', redirect: 'error',
    headers: { ...githubClientAdapter.getSessionHeaders(), ...(init?.body ? { 'Content-Type': 'application/json' } : {}) } });
  if (revision !== githubClientAdapter.getSessionRevision()) throw new Error('Session changed. Refresh Agent Cloud.');
  if (!res.ok) throw new Error(`Agent Cloud request failed (${res.status}). Refresh before retrying.`);
  const data = await res.json().catch(() => null);
  const parsed = schema.safeParse(data);
  if (!parsed.success) throw new Error('Invalid Agent Cloud response.');
  if (revision !== githubClientAdapter.getSessionRevision()) throw new Error('Session changed. Refresh Agent Cloud.');
  return parsed.data;
}
export const agentCloudClient = {
  status: (signal?: AbortSignal) => call('status', statusSchema, { signal }),
  jobs: async (signal?: AbortSignal) => (await call('jobs', z.object({ jobs: z.array(jobSchema) }), { signal })).jobs,
  enqueue: async (input: CloudJobInput) => (await call('jobs', z.object({ job: jobSchema }), { method: 'POST', body: JSON.stringify(input) })).job,
  cancel: async (id: string) => (await call(`jobs/${encodeURIComponent(id)}/cancel`, z.object({ job: jobSchema }), { method: 'POST' })).job,
};
