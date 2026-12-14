import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useWorkspaceStore } from '@/store/useWorkspaceStore';
import { evaluateWorkItemReadiness } from '@/domain/readiness/evaluateReadiness';
import { generateStressWorkItems } from '@/integrations/demo/demoSeed';

describe('Workspace Store Persistence, Isolation & Performance', () => {
  beforeEach(() => {
    window.localStorage.clear();
    useWorkspaceStore.getState().setMode('demo');
    useWorkspaceStore.getState().resetDemoWorkspace();
    useWorkspaceStore.getState().clearLiveGitHubMemory();
  });

  it('persists newly created ideas and survives reload in isolated namespaces', () => {
    const store = useWorkspaceStore.getState();
    const res = store.createWorkItem({
      title: 'Add keyboard shortcut cheatsheet',
      objective: 'Expose active shortcuts cleanly.',
      description: 'Only list working keyboard shortcuts.',
      projectId: 'proj_board',
      priority: 'high',
      planningStage: 'ready',
      acceptanceCriteria: ['No non-functional shortcut hints'],
      linkedPrId: null,
    });

    expect(res.ok).toBe(true);
    const rawDemo = window.localStorage.getItem('helios-board:v1:demo');
    expect(rawDemo).toContain('Add keyboard shortcut cheatsheet');

    // Live namespace must remain untouched by Demo creation
    const rawLive = window.localStorage.getItem('helios-board:v1:live');
    expect(rawLive).toBeNull();
  });

  it('prevents duplicate PR links across work items', () => {
    const store = useWorkspaceStore.getState();
    const first = store.linkPullRequest('hl_idea_01', 'pr_157');
    expect(first.ok).toBe(true);

    const duplicate = useWorkspaceStore.getState().linkPullRequest('hl_idea_02', 'pr_157');
    expect(duplicate.ok).toBe(false);
    expect(duplicate.reason).toContain('already linked');
  });

  it('never persists live GitHub PR payloads in browser localStorage and clears memory on logout', () => {
    const store = useWorkspaceStore.getState();
    store.setMode('live');
    store.ingestLivePullRequests([
      {
        id: 'gh_private_1',
        number: 77,
        repoFullName: 'acme/private-core',
        title: 'Sensitive internal fix',
        state: 'open',
        isDraft: false,
        headBranch: 'fix/internal',
        baseBranch: 'main',
        headSha: 'abc1234',
        author: 'alice',
        url: 'https://github.com/acme/private-core/pull/77',
        createdAt: '2026-12-14T00:00:00Z',
        updatedAt: '2026-12-14T00:00:00Z',
        observedAt: '2026-12-14T00:00:00Z',
        reviewStatus: 'unknown',
        visibleChecksGreen: false,
        mergeRequirements: {
          policyKnown: false,
          requiredEvidenceTypes: ['ci_check'],
          requiredApprovals: 1,
          currentApprovals: 0,
          changesRequested: false,
          hasMergeConflict: false,
          baseBranchContextHash: 'main:1',
          evaluatedBaseBranchContextHash: 'main:1',
        },
        isDemo: false,
      },
    ]);

    // Save a local live idea -> verify live PRs are NOT written to localStorage
    useWorkspaceStore.getState().createWorkItem({
      title: 'Local live idea',
      objective: '',
      description: '',
      projectId: 'proj_live_local',
      priority: 'medium',
      planningStage: 'idea',
      acceptanceCriteria: [],
      linkedPrId: null,
    });

    const rawLive = window.localStorage.getItem('helios-board:v1:live') ?? '';
    expect(rawLive).toContain('Local live idea');
    expect(rawLive).not.toContain('Sensitive internal fix');

    // Clearing live memory removes cached private PRs
    useWorkspaceStore.getState().clearLiveGitHubMemory();
    expect(useWorkspaceStore.getState().workspaces.live.pullRequests).toHaveLength(0);
  });

  it('rolls back optimistic work item creation if local persistence fails', () => {
    const beforeCount = useWorkspaceStore.getState().workspaces.demo.workItems.length;
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });

    const result = useWorkspaceStore.getState().createWorkItem({
      title: 'Should roll back on storage error',
      objective: '',
      description: '',
      projectId: 'proj_board',
      priority: 'low',
      planningStage: 'idea',
      acceptanceCriteria: [],
      linkedPrId: null,
    });

    spy.mockRestore();

    expect(result.ok).toBe(false);
    expect(useWorkspaceStore.getState().workspaces.demo.workItems.length).toBe(beforeCount);
  });

  it('evaluates a populated 200+ item board swiftly (< 100ms)', () => {
    const items = generateStressWorkItems(210);
    const start = performance.now();
    const evaluated = items.map((item) => evaluateWorkItemReadiness(item, null, 'demo'));
    const elapsed = performance.now() - start;

    expect(evaluated).toHaveLength(210);
    expect(elapsed).toBeLessThan(100);
  });
});
