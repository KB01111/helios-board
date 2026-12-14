import type {
  AcceptanceCriterion,
  AttentionItem,
  AttentionUrgencyGroup,
  Blocker,
  EvaluatedWorkItem,
  EvidenceRecord,
  LifecycleStage,
  LinkedPullRequest,
  PlanningStage,
  ReadinessEvaluation,
  ReadinessStatus,
  WorkItem,
  WorkspaceMode,
} from '@/domain/types';
import { EVIDENCE_TYPE_LABELS, PLANNING_STAGES } from '@/domain/types';

export interface StageTransitionCheck {
  allowed: boolean;
  reason?: string;
}

/**
 * Manual drag-and-drop and stage selectors may only move work items between
 * local planning stages (Idea, Ready, Building, Verifying).
 * Ready for Merge and Merged are strictly evidence- and GitHub-controlled.
 */
export function canManuallyTransitionStage(
  targetStage: LifecycleStage,
  _mode: WorkspaceMode,
  linkedPr?: LinkedPullRequest | null,
): StageTransitionCheck {
  if (linkedPr?.state === 'merged') {
    return {
      allowed: false,
      reason: 'Confirmed merged pull requests cannot be moved back to a planning stage.',
    };
  }

  if ((PLANNING_STAGES as readonly string[]).includes(targetStage)) {
    return { allowed: true };
  }

  if (targetStage === 'ready_for_merge') {
    return {
      allowed: false,
      reason:
        'Ready for Merge is evidence-controlled. Complete required checks, reviews, and verification rather than dragging manually.',
    };
  }

  return {
    allowed: false,
    reason:
      'Merged is controlled exclusively by confirmed GitHub merge state. Manual drag cannot fabricate a merge.',
  };
}

/**
 * Ensures older async responses cannot overwrite newer state.
 */
export function isAsyncResponseFresh(currentSequence: number, incomingSequence: number): boolean {
  return incomingSequence >= currentSequence;
}

/**
 * Head-bound evidence for an earlier commit SHA or earlier base-branch policy context
 * is automatically invalidated to `stale`.
 */
export function evaluateEvidenceForHead(
  evidence: EvidenceRecord[],
  pr: LinkedPullRequest | null,
  mode: WorkspaceMode,
): EvidenceRecord[] {
  const filtered =
    mode === 'live' ? evidence.filter((record) => !record.isDemoArtifact) : evidence;

  if (!pr) {
    return filtered;
  }

  const basePolicyChanged =
    pr.mergeRequirements.baseBranchContextHash !==
    pr.mergeRequirements.evaluatedBaseBranchContextHash;

  return filtered.map((record) => {
    if (record.status === 'unavailable' || record.status === 'unknown') {
      return record;
    }

    const commitMismatch =
      record.subjectCommitSha !== null && record.subjectCommitSha !== pr.headSha;

    if (commitMismatch && (record.status === 'passed' || record.status === 'pending')) {
      return {
        ...record,
        status: 'stale',
        conclusion: 'stale_new_commit',
        explanation: `Invalidated by new commit ${pr.headSha.slice(0, 7)} (was ${record.subjectCommitSha?.slice(0, 7)}). Re-verification required.`,
      };
    }

    if (basePolicyChanged && record.status === 'passed') {
      return {
        ...record,
        status: 'stale',
        conclusion: 'stale_policy_changed',
        explanation:
          'Base branch or merge policy context changed since observation. Reevaluation required.',
      };
    }

    return record;
  });
}

function evaluateCriteria(
  criteria: AcceptanceCriterion[],
  evaluatedEvidence: EvidenceRecord[],
): AcceptanceCriterion[] {
  const evidenceMap = new Map(evaluatedEvidence.map((item) => [item.id, item]));
  return criteria.map((criterion) => {
    if (!criterion.verifiedByEvidenceId) {
      return criterion;
    }
    const linked = evidenceMap.get(criterion.verifiedByEvidenceId);
    if (!linked) {
      return criterion;
    }
    if (linked.status === 'passed') {
      return { ...criterion, verificationStatus: 'verified' };
    }
    if (linked.status === 'stale') {
      return { ...criterion, verificationStatus: 'stale' };
    }
    if (linked.status === 'failed' || linked.status === 'blocked') {
      return { ...criterion, verificationStatus: 'failed' };
    }
    return { ...criterion, verificationStatus: 'unverified' };
  });
}

