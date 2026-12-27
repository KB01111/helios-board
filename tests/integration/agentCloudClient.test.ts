import { afterEach, describe, expect, it, vi } from 'vitest';
import { githubClientAdapter } from '@/integrations/github/clientAdapter';
import { agentCloudClient, createCloudJobInput, cloudJobLabel } from '@/integrations/agent-cloud/client';
import { createDemoSnapshot } from '@/integrations/demo/demoSeed';

const source = createDemoSnapshot().workItems[0]!;
const project = { id: source.projectId, name: 'Board', repoFullName: source.repoFullName, description: '', defaultBaseBranch: 'main' };
const live = { ...source, isDemo: false, planningStage: 'ready' as const, linkedPrId: null };
const response = { job: { id: 'job-1', workItemId: live.id, repoFullName: live.repoFullName, state: 'queued', provider: 'upstash', agentKind: 'codex', message: 'Waiting', createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z' } };

afterEach(() => { githubClientAdapter.setInMemorySessionToken(null); vi.unstubAllGlobals(); });

describe('Agent Cloud browser contract', () => {
  it('only queues explicitly ready live items with a real matching project; demo never leaves the browser', () => {
    expect(createCloudJobInput('demo', live, project)).toBeNull();
    expect(createCloudJobInput('live', { ...live, isDemo: true }, project)).toBeNull();
    expect(createCloudJobInput('live', { ...live, planningStage: 'idea' }, project)).toBeNull();
    expect(createCloudJobInput('live', { ...live, linkedPrId: 'pr-1' }, project)).toBeNull();
    expect(createCloudJobInput('live', live, { ...project, repoFullName: 'other/repo' })).toBeNull();
    expect(createCloudJobInput('live', live, project)).toMatchObject({ workItemId: live.id, repoFullName: live.repoFullName, baseBranch: 'main', title: live.title, acceptanceCriteria: live.acceptanceCriteria.map(c => c.text) });
  });
  it('posts the narrow intent using only the in-memory Board session and a fixed same-origin route', async () => {
    const fetch = vi.fn(async () => new Response(JSON.stringify(response), { status: 201, headers: { 'Content-Type': 'application/json' } }));
    vi.stubGlobal('fetch', fetch);
    githubClientAdapter.setInMemorySessionToken('local-board-session');
    const input = createCloudJobInput('live', live, project)!;
    await expect(agentCloudClient.enqueue(input)).resolves.toMatchObject({ state: 'queued' });
    expect(fetch).toHaveBeenCalledOnce();
    const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('/api/agent-cloud/jobs');
    expect(init).toMatchObject({ method: 'POST', credentials: 'same-origin', cache: 'no-store', redirect: 'error' });
    expect(new Headers(init.headers).get('authorization')).toBe('Bearer local-board-session');
    expect(JSON.parse(String(init.body))).toEqual(input);
    expect(JSON.stringify(init.body)).not.toContain('local-board-session');
    githubClientAdapter.setInMemorySessionToken(null);
    await expect(agentCloudClient.jobs()).rejects.toThrow('Authenticate');
    expect(fetch).toHaveBeenCalledOnce();
  });
  it('rejects malformed or unavailable cloud replies rather than reporting fake completion', async () => {
    githubClientAdapter.setInMemorySessionToken('local-board-session');
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ jobs: [{ ...response.job, state: 'done' }] }), { headers: { 'Content-Type': 'application/json' } })));
    await expect(agentCloudClient.jobs()).rejects.toThrow('Invalid Agent Cloud response');
    expect(cloudJobLabel('completed')).toBe('Run completed · verification required');
    expect(cloudJobLabel('awaiting_approval')).toBe('Waiting for Cloud approval');
  });
});
