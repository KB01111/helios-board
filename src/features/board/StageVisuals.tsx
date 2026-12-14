import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  Circle,
  CircleDashed,
  Clock,
  GitMerge,
  HelpCircle,
  Lightbulb,
  Minus,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Wrench,
  XCircle,
} from 'lucide-react';
import type { EvidenceStatus, LifecycleStage, Priority } from '@/domain/types';
import { cn } from '@/lib/utils';

export function StageIcon({
  stage,
  className,
}: {
  stage: LifecycleStage;
  className?: string;
}) {
  const base = cn('h-3.5 w-3.5 shrink-0', className);
  switch (stage) {
    case 'idea':
      return <Lightbulb className={cn(base, 'text-[var(--helios-text-muted)]')} />;
    case 'ready':
      return <Circle className={cn(base, 'text-[var(--helios-text-secondary)]')} />;
    case 'building':
      return <Wrench className={cn(base, 'text-[var(--helios-info)]')} />;
    case 'verifying':
      return <CircleDashed className={cn(base, 'text-[var(--helios-warning)]')} />;
    case 'ready_for_merge':
      return <ShieldCheck className={cn(base, 'text-[var(--helios-success)]')} />;
    case 'merged':
      return <GitMerge className={cn(base, 'text-[var(--helios-merged)]')} />;
  }
}

export function EvidenceStatusGlyph({
  status,
  className,
}: {
  status: EvidenceStatus;
  className?: string;
}) {
  const base = cn('h-3.5 w-3.5 shrink-0', className);
  switch (status) {
    case 'passed':
      return <CheckCircle2 className={cn(base, 'text-[var(--helios-success)]')} />;
    case 'failed':
      return <XCircle className={cn(base, 'text-[var(--helios-danger)]')} />;
    case 'blocked':
      return <ShieldAlert className={cn(base, 'text-[var(--helios-danger)]')} />;
    case 'stale':
      return <AlertTriangle className={cn(base, 'text-[var(--helios-warning)]')} />;
    case 'pending':
      return <Clock className={cn(base, 'text-[var(--helios-info)]')} />;
    case 'unavailable':
      return <Minus className={cn(base, 'text-[var(--helios-unknown)]')} />;
    case 'unknown':
    default:
      return <HelpCircle className={cn(base, 'text-[var(--helios-unknown)]')} />;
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
      return 'bg-[var(--helios-info-bg)] text-[var(--helios-info)]';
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
        className="inline-flex items-center gap-1 font-mono text-[10.5px] font-medium text-[var(--helios-danger)]"
        title="Priority: Urgent"
      >
        <AlertOctagon className="h-3 w-3 shrink-0" />
        {showLabel && <span>Urgent</span>}
      </span>
    );
  }
  if (priority === 'high') {
    return (
      <span
        className="inline-flex items-center gap-1 font-mono text-[10.5px] font-medium text-[var(--helios-accent)]"
        title="Priority: High"
      >
        <Sparkles className="h-3 w-3 shrink-0" />
        {showLabel && <span>High</span>}
      </span>
    );
  }
  if (showLabel) {
    return (
      <span className="inline-flex items-center gap-1 font-mono text-[10.5px] text-[var(--helios-text-muted)]">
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