function buildVerificationSummary(
  evaluatedEvidence: EvidenceRecord[],
  pr: LinkedPullRequest | null,
) {
  let passed = 0;
  let failed = 0;
  let pending = 0;
  let stale = 0;
  let unknownOrUnavailable = 0;

  for (const item of evaluatedEvidence) {
    if (item.status === 'passed') passed += 1;
    else if (item.status === 'failed' || item.status === 'blocked') failed += 1;
    else if (item.status === 'pending') pending += 1;
    else if (item.status === 'stale') stale += 1;
    else unknownOrUnavailable += 1;
  }

  const requiredTypes = pr?.mergeRequirements.requiredEvidenceTypes ?? [];
  const requiredPassed = requiredTypes.filter((reqType) =>
    evaluatedEvidence.some((item) => item.type === reqType && item.status === 'passed'),
  ).length;

  return {
    passed,
    failed,
    pending,
    stale,
    unknownOrUnavailable,
    requiredTotal: requiredTypes.length,
    requiredPassed,
  };
}

/**
 * Conservative, evidence-based merge readiness and lifecycle evaluator.
 * - Never treats unknown, missing, pending, unavailable, or stale required evidence as passing.
 * - Never turns a closed unmerged PR into Merged.
 * - Never allows demo artifacts to influence live readiness.
 */
