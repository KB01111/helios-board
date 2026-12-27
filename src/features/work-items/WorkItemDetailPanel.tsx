import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowsClockwise,
  ArrowUpRight,
  CheckCircle,
  Copy,
  Flask,
  GitBranch,
  GitCommit,
  GitMerge,
  GitPullRequest,
  LinkBreak,
  LinkSimple,
  Plus,
  ShieldWarning,
  Trash,
  Warning,
  X,
  XCircle,
} from '@phosphor-icons/react';
import { toast } from 'sonner';
import {
  PLANNING_STAGES,
  PRIORITIES,
  PRIORITY_LABELS,
  STAGE_METADATA,
  type PlanningStage,
  type Priority,
} from '@/domain/types';
import type { DemoSimulationAction } from '@/integrations/demo/demoSimulator';
import { useWorkspaceStore } from '@/store/useWorkspaceStore';
import { useActiveWorkspace, useEvaluatedWorkItems } from '@/hooks/useEvaluatedBoard';
import { HELIOS_PANEL_EASE } from '@/components/motion/HeliosMotion';
import { StageIcon } from '@/features/board/StageVisuals';
import { VerificationSection } from '@/features/verification/VerificationSection';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import { AgentCloudPanel } from '@/features/agent-cloud/AgentCloudPanel';

interface WorkItemDetailPanelProps {
  workItemId: string;
  onClose: () => void;
}

