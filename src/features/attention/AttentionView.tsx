import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  ArrowsClockwise,
  ArrowUpRight,
  CheckCircle,
  GitPullRequest,
  Info,
  Warning,
  WarningOctagon,
} from '@phosphor-icons/react';
import type { AttentionItem, AttentionUrgencyGroup } from '@/domain/types';
import { useAttentionItems } from '@/hooks/useEvaluatedBoard';
import { useWorkspaceStore } from '@/store/useWorkspaceStore';
import { useGitHubIntegration } from '@/hooks/useGitHubIntegration';
import { shortRepoName } from '@/features/board/StageVisuals';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';

const GROUP_META: Record<
  AttentionUrgencyGroup,
  { title: string; icon: typeof WarningOctagon; tone: string }
> = {
  blocking: {
    title: 'Blocking merge & verification',
    icon: WarningOctagon,
    tone: 'text-[var(--helios-danger)]',
  },
  decision_required: {
    title: 'Decisions & verification needed',
    icon: Warning,
    tone: 'text-[var(--helios-warning)]',
  },
  lifecycle_sync: {
    title: 'Lifecycle & sync exceptions',
    icon: Info,
    tone: 'text-[var(--helios-accent-ink)]',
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
      {/* Distilled Header */}
      <div className="flex h-[56px] shrink-0 items-center justify-between gap-3 px-5">
        <div className="flex items-baseline gap-2.5">
          <h1 className="text-[16px] font-semibold tracking-[-0.02em]">Needs Attention</h1>
          <span className="font-mono text-[12px] text-[var(--helios-text-muted)]">
            {attentionItems.length}
          </span>
        </div>

        {mode === 'live' && (
          <Button
            variant="ghost"
            size="sm"
            onClick={refreshLiveGitHub}
            disabled={syncing}
            className="h-8.5 gap-1.5 rounded-full px-3 text-[12.5px] text-[var(--helios-text-secondary)] hover:bg-[var(--helios-surface)]"
          >
            <ArrowsClockwise className={cn('h-4 w-4', syncing && 'animate-spin')} />
            Refresh
          </Button>
        )}
      </div>

      {/* Distilled Single-Column Stream (no outer box cages, pure hairline rows) */}
      <div className="min-h-0 flex-1 overflow-y-auto px-5 pt-2 pb-10">
        <div className="mx-auto max-w-[840px] space-y-8">
          <p className="max-w-[64ch] text-[13px] leading-[19px] text-[var(--helios-text-secondary)]">
            Blockers and decisions requiring your input. Items clear automatically once resolved.
          </p>

          {attentionItems.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-[var(--helios-border)] bg-[var(--helios-surface)] px-6 py-14 text-center">
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--helios-success-bg)] text-[var(--helios-success)]">
                <CheckCircle weight="fill" className="h-6 w-6" />
              </div>
              <h2 className="mt-3.5 text-[15px] font-semibold text-[var(--helios-text-primary)]">
                All clear
              </h2>
              <p className="mt-1 max-w-sm text-[13px] leading-[19px] text-[var(--helios-text-secondary)]">
                No work items are waiting on your decision right now.
              </p>
              <Button
                size="sm"
                onClick={() => openNewIdea('idea')}
                className="mt-5 h-9 rounded-full bg-[var(--helios-accent)] px-4 text-[13px] text-[var(--helios-accent-foreground)] hover:bg-[var(--helios-accent-hover)]"
              >
                New Idea
              </Button>
            </div>
          ) : (
            GROUPS_ORDER.map((groupKey) => {
              const rows = grouped.get(groupKey) ?? [];
              if (rows.length === 0) return null;
              const meta = GROUP_META[groupKey];
              const GroupIcon = meta.icon;

              return (
                <section key={groupKey} aria-label={meta.title} className="space-y-2">
                  <div className="flex items-center gap-2 pb-1">
                    <GroupIcon weight="duotone" className={cn('h-4 w-4 shrink-0', meta.tone)} />
                    <h2 className="text-[13.5px] font-semibold tracking-[-0.01em] text-[var(--helios-text-primary)]">
                      {meta.title}
                    </h2>
                    <span className="font-mono text-[11.5px] text-[var(--helios-text-muted)]">
                      {rows.length}
                    </span>
                  </div>

                  <div className="divide-y divide-[var(--helios-border)] border-t border-b border-[var(--helios-border)]">
                    {rows.map((item) => (
                      <article
                        key={item.id}
                        data-testid={`attention-item-${item.workItemId}`}
                        className="group flex flex-col gap-3 py-4 transition-colors sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="min-w-0 flex-1 space-y-1">
                          {/* Primary Work Item Title + Quiet Key */}
                          <div className="flex flex-wrap items-baseline gap-2">
                            <button
                              type="button"
                              onClick={() => navigate(`/board/item/${item.workItemId}`)}
                              className="text-left text-[14px] font-medium tracking-[-0.01em] text-[var(--helios-text-primary)] hover:underline"
                            >
                              {item.workItemTitle}
                            </button>
                            <span className="font-mono text-[11.5px] text-[var(--helios-text-muted)]">
                              {item.displayKey}
                            </span>
                          </div>

                          {/* Blocker Reason — concise inline semantic cue */}
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12.5px]">
                            <span
                              className={cn(
                                'font-medium',
                                item.primaryBlocker.severity === 'critical'
                                  ? 'text-[var(--helios-danger)]'
                                  : 'text-[var(--helios-warning)]',
                              )}
                            >
                              {item.primaryBlocker.headline}
                            </span>
                            <span className="text-[var(--helios-text-muted)]">·</span>
                            <span className="text-[var(--helios-text-secondary)]">
                              {item.primaryBlocker.whyItMatters}
                            </span>
                          </div>

                          {/* Subtle Metadata */}
                          <div className="flex flex-wrap items-center gap-2 pt-0.5 font-mono text-[11px] text-[var(--helios-text-muted)]">
                            <span>{shortRepoName(item.repoFullName)}</span>
                            {item.prNumber && (
                              <>
                                <span>·</span>
                                <span className="inline-flex items-center gap-1">
                                  <GitPullRequest className="h-3 w-3" />
                                  #{item.prNumber}
                                </span>
                              </>
                            )}
                            {item.relatedBlockers.length > 0 && (
                              <>
                                <span>·</span>
                                <span>+{item.relatedBlockers.length} related</span>
                              </>
                            )}
                          </div>
                        </div>

                        {/* One Clear Action + Quiet Icon Link to GitHub */}
                        <div className="flex shrink-0 items-center gap-1.5">
                          {item.prUrl && (
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Button
                                  asChild
                                  variant="ghost"
                                  size="icon"
                                  className="h-8.5 w-8.5 rounded-full text-[var(--helios-text-muted)] hover:bg-[var(--helios-surface)] hover:text-[var(--helios-text-primary)]"
                                >
                                  <a
                                    href={item.prUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    aria-label={`Open PR #${item.prNumber} on GitHub`}
                                  >
                                    <ArrowUpRight className="h-4 w-4" />
                                  </a>
                                </Button>
                              </TooltipTrigger>
                              <TooltipContent side="bottom">Open on GitHub</TooltipContent>
                            </Tooltip>
                          )}
                          <Button
                            size="sm"
                            variant={item.urgencyGroup === 'blocking' ? 'default' : 'outline'}
                            onClick={() => navigate(`/board/item/${item.workItemId}`)}
                            className={cn(
                              'h-8.5 gap-1.5 rounded-full px-3.5 text-[12.5px] font-medium',
                              item.urgencyGroup === 'blocking'
                                ? 'bg-[var(--helios-accent)] text-[var(--helios-accent-foreground)] hover:bg-[var(--helios-accent-hover)]'
                                : 'border-[var(--helios-border-strong)] bg-[var(--helios-surface)] text-[var(--helios-text-primary)] hover:bg-[var(--helios-surface-hover)]',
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