export function evaluateWorkItemReadiness(
  workItem: WorkItem,
  pr: LinkedPullRequest | null,
  mode: WorkspaceMode,
  options?: { repoAccessMissing?: boolean },
): ReadinessEvaluation {
  // Guard against demo PR contamination in live mode
  const effectivePr = mode === 'live' && pr?.isDemo ? null : pr;
  const evaluatedEvidence = evaluateEvidenceForHead(workItem.evidence, effectivePr, mode);
  const evaluatedCriteria = evaluateCriteria(workItem.acceptanceCriteria, evaluatedEvidence);
  const verificationSummary = buildVerificationSummary(evaluatedEvidence, effectivePr);
  const blockers: Blocker[] = [];

  if (options?.repoAccessMissing) {
    blockers.push({
      id: `${workItem.id}:repo_access`,
      category: 'missing_repo_access',
      severity: 'critical',
      headline: 'Repository access unavailable',
      whyItMatters: `Authorized read-only access to ${workItem.repoFullName} could not be confirmed.`,
      actionLabel: 'Check Settings',
    });
  }

  // Confirmed merged PR on GitHub -> Merged
  if (effectivePr && effectivePr.state === 'merged') {
    return {
      status: 'merged',
      effectiveStage: 'merged',
      canMergeOnGitHub: false,
      blockers,
      highestBlocker: blockers[0] ?? null,
      nextDecision: `Merged on GitHub · PR #${effectivePr.number} complete`,
      nextActionLabel: 'View PR on GitHub',
      verificationSummary,
      evaluatedEvidence,
      evaluatedCriteria,
    };
  }

  // Check criteria requiring explicit human decision
  const pendingDecisionCriteria = evaluatedCriteria.filter(
    (c) => c.requiresHumanDecision && !c.manualChecked,
  );

  // Local planning item without linked PR
  if (!effectivePr) {
    for (const criterion of pendingDecisionCriteria) {
      blockers.push({
        id: `${workItem.id}:criterion:${criterion.id}`,
        category: 'criteria_decision_required',
        severity: 'warning',
        headline: 'Acceptance criterion needs decision',
        whyItMatters: criterion.decisionPrompt ?? criterion.text,
        actionLabel: 'Review Criteria',
      });
    }

    const highestBlocker = blockers[0] ?? null;
    const nextDecisionByStage: Record<PlanningStage, string> = {
      idea:
        workItem.acceptanceCriteria.length === 0
          ? 'Local idea · Define acceptance criteria to mark Ready'
          : 'Local idea · Review scope and mark Ready',
      ready: 'Ready for implementation · Link PR once work begins',
      building: 'Implementation planned · No pull request linked yet',
      verifying: 'Awaiting pull request link to inspect verification evidence',
    };

    return {
      status: 'not_applicable',
      effectiveStage: workItem.planningStage,
      canMergeOnGitHub: false,
      blockers,
      highestBlocker,
      nextDecision: highestBlocker ? highestBlocker.headline : nextDecisionByStage[workItem.planningStage],
      nextActionLabel: highestBlocker
        ? highestBlocker.actionLabel
        : workItem.planningStage === 'idea'
          ? 'Refine & Mark Ready'
          : 'Inspect Details',
      verificationSummary,
      evaluatedEvidence,
      evaluatedCriteria,
    };
  }

  // Closed but UNMERGED PR must never appear as Merged
  if (effectivePr.state === 'closed') {
    blockers.push({
      id: `${workItem.id}:closed_unmerged`,
      category: 'closed_unmerged_pr',
      severity: 'critical',
      headline: `PR #${effectivePr.number} closed without merge`,
      whyItMatters: 'A closed pull request is never treated as merged. Reopen on GitHub or unlink.',
      actionLabel: 'Inspect PR',
    });
  }

  // Stale GitHub observation
  if (effectivePr.isStale) {
    blockers.push({
      id: `${workItem.id}:stale_github`,
      category: 'stale_github_data',
      severity: 'warning',
      headline: 'GitHub status is stale',
      whyItMatters: `Last observed PR state may be outdated for ${effectivePr.repoFullName}#${effectivePr.number}.`,
      actionLabel: 'Refresh GitHub',
    });
  }

  // Merge conflict
  if (effectivePr.mergeRequirements.hasMergeConflict) {
    blockers.push({
      id: `${workItem.id}:merge_conflict`,
      category: 'merge_conflict',
      severity: 'critical',
      headline: `Merge conflict against ${effectivePr.baseBranch}`,
      whyItMatters: 'Branch conflicts prevent clean verification and merge on GitHub.',
      actionLabel: 'Open PR on GitHub',
    });
  }

  // Changes requested
  if (effectivePr.mergeRequirements.changesRequested || effectivePr.reviewStatus === 'changes_requested') {
    blockers.push({
      id: `${workItem.id}:changes_requested`,
      category: 'changes_requested',
      severity: 'critical',
      headline: 'Changes requested in code review',
      whyItMatters: 'Reviewer requested updates before this pull request can be approved.',
      actionLabel: 'Inspect Review',
    });
  }

  // Evaluate evidence records
  const failedRecords = evaluatedEvidence.filter(
    (item) => item.status === 'failed' || item.status === 'blocked',
  );
  const staleRequiredRecords = evaluatedEvidence.filter(
    (item) => item.required && item.status === 'stale',
  );

  for (const failed of failedRecords) {
    blockers.push({
      id: `${workItem.id}:failed:${failed.id}`,
      category: 'failed_ci',
      severity: 'critical',
      headline: `${failed.label} failed`,
      whyItMatters: failed.explanation,
      actionLabel: 'Inspect Failure',
      evidenceId: failed.id,
    });
  }

  if (staleRequiredRecords.length > 0) {
    const firstStale = staleRequiredRecords[0]!;
    blockers.push({
      id: `${workItem.id}:stale:${firstStale.id}`,
      category: 'verification_invalidated',
      severity: 'critical',
      headline: `New commit ${effectivePr.headSha.slice(0, 7)} invalidated verification`,
      whyItMatters: `${staleRequiredRecords.map((r) => r.label).join(', ')} must be re-verified on current head commit.`,
      actionLabel: 'Inspect Verification',
      evidenceId: firstStale.id,
    });
  }

  // Required evidence checks
  for (const reqType of effectivePr.mergeRequirements.requiredEvidenceTypes) {
    const matching = evaluatedEvidence.filter((item) => item.type === reqType);
    const hasPassed = matching.some((item) => item.status === 'passed');
    const hasFailed = matching.some((item) => item.status === 'failed' || item.status === 'blocked');
    const hasStale = matching.some((item) => item.status === 'stale');

    if (hasPassed || hasFailed || hasStale) {
      continue;
    }

    const label = EVIDENCE_TYPE_LABELS[reqType];
    if (reqType === 'windows_runtime') {
      blockers.push({
        id: `${workItem.id}:missing:${reqType}`,
        category: 'manual_runtime_required',
        severity: 'warning',
        headline: 'Waiting for Windows runtime verification',
        whyItMatters:
          matching[0]?.explanation ??
          'Required Windows runtime check has not completed on the current commit.',
        actionLabel: 'Review Verification',
      });
    } else {
      blockers.push({
        id: `${workItem.id}:missing:${reqType}`,
        category: 'missing_verification',
        severity: 'warning',
        headline:
          reqType === 'ci_check'
            ? 'Waiting for CI checks'
            : `Waiting for ${label.toLowerCase()}`,
        whyItMatters:
          matching[0]?.explanation ??
          `Required ${label} evidence is not passing for commit ${effectivePr.headSha.slice(0, 7)}.`,
        actionLabel: 'Inspect Verification',
      });
    }
  }

  // Policy unknown -> conservative readiness MUST stay unknown
  if (!effectivePr.mergeRequirements.policyKnown) {
    blockers.push({
      id: `${workItem.id}:policy_unknown`,
      category: 'unknown_merge_requirements',
      severity: 'warning',
      headline: 'Merge requirements unknown',
      whyItMatters:
        effectivePr.mergeRequirements.policyNote ??
        'Visible checks may be green, but full branch protection and required reviews cannot be verified.',
      actionLabel: 'Verify on GitHub',
    });
  }

  // Approvals check
  if (
    effectivePr.mergeRequirements.policyKnown &&
    effectivePr.mergeRequirements.currentApprovals < effectivePr.mergeRequirements.requiredApprovals
  ) {
    const remaining =
      effectivePr.mergeRequirements.requiredApprovals - effectivePr.mergeRequirements.currentApprovals;
    blockers.push({
      id: `${workItem.id}:approvals`,
      category: 'missing_verification',
      severity: 'warning',
      headline: `Waiting for ${remaining} required review approval${remaining > 1 ? 's' : ''}`,
      whyItMatters: `${effectivePr.mergeRequirements.currentApprovals} of ${effectivePr.mergeRequirements.requiredApprovals} required approvals recorded.`,
      actionLabel: 'Open PR on GitHub',
    });
  }

  // Draft PR
  if (effectivePr.isDraft || effectivePr.state === 'draft') {
    blockers.push({
      id: `${workItem.id}:draft`,
      category: 'draft_pr',
      severity: 'info',
      headline: 'Pull request is still a draft',
      whyItMatters: 'Draft pull requests cannot be marked Ready for Merge.',
      actionLabel: 'Inspect PR',
    });
  }

  // Pending human decision acceptance criteria
  for (const criterion of pendingDecisionCriteria) {
    blockers.push({
      id: `${workItem.id}:criterion:${criterion.id}`,
      category: 'criteria_decision_required',
      severity: 'warning',
      headline: 'Acceptance criterion needs human decision',
      whyItMatters: criterion.decisionPrompt ?? criterion.text,
      actionLabel: 'Decide Criteria',
    });
  }

  // Sort blockers by severity (critical > warning > info)
  const severityOrder: Record<Blocker['severity'], number> = {
    critical: 0,
    warning: 1,
    info: 2,
  };
  blockers.sort((a, b) => severityOrder[a.severity] - severityOrder[b.severity]);

  const highestBlocker = blockers[0] ?? null;

  // Determine conservative readiness status
  let status: ReadinessStatus;
  let effectiveStage: LifecycleStage;
  let canMergeOnGitHub = false;

  if (
    effectivePr.state === 'closed' ||
    effectivePr.mergeRequirements.hasMergeConflict ||
    effectivePr.mergeRequirements.changesRequested ||
    failedRecords.length > 0
  ) {
    status = 'blocked';
    effectiveStage =
      workItem.planningStage === 'idea' || workItem.planningStage === 'ready'
        ? 'verifying'
        : workItem.planningStage;
  } else if (staleRequiredRecords.length > 0) {
    status = 'invalidated';
    effectiveStage = 'verifying';
  } else if (!effectivePr.mergeRequirements.policyKnown) {
    status = 'unknown';
    effectiveStage = workItem.planningStage === 'building' ? 'building' : 'verifying';
  } else if (blockers.length > 0) {
    status = 'pending_verification';
    effectiveStage = effectivePr.isDraft ? 'building' : 'verifying';
  } else {
    status = 'ready';
    effectiveStage = 'ready_for_merge';
    canMergeOnGitHub = true;
  }

  const nextDecision = formatNextDecision(effectivePr, status, highestBlocker, evaluatedEvidence);
  const nextActionLabel = canMergeOnGitHub
    ? 'Open PR on GitHub'
    : highestBlocker?.actionLabel ?? 'Inspect Verification';

  return {
    status,
    effectiveStage,
    canMergeOnGitHub,
    blockers,
    highestBlocker,
    nextDecision,
    nextActionLabel,
    verificationSummary,
    evaluatedEvidence,
    evaluatedCriteria,
  };
}

