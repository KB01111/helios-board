import { z } from 'zod';
import type { CloudJob } from '@/integrations/agent-cloud/client';

export type WorkspaceMode = 'demo' | 'live';

export const LIFECYCLE_STAGES = [
  'idea',
  'ready',
  'building',
  'verifying',
  'ready_for_merge',
  'merged',
] as const;

export type LifecycleStage = (typeof LIFECYCLE_STAGES)[number];

export const PLANNING_STAGES = ['idea', 'ready', 'building', 'verifying'] as const;
export type PlanningStage = (typeof PLANNING_STAGES)[number];

export const PRIORITIES = ['urgent', 'high', 'medium', 'low'] as const;
export type Priority = (typeof PRIORITIES)[number];

export type AgentExecutionState =
  | 'idle'
  | 'queued'
  | 'running'
  | 'awaiting_verification'
  | 'paused'
  | 'failed'
  | 'unavailable';

export type PullRequestState = 'open' | 'draft' | 'closed' | 'merged';

export const EVIDENCE_TYPES = [
  'ci_check',
  'unit_tests',
  'integration_tests',
  'code_review',
  'external_review',
  'sandbox_verification',
  'windows_runtime',
  'visual_regression',
  'accessibility',
] as const;

export type EvidenceType = (typeof EVIDENCE_TYPES)[number];

export type EvidenceStatus =
  | 'unknown'
  | 'pending'
  | 'failed'
  | 'passed'
  | 'stale'
  | 'blocked'
  | 'unavailable';

export interface VisualComparisonArtifact {
  id: string;
  label: string;
  isDemoSample: boolean;
  viewport: 'desktop' | 'mobile';
  beforeTitle: string;
  afterTitle: string;
  beforeCaption: string;
  afterCaption: string;
  diffSummary: string;
  commitSha: string;
  capturedAt: string;
  status: EvidenceStatus;
  variant: 'gpu-animation' | 'mobile-nav' | 'visual-diff';
}

export interface EvidenceRecord {
  id: string;
  sourceProvider: string;
  type: EvidenceType;
  label: string;
  status: EvidenceStatus;
  conclusion: string;
  subjectCommitSha: string | null;
  observedAt: string | null;
  url?: string;
  explanation: string;
  required: boolean;
  isDemoArtifact?: boolean;
  visualArtifact?: VisualComparisonArtifact;
}

export interface AcceptanceCriterion {
  id: string;
  text: string;
  manualChecked: boolean;
  manualCheckedAt?: string;
  verificationStatus: 'unverified' | 'verified' | 'failed' | 'stale';
  verifiedByEvidenceId?: string;
  requiresHumanDecision?: boolean;
  decisionPrompt?: string;
}

export interface MergeRequirements {
  policyKnown: boolean;
  policyNote?: string;
  requiredEvidenceTypes: EvidenceType[];
  requiredApprovals: number;
  currentApprovals: number;
  changesRequested: boolean;
  hasMergeConflict: boolean;
  baseBranchContextHash: string;
  evaluatedBaseBranchContextHash: string;
}

export interface LinkedPullRequest {
  id: string;
  number: number;
  repoFullName: string;
  title: string;
  state: PullRequestState;
  isDraft: boolean;
  headBranch: string;
  baseBranch: string;
  headSha: string;
  author: string;
  url: string;
  createdAt: string;
  updatedAt: string;
  observedAt: string;
  isStale?: boolean;
  reviewStatus: 'approved' | 'changes_requested' | 'review_required' | 'unknown';
  visibleChecksGreen: boolean;
  mergeRequirements: MergeRequirements;
  isDemo?: boolean;
}

export type ActivityEventKind =
  | 'created'
  | 'stage_changed'
  | 'criteria_updated'
  | 'pr_linked'
  | 'pr_unlinked'
  | 'github_refreshed'
  | 'verification_invalidated'
  | 'verification_updated'
  | 'pr_merged'
  | 'details_edited';

export interface ActivityEvent {
  id: string;
  timestamp: string;
  actor: 'user' | 'github' | 'verification' | 'demo_simulator';
  kind: ActivityEventKind;
  summary: string;
  details?: string;
}

export interface Project {
  id: string;
  name: string;
  repoFullName: string;
  description: string;
  defaultBaseBranch: string;
  isDemo?: boolean;
}

export interface WorkItem {
  id: string;
  displayKey: string;
  projectId: string;
  repoFullName: string;
  title: string;
  objective: string;
  description: string;
  priority: Priority;
  planningStage: PlanningStage;
  order: number;
  agentExecutionState: AgentExecutionState;
  linkedPrId: string | null;
  acceptanceCriteria: AcceptanceCriterion[];
  evidence: EvidenceRecord[];
  activity: ActivityEvent[];
  createdAt: string;
  updatedAt: string;
  lastEvaluatedCommitSha: string | null;
  lastAsyncSequence: number;
  isDemo?: boolean;
}

