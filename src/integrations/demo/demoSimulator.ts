import type { ActivityEvent, EvidenceRecord, LinkedPullRequest, WorkItem } from '@/domain/types';
import { EVIDENCE_TYPE_LABELS } from '@/domain/types';

export type DemoSimulationAction =
  | 'ci_failure'
  | 'ci_rerun_success'
  | 'new_commit'
  | 'complete_verification'
  | 'github_merge';

export interface DemoSimulationResult {
  workItem: WorkItem;
  pr: LinkedPullRequest;
  announcement: string;
}

function nextShortSha(currentSha: string): string {
  const prefix = parseInt(currentSha.slice(0, 6), 16);
  const nextHex = ((Number.isNaN(prefix) ? 0x10a2b3 : prefix) + 0x137f)
    .toString(16)
    .padStart(6, '0')
    .slice(-6);
  return `${nextHex}${currentSha.slice(6) || '9f4a2b81c7d2049e56a11b208c7e41209f'}`;
}

function makeDemoActivity(
  kind: ActivityEvent['kind'],
  summary: string,
  details?: string,
): ActivityEvent {
  return {
    id: `act_sim_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
    actor: 'demo_simulator',
    kind,
    summary,
    details,
  };
}

/**
 * Deterministic demo-only simulation engine.
 * Only ever callable in Demo Mode; UI explicitly labels these as Demo Simulation controls.
 */
export function runDemoSimulation(
  action: DemoSimulationAction,
  workItem: WorkItem,
  pr: LinkedPullRequest,
): DemoSimulationResult {
  const now = new Date().toISOString();
  const clonedItem: WorkItem = structuredClone(workItem);
  const clonedPr: LinkedPullRequest = structuredClone(pr);
  clonedItem.updatedAt = now;
  clonedItem.lastAsyncSequence += 1;
  clonedPr.updatedAt = now;
  clonedPr.observedAt = now;
  clonedPr.isStale = false;

  switch (action) {
    case 'ci_failure': {
      clonedPr.state = clonedPr.state === 'merged' ? 'open' : clonedPr.state;
      clonedPr.visibleChecksGreen = false;
      const existingCi = clonedItem.evidence.find((e) => e.type === 'ci_check');
      if (existingCi) {
        existingCi.status = 'failed';
        existingCi.conclusion = 'failure';
        existingCi.subjectCommitSha = clonedPr.headSha;
        existingCi.observedAt = now;
        existingCi.explanation = `[Demo simulation] CI workflow failed on commit ${clonedPr.headSha.slice(0, 7)}.`;
      } else {
        clonedItem.evidence.unshift({
          id: `ev_sim_ci_${Date.now()}`,
          sourceProvider: 'GitHub Actions (Demo)',
          type: 'ci_check',
          label: 'CI Checks',
          status: 'failed',
          conclusion: 'failure',
          subjectCommitSha: clonedPr.headSha,
          observedAt: now,
          url: `${clonedPr.url}/checks`,
          explanation: `[Demo simulation] CI workflow failed on commit ${clonedPr.headSha.slice(0, 7)}.`,
          required: true,
          isDemoArtifact: true,
        });
      }
      clonedItem.agentExecutionState = 'failed';
      clonedItem.activity.unshift(
        makeDemoActivity(
          'verification_updated',
          `[Demo] Simulated CI failure on PR #${clonedPr.number} (${clonedPr.headSha.slice(0, 7)}).`,
        ),
      );
      return {
        workItem: clonedItem,
        pr: clonedPr,
        announcement: `Simulated CI failure on PR #${clonedPr.number}.`,
      };
    }

    case 'ci_rerun_success': {
      clonedPr.visibleChecksGreen = true;
      for (const ev of clonedItem.evidence) {
        if (ev.type === 'ci_check' || ev.type === 'unit_tests' || ev.type === 'integration_tests') {
          ev.status = 'passed';
          ev.conclusion = 'success';
          ev.subjectCommitSha = clonedPr.headSha;
          ev.observedAt = now;
          ev.explanation = `[Demo simulation] Rerun passed on commit ${clonedPr.headSha.slice(0, 7)}.`;
        }
      }
      if (!clonedItem.evidence.some((e) => e.type === 'ci_check')) {
        clonedItem.evidence.unshift({
          id: `ev_sim_ci_ok_${Date.now()}`,
          sourceProvider: 'GitHub Actions (Demo)',
          type: 'ci_check',
          label: 'CI Checks',
          status: 'passed',
          conclusion: 'success',
          subjectCommitSha: clonedPr.headSha,
          observedAt: now,
          url: `${clonedPr.url}/checks`,
          explanation: `[Demo simulation] CI rerun passed on commit ${clonedPr.headSha.slice(0, 7)}.`,
          required: true,
          isDemoArtifact: true,
        });
      }
      clonedItem.agentExecutionState = 'awaiting_verification';
      clonedItem.activity.unshift(
        makeDemoActivity(
          'verification_updated',
          `[Demo] Simulated successful CI rerun on PR #${clonedPr.number}.`,
        ),
      );
      return {
        workItem: clonedItem,
        pr: clonedPr,
        announcement: `Simulated successful CI rerun on PR #${clonedPr.number}.`,
      };
    }

    case 'new_commit': {
      const nextSha = nextShortSha(clonedPr.headSha);
      clonedPr.headSha = nextSha;
      clonedPr.visibleChecksGreen = false;
      if (clonedPr.state === 'merged') {
        clonedPr.state = 'open';
      }
      clonedItem.lastEvaluatedCommitSha = nextSha;
      clonedItem.agentExecutionState = 'awaiting_verification';
      clonedItem.activity.unshift(
        makeDemoActivity(
          'verification_invalidated',
          `[Demo] Simulated new commit ${nextSha.slice(0, 7)} on PR #${clonedPr.number}; prior head-bound verification invalidated.`,
        ),
      );
      return {
        workItem: clonedItem,
        pr: clonedPr,
        announcement: `Simulated new commit ${nextSha.slice(0, 7)} — prior verification invalidated.`,
      };
    }

    case 'complete_verification': {
      clonedPr.state = 'open';
      clonedPr.isDraft = false;
      clonedPr.visibleChecksGreen = true;
      clonedPr.reviewStatus = 'approved';
      clonedPr.mergeRequirements.policyKnown = true;
      clonedPr.mergeRequirements.changesRequested = false;
      clonedPr.mergeRequirements.hasMergeConflict = false;
      clonedPr.mergeRequirements.currentApprovals = Math.max(
        clonedPr.mergeRequirements.currentApprovals,
        clonedPr.mergeRequirements.requiredApprovals,
      );
      clonedPr.mergeRequirements.evaluatedBaseBranchContextHash =
        clonedPr.mergeRequirements.baseBranchContextHash;

      for (const reqType of clonedPr.mergeRequirements.requiredEvidenceTypes) {
        const existing = clonedItem.evidence.find((e) => e.type === reqType);
        if (existing) {
          existing.status = 'passed';
          existing.conclusion = 'success';
          existing.subjectCommitSha = clonedPr.headSha;
          existing.observedAt = now;
          existing.explanation = `[Demo simulation] Verified on commit ${clonedPr.headSha.slice(0, 7)}.`;
          if (existing.visualArtifact) {
            existing.visualArtifact.status = 'passed';
            existing.visualArtifact.commitSha = clonedPr.headSha;
          }
        } else {
          const created: EvidenceRecord = {
            id: `ev_sim_${reqType}_${Date.now()}`,
            sourceProvider: 'Helios Verification (Demo)',
            type: reqType,
            label: EVIDENCE_TYPE_LABELS[reqType],
            status: 'passed',
            conclusion: 'success',
            subjectCommitSha: clonedPr.headSha,
            observedAt: now,
            explanation: `[Demo simulation] Verified on commit ${clonedPr.headSha.slice(0, 7)}.`,
            required: true,
            isDemoArtifact: true,
          };
          clonedItem.evidence.push(created);
        }
      }

      for (const ev of clonedItem.evidence) {
        if (ev.status === 'failed' || ev.status === 'blocked' || ev.status === 'stale') {
          ev.status = 'passed';
          ev.conclusion = 'success';
          ev.subjectCommitSha = clonedPr.headSha;
          ev.observedAt = now;
          ev.explanation = `[Demo simulation] Re-verified on commit ${clonedPr.headSha.slice(0, 7)}.`;
        }
      }

      for (const criterion of clonedItem.acceptanceCriteria) {
        if (criterion.requiresHumanDecision) {
          criterion.manualChecked = true;
          criterion.manualCheckedAt = now;
        }
      }

      clonedItem.lastEvaluatedCommitSha = clonedPr.headSha;
      clonedItem.agentExecutionState = 'awaiting_verification';
      clonedItem.activity.unshift(
        makeDemoActivity(
          'verification_updated',
          `[Demo] Simulated completed verification for PR #${clonedPr.number} on commit ${clonedPr.headSha.slice(0, 7)}.`,
        ),
      );
      return {
        workItem: clonedItem,
        pr: clonedPr,
        announcement: `Simulated completed verification — PR #${clonedPr.number} is now Ready for Merge.`,
      };
    }

    case 'github_merge': {
      clonedPr.state = 'merged';
      clonedPr.isDraft = false;
      clonedPr.visibleChecksGreen = true;
      clonedItem.agentExecutionState = 'idle';
      clonedItem.activity.unshift(
        makeDemoActivity(
          'pr_merged',
          `[Demo] Simulated confirmed GitHub merge for PR #${clonedPr.number} into ${clonedPr.baseBranch}.`,
        ),
      );
      return {
        workItem: clonedItem,
        pr: clonedPr,
        announcement: `Simulated confirmed GitHub merge for PR #${clonedPr.number}.`,
      };
    }
  }
}