function formatNextDecision(
  pr: LinkedPullRequest,
  status: ReadinessStatus,
  highestBlocker: Blocker | null,
  evidence: EvidenceRecord[],
): string {
  if (status === 'ready') {
    return `All required checks passed · Ready to merge PR #${pr.number} on GitHub`;
  }

  const ciPassed = evidence.some((e) => e.type === 'ci_check' && e.status === 'passed');

  if (!highestBlocker) {
    return `Tracking PR #${pr.number} · Verification in progress`;
  }

  switch (highestBlocker.category) {
    case 'manual_runtime_required':
      return ciPassed
        ? 'CI passed · Waiting for Windows runtime verification'
        : 'Waiting for Windows runtime verification';
    case 'failed_ci':
      return `${highestBlocker.headline} · Inspect failure before merge`;
    case 'verification_invalidated':
      return `Commit ${pr.headSha.slice(0, 7)} invalidated verification · Re-verify head`;
    case 'merge_conflict':
      return `Merge conflict on ${pr.baseBranch} · Rebase required`;
    case 'changes_requested':
      return 'Changes requested · Address reviewer feedback';
    case 'unknown_merge_requirements':
      return pr.visibleChecksGreen
        ? 'Visible checks green · Merge requirements unknown'
        : 'Merge requirements unknown · Verify branch policy';
    case 'closed_unmerged_pr':
      return `PR #${pr.number} closed unmerged · Reopen or unlink`;
    case 'stale_github_data':
      return 'GitHub observation stale · Refresh PR state';
    case 'criteria_decision_required':
      return 'Acceptance criterion requires your decision';
    case 'draft_pr':
      return `Draft PR #${pr.number} · Mark ready for review when complete`;
    default:
      return ciPassed
        ? `CI passed · ${highestBlocker.headline}`
        : highestBlocker.headline;
  }
}