export function WorkItemDetailPanel({ workItemId, onClose }: WorkItemDetailPanelProps) {
  const mode = useWorkspaceStore((s) => s.mode);
  const updateWorkItem = useWorkspaceStore((s) => s.updateWorkItem);
  const deleteWorkItem = useWorkspaceStore((s) => s.deleteWorkItem);
  const moveWorkItemStage = useWorkspaceStore((s) => s.moveWorkItemStage);
  const addAcceptanceCriterion = useWorkspaceStore((s) => s.addAcceptanceCriterion);
  const toggleAcceptanceCriterion = useWorkspaceStore((s) => s.toggleAcceptanceCriterion);
  const removeAcceptanceCriterion = useWorkspaceStore((s) => s.removeAcceptanceCriterion);
  const linkPullRequest = useWorkspaceStore((s) => s.linkPullRequest);
  const unlinkPullRequest = useWorkspaceStore((s) => s.unlinkPullRequest);
  const triggerDemoSimulation = useWorkspaceStore((s) => s.triggerDemoSimulation);

  const { pullRequests, workItems } = useActiveWorkspace();
  const evaluatedItems = useEvaluatedWorkItems();
  const entry = evaluatedItems.find((item) => item.workItem.id === workItemId) ?? null;

  const [titleDraft, setTitleDraft] = useState(entry?.workItem.title ?? '');
  const [objectiveDraft, setObjectiveDraft] = useState(entry?.workItem.objective ?? '');
  const [descriptionDraft, setDescriptionDraft] = useState(entry?.workItem.description ?? '');
  const [newCriterion, setNewCriterion] = useState('');
  const [selectedPrToLink, setSelectedPrToLink] = useState<string>('');

  const entryId = entry?.workItem.id;
  const entryTitle = entry?.workItem.title;
  const entryObjective = entry?.workItem.objective;
  const entryDescription = entry?.workItem.description;

  useEffect(() => {
    if (entryId !== undefined) {
      setTitleDraft(entryTitle ?? '');
      setObjectiveDraft(entryObjective ?? '');
      setDescriptionDraft(entryDescription ?? '');
    }
  }, [entryId, entryTitle, entryObjective, entryDescription]);

  // Escape closes detail workspace and restores board focus
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const linkedPrIds = new Set(workItems.map((w) => w.linkedPrId).filter(Boolean));
  const unlinkedPrs = pullRequests.filter((p) => !linkedPrIds.has(p.id));

  const handleSaveDetails = () => {
    if (!entry) return;
    const trimmedTitle = titleDraft.trim();
    if (!trimmedTitle) {
      toast.error('Title cannot be empty.');
      setTitleDraft(entry.workItem.title);
      return;
    }
    if (
      trimmedTitle === entry.workItem.title &&
      objectiveDraft === entry.workItem.objective &&
      descriptionDraft === entry.workItem.description
    ) {
      return;
    }
    const res = updateWorkItem(entry.workItem.id, {
      title: trimmedTitle,
      objective: objectiveDraft,
      description: descriptionDraft,
    });
    if (res.ok) {
      toast.success('Changes saved locally.');
    } else if (res.error) {
      toast.error(res.error);
    }
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast.success('Copied work item link (locally persisted in this browser).');
    } catch {
      toast.info('Shareable URL is in your browser address bar.');
    }
  };

  const handleSimulation = (action: DemoSimulationAction) => {
    if (!entry) return;
    const res = triggerDemoSimulation(entry.workItem.id, action);
    if (res.ok) {
      toast.success(res.message);
    } else {
      toast.warning(res.message);
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 flex justify-end bg-black/45 backdrop-blur-[1.5px] lg:bg-black/30"
      role="dialog"
      aria-modal="true"
      aria-label={entry ? `Work item ${entry.workItem.displayKey}` : 'Work item unavailable'}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <motion.aside
        initial={{ x: 28, opacity: 0.94 }}
        animate={{ x: 0, opacity: 1 }}
        exit={{ x: 24, opacity: 0 }}
        transition={HELIOS_PANEL_EASE}
        className="flex h-full w-full flex-col border-l border-[var(--helios-border-strong)] bg-[var(--helios-canvas)] shadow-[var(--shadow-popover)] lg:w-[600px] xl:w-[648px]"
      >
        {!entry ? (
          <div className="flex h-full flex-col">
            <div className="flex h-[56px] items-center justify-between border-b border-[var(--helios-border)] px-5">
              <Button variant="ghost" size="sm" onClick={onClose} className="gap-1.5 rounded-full">
                <ArrowLeft className="h-4 w-4" />
                Back to Board
              </Button>
            </div>
            <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
              <Warning weight="duotone" className="h-9 w-9 text-[var(--helios-warning)]" />
              <h2 className="mt-3 text-[15.5px] font-semibold">Work item not found locally</h2>
              <p className="mt-1.5 max-w-sm text-[13px] leading-[19px] text-[var(--helios-text-secondary)]">
                Work item <span className="font-mono">{workItemId}</span> is not present in this
                browser&apos;s {mode} workspace storage. Locally authored items are only accessible
                where their browser data exists.
              </p>
              <Button onClick={onClose} className="mt-5 rounded-full px-4" size="sm">
                Return to Board
              </Button>
            </div>
          </div>
        ) : (
          <>
            {/* Sticky Header Bar */}
            <div className="flex h-[56px] shrink-0 items-center justify-between gap-2 border-b border-[var(--helios-border)] bg-[var(--helios-sidebar)] px-5">
              <div className="flex min-w-0 items-center gap-2.5">
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={onClose}
                  aria-label="Back to board"
                  className="h-8 w-8 shrink-0 rounded-lg lg:hidden"
                >
                  <ArrowLeft className="h-4 w-4" />
                </Button>

                <span className="font-mono text-[12px] font-semibold text-[var(--helios-text-secondary)]">
                  {entry.workItem.displayKey}
                </span>

                <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--helios-surface)] px-2.5 py-0.5 text-[12px] font-medium text-[var(--helios-text-primary)]">
                  <StageIcon stage={entry.evaluation.effectiveStage} className="h-3.5 w-3.5" />
                  {STAGE_METADATA[entry.evaluation.effectiveStage].label}
                </span>

                <span className="hidden truncate font-mono text-[11.5px] text-[var(--helios-text-muted)] sm:inline">
                  {entry.workItem.repoFullName}
                </span>
              </div>

              <div className="flex shrink-0 items-center gap-1">
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={handleCopyLink}
                  aria-label="Copy link to work item"
                  className="h-8 w-8 rounded-lg text-[var(--helios-text-muted)] hover:bg-[var(--helios-surface)] hover:text-[var(--helios-text-primary)]"
                >
                  <Copy className="h-4 w-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={onClose}
                  aria-label="Close detail panel"
                  className="hidden h-8 w-8 rounded-lg text-[var(--helios-text-muted)] hover:bg-[var(--helios-surface)] hover:text-[var(--helios-text-primary)] lg:inline-flex"
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </div>

            {/* Scrollable Body */}
            <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-6">
              {/* Editable Title (clean borderless auto-wrapping heading) */}
              <div className="mb-3">
                <Textarea
                  aria-label="Work item title"
                  rows={1}
                  value={titleDraft}
                  onChange={(e) => setTitleDraft(e.target.value)}
                  onBlur={handleSaveDetails}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      e.currentTarget.blur();
                    }
                  }}
                  className="min-h-0 resize-none rounded-xl border-transparent bg-transparent px-0 py-1 text-[19px] leading-[26px] font-semibold tracking-[-0.02em] text-[var(--helios-text-primary)] shadow-none dark:bg-transparent focus-visible:border-[var(--helios-border-strong)] focus-visible:bg-[var(--helios-surface)] focus-visible:px-2.5 focus-visible:ring-0"
                />
              </div>

              {/* Next Decision Callout Strip (no eyebrow kicker, calm tonal tint) */}
              <div
                className={cn(
                  'mb-5 flex flex-col gap-3 rounded-2xl border px-4 py-3 sm:flex-row sm:items-center sm:justify-between',
                  entry.evaluation.highestBlocker?.severity === 'critical'
                    ? 'border-[var(--helios-danger)]/25 bg-[var(--helios-danger-bg)]'
                    : entry.evaluation.highestBlocker?.severity === 'warning'
                      ? 'border-[var(--helios-warning)]/25 bg-[var(--helios-warning-bg)]'
                      : entry.evaluation.status === 'ready'
                        ? 'border-[var(--helios-success)]/25 bg-[var(--helios-success-bg)]'
                        : 'border-[var(--helios-border)] bg-[var(--helios-surface)]',
                )}
              >
                <div className="flex min-w-0 items-start gap-2.5">
                  {entry.evaluation.highestBlocker?.severity === 'critical' ? (
                    <XCircle weight="fill" className="mt-0.5 h-4 w-4 shrink-0 text-[var(--helios-danger)]" />
                  ) : entry.evaluation.highestBlocker?.severity === 'warning' ? (
                    <Warning weight="fill" className="mt-0.5 h-4 w-4 shrink-0 text-[var(--helios-warning)]" />
                  ) : entry.evaluation.status === 'ready' ? (
                    <CheckCircle weight="fill" className="mt-0.5 h-4 w-4 shrink-0 text-[var(--helios-success)]" />
                  ) : (
                    <GitPullRequest weight="duotone" className="mt-0.5 h-4 w-4 shrink-0 text-[var(--helios-accent-ink)]" />
                  )}
                  <p className="text-[13px] leading-[19px] font-medium text-[var(--helios-text-primary)]">
                    {entry.evaluation.nextDecision}
                  </p>
                </div>

                {entry.pr && (
                  <Button
                    asChild
                    size="sm"
                    variant={entry.evaluation.canMergeOnGitHub ? 'default' : 'outline'}
                    className={cn(
                      'h-8 shrink-0 gap-1.5 rounded-full px-3.5 text-[12px] font-medium',
                      entry.evaluation.canMergeOnGitHub
                        ? 'bg-[var(--helios-accent)] text-[var(--helios-accent-foreground)] hover:bg-[var(--helios-accent-hover)]'
                        : 'border-[var(--helios-border-strong)] bg-[var(--helios-surface)] hover:bg-[var(--helios-surface-hover)]',
                    )}
                  >
                    <a href={entry.pr.url} target="_blank" rel="noreferrer">
                      Open PR #{entry.pr.number}
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </a>
                  </Button>
                )}
              </div>

              {/* Clean Segmented Tabs */}
              <Tabs defaultValue="overview" className="w-full">
                <TabsList className="grid h-10 w-full grid-cols-4 rounded-xl bg-[var(--helios-column)] p-1">
                  <TabsTrigger value="overview" className="rounded-lg text-[12.5px]">
                    Overview
                  </TabsTrigger>
                  <TabsTrigger value="verification" className="rounded-lg text-[12.5px]">
                    Verification
                  </TabsTrigger>
                  <TabsTrigger value="pr" className="rounded-lg text-[12.5px]">
                    Pull Request
                  </TabsTrigger>
                  <TabsTrigger value="activity" className="rounded-lg text-[12.5px]">
                    Activity
                  </TabsTrigger>
                </TabsList>

                {/* TAB 1: OVERVIEW & ACCEPTANCE CRITERIA */}
                <TabsContent value="overview" className="mt-5 space-y-6">
                  {/* Inline Metadata Controls (flat, zero nested box) */}
                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="detail-stage" className="text-[12px] font-medium text-[var(--helios-text-secondary)]">
                        Local planning stage
                      </Label>
                      <Select
                        disabled={entry.pr?.state === 'merged'}
                        value={entry.workItem.planningStage}
                        onValueChange={(value) => {
                          const res = moveWorkItemStage(entry.workItem.id, value as PlanningStage);
                          if (!res.ok && res.reason) toast.warning(res.reason);
                        }}
                      >
                        <SelectTrigger id="detail-stage" className="h-9 w-full text-[13px]">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {PLANNING_STAGES.map((stage) => (
                            <SelectItem key={stage} value={stage}>
                              {STAGE_METADATA[stage].label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="detail-priority" className="text-[12px] font-medium text-[var(--helios-text-secondary)]">
                        Priority
                      </Label>
                      <Select
                        value={entry.workItem.priority}
                        onValueChange={(value) =>
                          updateWorkItem(entry.workItem.id, { priority: value as Priority })
                        }
                      >
                        <SelectTrigger id="detail-priority" className="h-9 w-full text-[13px]">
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

                  {/* Objective & Description */}
                  <div className="space-y-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="detail-objective" className="text-[12px] font-medium text-[var(--helios-text-secondary)]">
                        Objective
                      </Label>
                      <Textarea
                        id="detail-objective"
                        rows={2}
                        value={objectiveDraft}
                        onChange={(e) => setObjectiveDraft(e.target.value)}
                        onBlur={handleSaveDetails}
                        placeholder="Define the verifiable outcome..."
                        className="min-h-0 resize-none rounded-xl border-[var(--helios-border)] bg-[var(--helios-surface)] text-[13.5px] leading-[20px] shadow-none"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="detail-description" className="text-[12px] font-medium text-[var(--helios-text-secondary)]">
                        Description
                      </Label>
                      <Textarea
                        id="detail-description"
                        value={descriptionDraft}
                        onChange={(e) => setDescriptionDraft(e.target.value)}
                        onBlur={handleSaveDetails}
                        rows={3}
                        placeholder="Add implementation notes, constraints, or verification expectations..."
                        className="resize-none rounded-xl border-[var(--helios-border)] bg-[var(--helios-surface)] text-[13.5px] leading-[20px] shadow-none"
                      />
                    </div>
                  </div>

                  <AgentCloudPanel key={entry.workItem.id} item={entry.workItem} project={entry.project} />

                  {/* Active Blockers */}
                  {entry.evaluation.blockers.length > 0 && (
                    <div className="space-y-2.5 border-t border-[var(--helios-border)] pt-5">
                      <h3 className="text-[13px] font-semibold text-[var(--helios-text-primary)]">
                        Active blockers ({entry.evaluation.blockers.length})
                      </h3>
                      <div className="divide-y divide-[var(--helios-border)] overflow-hidden rounded-2xl border border-[var(--helios-border)] bg-[var(--helios-surface)]">
                        {entry.evaluation.blockers.map((blocker) => (
                          <div key={blocker.id} className="flex items-start gap-3 p-3.5">
                            <ShieldWarning
                              weight="fill"
                              className={cn(
                                'mt-0.5 h-4 w-4 shrink-0',
                                blocker.severity === 'critical'
                                  ? 'text-[var(--helios-danger)]'
                                  : 'text-[var(--helios-warning)]',
                              )}
                            />
                            <div className="min-w-0 flex-1">
                              <div className="text-[13px] font-medium text-[var(--helios-text-primary)]">
                                {blocker.headline}
                              </div>
                              <p className="mt-0.5 text-[12.5px] leading-[18px] text-[var(--helios-text-secondary)]">
                                {blocker.whyItMatters}
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Acceptance Criteria Checklist */}
                  <div className="space-y-3 border-t border-[var(--helios-border)] pt-5">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h3 className="text-[13px] font-semibold text-[var(--helios-text-primary)]">
                        Acceptance criteria
                      </h3>
                      <span className="text-[11.5px] text-[var(--helios-text-muted)]">
                        Manual checks remain separate from verified evidence
                      </span>
                    </div>

                    {entry.evaluation.evaluatedCriteria.length > 0 && (
                      <div className="divide-y divide-[var(--helios-border)] overflow-hidden rounded-2xl border border-[var(--helios-border)] bg-[var(--helios-surface)]">
                        {entry.evaluation.evaluatedCriteria.map((criterion) => (
                          <div key={criterion.id} className="flex items-start gap-3 p-3">
                            <Checkbox
                              id={`crit-${criterion.id}`}
                              checked={criterion.manualChecked}
                              onCheckedChange={() =>
                                toggleAcceptanceCriterion(entry.workItem.id, criterion.id)
                              }
                              className="mt-0.5"
                            />
                            <div className="min-w-0 flex-1">
                              <label
                                htmlFor={`crit-${criterion.id}`}
                                className={cn(
                                  'block cursor-pointer text-[13px] leading-[19px]',
                                  criterion.manualChecked
                                    ? 'text-[var(--helios-text-muted)] line-through'
                                    : 'text-[var(--helios-text-primary)]',
                                )}
                              >
                                {criterion.text}
                              </label>
                              <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px]">
                                <span className="rounded-full bg-[var(--helios-column)] px-2 py-0.5 text-[var(--helios-text-muted)]">
                                  {criterion.manualChecked ? 'Manual: Checked' : 'Manual: Open'}
                                </span>
                                {criterion.verificationStatus === 'verified' && (
                                  <span className="inline-flex items-center gap-1 rounded-full bg-[var(--helios-success-bg)] px-2 py-0.5 font-medium text-[var(--helios-success)]">
                                    <CheckCircle weight="fill" className="h-3 w-3" />
                                    Evidence Verified
                                  </span>
                                )}
                                {criterion.verificationStatus === 'stale' && (
                                  <span className="inline-flex items-center gap-1 rounded-full bg-[var(--helios-warning-bg)] px-2 py-0.5 font-medium text-[var(--helios-warning)]">
                                    <Warning weight="fill" className="h-3 w-3" />
                                    Evidence Stale
                                  </span>
                                )}
                                {criterion.verificationStatus === 'failed' && (
                                  <span className="inline-flex items-center gap-1 rounded-full bg-[var(--helios-danger-bg)] px-2 py-0.5 font-medium text-[var(--helios-danger)]">
                                    <XCircle weight="fill" className="h-3 w-3" />
                                    Evidence Failed
                                  </span>
                                )}
                                {criterion.requiresHumanDecision && !criterion.manualChecked && (
                                  <span className="rounded-full bg-[var(--helios-accent-muted)] px-2 py-0.5 font-medium text-[var(--helios-accent-ink)]">
                                    Decision Required
                                  </span>
                                )}
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() => removeAcceptanceCriterion(entry.workItem.id, criterion.id)}
                              aria-label={`Delete criterion: ${criterion.text}`}
                              className="rounded-lg p-1.5 text-[var(--helios-text-muted)] transition-colors hover:bg-[var(--helios-danger-bg)] hover:text-[var(--helios-danger)]"
                            >
                              <Trash className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="flex gap-2">
                      <Input
                        value={newCriterion}
                        onChange={(e) => setNewCriterion(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && newCriterion.trim()) {
                            e.preventDefault();
                            addAcceptanceCriterion(entry.workItem.id, newCriterion);
                            setNewCriterion('');
                          }
                        }}
                        placeholder="Add acceptance criterion..."
                        aria-label="Add acceptance criterion"
                        className="h-9 rounded-xl border-[var(--helios-border)] bg-[var(--helios-surface)] text-[13px] shadow-none"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          if (!newCriterion.trim()) return;
                          addAcceptanceCriterion(entry.workItem.id, newCriterion);
                          setNewCriterion('');
                        }}
                        className="h-9 shrink-0 gap-1.5 rounded-xl px-3.5 text-[12.5px]"
                      >
                        <Plus weight="bold" className="h-3.5 w-3.5" />
                        Add
                      </Button>
                    </div>
                  </div>

                  {/* Subtle Footer */}
                  <div className="flex items-center justify-between border-t border-[var(--helios-border)] pt-4 text-[12px] text-[var(--helios-text-muted)]">
                    <span>Stored locally in this browser ({mode} namespace).</span>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        deleteWorkItem(entry.workItem.id);
                        toast.success(`Removed ${entry.workItem.displayKey}.`);
                        onClose();
                      }}
                      className="h-8 gap-1.5 rounded-lg text-[12px] text-[var(--helios-danger)] hover:bg-[var(--helios-danger-bg)] hover:text-[var(--helios-danger)]"
                    >
                      <Trash className="h-3.5 w-3.5" />
                      Delete item
                    </Button>
                  </div>
                </TabsContent>

                {/* TAB 2: VERIFICATION EVIDENCE */}
                <TabsContent value="verification" className="mt-5">
                  <VerificationSection
                    evaluation={entry.evaluation}
                    pr={entry.pr}
                    mode={mode}
                  />
                </TabsContent>

                {/* TAB 3: PULL REQUEST & DEMO SIMULATION */}
                <TabsContent value="pr" className="mt-5 space-y-5">
                  {entry.pr ? (
                    <>
                      <div className="space-y-4 rounded-2xl border border-[var(--helios-border)] bg-[var(--helios-surface)] p-4">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <GitPullRequest weight="duotone" className="h-4 w-4 text-[var(--helios-accent-ink)]" />
                              <span className="font-mono text-[13px] font-semibold">
                                #{entry.pr.number}
                              </span>
                              <span
                                className={cn(
                                  'rounded-full px-2 py-0.5 text-[11px] font-medium capitalize',
                                  entry.pr.state === 'merged'
                                    ? 'bg-[var(--helios-merged-bg)] text-[var(--helios-merged)]'
                                    : entry.pr.state === 'closed'
                                      ? 'bg-[var(--helios-danger-bg)] text-[var(--helios-danger)]'
                                      : entry.pr.isDraft
                                        ? 'bg-[var(--helios-unknown-bg)] text-[var(--helios-unknown)]'
                                        : 'bg-[var(--helios-success-bg)] text-[var(--helios-success)]',
                                )}
                              >
                                {entry.pr.isDraft ? 'Draft' : entry.pr.state}
                              </span>
                            </div>
                            <h4 className="mt-1.5 text-[14.5px] font-medium text-[var(--helios-text-primary)]">
                              {entry.pr.title}
                            </h4>
                          </div>

                          <Button asChild size="sm" variant="outline" className="h-8 shrink-0 gap-1.5 rounded-full px-3 text-[12px]">
                            <a href={entry.pr.url} target="_blank" rel="noreferrer">
                              GitHub
                              <ArrowUpRight className="h-3.5 w-3.5" />
                            </a>
                          </Button>
                        </div>

                        <div className="grid grid-cols-1 gap-2.5 border-t border-[var(--helios-border)] pt-3.5 font-mono text-[12px] sm:grid-cols-2">
                          <div className="flex items-center gap-1.5 text-[var(--helios-text-secondary)]">
                            <GitBranch className="h-3.5 w-3.5 shrink-0 text-[var(--helios-text-muted)]" />
                            <span className="truncate">
                              {entry.pr.headBranch} → {entry.pr.baseBranch}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 text-[var(--helios-text-secondary)]">
                            <GitCommit className="h-3.5 w-3.5 shrink-0 text-[var(--helios-text-muted)]" />
                            <span>{entry.pr.headSha.slice(0, 10)}</span>
                          </div>
                          <div className="text-[var(--helios-text-muted)]">
                            Author: <span className="text-[var(--helios-text-primary)]">@{entry.pr.author}</span>
                          </div>
                          <div className="text-[var(--helios-text-muted)]">
                            Review:{' '}
                            <span className="text-[var(--helios-text-primary)]">
                              {entry.pr.reviewStatus.replace('_', ' ')}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center justify-between border-t border-[var(--helios-border)] pt-3">
                          <span className="text-[12px] text-[var(--helios-text-muted)]">
                            GitHub remains the final authority for merging.
                          </span>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              unlinkPullRequest(entry.workItem.id);
                              toast.info(`Unlinked PR #${entry.pr?.number}.`);
                            }}
                            className="h-8 gap-1.5 rounded-lg text-[12px] text-[var(--helios-text-secondary)]"
                          >
                            <LinkBreak className="h-3.5 w-3.5" />
                            Unlink PR
                          </Button>
                        </div>
                      </div>

                      {/* Clearly Labeled Demo Simulation Controls (NEVER shown in Live mode) */}
                      {mode === 'demo' && (
                        <div className="space-y-3 rounded-2xl border border-[var(--helios-border)] bg-[var(--helios-column)] p-4">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <Flask weight="duotone" className="h-4 w-4 text-[var(--helios-accent-ink)]" />
                              <span className="text-[13px] font-semibold">
                                Demo simulation controls
                              </span>
                            </div>
                            <span className="rounded-full bg-[var(--helios-accent-muted)] px-2 py-0.5 text-[10.5px] font-medium text-[var(--helios-accent-ink)]">
                              Demo only
                            </span>
                          </div>
                          <p className="text-[12.5px] leading-[18px] text-[var(--helios-text-secondary)]">
                            Trigger deterministic lifecycle events to verify conservative readiness,
                            commit-SHA invalidation, and automatic attention resolution.
                          </p>
                          <div className="flex flex-wrap gap-2">
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => handleSimulation('ci_failure')}
                              className="h-8.5 gap-1.5 rounded-full bg-[var(--helios-surface)] px-3 text-[12px]"
                            >
                              <XCircle weight="fill" className="h-3.5 w-3.5 text-[var(--helios-danger)]" />
                              Simulate CI failure
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => handleSimulation('ci_rerun_success')}
                              className="h-8.5 gap-1.5 rounded-full bg-[var(--helios-surface)] px-3 text-[12px]"
                            >
                              <ArrowsClockwise className="h-3.5 w-3.5 text-[var(--helios-accent-ink)]" />
                              Simulate CI rerun
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => handleSimulation('new_commit')}
                              className="h-8.5 gap-1.5 rounded-full bg-[var(--helios-surface)] px-3 text-[12px]"
                            >
                              <GitCommit className="h-3.5 w-3.5 text-[var(--helios-warning)]" />
                              Simulate new commit
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => handleSimulation('complete_verification')}
                              className="h-8.5 gap-1.5 rounded-full bg-[var(--helios-surface)] px-3 text-[12px]"
                            >
                              <CheckCircle weight="fill" className="h-3.5 w-3.5 text-[var(--helios-success)]" />
                              Simulate verification pass
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => handleSimulation('github_merge')}
                              className="h-8.5 gap-1.5 rounded-full bg-[var(--helios-surface)] px-3 text-[12px]"
                            >
                              <GitMerge weight="duotone" className="h-3.5 w-3.5 text-[var(--helios-merged)]" />
                              Simulate GitHub merge
                            </Button>
                          </div>
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="space-y-3 rounded-2xl border border-dashed border-[var(--helios-border-strong)] bg-[var(--helios-surface)] p-5">
                      <div className="text-[13.5px] font-medium text-[var(--helios-text-primary)]">
                        No pull request linked
                      </div>
                      <p className="text-[12.5px] leading-[18px] text-[var(--helios-text-secondary)]">
                        Link an available pull request from the {mode === 'demo' ? 'demo' : 'authorized GitHub'} inbox to inspect commit-bound verification evidence.
                      </p>

                      {unlinkedPrs.length > 0 ? (
                        <div className="flex flex-col gap-2 sm:flex-row">
                          <Select value={selectedPrToLink} onValueChange={setSelectedPrToLink}>
                            <SelectTrigger className="h-9 flex-1 text-[13px]">
                              <SelectValue placeholder="Choose an unlinked PR..." />
                            </SelectTrigger>
                            <SelectContent>
                              {unlinkedPrs.map((pr) => (
                                <SelectItem key={pr.id} value={pr.id}>
                                  #{pr.number} · {pr.title}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <Button
                            type="button"
                            size="sm"
                            disabled={!selectedPrToLink}
                            onClick={() => {
                              const res = linkPullRequest(entry.workItem.id, selectedPrToLink);
                              if (res.ok) {
                                toast.success('Pull request linked.');
                                setSelectedPrToLink('');
                              } else if (res.reason) {
                                toast.error(res.reason);
                              }
                            }}
                            className="h-9 gap-1.5 rounded-xl bg-[var(--helios-accent)] px-4 text-[var(--helios-accent-foreground)] hover:bg-[var(--helios-accent-hover)]"
                          >
                            <LinkSimple className="h-3.5 w-3.5" />
                            Link PR
                          </Button>
                        </div>
                      ) : (
                        <p className="text-[12px] text-[var(--helios-text-muted)]">
                          No unlinked pull requests are currently loaded in this workspace.
                        </p>
                      )}
                    </div>
                  )}
                </TabsContent>

                {/* TAB 4: ACTIVITY TIMELINE */}
                <TabsContent value="activity" className="mt-5">
                  <div className="space-y-4">
                    <p className="text-[12.5px] text-[var(--helios-text-muted)]">
                      Records actual local edits, PR associations, and observed verification events.
                    </p>
                    <ol className="relative space-y-4 border-l border-[var(--helios-border-strong)] pl-5">
                      {entry.workItem.activity.map((event) => (
                        <li key={event.id} className="relative">
                          <span
                            aria-hidden="true"
                            className="absolute top-1.5 -left-[25px] h-2 w-2 rounded-full bg-[var(--helios-accent-ink)] ring-4 ring-[var(--helios-canvas)]"
                          />
                          <div className="text-[13px] font-medium text-[var(--helios-text-primary)]">
                            {event.summary}
                          </div>
                          {event.details && (
                            <p className="mt-0.5 text-[12.5px] text-[var(--helios-text-secondary)]">
                              {event.details}
                            </p>
                          )}
                          <div className="mt-1 flex items-center gap-2 font-mono text-[11px] text-[var(--helios-text-muted)]">
                            <span>{event.actor}</span>
                            <span>·</span>
                            <span>{new Date(event.timestamp).toLocaleString()}</span>
                          </div>
                        </li>
                      ))}
                    </ol>
                  </div>
                </TabsContent>
              </Tabs>
            </div>
          </>
        )}
      </motion.aside>
    </div>
  );
}
