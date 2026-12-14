import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCorners,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import { SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { AnimatePresence } from 'motion/react';
import { LockSimple, Plus, SealCheck } from '@phosphor-icons/react';
import { toast } from 'sonner';
import {
  LIFECYCLE_STAGES,
  STAGE_METADATA,
  type EvaluatedWorkItem,
  type LifecycleStage,
  type PlanningStage,
} from '@/domain/types';
import { useWorkspaceStore } from '@/store/useWorkspaceStore';
import { useFilteredBoardColumns } from '@/hooks/useEvaluatedBoard';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { BoardToolbar } from '@/features/board/BoardToolbar';
import { KanbanCard } from '@/features/board/KanbanCard';
import { StageIcon } from '@/features/board/StageVisuals';
import { WorkItemDetailPanel } from '@/features/work-items/WorkItemDetailPanel';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface StageColumnProps {
  stage: LifecycleStage;
  items: EvaluatedWorkItem[];
  density: 'comfortable' | 'compact';
  showEvidenceSummary: boolean;
  selectedId: string | null;
  onOpenItem: (id: string, triggerEl?: HTMLElement | null) => void;
  onMoveStage: (id: string, stage: PlanningStage) => void;
  onReorder: (id: string, direction: 'up' | 'down') => void;
  onQuickCreate: (stage: 'idea' | 'ready') => void;
}

function StageColumn({
  stage,
  items,
  density,
  showEvidenceSummary,
  selectedId,
  onOpenItem,
  onMoveStage,
  onReorder,
  onQuickCreate,
}: StageColumnProps) {
  const { setNodeRef, isOver } = useDroppable({
    id: `column:${stage}`,
    data: { type: 'column', stage },
  });

  const meta = STAGE_METADATA[stage];
  const isEvidenceLocked = meta.evidenceControlled;

  return (
    <section
      ref={setNodeRef}
      aria-label={`${meta.label} stage (${items.length})`}
      data-testid={`stage-column-${stage}`}
      className={cn(
        'flex h-full w-[268px] shrink-0 flex-col rounded-2xl border transition-colors duration-150 lg:w-[272px] 2xl:w-[266px]',
        isOver
          ? isEvidenceLocked
            ? 'border-[var(--helios-warning)]/50 bg-[var(--helios-warning-bg)]'
            : 'border-[var(--helios-accent-border)] bg-[var(--helios-accent-muted)]'
          : 'border-transparent bg-[var(--helios-column)]',
      )}
    >
      {/* Clean Airy Column Header */}
      <div className="flex h-11 shrink-0 items-center justify-between gap-2 px-3.5">
        <div className="flex min-w-0 items-center gap-2">
          <StageIcon stage={stage} />
          <h2 className="truncate text-[13px] font-semibold tracking-[-0.012em] text-[var(--helios-text-primary)]">
            {meta.label}
          </h2>
          <span className="font-mono text-[11.5px] text-[var(--helios-text-muted)]">
            {items.length}
          </span>
        </div>

        <div className="flex items-center gap-1">
          {isEvidenceLocked ? (
            <Tooltip>
              <TooltipTrigger asChild>
                <span
                  tabIndex={0}
                  aria-label={`${meta.label} is controlled by verification evidence`}
                  className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-[var(--helios-text-muted)]"
                >
                  <LockSimple className="h-3.5 w-3.5" />
                </span>
              </TooltipTrigger>
              <TooltipContent side="bottom" className="max-w-56 text-[11.5px]">
                {meta.description} Manual drag-and-drop cannot fabricate this state.
              </TooltipContent>
            </Tooltip>
          ) : stage === 'idea' || stage === 'ready' ? (
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  onClick={() => onQuickCreate(stage)}
                  aria-label={`Add work item to ${meta.label}`}
                  className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-[var(--helios-text-muted)] transition-colors hover:bg-[var(--helios-surface)] hover:text-[var(--helios-text-primary)]"
                >
                  <Plus weight="bold" className="h-3.5 w-3.5" />
                </button>
              </TooltipTrigger>
              <TooltipContent side="bottom">Add to {meta.label}</TooltipContent>
            </Tooltip>
          ) : null}
        </div>
      </div>

      {/* Cards Scroll Track */}
      <SortableContext
        items={items.map((entry) => entry.workItem.id)}
        strategy={verticalListSortingStrategy}
      >
        <div className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto px-2.5 pb-3.5">
          {items.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-[var(--helios-border-strong)] px-4 py-8 text-center">
              <p className="text-[12px] leading-[17px] text-[var(--helios-text-muted)]">
                {isEvidenceLocked
                  ? stage === 'ready_for_merge'
                    ? 'Items move here automatically when all required verification passes.'
                    : 'Only confirmed GitHub merges appear here.'
                  : `No items in ${meta.label}.`}
              </p>
            </div>
          ) : (
            items.map((entry) => (
              <KanbanCard
                key={entry.workItem.id}
                item={entry}
                density={density}
                showEvidenceSummary={showEvidenceSummary}
                isSelected={selectedId === entry.workItem.id}
                onOpen={onOpenItem}
                onMoveStage={onMoveStage}
                onReorder={onReorder}
              />
            ))
          )}
        </div>
      </SortableContext>
    </section>
  );
}

