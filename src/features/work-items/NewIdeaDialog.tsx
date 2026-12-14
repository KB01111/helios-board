import { useEffect, useRef, useState } from 'react';
import { CaretDown, CaretRight, Plus, Trash } from '@phosphor-icons/react';
import { toast } from 'sonner';
import { PRIORITIES, PRIORITY_LABELS, type Priority } from '@/domain/types';
import { useWorkspaceStore } from '@/store/useWorkspaceStore';
import { useActiveWorkspace } from '@/hooks/useEvaluatedBoard';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible';

export function NewIdeaDialog() {
  const open = useWorkspaceStore((s) => s.newIdeaOpen);
  const setOpen = useWorkspaceStore((s) => s.setNewIdeaOpen);
  const defaultStage = useWorkspaceStore((s) => s.newIdeaDefaultStage);
  const createWorkItem = useWorkspaceStore((s) => s.createWorkItem);
  const activeProjectFilter = useWorkspaceStore((s) => s.filters.projectId);

  const { projects, workItems, pullRequests } = useActiveWorkspace();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [objective, setObjective] = useState('');
  const [projectId, setProjectId] = useState<string>('');
  const [priority, setPriority] = useState<Priority>('medium');
  const [linkedPrId, setLinkedPrId] = useState<string>('none');
  const [criteria, setCriteria] = useState<string[]>([]);
  const [criterionDraft, setCriterionDraft] = useState('');
  const [showAdvanced, setShowAdvanced] = useState(false);

  const titleRef = useRef<HTMLInputElement | null>(null);

  const linkedPrIds = new Set(workItems.map((w) => w.linkedPrId).filter(Boolean));
  const availablePrs = pullRequests.filter((pr) => !linkedPrIds.has(pr.id));

  useEffect(() => {
    if (open) {
      const initialProject =
        activeProjectFilter !== 'all'
          ? activeProjectFilter
          : projects[0]?.id ?? '';
      setProjectId(initialProject);
      setShowAdvanced(defaultStage === 'ready');
      requestAnimationFrame(() => titleRef.current?.focus());
    }
  }, [open, activeProjectFilter, projects, defaultStage]);

  const resetForm = () => {
    setTitle('');
    setDescription('');
    setObjective('');
    setPriority('medium');
    setLinkedPrId('none');
    setCriteria([]);
    setCriterionDraft('');
    setShowAdvanced(false);
  };

  const handleAddCriterion = () => {
    const trimmed = criterionDraft.trim();
    if (!trimmed) return;
    setCriteria((prev) => [...prev, trimmed]);
    setCriterionDraft('');
  };

  const handleSubmit = (stage: 'idea' | 'ready') => {
    if (!title.trim()) {
      toast.error('Enter a concise title for what you want to build.');
      titleRef.current?.focus();
      return;
    }

    const finalCriteria = criterionDraft.trim()
      ? [...criteria, criterionDraft.trim()]
      : criteria;

    const result = createWorkItem({
      title: title.trim(),
      objective: objective.trim(),
      description: description.trim(),
      projectId: projectId || projects[0]?.id || '',
      priority,
      planningStage: stage,
      acceptanceCriteria: finalCriteria,
      linkedPrId: linkedPrId === 'none' ? null : linkedPrId,
    });

    if (!result.ok) {
      toast.error(result.error);
      return;
    }

    toast.success(
      stage === 'ready'
        ? `Marked ${result.item.displayKey} Ready for implementation`
        : `Captured ${result.item.displayKey} as Idea`,
    );
    resetForm();
    setOpen(false);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) resetForm();
        setOpen(next);
      }}
    >
      <DialogContent className="max-h-[90dvh] overflow-y-auto rounded-2xl border-[var(--helios-border-strong)] bg-[var(--helios-elevated)] p-0 sm:max-w-[560px]">
        <DialogHeader className="border-b border-[var(--helios-border)] px-6 pt-5 pb-4">
          <DialogTitle className="text-[16px] font-semibold tracking-[-0.02em] text-[var(--helios-text-primary)]">
            Capture New Idea
          </DialogTitle>
          <DialogDescription className="text-[13px] text-[var(--helios-text-secondary)]">
            Describe the outcome you want to achieve. Add acceptance criteria now or refine them later.
          </DialogDescription>
        </DialogHeader>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSubmit(defaultStage);
          }}
          className="space-y-4 px-6 py-5"
        >
          {/* Natural-language primary composer */}
          <div className="space-y-1.5">
            <Label htmlFor="idea-title" className="text-[12.5px] font-medium text-[var(--helios-text-secondary)]">
              What do you want to build or resolve?
            </Label>
            <Input
              ref={titleRef}
              id="idea-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Add keyboard quick-triage shortcuts to Needs Attention"
              className="h-10.5 rounded-xl border-[var(--helios-border-strong)] bg-[var(--helios-canvas)] text-[14px] font-medium shadow-none placeholder:font-normal placeholder:text-[var(--helios-text-muted)]"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="idea-description" className="text-[12.5px] font-medium text-[var(--helios-text-secondary)]">
              Context & intent <span className="font-normal text-[var(--helios-text-muted)]">(optional)</span>
            </Label>
            <Textarea
              id="idea-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              placeholder="Explain why this matters, constraints to respect, or edge cases to verify..."
              className="resize-none rounded-xl border-[var(--helios-border)] bg-[var(--helios-canvas)] text-[13.5px] leading-[20px] shadow-none placeholder:text-[var(--helios-text-muted)]"
            />
          </div>

          {/* Essential Quick Controls: Project + Priority */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="idea-project" className="text-[12px] text-[var(--helios-text-secondary)]">
                Repository / Project
              </Label>
              <Select value={projectId} onValueChange={setProjectId}>
                <SelectTrigger id="idea-project" className="h-9.5 w-full bg-[var(--helios-canvas)] text-[13px]">
                  <SelectValue placeholder="Select project" />
                </SelectTrigger>
                <SelectContent>
                  {projects.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="idea-priority" className="text-[12px] text-[var(--helios-text-secondary)]">
                Priority
              </Label>
              <Select value={priority} onValueChange={(v) => setPriority(v as Priority)}>
                <SelectTrigger id="idea-priority" className="h-9.5 w-full bg-[var(--helios-canvas)] text-[13px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PRIORITIES.map((p) => (
                    <SelectItem key={p} value={p}>
                      {PRIORITY_LABELS[p]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Progressive Disclosure for Objective, Criteria, Optional PR Link */}
          <Collapsible open={showAdvanced} onOpenChange={setShowAdvanced}>
            <CollapsibleTrigger asChild>
              <button
                type="button"
                className="flex w-full items-center gap-1.5 rounded-lg py-1.5 text-left text-[13px] font-medium text-[var(--helios-text-secondary)] hover:text-[var(--helios-text-primary)]"
              >
                {showAdvanced ? (
                  <CaretDown className="h-3.5 w-3.5" />
                ) : (
                  <CaretRight className="h-3.5 w-3.5" />
                )}
                <span>Definition of done, objective & PR link</span>
                {criteria.length > 0 && (
                  <span className="ml-1 rounded-full bg-[var(--helios-column)] px-2 py-0.5 font-mono text-[10.5px] text-[var(--helios-text-muted)]">
                    {criteria.length} criteria
                  </span>
                )}
              </button>
            </CollapsibleTrigger>

            <CollapsibleContent className="mt-2.5 space-y-3.5 rounded-xl border border-[var(--helios-border)] bg-[var(--helios-canvas)] p-4">
              <div className="space-y-1.5">
                <Label htmlFor="idea-objective" className="text-[12px] text-[var(--helios-text-secondary)]">
                  Success objective
                </Label>
                <Input
                  id="idea-objective"
                  value={objective}
                  onChange={(e) => setObjective(e.target.value)}
                  placeholder="One-sentence outcome that proves completion"
                  className="h-9 rounded-xl bg-[var(--helios-surface)] text-[13px] shadow-none"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="idea-criterion-input" className="text-[12px] text-[var(--helios-text-secondary)]">
                  Acceptance criteria
                </Label>
                {criteria.length > 0 && (
                  <ul className="space-y-1.5">
                    {criteria.map((item, idx) => (
                      <li
                        key={`${item}-${idx}`}
                        className="flex items-center justify-between gap-2 rounded-xl border border-[var(--helios-border)] bg-[var(--helios-surface)] px-3 py-2 text-[12.5px]"
                      >
                        <span className="min-w-0 flex-1">{item}</span>
                        <button
                          type="button"
                          onClick={() => setCriteria((prev) => prev.filter((_, i) => i !== idx))}
                          aria-label={`Remove criterion: ${item}`}
                          className="text-[var(--helios-text-muted)] hover:text-[var(--helios-danger)]"
                        >
                          <Trash className="h-3.5 w-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                <div className="flex gap-1.5">
                  <Input
                    id="idea-criterion-input"
                    value={criterionDraft}
                    onChange={(e) => setCriterionDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddCriterion();
                      }
                    }}
                    placeholder="Add a verifiable completion criterion..."
                    className="h-9 rounded-xl bg-[var(--helios-surface)] text-[13px] shadow-none"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleAddCriterion}
                    className="h-9 shrink-0 rounded-xl px-3"
                  >
                    <Plus weight="bold" className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>

              {availablePrs.length > 0 && (
                <div className="space-y-1.5">
                  <Label htmlFor="idea-pr-link" className="text-[12px] text-[var(--helios-text-secondary)]">
                    Link existing pull request <span className="text-[var(--helios-text-muted)]">(optional)</span>
                  </Label>
                  <Select value={linkedPrId} onValueChange={setLinkedPrId}>
                    <SelectTrigger id="idea-pr-link" className="h-9 w-full bg-[var(--helios-surface)] text-[13px]">
                      <SelectValue placeholder="None" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">No pull request linked</SelectItem>
                      {availablePrs.map((pr) => (
                        <SelectItem key={pr.id} value={pr.id}>
                          #{pr.number} · {pr.title}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </CollapsibleContent>
          </Collapsible>

          {/* Footer Actions */}
          <div className="flex flex-col-reverse gap-2 border-t border-[var(--helios-border)] pt-4 sm:flex-row sm:items-center sm:justify-between">
            <span className="text-[12px] text-[var(--helios-text-muted)]">
              Saved locally in this browser.
            </span>

            <div className="flex items-center justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => handleSubmit('idea')}
                className="h-9 rounded-full border-[var(--helios-border-strong)] px-4 text-[13px]"
              >
                Save as Idea
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={() => handleSubmit('ready')}
                className="h-9 rounded-full bg-[var(--helios-accent)] px-4 text-[13px] font-medium text-[var(--helios-accent-foreground)] hover:bg-[var(--helios-accent-hover)]"
              >
                Mark as Ready
              </Button>
            </div>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
