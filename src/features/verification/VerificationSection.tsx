import {
  ArrowUpRight,
  Question,
  SealCheck,
  ShieldWarning,
} from '@phosphor-icons/react';
import {
  EVIDENCE_TYPES,
  EVIDENCE_TYPE_LABELS,
  type EvidenceRecord,
  type LinkedPullRequest,
  type ReadinessEvaluation,
  type WorkspaceMode,
} from '@/domain/types';
import {
  EvidenceStatusGlyph,
  evidenceStatusLabel,
  evidenceStatusTone,
} from '@/features/board/StageVisuals';
import { VisualComparisonPanel } from '@/features/verification/VisualComparisonPanel';
import { cn } from '@/lib/utils';

interface VerificationSectionProps {
  evaluation: ReadinessEvaluation;
  pr: LinkedPullRequest | null;
  mode: WorkspaceMode;
}

export function VerificationSection({ evaluation, pr, mode }: VerificationSectionProps) {
  const { evaluatedEvidence, verificationSummary } = evaluation;
  const visualRecords = evaluatedEvidence.filter(
    (record) => record.visualArtifact && (mode === 'demo' || !record.visualArtifact.isDemoSample),
  );

  const observedByType = new Map<string, EvidenceRecord[]>();
  for (const record of evaluatedEvidence) {
    const existing = observedByType.get(record.type) ?? [];
    existing.push(record);
    observedByType.set(record.type, existing);
  }

  const unavailableFutureTypes = EVIDENCE_TYPES.filter((type) => !observedByType.has(type));

  return (
    <div className="space-y-6">
      {/* Conservative Merge Readiness Summary */}
      <div className="rounded-2xl border border-[var(--helios-border)] bg-[var(--helios-surface)] p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            {evaluation.status === 'ready' || evaluation.status === 'merged' ? (
              <SealCheck weight="fill" className="mt-0.5 h-5 w-5 shrink-0 text-[var(--helios-success)]" />
            ) : evaluation.status === 'blocked' || evaluation.status === 'invalidated' ? (
              <ShieldWarning weight="fill" className="mt-0.5 h-5 w-5 shrink-0 text-[var(--helios-danger)]" />
            ) : (
              <Question weight="duotone" className="mt-0.5 h-5 w-5 shrink-0 text-[var(--helios-warning)]" />
            )}
            <div>
              <div className="text-[13.5px] font-semibold text-[var(--helios-text-primary)]">
                {evaluation.status === 'ready'
                  ? 'Verified · Ready for Merge on GitHub'
                  : evaluation.status === 'merged'
                    ? 'Merged on GitHub'
                    : evaluation.status === 'unknown'
                      ? 'Readiness Unknown — Policy Unverified'
                      : evaluation.status === 'invalidated'
                        ? 'Verification Invalidated by New Commit'
                        : evaluation.status === 'blocked'
                          ? 'Merge Blocked by Verification or Review'
                          : pr
                            ? 'Verification In Progress'
                            : 'No Pull Request Linked'}
              </div>
              <p className="mt-0.5 text-[12.5px] leading-[18px] text-[var(--helios-text-secondary)]">
                {evaluation.nextDecision}
              </p>
            </div>
          </div>

          {pr && (
            <span className="shrink-0 rounded-full bg-[var(--helios-column)] px-2.5 py-0.5 font-mono text-[11px] text-[var(--helios-text-secondary)]">
              {pr.headSha.slice(0, 7)}
            </span>
          )}
        </div>

        {pr && (
          <div className="mt-3.5 flex flex-wrap gap-4 border-t border-[var(--helios-border)] pt-3 font-mono text-[11.5px] text-[var(--helios-text-muted)]">
            <span>
              Required: <strong className="font-medium text-[var(--helios-text-primary)]">{verificationSummary.requiredPassed}/{verificationSummary.requiredTotal}</strong> passed
            </span>
            <span>
              Policy: <strong className="font-medium text-[var(--helios-text-primary)]">{pr.mergeRequirements.policyKnown ? 'Known' : 'Unknown'}</strong>
            </span>
            <span>
              Approvals: <strong className="font-medium text-[var(--helios-text-primary)]">{pr.mergeRequirements.currentApprovals}/{pr.mergeRequirements.requiredApprovals}</strong>
            </span>
          </div>
        )}
      </div>

      {/* Visual Verification Artifacts — elevated above evidence list when present */}
      {visualRecords.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-[13px] font-semibold text-[var(--helios-text-primary)]">
            Visual verification
          </h3>
          {visualRecords.map((record) =>
            record.visualArtifact ? (
              <VisualComparisonPanel key={record.visualArtifact.id} artifact={record.visualArtifact} />
            ) : null,
          )}
        </div>
      )}

      {/* Observed Verification Records */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-[13px] font-semibold text-[var(--helios-text-primary)]">
            Observed evidence ({evaluatedEvidence.length})
          </h3>
          {mode === 'demo' && (
            <span className="text-[11.5px] font-medium text-[var(--helios-accent-ink)]">
              Demo fixtures
            </span>
          )}
        </div>

        {evaluatedEvidence.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[var(--helios-border-strong)] bg-[var(--helios-column)] px-4 py-6 text-center text-[12.5px] text-[var(--helios-text-muted)]">
            No verification observations recorded for this work item yet.
          </div>
        ) : (
          <div className="divide-y divide-[var(--helios-border)] overflow-hidden rounded-2xl border border-[var(--helios-border)] bg-[var(--helios-surface)]">
            {evaluatedEvidence.map((record) => (
              <div key={record.id} className="flex items-start justify-between gap-3 p-3.5">
                <div className="flex min-w-0 items-start gap-2.5">
                  <EvidenceStatusGlyph status={record.status} className="mt-0.5" />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[13px] font-medium text-[var(--helios-text-primary)]">
                        {record.label}
                      </span>
                      {record.required && (
                        <span className="rounded-full bg-[var(--helios-column)] px-2 py-0.5 text-[10.5px] text-[var(--helios-text-muted)]">
                          Required
                        </span>
                      )}
                      {record.subjectCommitSha && (
                        <span className="font-mono text-[11px] text-[var(--helios-text-muted)]">
                          @{record.subjectCommitSha.slice(0, 7)}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-[12.5px] leading-[18px] text-[var(--helios-text-secondary)]">
                      {record.explanation}
                    </p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-2 font-mono text-[11px] text-[var(--helios-text-muted)]">
                      <span>{record.sourceProvider}</span>
                      {record.observedAt && (
                        <>
                          <span>·</span>
                          <span>{new Date(record.observedAt).toLocaleString()}</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <span
                    className={cn(
                      'rounded-full px-2 py-0.5 text-[11px] font-medium',
                      evidenceStatusTone(record.status),
                    )}
                  >
                    {evidenceStatusLabel(record.status)}
                  </span>
                  {record.url && (
                    <a
                      href={record.url}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={`Open ${record.label} details`}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-[var(--helios-text-muted)] transition-colors hover:bg-[var(--helios-column)] hover:text-[var(--helios-text-primary)]"
                    >
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Future-Compatible Unavailable Verification Providers */}
      <div className="space-y-3 border-t border-[var(--helios-border)] pt-5">
        <h3 className="text-[13px] font-semibold text-[var(--helios-text-primary)]">
          Unconnected verification providers
        </h3>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {unavailableFutureTypes.map((type) => (
            <div
              key={type}
              className="flex items-center justify-between rounded-xl border border-[var(--helios-border)] bg-[var(--helios-column)] px-3 py-2.5 text-[12.5px]"
            >
              <span className="text-[var(--helios-text-secondary)]">
                {EVIDENCE_TYPE_LABELS[type]}
              </span>
              <span className="font-mono text-[11px] text-[var(--helios-unknown)]">
                Unavailable
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
