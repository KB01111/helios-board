import { useId, useLayoutEffect, useRef, useState } from 'react';
import { Cloud, ArrowsClockwise } from '@phosphor-icons/react';
import { Button } from '@/components/ui/button';
import { useAgentCloudActions, useAgentCloudJobs, useAgentCloudStatus } from '@/hooks/useAgentCloud';
import { cloudJobLabel, createCloudJobInput, type CloudJob, type CloudJobInput, type CloudStatus } from '@/integrations/agent-cloud/client';
import type { Project, WorkItem } from '@/domain/types';
import { cn } from '@/lib/utils';
import { useWorkspaceStore } from '@/store/useWorkspaceStore';

const jobsErrorMessage = 'Agent Cloud jobs unavailable. Refresh before queueing.';
const availabilityStyle: Record<CloudStatus['availability'], { label: string; tone: string }> = {
  available: { label: 'Available', tone: 'bg-[var(--helios-success-bg)] text-[var(--helios-success)]' },
  busy: { label: 'Busy', tone: 'bg-[var(--helios-warning-bg)] text-[var(--helios-warning)]' },
  unavailable: { label: 'Unavailable', tone: 'bg-[var(--helios-unknown-bg)] text-[var(--helios-unknown)]' },
};

function JobDetails({ job, onCancel, pending }: { job: CloudJob; onCancel: () => void; pending: boolean }) {
  return <div className="space-y-2 rounded-xl border border-[var(--helios-border)] bg-[var(--helios-surface)] p-3">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <span role="status" className="font-medium text-[13px]">{cloudJobLabel(job.state)}</span>
      <span className="font-mono text-[11px] text-[var(--helios-text-muted)]">{job.agentKind} · {job.provider}</span>
    </div>
    <p className="break-words text-[12.5px] text-[var(--helios-text-secondary)]">{job.message}</p>
    {job.workspaceId && <p className="break-all font-mono text-[11px] text-[var(--helios-text-muted)]">Workspace {job.workspaceId}</p>}
    {job.state === 'awaiting_approval' && <p className="text-[12px] text-[var(--helios-warning)]">Resolve the approval in Agent Cloud. Board does not approve agent actions automatically.</p>}
    {job.state === 'completed' && <p className="text-[12px] text-[var(--helios-text-secondary)]">Link the resulting PR and verify its current commit. A completed run is not merge evidence.</p>}
    {job.state === 'queued' && <Button variant="outline" size="sm" disabled={pending} onClick={onCancel}>Cancel queued run</Button>}
  </div>;
}
export function AgentCloudPanel({ item, project }: { item: WorkItem; project?: Project }) {
  const mode = useWorkspaceStore((s) => s.mode);
  const jobs = useAgentCloudJobs();
  const cloud = useAgentCloudStatus();
  const actions = useAgentCloudActions();
  const [confirmation, setConfirmation] = useState<CloudJobInput | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const queueRef = useRef<HTMLButtonElement>(null);
  const confirmRef = useRef<HTMLButtonElement>(null);
  const confirmationId = useId();
  const focusRequest = useRef<'confirm' | 'queue' | null>(null);
  const input = createCloudJobInput(mode, item, project);
  const job = jobs.jobs?.find(j => j.workItemId === item.id && j.repoFullName === item.repoFullName);
  const canQueue = !!input && !!cloud.status?.configured && !!cloud.status.enabled && !!jobs.jobs && !job && !actions.enqueue.isPending;
  const canConfirm = canQueue && confirmation !== null && JSON.stringify(confirmation) === JSON.stringify(input);
  useLayoutEffect(() => {
    if (focusRequest.current === 'confirm') confirmRef.current?.focus();
    if (focusRequest.current === 'queue') (queueRef.current && !queueRef.current.disabled ? queueRef.current : headingRef.current)?.focus();
    focusRequest.current = null;
  }, [confirmation]);
  if (mode !== 'live' || item.isDemo) return null;
  return <section className="space-y-3 border-t border-[var(--helios-border)] pt-5" aria-label="Agent Cloud execution">
    <div className="flex items-center justify-between gap-2">
      <h3 ref={headingRef} tabIndex={-1} className="flex items-center gap-2 text-[13px] font-semibold"><Cloud className="h-4 w-4" /> Agent Cloud execution</h3>
      <Button variant="ghost" size="sm" disabled={!jobs.enabled || jobs.isFetching} onClick={() => { void jobs.refetch(); void cloud.refetch(); }}><ArrowsClockwise /> Refresh</Button>
    </div>
    {!jobs.enabled ? <p className="text-[12.5px] text-[var(--helios-text-secondary)]">Authenticate with your Board session in Settings to use Agent Cloud.</p> :
      <p className="text-[12.5px] text-[var(--helios-text-secondary)]" role="status">{cloud.status?.message ?? (cloud.isError ? 'Agent Cloud status unavailable. Refresh before queueing.' : 'Checking Agent Cloud…')}</p>}
    {jobs.enabled && jobs.isError && <p role="alert" className="text-[12.5px] text-[var(--helios-danger)]">{jobsErrorMessage}</p>}
    {actions.enqueue.isPending && <p role="status" className="text-[12.5px] text-[var(--helios-text-secondary)]">Queueing coding run…</p>}
    {job ? <JobDetails job={job} pending={actions.cancel.isPending} onCancel={() => actions.cancel.mutate(job.id)} /> : <>
      <p className="text-[12px] text-[var(--helios-text-muted)]">Ready is local planning. Queueing takes an explicit snapshot of this task and automatically waits for a coding slot. Upstash Box and the model credentials are managed by Agent Cloud.</p>
      {!input && <p className="text-[12px] text-[var(--helios-text-muted)]">Use an unlinked Ready item in a connected repository to queue work.</p>}
      {!confirmation && <Button ref={queueRef} size="sm" disabled={!canQueue} onClick={() => {
        if (input && canQueue) { focusRequest.current = 'confirm'; setConfirmation(input); }
      }}>{actions.enqueue.isPending ? 'Queueing…' : 'Queue coding run'}</Button>}
    </>}
    {confirmation && <div className="space-y-2 rounded-xl border border-[var(--helios-border)] p-3" role="group" aria-label="Confirm coding run">
      <p className="text-[12.5px]" id={`${confirmationId}-description`}>Send this task snapshot to Agent Cloud? The Board server may allocate a sandbox automatically when its slot opens.</p>
      <dl className="space-y-1 break-words text-[12.5px]">
        <div><dt className="text-[var(--helios-text-muted)]">Repository</dt><dd id={`${confirmationId}-repo`}>{confirmation.repoFullName}</dd></div>
        <div><dt className="text-[var(--helios-text-muted)]">Base branch</dt><dd id={`${confirmationId}-branch`} className="font-mono">{confirmation.baseBranch}</dd></div>
        <div><dt className="text-[var(--helios-text-muted)]">Title</dt><dd id={`${confirmationId}-title`}>{confirmation.title}</dd></div>
        {confirmation.objective && <div><dt className="text-[var(--helios-text-muted)]">Objective</dt><dd className="whitespace-pre-wrap">{confirmation.objective}</dd></div>}
        {confirmation.description && <div><dt className="text-[var(--helios-text-muted)]">Description</dt><dd className="whitespace-pre-wrap">{confirmation.description}</dd></div>}
        {confirmation.acceptanceCriteria.length > 0 && <div><dt className="text-[var(--helios-text-muted)]">Acceptance criteria</dt><dd><ul className="list-disc pl-4">{confirmation.acceptanceCriteria.map((criterion, index) => <li key={index}>{criterion}</li>)}</ul></dd></div>}
      </dl>
      {!canConfirm && <p role="status" className="text-[12px] text-[var(--helios-warning)]">This task or queue availability changed. Go back and refresh before confirming.</p>}
      <div className="flex flex-wrap gap-2">
        <Button ref={confirmRef} size="sm" aria-disabled={!canConfirm} className="aria-disabled:opacity-50 aria-disabled:cursor-not-allowed" aria-describedby={`${confirmationId}-description ${confirmationId}-repo ${confirmationId}-branch ${confirmationId}-title`} onClick={() => {
          if (!canConfirm) return;
          headingRef.current?.focus();
          actions.enqueue.mutate(confirmation);
          setConfirmation(null);
        }}>Confirm queue</Button>
        <Button size="sm" variant="ghost" onClick={() => { focusRequest.current = 'queue'; setConfirmation(null); }}>Back</Button>
      </div>
    </div>}
    {(actions.enqueue.isError || actions.cancel.isError) && <p role="alert" className="text-[12px] text-[var(--helios-danger)]">Request not confirmed. Refresh before retrying; the task may already exist.</p>}
  </section>;
}
export function AgentCloudSettings() {
  const mode = useWorkspaceStore((s) => s.mode);
  const jobs = useAgentCloudJobs();
  const cloud = useAgentCloudStatus();
  const actions = useAgentCloudActions();
  const badge = availabilityStyle[cloud.status?.availability ?? 'unavailable'];
  return <section className="space-y-3 py-8" aria-label="Agent Cloud integration">
    <div className="flex items-center justify-between gap-2"><h2 className="text-[14.5px] font-semibold">Agent Cloud integration</h2><span className={cn("rounded-full px-2.5 py-0.5 text-[11px] font-medium", badge.tone)}>{badge.label}</span></div>
    <p className="text-[13px] text-[var(--helios-text-secondary)]">Coding jobs are stored on the Board server. One local dispatcher slot; no paid or mock fallback. Provider and model credentials stay in Agent Cloud, never in the browser.</p>
    <p role="status" className="text-[12.5px] text-[var(--helios-text-secondary)]">{mode === 'demo' ? 'Demo does not contact Agent Cloud.' : !jobs.enabled ? 'Authenticate the Board session above.' : cloud.status?.message ?? (cloud.isError ? 'Agent Cloud unavailable.' : 'Checking Agent Cloud…')}</p>
    {jobs.enabled && jobs.isError && <p role="alert" className="text-[12.5px] text-[var(--helios-danger)]">{jobsErrorMessage}</p>}
    <Button size="sm" variant="outline" disabled={!jobs.enabled || jobs.isFetching} onClick={() => { void jobs.refetch(); void cloud.refetch(); }}><ArrowsClockwise /> Refresh queue</Button>
    {jobs.jobs?.map(job => <div key={job.id} className="space-y-1"><p className="break-words font-mono text-[11px] text-[var(--helios-text-muted)]">{job.repoFullName} · {job.workItemId}</p><JobDetails job={job} pending={actions.cancel.isPending} onCancel={() => actions.cancel.mutate(job.id)} /></div>)}
    {jobs.jobs?.length === 0 && <p className="text-[12px] text-[var(--helios-text-muted)]">No coding jobs queued.</p>}
    {actions.cancel.isError && <p role="alert" className="text-[12px] text-[var(--helios-danger)]">Cancellation unconfirmed. Refresh the queue.</p>}
  </section>;
}
