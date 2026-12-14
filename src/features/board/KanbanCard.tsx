import { memo } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ExternalLink,
  GitPullRequest,
  GripVertical,
  MoreHorizontal,
  XCircle,
} from 'lucide-react';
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

  const { verificationSummary } = evaluation;
  const hasEvidence =
    verificationSummary.passed +
      verificationSummary.failed +
      verificationSummary.pending +
      verificationSummary.stale >
    0;

  const canChangePlanning = pr?.state !== 'merged';

  const cardBody = (
    <article
      ref={isOverlay ? undefined : setNodeRef}
      style={style}
      data-testid={`kanban-card-${workItem.id}`}
      data-stage={evaluation.effectiveStage}
      className={cn(
        'group relative rounded-lg border bg-[var(--helios-surface)] text-left transition-[border-color,background-color,box-shadow] duration-150',
        density === 'compact' ? 'px-2.5 py-2' : 'px-3 py-2.5',
        isSelected
          ? 'border-[var(--helios-accent)] ring-1 ring-[var(--helios-accent)]'
          : 'border-[var(--helios-border)] hover:border-[var(--helios-border-strong)] hover:bg-[var(--helios-surface-hover)]',
        isOverlay
          ? 'cursor-grabbing shadow-[var(--shadow-drag)]'
          : 'shadow-[var(--shadow-card)] hover:shadow-[var(--shadow-card-hover)]',
        isDragging && 'opacity-35',
        // Restrained semantic left indicator ONLY for elevated operational states
        hasCriticalBlocker && 'border-l-2 border-l-[var(--helios-danger)]',
        hasWarningBlocker && 'border-l-2 border-l-[var(--helios-warning)]',
        isReadyToMerge && 'border-l-2 border-l-[var(--helios-success)]',
        isMerged && 'border-l-2 border-l-[var(--helios-merged)]',
      )}
    >
      {/* Row 1: Title + Priority + Drag/Action Controls */}
      <div className="flex items-start justify-between gap-2">
        <button
          type="button"
          onClick={(e) => onOpen(workItem.id, e.currentTarget)}
          className="min-w-0 flex-1 text-left focus-visible:outline-none"
        >
          <h3
            className={cn(
              'line-clamp-2 font-medium tracking-[-0.005em] text-[var(--helios-text-primary)]',
              density === 'compact' ? 'text-[13px] leading-[17.5px]' : 'text-[13.5px] leading-[19px]',
            )}
          >
            {workItem.title}
          </h3>
        </button>

        <div className="flex shrink-0 items-center gap-0.5 pt-0.5">
          <PriorityIndicator priority={workItem.priority} />

          {!disableDrag && canChangePlanning && !isOverlay && (
            <button
              type="button"
              {...attributes}
              {...listeners}
              aria-label={`Drag ${workItem.title}`}
              className="hidden h-6 w-5 cursor-grab items-center justify-center rounded text-[var(--helios-text-muted)] opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100 active:cursor-grabbing md:inline-flex"
            >
              <GripVertical className="h-3.5 w-3.5" />
            </button>
          )}

          {!isOverlay && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  aria-label={`Actions for ${workItem.title}`}
                  className="inline-flex h-6 w-6 items-center justify-center rounded text-[var(--helios-text-muted)] transition-colors hover:bg-[var(--helios-column)] hover:text-[var(--helios-text-primary)] md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100"
                >
                  <MoreHorizontal className="h-3.5 w-3.5" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52">
                <DropdownMenuItem onClick={() => onOpen(workItem.id)}>
                  Open details
                </DropdownMenuItem>
                {pr && (
                  <DropdownMenuItem asChild>
                    <a href={pr.url} target="_blank" rel="noreferrer">
                      <ExternalLink className="mr-2 h-3.5 w-3.5" />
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
          )}
        </div>
      </div>

      {/* Row 2: Monospace Repository & PR Reference */}
      <button
        type="button"
        tabIndex={-1}
        onClick={(e) => onOpen(workItem.id, e.currentTarget)}
        className="mt-1.5 flex w-full flex-wrap items-center gap-1.5 text-left font-mono text-[11px] text-[var(--helios-text-muted)]"
      >
        <span>{shortRepoName(workItem.repoFullName)}</span>
        <span aria-hidden="true">·</span>
        {pr ? (
          <span className="inline-flex items-center gap-1 text-[var(--helios-text-secondary)]">
            <GitPullRequest className="h-3 w-3 shrink-0" />
            PR #{pr.number}
            {pr.isDraft && <span className="text-[var(--helios-text-muted)]">(Draft)</span>}
          </span>
        ) : (
          <span>Local plan</span>
        )}
      </button>

      {/* Row 3: Hero Next-Decision Line */}
      <button
        type="button"
        tabIndex={-1}
        onClick={(e) => onOpen(workItem.id, e.currentTarget)}
        className={cn(
          'mt-2 block w-full text-left text-[12px] leading-[17px]',
          hasCriticalBlocker
            ? 'font-medium text-[var(--helios-danger)]'
            : hasWarningBlocker
              ? 'font-medium text-[var(--helios-warning)]'
              : isReadyToMerge
                ? 'font-medium text-[var(--helios-success)]'
                : 'text-[var(--helios-text-secondary)]',
        )}
      >
        {evaluation.nextDecision}
      </button>

      {/* Row 4: Compact Verification Summary (only shown when informative) */}
      {showEvidenceSummary && (hasEvidence || evaluation.blockers.length > 0) && (
        <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-[var(--helios-border)] pt-2">
          <div className="flex items-center gap-2 font-mono text-[11px]">
            {verificationSummary.failed > 0 && (
              <span className="inline-flex items-center gap-1 text-[var(--helios-danger)]">
                <XCircle className="h-3 w-3" />
                {verificationSummary.failed} failed
              </span>
            )}
            {verificationSummary.stale > 0 && (
              <span className="inline-flex items-center gap-1 text-[var(--helios-warning)]">
                <AlertTriangle className="h-3 w-3" />
                {verificationSummary.stale} stale
              </span>
            )}
            {verificationSummary.passed > 0 && (
              <span className="inline-flex items-center gap-1 text-[var(--helios-text-secondary)]">
                <CheckCircle2 className="h-3 w-3 text-[var(--helios-success)]" />
                {verificationSummary.passed}
                {verificationSummary.requiredTotal > 0
                  ? `/${verificationSummary.requiredTotal}`
                  : ''}
              </span>
            )}
            {!hasEvidence && evaluation.blockers.length > 0 && (
              <span className="inline-flex items-center gap-1 text-[var(--helios-warning)]">
                <AlertTriangle className="h-3 w-3" />
                {evaluation.blockers.length} decision{evaluation.blockers.length > 1 ? 's' : ''}
              </span>
            )}
          </div>

          <span className="font-mono text-[10.5px] text-[var(--helios-text-muted)]">
            {workItem.displayKey}
          </span>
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
