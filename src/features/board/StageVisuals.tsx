import {
  CaretDoubleUp,
  CheckCircle,
  Circle,
  Clock,
  Code,
  Flask,
  GitMerge,
  Lightbulb,
  MinusCircle,
  Question,
  SealCheck,
  ShieldWarning,
  Warning,
  WarningOctagon,
  XCircle,
} from '@phosphor-icons/react';
import type { EvidenceStatus, LifecycleStage, Priority } from '@/domain/types';
import { cn } from '@/lib/utils';

export function StageIcon({
  stage,
  className,
}: {
  stage: LifecycleStage;
  className?: string;
}) {
  const base = cn('h-4 w-4 shrink-0', className);
  switch (stage) {
    case 'idea':
      return <Lightbulb weight="duotone" className={cn(base, 'text-[var(--helios-text-muted)]')} />;
    case 'ready':
      return <Circle weight="duotone" className={cn(base, 'text-[var(--helios-text-secondary)]')} />;
    case 'building':
      return <Code weight="duotone" className={cn(base, 'text-[var(--helios-accent-ink)]')} />;
    case 'verifying':
      return <Flask weight="duotone" className={cn(base, 'text-[var(--helios-warning)]')} />;
    case 'ready_for_merge':
      return <SealCheck weight="duotone" className={cn(base, 'text-[var(--helios-success)]')} />;
    case 'merged':
      return <GitMerge weight="duotone" className={cn(base, 'text-[var(--helios-merged)]')} />;
  }
}

export function EvidenceStatusGlyph({
  status,
  className,
}: {
  status: EvidenceStatus;
  className?: string;
}) {
  const base = cn('h-4 w-4 shrink-0', className);
  switch (status) {
    case 'passed':
      return <CheckCircle weight="fill" className={cn(base, 'text-[var(--helios-success)]')} />;
    case 'failed':
      return <XCircle weight="fill" className={cn(base, 'text-[var(--helios-danger)]')} />;
    case 'blocked':
      return <ShieldWarning weight="fill" className={cn(base, 'text-[var(--helios-danger)]')} />;
    case 'stale':
      return <Warning weight="fill" className={cn(base, 'text-[var(--helios-warning)]')} />;
    case 'pending':
      return <Clock weight="duotone" className={cn(base, 'text-[var(--helios-accent-ink)]')} />;
    case 'unavailable':
      return <MinusCircle weight="regular" className={cn(base, 'text-[var(--helios-unknown)]')} />;
    case 'unknown':
    default:
      return <Question weight="duotone" className={cn(base, 'text-[var(--helios-unknown)]')} />;
  }
}

export function evidenceStatusLabel(status: EvidenceStatus): string {
  switch (status) {
    case 'passed':
      return 'Passed';
    case 'failed':
      return 'Failed';
    case 'blocked':
      return 'Blocked';
    case 'stale':
      return 'Stale';
    case 'pending':
      return 'Pending';
    case 'unavailable':
      return 'Unavailable';
    case 'unknown':
      return 'Unknown';
  }
}

export function evidenceStatusTone(status: EvidenceStatus): string {
  switch (status) {
    case 'passed':
      return 'bg-[var(--helios-success-bg)] text-[var(--helios-success)]';
    case 'failed':
    case 'blocked':
      return 'bg-[var(--helios-danger-bg)] text-[var(--helios-danger)]';
    case 'stale':
      return 'bg-[var(--helios-warning-bg)] text-[var(--helios-warning)]';
    case 'pending':
      return 'bg-[var(--helios-info-bg)] text-[var(--helios-accent-ink)]';
    case 'unavailable':
    case 'unknown':
      return 'bg-[var(--helios-unknown-bg)] text-[var(--helios-unknown)]';
  }
}

export function PriorityIndicator({
  priority,
  showLabel = false,
}: {
  priority: Priority;
  showLabel?: boolean;
}) {
  if (priority === 'urgent') {
    return (
      <span
        className="inline-flex items-center gap-1 rounded-full bg-[var(--helios-danger-bg)] px-1.5 py-0.5 text-[10.5px] font-medium text-[var(--helios-danger)]"
        title="Priority: Urgent"
      >
        <WarningOctagon weight="fill" className="h-3 w-3 shrink-0" />
        {showLabel && <span>Urgent</span>}
      </span>
    );
  }
  if (priority === 'high') {
    return (
      <span
        className="inline-flex items-center gap-1 rounded-full bg-[var(--helios-accent-muted)] px-1.5 py-0.5 text-[10.5px] font-medium text-[var(--helios-accent-ink)]"
        title="Priority: High"
      >
        <CaretDoubleUp weight="bold" className="h-3 w-3 shrink-0" />
        {showLabel && <span>High</span>}
      </span>
    );
  }
  if (showLabel) {
    return (
      <span className="inline-flex items-center gap-1 text-[11px] text-[var(--helios-text-muted)]">
        <span className="capitalize">{priority}</span>
      </span>
    );
  }
  return null;
}

export function shortRepoName(repoFullName: string): string {
  const parts = repoFullName.split('/');
  return parts[parts.length - 1] ?? repoFullName;
}