function classifyAttentionUrgency(blocker: Blocker): AttentionUrgencyGroup {
  switch (blocker.category) {
    case 'failed_ci':
    case 'merge_conflict':
    case 'changes_requested':
    case 'verification_invalidated':
      return 'blocking';
    case 'manual_runtime_required':
    case 'missing_verification':
    case 'unknown_merge_requirements':
    case 'criteria_decision_required':
      return 'decision_required';
    default:
      return 'lifecycle_sync';
  }
}

/**
 * Derives consolidated, deduplicated human decision inbox items.
 * Automatically resolves when the underlying blocker disappears.
 */
export function deriveAttentionItems(evaluatedItems: EvaluatedWorkItem[]): AttentionItem[] {
  const items: AttentionItem[] = [];

  for (const entry of evaluatedItems) {
    const actionableBlockers = entry.evaluation.blockers.filter((b) => b.category !== 'draft_pr');
    if (actionableBlockers.length === 0) {
      continue;
    }

    const primaryBlocker = actionableBlockers[0]!;
    const relatedBlockers = actionableBlockers.slice(1);

    items.push({
      id: `attn:${entry.workItem.id}`,
      workItemId: entry.workItem.id,
      displayKey: entry.workItem.displayKey,
      workItemTitle: entry.workItem.title,
      repoFullName: entry.workItem.repoFullName,
      prNumber: entry.pr?.number ?? null,
      prUrl: entry.pr?.url ?? null,
      urgencyGroup: classifyAttentionUrgency(primaryBlocker),
      primaryBlocker,
      relatedBlockers,
      effectiveStage: entry.evaluation.effectiveStage,
      updatedAt: entry.workItem.updatedAt,
    });
  }

  const groupRank: Record<AttentionUrgencyGroup, number> = {
    blocking: 0,
    decision_required: 1,
    lifecycle_sync: 2,
  };

  return items.sort((a, b) => {
    const groupDiff = groupRank[a.urgencyGroup] - groupRank[b.urgencyGroup];
    if (groupDiff !== 0) return groupDiff;
    return b.updatedAt.localeCompare(a.updatedAt);
  });
}
