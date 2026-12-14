import { describe, expect, it } from 'vitest';
import {
  canManuallyTransitionStage,
  deriveAttentionItems,
  evaluateWorkItemReadiness,
  isAsyncResponseFresh,
} from '@/domain/readiness/evaluateReadiness';
import { createDemoSnapshot } from '@/integrations/demo/demoSeed';
import { runDemoSimulation } from '@/integrations/demo/demoSimulator';
import type { LinkedPullRequest, WorkItem } from '@/domain/types';

function makeFixture(): { workItem: WorkItem; pr: LinkedPullRequest } {
  const seed = createDemoSnapshot();
  const workItem = seed.workItems.find((w) => w.id === 'hl_ready_merge')!;
  const pr = seed.pullRequests.find((p) => p.id === workItem.linkedPrId)!;
  return { workItem, pr };
}

describe('Conservative Readiness & Lifecycle Domain Rules', () => {
  it('promotes a fully verified, policy-known open PR to ready_for_merge', () => {
    const { workItem, pr } = makeFixture();
    const result = evaluateWorkItemReadiness(workItem, pr, 'demo');

    expect(result.status).toBe('ready');
    expect(result.effectiveStage).toBe('ready_for_merge');
    expect(result.canMergeOnGitHub).toBe(true);
    expect(result.blockers).toHaveLength(0);
  });

  it('invalidates previous head-bound verification evidence when a new commit SHA arrives', () => {
    const { workItem, pr } = makeFixture();
    const updatedPr: LinkedPullRequest = {
      ...pr,
      headSha: 'ffff111122223333444455556666777788889999',
    };

    const result = evaluateWorkItemReadiness(workItem, updatedPr, 'demo');

    expect(result.status).toBe('invalidated');
    expect(result.effectiveStage).toBe('verifying');
    expect(result.canMergeOnGitHub).toBe(false);
    expect(result.verificationSummary.stale).toBeGreaterThan(0);
    expect(result.evaluatedEvidence.every((ev) => ev.status === 'stale')).toBe(true);
    expect(result.highestBlocker?.category).toBe('verification_invalidated');
  });

  it('invalidates prior passed evidence when base-branch policy context changes', () => {
    const { workItem, pr } = makeFixture();
    const policyChangedPr: LinkedPullRequest = {
      ...pr,
      mergeRequirements: {
        ...pr.mergeRequirements,
        baseBranchContextHash: 'main:new-policy-hash',
      },
    };

    const result = evaluateWorkItemReadiness(workItem, policyChangedPr, 'demo');
    expect(result.status).toBe('invalidated');
    expect(result.canMergeOnGitHub).toBe(false);
  });

  it('never approves merge readiness when merge requirements are unknown even if visible CI is green', () => {
    const seed = createDemoSnapshot();
    const workItem = seed.workItems.find((w) => w.id === 'hl_verify_unknown')!;
    const pr = seed.pullRequests.find((p) => p.id === workItem.linkedPrId)!;

    expect(pr.visibleChecksGreen).toBe(true);
    expect(pr.mergeRequirements.policyKnown).toBe(false);

    const result = evaluateWorkItemReadiness(workItem, pr, 'demo');

    expect(result.status).toBe('unknown');
    expect(result.effectiveStage).not.toBe('ready_for_merge');
    expect(result.canMergeOnGitHub).toBe(false);
    expect(result.nextDecision).toContain('Merge requirements unknown');
  });

  it('blocks readiness when required evidence fails or is missing', () => {
    const seed = createDemoSnapshot();
    const ciFailItem = seed.workItems.find((w) => w.id === 'hl_verify_ci_fail')!;
    const ciFailPr = seed.pullRequests.find((p) => p.id === ciFailItem.linkedPrId)!;
    const failEval = evaluateWorkItemReadiness(ciFailItem, ciFailPr, 'demo');

    expect(failEval.status).toBe('blocked');
    expect(failEval.canMergeOnGitHub).toBe(false);
    expect(failEval.highestBlocker?.category).toBe('failed_ci');

    const gpuItem = seed.workItems.find((w) => w.id === 'hl_verify_gpu')!;
    const gpuPr = seed.pullRequests.find((p) => p.id === gpuItem.linkedPrId)!;
    const gpuEval = evaluateWorkItemReadiness(gpuItem, gpuPr, 'demo');

    expect(gpuEval.status).toBe('pending_verification');
    expect(gpuEval.canMergeOnGitHub).toBe(false);
    expect(gpuEval.nextDecision).toBe('CI passed · Waiting for Windows runtime verification');
  });

  it('never transitions a closed unmerged PR into Merged', () => {
    const seed = createDemoSnapshot();
    const closedItem = seed.workItems.find((w) => w.id === 'hl_closed_unmerged')!;
    const closedPr = seed.pullRequests.find((p) => p.id === closedItem.linkedPrId)!;

    expect(closedPr.state).toBe('closed');
    const result = evaluateWorkItemReadiness(closedItem, closedPr, 'demo');

    expect(result.effectiveStage).not.toBe('merged');
    expect(result.status).toBe('blocked');
    expect(result.blockers.some((b) => b.category === 'closed_unmerged_pr')).toBe(true);
  });

  it('only produces Merged when PR state is confirmed merged', () => {
    const seed = createDemoSnapshot();
    const mergedItem = seed.workItems.find((w) => w.id === 'hl_merged_01')!;
    const mergedPr = seed.pullRequests.find((p) => p.id === mergedItem.linkedPrId)!;

    const result = evaluateWorkItemReadiness(mergedItem, mergedPr, 'demo');
    expect(result.status).toBe('merged');
    expect(result.effectiveStage).toBe('merged');
  });

  it('prevents demo evidence and demo PRs from contaminating live mode readiness', () => {
    const { workItem, pr } = makeFixture();
    // Both workItem evidence and pr are marked as demo artifacts
    const liveEval = evaluateWorkItemReadiness(workItem, pr, 'live');

    expect(liveEval.evaluatedEvidence).toHaveLength(0);
    expect(liveEval.effectiveStage).not.toBe('ready_for_merge');
    expect(liveEval.effectiveStage).not.toBe('merged');
    expect(liveEval.canMergeOnGitHub).toBe(false);
  });

  it('prevents invalid manual drag-and-drop transitions into evidence-controlled stages', () => {
    expect(canManuallyTransitionStage('idea', 'live').allowed).toBe(true);
    expect(canManuallyTransitionStage('ready', 'live').allowed).toBe(true);
    expect(canManuallyTransitionStage('building', 'live').allowed).toBe(true);
    expect(canManuallyTransitionStage('verifying', 'live').allowed).toBe(true);

    expect(canManuallyTransitionStage('ready_for_merge', 'live').allowed).toBe(false);
    expect(canManuallyTransitionStage('merged', 'live').allowed).toBe(false);
    expect(canManuallyTransitionStage('ready_for_merge', 'demo').allowed).toBe(false);
    expect(canManuallyTransitionStage('merged', 'demo').allowed).toBe(false);

    const seed = createDemoSnapshot();
    const mergedPr = seed.pullRequests.find((p) => p.state === 'merged')!;
    expect(canManuallyTransitionStage('verifying', 'live', mergedPr).allowed).toBe(false);
  });

  it('rejects older asynchronous responses from overwriting newer readiness state', () => {
    expect(isAsyncResponseFresh(5, 5)).toBe(true);
    expect(isAsyncResponseFresh(5, 6)).toBe(true);
    expect(isAsyncResponseFresh(5, 4)).toBe(false);
  });

  it('consolidates attention items per work item and auto-resolves when verification completes', () => {
    const seed = createDemoSnapshot();
    const gpuItem = seed.workItems.find((w) => w.id === 'hl_verify_gpu')!;
    const gpuPr = seed.pullRequests.find((p) => p.id === gpuItem.linkedPrId)!;
    const project = seed.projects.find((p) => p.id === gpuItem.projectId);

    const beforeEval = evaluateWorkItemReadiness(gpuItem, gpuPr, 'demo');
    const beforeAttn = deriveAttentionItems([
      { workItem: gpuItem, project, pr: gpuPr, evaluation: beforeEval },
    ]);
    expect(beforeAttn).toHaveLength(1);

    // Run deterministic demo simulation to complete verification
    const sim = runDemoSimulation('complete_verification', gpuItem, gpuPr);
    const afterEval = evaluateWorkItemReadiness(sim.workItem, sim.pr, 'demo');
    const afterAttn = deriveAttentionItems([
      { workItem: sim.workItem, project, pr: sim.pr, evaluation: afterEval },
    ]);

    expect(afterEval.effectiveStage).toBe('ready_for_merge');
    expect(afterAttn).toHaveLength(0);
  });
});