export type BlockerCategory =
  | 'failed_ci'
  | 'missing_verification'
  | 'manual_runtime_required'
  | 'changes_requested'
  | 'merge_conflict'
  | 'unknown_merge_requirements'
  | 'verification_invalidated'
  | 'closed_unmerged_pr'
  | 'missing_repo_access'
  | 'stale_github_data'
  | 'criteria_decision_required'
  | 'draft_pr';

export type BlockerSeverity = 'critical' | 'warning' | 'info';

export interface Blocker {
  id: string;
  category: BlockerCategory;
  severity: BlockerSeverity;
  headline: string;
  whyItMatters: string;
  actionLabel: string;
  evidenceId?: string;
}

export type ReadinessStatus =
  | 'not_applicable'
  | 'blocked'
  | 'invalidated'
  | 'pending_verification'
  | 'unknown'
  | 'ready'
  | 'merged';

export interface ReadinessEvaluation {
  status: ReadinessStatus;
  effectiveStage: LifecycleStage;
  canMergeOnGitHub: boolean;
  blockers: Blocker[];
  highestBlocker: Blocker | null;
  nextDecision: string;
  nextActionLabel: string;
  verificationSummary: {
    passed: number;
    failed: number;
    pending: number;
    stale: number;
    unknownOrUnavailable: number;
    requiredTotal: number;
    requiredPassed: number;
  };
  evaluatedEvidence: EvidenceRecord[];
  evaluatedCriteria: AcceptanceCriterion[];
}

export interface EvaluatedWorkItem {
  workItem: WorkItem;
  project: Project | undefined;
  pr: LinkedPullRequest | null;
  evaluation: ReadinessEvaluation;
  cloudJob?: CloudJob;
}

export type AttentionUrgencyGroup = 'blocking' | 'decision_required' | 'lifecycle_sync';

export interface AttentionItem {
  id: string;
  workItemId: string;
  displayKey: string;
  workItemTitle: string;
  repoFullName: string;
  prNumber: number | null;
  prUrl: string | null;
  urgencyGroup: AttentionUrgencyGroup;
  primaryBlocker: Blocker;
  relatedBlockers: Blocker[];
  effectiveStage: LifecycleStage;
  updatedAt: string;
}

export const STAGE_METADATA: Record<
  LifecycleStage,
  {
    label: string;
    shortLabel: string;
    description: string;
    evidenceControlled: boolean;
  }
> = {
  idea: {
    label: 'Idea',
    shortLabel: 'Idea',
    description: 'Captured intent awaiting clear objective and acceptance criteria.',
    evidenceControlled: false,
  },
  ready: {
    label: 'Ready',
    shortLabel: 'Ready',
    description: 'Scoped and eligible for implementation once scheduled.',
    evidenceControlled: false,
  },
  building: {
    label: 'Building',
    shortLabel: 'Building',
    description: 'Implementation underway or actively planned locally.',
    evidenceControlled: false,
  },
  verifying: {
    label: 'Verifying',
    shortLabel: 'Verifying',
    description: 'Pull request or implementation under active CI and independent verification.',
    evidenceControlled: false,
  },
  ready_for_merge: {
    label: 'Ready for Merge',
    shortLabel: 'Ready to Merge',
    description: 'All known required checks, reviews, and verification evidence passed for current head.',
    evidenceControlled: true,
  },
  merged: {
    label: 'Merged',
    shortLabel: 'Merged',
    description: 'Confirmed merged pull request on GitHub.',
    evidenceControlled: true,
  },
};

export const EVIDENCE_TYPE_LABELS: Record<EvidenceType, string> = {
  ci_check: 'CI Checks',
  unit_tests: 'Unit Tests',
  integration_tests: 'Integration Tests',
  code_review: 'Independent Code Review',
  external_review: 'External Review Findings',
  sandbox_verification: 'Sandbox Verification',
  windows_runtime: 'Windows Runtime Verification',
  visual_regression: 'Visual Regression',
  accessibility: 'Accessibility Check',
};

export const PRIORITY_LABELS: Record<Priority, string> = {
  urgent: 'Urgent',
  high: 'High',
  medium: 'Medium',
  low: 'Low',
};

export const createWorkItemInputSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(140),
  objective: z.string().trim().max(400).default(''),
  description: z.string().trim().max(4000).default(''),
  projectId: z.string().min(1),
  priority: z.enum(PRIORITIES).default('medium'),
  planningStage: z.enum(['idea', 'ready']).default('idea'),
  acceptanceCriteria: z.array(z.string().trim().min(1)).default([]),
  linkedPrId: z.string().nullable().default(null),
});

export type CreateWorkItemInput = z.infer<typeof createWorkItemInputSchema>;
