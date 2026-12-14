import type {
  AgentExecutionState,
  EvidenceRecord,
  EvidenceType,
  LinkedPullRequest,
  Project,
  WorkItem,
  WorkspaceMode,
} from '@/domain/types';

/**
 * Future-compatible integration contracts designed for OpenAI Symphony-based
 * orchestration (Helios Agent Cloud) and independent Helios PR Agent verification.
 *
 * Helios Board owns user intent, priorities, acceptance criteria, and human decisions.
 * It intentionally does not depend on Elixir, Codex App Server, or a specific agent runtime.
 */

export interface ProviderCapabilities {
  providerId: string;
  displayName: string;
  mode: WorkspaceMode;
  readOnlyGitHub: boolean;
  canScheduleExecution: boolean;
  canRunIndependentVerification: boolean;
  supportedEvidenceTypes: EvidenceType[];
  supportsVisualEvidence: boolean;
  supportsServerPersistence: boolean;
}

export interface ExecutionObservation {
  workItemId: string;
  executionState: AgentExecutionState;
  observedAt: string;
  activeSessionId?: string;
  linkedPrNumber?: number;
  summary: string;
  isAvailable: boolean;
}

export interface HumanDecisionRequest {
  id: string;
  workItemId: string;
  requestedAt: string;
  prompt: string;
  rationale: string;
  options: Array<{ id: string; label: string }>;
  resolvedAt?: string;
  selectedOptionId?: string;
}

export interface WorkItemRepository {
  list(mode: WorkspaceMode): Promise<WorkItem[]>;
  getById(mode: WorkspaceMode, id: string): Promise<WorkItem | null>;
  save(mode: WorkspaceMode, item: WorkItem): Promise<WorkItem>;
  saveAll(mode: WorkspaceMode, items: WorkItem[]): Promise<void>;
  remove(mode: WorkspaceMode, id: string): Promise<void>;
}

export interface TrackerIntegration {
  readonly id: string;
  listProjects(): Promise<Project[]>;
  syncWorkItem(workItemId: string): Promise<void>;
}

export interface AgentExecutionProvider {
  readonly id: string;
  getCapabilities(): ProviderCapabilities;
  observeExecution(workItemId: string): Promise<ExecutionObservation>;
}

export interface VerificationProvider {
  readonly id: string;
  getSupportedEvidenceTypes(): EvidenceType[];
  fetchEvidenceForCommit(
    repoFullName: string,
    prNumber: number,
    headSha: string,
  ): Promise<EvidenceRecord[]>;
}

export interface GitHubConnectionStatus {
  configured: boolean;
  authenticated: boolean;
  readOnly: true;
  allowedRepos: string[];
  rateLimitRemaining: number | null;
  rateLimitResetAt: string | null;
  lastSyncedAt: string | null;
  errorMessage: string | null;
}

export interface GitHubPullRequestPage {
  items: LinkedPullRequest[];
  page: number;
  hasNextPage: boolean;
  observedAt: string;
  rateLimitRemaining: number | null;
}

export interface GitHubIntegrationAdapter {
  getStatus(signal?: AbortSignal): Promise<GitHubConnectionStatus>;
  listAuthorizedRepositories(signal?: AbortSignal): Promise<Project[]>;
  listPullRequests(
    repoFullName: string,
    options?: { state?: 'open' | 'closed' | 'all'; page?: number; signal?: AbortSignal },
  ): Promise<GitHubPullRequestPage>;
  getPullRequestDetail(
    repoFullName: string,
    prNumber: number,
    signal?: AbortSignal,
  ): Promise<{ pr: LinkedPullRequest; evidence: EvidenceRecord[] }>;
  logout(): Promise<void>;
}

export interface PersistenceAdapter<TState> {
  readonly namespace: string;
  load(): TState | null;
  save(state: TState): { ok: true } | { ok: false; error: string };
  clear(): void;
}
