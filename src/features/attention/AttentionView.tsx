import { useNavigate } from 'react-router-dom';
import {
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  GitPullRequest,
  Info,
  RefreshCw,
} from 'lucide-react';
import type { AttentionItem, AttentionUrgencyGroup } from '@/domain/types';
import { useAttentionItems } from '@/hooks/useEvaluatedBoard';
import { useWorkspaceStore } from '@/store/useWorkspaceStore';
import { useGitHubIntegration } from '@/hooks/useGitHubIntegration';
import { shortRepoName } from '@/features/board/StageVisuals';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

const GROUP_META: Record<
  AttentionUrgencyGroup,
  { title: string; subtitle: string; icon: typeof AlertOctagon; tone: string }
> = {
  blocking: {
    title: 'Blocking Merge & Verification Failures',
    subtitle: 'Failed CI, merge conflicts, changes requested, or invalidated verification.',
    icon: AlertOctagon,
    tone: 'text-[var(--helios-danger)]',
  },
  decision_required: {
    title: 'Verification & Human Decisions Needed',
    subtitle: 'Missing runtime tests, unknown merge requirements, or acceptance criteria awaiting decision.',
    icon: AlertTriangle,
    tone: 'text-[var(--helios-warning)]',
  },
  lifecycle_sync: {
    title: 'Lifecycle & Sync Exceptions',
    subtitle: 'Closed unmerged pull requests, stale GitHub state, or repository access gaps.',
    icon: Info,
    tone: 'text-[var(--helios-info)]',
  },
};

const GROUPS_ORDER: AttentionUrgencyGroup[] = [
  'blocking',
  'decision_required',
  'lifecycle_sync',
];