export function BoardView() {
  const { workItemId } = useParams<{ workItemId?: string }>();
  const navigate = useNavigate();

  const density = useWorkspaceStore((s) => s.density);
  const showEvidenceSummary = useWorkspaceStore((s) => s.showEvidenceSummary);
  const moveWorkItemStage = useWorkspaceStore((s) => s.moveWorkItemStage);
  const reorderWithinStage = useWorkspaceStore((s) => s.reorderWithinStage);
  const openNewIdea = useWorkspaceStore((s) => s.openNewIdea);
  const resetFilters = useWorkspaceStore((s) => s.resetFilters);

  const { columns, filteredCount, totalCount } = useFilteredBoardColumns();
  const isDesktop = useMediaQuery('(min-width: 768px)');
  const [activeDragId, setActiveDragId] = useState<string | null>(null);
  const [mobileStage, setMobileStage] = useState<LifecycleStage>('verifying');
  const lastTriggerRef = useRef<HTMLElement | null>(null);
  const mobileTabRefs = useRef<Partial<Record<LifecycleStage, HTMLButtonElement | null>>>({});

  useEffect(() => {
    if (!isDesktop) {
      mobileTabRefs.current[mobileStage]?.scrollIntoView({
        inline: 'center',
        block: 'nearest',
        behavior: 'auto',
      });
    }
  }, [isDesktop, mobileStage]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const allVisibleItems = LIFECYCLE_STAGES.flatMap((stage) => columns[stage]);
  const activeDragItem = activeDragId
    ? allVisibleItems.find((entry) => entry.workItem.id === activeDragId) ?? null
    : null;

  const handleOpenItem = useCallback(
    (id: string, triggerEl?: HTMLElement | null) => {
      if (triggerEl) {
        lastTriggerRef.current = triggerEl;
      }
      navigate(`/board/item/${id}`);
    },
    [navigate],
  );

  const handleCloseDetail = useCallback(() => {
    navigate('/board');
    requestAnimationFrame(() => {
      lastTriggerRef.current?.focus();
    });
  }, [navigate]);

  const handleMoveStage = useCallback(
    (id: string, stage: PlanningStage) => {
      const result = moveWorkItemStage(id, stage);
      if (!result.ok && result.reason) {
        toast.warning(result.reason);
      }
    },
    [moveWorkItemStage],
  );

  const handleDragStart = useCallback((event: DragStartEvent) => {
    setActiveDragId(String(event.active.id));
  }, []);

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      setActiveDragId(null);
      const { active, over } = event;
      if (!over) return;

      const draggedId = String(active.id);
      const overId = String(over.id);

      let targetStage: LifecycleStage | null = null;
      let targetIndex: number | undefined;

      if (overId.startsWith('column:')) {
        targetStage = overId.replace('column:', '') as LifecycleStage;
      } else {
        const overItem = allVisibleItems.find((entry) => entry.workItem.id === overId);
        if (overItem) {
          targetStage = overItem.evaluation.effectiveStage;
          targetIndex = columns[targetStage].findIndex((entry) => entry.workItem.id === overId);
        }
      }

      if (!targetStage) return;

      const result = moveWorkItemStage(draggedId, targetStage, targetIndex);
      if (!result.ok && result.reason) {
        toast.warning('Evidence-controlled stage', {
          description: result.reason,
        });
      }
    },
    [allVisibleItems, columns, moveWorkItemStage],
  );

  const mobileItems = columns[mobileStage];

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col overflow-hidden">
      <BoardToolbar filteredCount={filteredCount} totalCount={totalCount} />

      {/* Filtered Empty Banner */}
      {totalCount > 0 && filteredCount === 0 && (
        <div className="m-5 flex flex-col items-center justify-center rounded-2xl border border-[var(--helios-border)] bg-[var(--helios-surface)] px-6 py-12 text-center">
          <p className="text-[14.5px] font-medium text-[var(--helios-text-primary)]">
            No work items match the current filters
          </p>
          <p className="mt-1 text-[13px] text-[var(--helios-text-secondary)]">
            Clear your search or filter selections to view all {totalCount} tracked items.
          </p>
          <Button variant="outline" size="sm" onClick={resetFilters} className="mt-4 rounded-full px-4">
            Reset filters
          </Button>
        </div>
      )}

      {/* Desktop & Tablet Kanban Canvas (>= md) */}
      {!(totalCount > 0 && filteredCount === 0) && isDesktop && (
        <div className="flex min-h-0 flex-1 overflow-x-auto overflow-y-hidden p-3.5 md:p-4">
          <DndContext
            sensors={sensors}
            collisionDetection={closestCorners}
            onDragStart={handleDragStart}
            onDragEnd={handleDragEnd}
          >
            <div className="flex h-full min-w-max gap-3">
              {LIFECYCLE_STAGES.map((stage) => (
                <StageColumn
                  key={stage}
                  stage={stage}
                  items={columns[stage]}
                  density={density}
                  showEvidenceSummary={showEvidenceSummary}
                  selectedId={workItemId ?? null}
                  onOpenItem={handleOpenItem}
                  onMoveStage={handleMoveStage}
                  onReorder={reorderWithinStage}
                  onQuickCreate={openNewIdea}
                />
              ))}
            </div>

            <DragOverlay dropAnimation={null}>
              {activeDragItem ? (
                <div className="w-[272px]">
                  <KanbanCard
                    item={activeDragItem}
                    density={density}
                    showEvidenceSummary={showEvidenceSummary}
                    isOverlay
                    onOpen={() => {}}
                    onMoveStage={() => {}}
                    onReorder={() => {}}
                  />
                </div>
              ) : null}
            </DragOverlay>
          </DndContext>
        </div>
      )}

      {/* Deliberate Mobile Stage-Filtered Task List (< md) */}
      {!(totalCount > 0 && filteredCount === 0) && !isDesktop && (
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
          {/* Horizontal Stage Selector Strip */}
          <div
            role="tablist"
            aria-label="Lifecycle stages"
            className="flex shrink-0 gap-1.5 overflow-x-auto border-b border-[var(--helios-border)] bg-[var(--helios-canvas)] px-3 py-2.5"
          >
            {LIFECYCLE_STAGES.map((stage) => {
              const count = columns[stage].length;
              const selected = mobileStage === stage;
              return (
                <button
                  key={stage}
                  ref={(el) => {
                    mobileTabRefs.current[stage] = el;
                  }}
                  role="tab"
                  type="button"
                  aria-selected={selected}
                  onClick={() => setMobileStage(stage)}
                  className={cn(
                    'flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3 text-[12.5px] font-medium transition-colors',
                    selected
                      ? 'border-[var(--helios-accent-border)] bg-[var(--helios-accent-muted)] text-[var(--helios-text-primary)]'
                      : 'border-[var(--helios-border)] bg-[var(--helios-surface)] text-[var(--helios-text-secondary)]',
                  )}
                >
                  <StageIcon stage={stage} className="h-3.5 w-3.5" />
                  <span>{STAGE_METADATA[stage].shortLabel}</span>
                  <span className="font-mono text-[11px] text-[var(--helios-text-muted)]">
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Mobile Stage Info + Vertical Card List */}
          <div className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto px-3.5 pt-3 pb-20">
            <div className="flex items-center justify-between text-[12px] text-[var(--helios-text-muted)]">
              <span>{STAGE_METADATA[mobileStage].description}</span>
              {STAGE_METADATA[mobileStage].evidenceControlled && (
                <SealCheck weight="duotone" className="ml-2 h-4 w-4 shrink-0 text-[var(--helios-success)]" />
              )}
            </div>

            {mobileItems.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[var(--helios-border-strong)] bg-[var(--helios-surface)] px-4 py-10 text-center">
                <p className="text-[13px] font-medium text-[var(--helios-text-secondary)]">
                  No items in {STAGE_METADATA[mobileStage].label}
                </p>
                {(mobileStage === 'idea' || mobileStage === 'ready') && (
                  <Button
                    size="sm"
                    onClick={() => openNewIdea(mobileStage)}
                    className="mt-3 h-9 rounded-full bg-[var(--helios-accent)] px-4 text-[var(--helios-accent-foreground)] hover:bg-[var(--helios-accent-hover)]"
                  >
                    <Plus weight="bold" className="mr-1.5 h-3.5 w-3.5" />
                    Capture Idea
                  </Button>
                )}
              </div>
            ) : (
              mobileItems.map((entry) => (
                <KanbanCard
                  key={entry.workItem.id}
                  item={entry}
                  density="comfortable"
                  showEvidenceSummary={showEvidenceSummary}
                  isSelected={workItemId === entry.workItem.id}
                  disableDrag
                  onOpen={handleOpenItem}
                  onMoveStage={handleMoveStage}
                  onReorder={reorderWithinStage}
                />
              ))
            )}
          </div>
        </div>
      )}

      {/* Contextual Detail Panel (Desktop Overlay Panel / Mobile Full-Screen) */}
      <AnimatePresence>
        {workItemId && (
          <WorkItemDetailPanel
            key={workItemId}
            workItemId={workItemId}
            onClose={handleCloseDetail}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
