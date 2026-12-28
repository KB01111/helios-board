import { memo } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  Clock,
  DotsSixVertical,
  DotsThree,
  GitMerge,
  GitPullRequest,
  SealCheck,
  Warning,
  XCircle,
} from '@phosphor-icons/react';
import type { EvaluatedWorkItem, PlanningStage } from '@/domain/types';
import { PLANNING_STAGES, STAGE_METADATA } from '@/domain/types';
import { PriorityIndicator, shortRepoName } from '@/features/board/StageVisuals';
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuLabel,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from '@/components/ui/context-menu';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import { cloudJobLabel } from '@/integrations/agent-cloud/client';

interface KanbanCardProps {
  item: EvaluatedWorkItem;
  density: 'comfortable' | 'compact';
  showEvidenceSummary: boolean;
  isSelected?: boolean;
  isOverlay?: boolean;
  disableDrag?: boolean;
  onOpen: (workItemId: string, triggerEl?: HTMLElement | null) => void;
  onMoveStage: (workItemId: string, stage: PlanningStage) => void;
  onReorder: (workItemId: string, direction: 'up' | 'down') => void;
}

export const KanbanCard = memo(function KanbanCard({
  item,
  density,
  showEvidenceSummary,
  isSelected = false,
  isOverlay = false,
  disableDrag = false,
  onOpen,
  onMoveStage,
  onReorder,
}: KanbanCardProps) {
  const { workItem, pr, evaluation } = item;
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: workItem.id,
    disabled: disableDrag || isOverlay || pr?.state === 'merged',
    data: {
      type: 'work-item',
      stage: evaluation.effectiveStage,
      workItemId: workItem.id,
    },
  });

  const style = isOverlay
    ? undefined
    : {
        transform: CSS.Translate.toString(transform),
        transition,
      };

  const hasCriticalBlocker = evaluation.highestBlocker?.severity === 'critical';
  const hasWarningBlocker =
    !hasCriticalBlocker && evaluation.highestBlocker?.severity === 'warning';
  const isReadyToMerge = evaluation.status === 'ready';
  const isMerged = evaluation.status === 'merged';

  const { verificationSummary, evaluatedEvidence } = evaluation;
  const totalEvidence =
    verificationSummary.passed +
    verificationSummary.failed +
    verificationSummary.pending +
    verificationSummary.stale;
  const hasEvidence = totalEvidence > 0;
  const hasFooterSignal = Boolean(
    pr || (showEvidenceSummary && (hasEvidence || evaluation.blockers.length > 0)),
  );
  const canChangePlanning = pr?.state !== 'merged';

  const microSegments = evaluatedEvidence.slice(0, 6);

  const renderStatusIcon = () => {
    if (hasCriticalBlocker) {
      return <XCircle weight="fill" className="mt-[2px] h-3.5 w-3.5 shrink-0 text-[var(--helios-danger)]" />;
    }
    if (hasWarningBlocker) {
      return <Warning weight="fill" className="mt-[2px] h-3.5 w-3.5 shrink-0 text-[var(--helios-warning)]" />;
    }
    if (isReadyToMerge) {
      return <SealCheck weight="fill" className="mt-[2px] h-3.5 w-3.5 shrink-0 text-[var(--helios-success)]" />;
    }
    if (isMerged) {
      return <GitMerge weight="duotone" className="mt-[2px] h-3.5 w-3.5 shrink-0 text-[var(--helios-merged)]" />;
    }
    return <Clock weight="regular" className="mt-[2px] h-3.5 w-3.5 shrink-0 text-[var(--helios-text-muted)]" />;
  };

  const cardBody = (
    <article
      ref={isOverlay ? undefined : setNodeRef}
      style={style}
      data-testid={`kanban-card-${workItem.id}`}
      data-stage={evaluation.effectiveStage}
      className={cn(
        'group relative rounded-2xl border bg-[var(--helios-surface)] text-left transition-[border-color,background-color,box-shadow] duration-150',
        density === 'compact' ? 'px-3 py-2.5' : 'px-3.5 py-3',
        isSelected
          ? 'border-[var(--helios-accent-border)] ring-1 ring-[var(--helios-accent-ink)]/45'
          : 'border-[var(--helios-border)] hover:border-[var(--helios-border-strong)] hover:bg-[var(--helios-surface-hover)]',
        isOverlay
          ? 'cursor-grabbing shadow-[var(--shadow-drag)]'
          : 'shadow-[var(--shadow-card)] hover:shadow-[var(--shadow-card-hover)]',
        isDragging && 'opacity-35',
      )}
    >
      {/* Row 1: Quiet Meta + Priority (zero reserved dead space on desktop) */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          tabIndex={-1}
          onClick={(e) => onOpen(workItem.id, e.currentTarget)}
          className="flex min-w-0 items-center gap-1.5 text-left font-mono text-[11px] text-[var(--helios-text-muted)]"
        >
          <span className="shrink-0">{workItem.displayKey}</span>
          <span aria-hidden="true" className="opacity-45">
            ·
          </span>
          <span className="truncate">{shortRepoName(workItem.repoFullName)}</span>
        </button>

        <div className="flex shrink-0 items-center gap-1">
          <PriorityIndicator priority={workItem.priority} />

          {/* Hover-revealed drag & actions float cleanly on desktop so repo names never truncate */}
          {!isOverlay && (
            <div className="flex items-center gap-0.5 rounded-lg bg-[var(--helios-surface-hover)]/95 transition-opacity md:absolute md:top-2.5 md:right-2.5 md:px-0.5 md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100">
              {!disableDrag && canChangePlanning && (
                <button
                  type="button"
                  {...attributes}
                  {...listeners}
                  aria-label={`Drag ${workItem.title}`}
                  className="hidden h-6 w-5 cursor-grab items-center justify-center rounded-md text-[var(--helios-text-muted)] hover:bg-[var(--helios-column)] hover:text-[var(--helios-text-primary)] active:cursor-grabbing md:inline-flex"
                >
                  <DotsSixVertical weight="bold" className="h-3.5 w-3.5" />
                </button>
              )}

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    aria-label={`Actions for ${workItem.title}`}
                    className="inline-flex h-6 w-6 items-center justify-center rounded-md text-[var(--helios-text-muted)] transition-colors hover:bg-[var(--helios-column)] hover:text-[var(--helios-text-primary)]"
                  >
                    <DotsThree weight="bold" className="h-4 w-4" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-52">
                  <DropdownMenuItem onClick={() => onOpen(workItem.id)}>
                    Open details
                  </DropdownMenuItem>
                  {pr && (
                    <DropdownMenuItem asChild>
                      <a href={pr.url} target="_blank" rel="noreferrer">
                        <ArrowUpRight className="mr-2 h-3.5 w-3.5" />
                        Open PR #{pr.number} on GitHub
                      </a>
                    </DropdownMenuItem>
                  )}
                  {canChangePlanning && (
                    <>
                      <DropdownMenuSeparator />
                      <DropdownMenuLabel className="text-[11px] text-[var(--helios-text-muted)]">
                        Move planning stage
                      </DropdownMenuLabel>
                      {PLANNING_STAGES.map((stage) => (
                        <DropdownMenuItem
                          key={stage}
                          disabled={workItem.planningStage === stage}
                          onClick={() => onMoveStage(workItem.id, stage)}
                        >
                          Move to {STAGE_METADATA[stage].label}
                        </DropdownMenuItem>
                      ))}
                      <DropdownMenuSeparator />
                      <DropdownMenuItem onClick={() => onReorder(workItem.id, 'up')}>
                        <ArrowUp className="mr-2 h-3.5 w-3.5" />
                        Move up in column
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => onReorder(workItem.id, 'down')}>
                        <ArrowDown className="mr-2 h-3.5 w-3.5" />
                        Move down in column
                      </DropdownMenuItem>
                    </>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          )}
        </div>
      </div>

      {/* Row 2: Crisp Title */}
      <button
        type="button"
        onClick={(e) => onOpen(workItem.id, e.currentTarget)}
        className="mt-1.5 block w-full text-left focus-visible:outline-none"
      >
        <h3
          className={cn(
            'line-clamp-2 font-medium tracking-[-0.012em] text-[var(--helios-text-primary)]',
            density === 'compact' ? 'text-[13px] leading-[18px]' : 'text-[13.5px] leading-[19.5px]',
          )}
        >
          {workItem.title}
        </h3>
      </button>

      {/* Row 3: Next Decision (icon carries semantic signal, copy stays calm) */}
      <button
        type="button"
        tabIndex={-1}
        onClick={(e) => onOpen(workItem.id, e.currentTarget)}
        className="mt-2 flex w-full items-start gap-2 text-left"
      >
        {renderStatusIcon()}
        <span
          className={cn(
            'min-w-0 flex-1 text-[12px] leading-[17px]',
            hasCriticalBlocker || isReadyToMerge
              ? 'text-[var(--helios-text-primary)]'
              : 'text-[var(--helios-text-secondary)]',
          )}
        >
          {evaluation.nextDecision}
        </span>
      </button>

      {item.cloudJob && (
        <p className="mt-2 break-words text-[11px] font-medium text-[var(--helios-text-muted)]">
          {item.cloudJob.agentKind} · Upstash Box{evaluation.nextDecision !== cloudJobLabel(item.cloudJob.state) && ` · ${cloudJobLabel(item.cloudJob.state)}`}
        </p>
      )}

      {/* Row 4: Distilled Signal Row — rendered ONLY when PR or verification signal exists (no divider line, no "Local plan" filler) */}
      {hasFooterSignal && (
        <div className="mt-3 flex items-center justify-between gap-2">
          <div className="min-w-0">
            {pr && (
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => onOpen(workItem.id, e.currentTarget)}
                className="inline-flex items-center gap-1 rounded-full bg-[var(--helios-column)] px-2 py-0.5 font-mono text-[11px] font-medium text-[var(--helios-text-secondary)]"
              >
                {pr.state === 'merged' ? (
                  <GitMerge weight="duotone" className="h-3 w-3 shrink-0 text-[var(--helios-merged)]" />
                ) : (
                  <GitPullRequest
                    weight="duotone"
                    className={cn(
                      'h-3 w-3 shrink-0',
                      pr.isDraft ? 'text-[var(--helios-text-muted)]' : 'text-[var(--helios-accent-ink)]',
                    )}
                  />
                )}
                <span>#{pr.number}</span>
                {pr.isDraft && <span className="font-sans text-[10px] text-[var(--helios-text-muted)]">Draft</span>}
              </button>
            )}
          </div>

          {showEvidenceSummary && (hasEvidence || evaluation.blockers.length > 0) && (
            <div className="flex shrink-0 items-center gap-2">
              {microSegments.length > 0 && (
                <div
                  aria-hidden="true"
                  className="flex items-center gap-[3px]"
                  title={`${verificationSummary.passed} passed · ${verificationSummary.failed} failed · ${verificationSummary.stale} stale`}
                >
                  {microSegments.map((rec) => (
                    <span
                      key={rec.id}
                      className={cn(
                        'h-1.5 w-2.5 rounded-full',
                        rec.status === 'passed'
                          ? 'bg-[var(--helios-success)]'
                          : rec.status === 'failed' || rec.status === 'blocked'
                            ? 'bg-[var(--helios-danger)]'
                            : rec.status === 'stale'
                              ? 'bg-[var(--helios-warning)]'
                              : 'bg-[var(--helios-border-strong)]',
                      )}
                    />
                  ))}
                </div>
              )}

              <span className="font-mono text-[11px] font-medium">
                {verificationSummary.failed > 0 ? (
                  <span className="text-[var(--helios-danger)]">
                    {verificationSummary.failed} failed
                  </span>
                ) : verificationSummary.stale > 0 ? (
                  <span className="text-[var(--helios-warning)]">
                    {verificationSummary.stale} stale
                  </span>
                ) : hasEvidence ? (
                  <span className="text-[var(--helios-text-secondary)]">
                    {verificationSummary.passed}
                    {verificationSummary.requiredTotal > 0
                      ? `/${verificationSummary.requiredTotal}`
                      : ''}
                  </span>
                ) : (
                  <span className="text-[var(--helios-warning)]">
                    {evaluation.blockers.length} decision{evaluation.blockers.length > 1 ? 's' : ''}
                  </span>
                )}
              </span>
            </div>
          )}
        </div>
      )}
    </article>
  );

  if (isOverlay) {
    return cardBody;
  }

  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>{cardBody}</ContextMenuTrigger>
      <ContextMenuContent className="w-52">
        <ContextMenuItem onClick={() => onOpen(workItem.id)}>
          Open work item details
        </ContextMenuItem>
        {pr && (
          <ContextMenuItem asChild>
            <a href={pr.url} target="_blank" rel="noreferrer">
              Open PR #{pr.number} on GitHub
            </a>
          </ContextMenuItem>
        )}
        {canChangePlanning && (
          <>
            <ContextMenuSeparator />
            <ContextMenuLabel className="text-[11px] text-[var(--helios-text-muted)]">
              Move planning stage
            </ContextMenuLabel>
            {PLANNING_STAGES.map((stage) => (
              <ContextMenuItem
                key={stage}
                disabled={workItem.planningStage === stage}
                onClick={() => onMoveStage(workItem.id, stage)}
              >
                {STAGE_METADATA[stage].label}
              </ContextMenuItem>
            ))}
          </>
        )}
      </ContextMenuContent>
    </ContextMenu>
  );
});