export function AttentionView() {
  const navigate = useNavigate();
  const mode = useWorkspaceStore((s) => s.mode);
  const openNewIdea = useWorkspaceStore((s) => s.openNewIdea);
  const attentionItems = useAttentionItems();
  const { syncing, refreshLiveGitHub } = useGitHubIntegration();

  const grouped = new Map<AttentionUrgencyGroup, AttentionItem[]>(
    GROUPS_ORDER.map((g) => [g, []]),
  );
  for (const item of attentionItems) {
    grouped.get(item.urgencyGroup)?.push(item);
  }

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col overflow-hidden">
      {/* Header */}
      <div className="flex h-[52px] shrink-0 items-center justify-between gap-3 border-b border-[var(--helios-border)] bg-[var(--helios-canvas)] px-4">
        <div className="flex items-center gap-2.5">
          <h1 className="text-[15px] font-semibold tracking-[-0.015em]">Needs Attention</h1>
          <span className="rounded bg-[var(--helios-column)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--helios-text-muted)]">
            {attentionItems.length}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {mode === 'live' && (
            <Button
              variant="outline"
              size="sm"
              onClick={refreshLiveGitHub}
              disabled={syncing}
              className="h-8 gap-1.5 text-[12px]"
            >
              <RefreshCw className={cn('h-3.5 w-3.5', syncing && 'animate-spin')} />
              Refresh GitHub
            </Button>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate('/board')}
            className="h-8 text-[12px]"
          >
            View Board
          </Button>
        </div>
      </div>

      {/* Focused Single-Column Decision Stream */}
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-6">
        <div className="mx-auto max-w-[900px] space-y-6">
          <div className="flex flex-col gap-1">
            <p className="text-[13px] text-[var(--helios-text-secondary)]">
              Human decision inbox — consolidated blockers and decisions requiring your involvement right now.
              Items clear automatically once their underlying condition is resolved.
            </p>
          </div>

          {attentionItems.length === 0 ? (
            /* Calm Empty State */
            <div className="flex flex-col items-center justify-center rounded-xl border border-[var(--helios-border)] bg-[var(--helios-surface)] px-6 py-14 text-center">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--helios-success-bg)] text-[var(--helios-success)]">
                <CheckCircle2 className="h-5 w-5" />
              </div>
              <h2 className="mt-3 text-[15px] font-semibold text-[var(--helios-text-primary)]">
                Nothing needs your decision right now
              </h2>
              <p className="mt-1.5 max-w-md text-[13px] leading-[19px] text-[var(--helios-text-secondary)]">
                All tracked work items either have clear paths forward, are ready to merge on GitHub,
                or are waiting cleanly on local planning.
              </p>
              <div className="mt-5 flex items-center gap-2">
                <Button variant="outline" size="sm" onClick={() => navigate('/board')}>
                  Return to Board
                </Button>
                <Button
                  size="sm"
                  onClick={() => openNewIdea('idea')}
                  className="bg-[var(--helios-accent)] text-[var(--helios-accent-foreground)] hover:bg-[var(--helios-accent-hover)]"
                >
                  Capture New Idea
                </Button>
              </div>
            </div>
          ) : (
            GROUPS_ORDER.map((groupKey) => {
              const rows = grouped.get(groupKey) ?? [];
              if (rows.length === 0) return null;
              const meta = GROUP_META[groupKey];
              const GroupIcon = meta.icon;

              return (
                <section key={groupKey} aria-label={meta.title} className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <GroupIcon className={cn('h-4 w-4 shrink-0', meta.tone)} />
                      <h2 className="text-[13px] font-semibold text-[var(--helios-text-primary)]">
                        {meta.title}
                      </h2>
                      <span className="rounded bg-[var(--helios-column)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--helios-text-muted)]">
                        {rows.length}
                      </span>
                    </div>
                  </div>

                  <div className="divide-y divide-[var(--helios-border)] overflow-hidden rounded-xl border border-[var(--helios-border)] bg-[var(--helios-surface)]">
                    {rows.map((item) => (
                      <article
                        key={item.id}
                        data-testid={`attention-item-${item.workItemId}`}
                        className="flex flex-col gap-3 p-4 transition-colors duration-150 hover:bg-[var(--helios-surface-hover)] sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="min-w-0 flex-1 space-y-1">
                          {/* What happened */}
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={cn(
                                'rounded px-1.5 py-0.5 font-mono text-[10.5px] font-medium',
                                item.primaryBlocker.severity === 'critical'
                                  ? 'bg-[var(--helios-danger-bg)] text-[var(--helios-danger)]'
                                  : 'bg-[var(--helios-warning-bg)] text-[var(--helios-warning)]',
                              )}
                            >
                              {item.primaryBlocker.headline}
                            </span>
                            {item.relatedBlockers.length > 0 && (
                              <span className="font-mono text-[11px] text-[var(--helios-text-muted)]">
                                +{item.relatedBlockers.length} related
                              </span>
                            )}
                          </div>

                          {/* Affected work item & PR */}
                          <div className="flex flex-wrap items-center gap-1.5 text-[13.5px] font-medium text-[var(--helios-text-primary)]">
                            <span className="font-mono text-[11.5px] text-[var(--helios-text-muted)]">
                              {item.displayKey}
                            </span>
                            <span>{item.workItemTitle}</span>
                          </div>

                          {/* Why it matters */}
                          <p className="text-[12.5px] leading-[18px] text-[var(--helios-text-secondary)]">
                            {item.primaryBlocker.whyItMatters}
                          </p>

                          {/* Repository & PR metadata */}
                          <div className="flex flex-wrap items-center gap-2 pt-0.5 font-mono text-[11px] text-[var(--helios-text-muted)]">
                            <span>{shortRepoName(item.repoFullName)}</span>
                            {item.prNumber && (
                              <>
                                <span>·</span>
                                <span className="inline-flex items-center gap-1 text-[var(--helios-text-secondary)]">
                                  <GitPullRequest className="h-3 w-3" />
                                  PR #{item.prNumber}
                                </span>
                              </>
                            )}
                          </div>
                        </div>

                        {/* Available Actions */}
                        <div className="flex shrink-0 items-center gap-2">
                          {item.prUrl && (
                            <Button
                              asChild
                              variant="outline"
                              size="sm"
                              className="h-8 gap-1.5 text-[12px]"
                            >
                              <a href={item.prUrl} target="_blank" rel="noreferrer">
                                <ExternalLink className="h-3.5 w-3.5" />
                                GitHub
                              </a>
                            </Button>
                          )}
                          <Button
                            size="sm"
                            variant={item.urgencyGroup === 'blocking' ? 'default' : 'outline'}
                            onClick={() => navigate(`/board/item/${item.workItemId}`)}
                            className={cn(
                              'h-8 gap-1.5 text-[12px] font-medium',
                              item.urgencyGroup === 'blocking'
                                ? 'bg-[var(--helios-accent)] text-[var(--helios-accent-foreground)] hover:bg-[var(--helios-accent-hover)]'
                                : 'border-[var(--helios-border-strong)] bg-[var(--helios-column)] text-[var(--helios-text-primary)] hover:bg-[var(--helios-surface-hover)]',
                            )}
                          >
                            <span>{item.primaryBlocker.actionLabel}</span>
                            <ArrowRight className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </article>
                    ))}
                  </div>
                </section>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
