import { useMemo } from 'react';
import { useWorkspaceStore } from '@/store/useWorkspaceStore';
import {
  deriveAttentionItems,
  evaluateWorkItemReadiness,
} from '@/domain/readiness/evaluateReadiness';
import type { EvaluatedWorkItem, LifecycleStage } from '@/domain/types';
import { LIFECYCLE_STAGES } from '@/domain/types';
import { useAgentCloudJobs } from '@/hooks/useAgentCloud';
import { cloudJobLabel } from '@/integrations/agent-cloud/client';

export function useActiveWorkspace() {
  const mode = useWorkspaceStore((s) => s.mode);
  const slice = useWorkspaceStore((s) => s.workspaces[s.mode]);
  return { mode, ...slice };
}

export function useEvaluatedWorkItems(): EvaluatedWorkItem[] {
  const mode = useWorkspaceStore((s) => s.mode);
  const projects = useWorkspaceStore((s) => s.workspaces[s.mode].projects);
  const workItems = useWorkspaceStore((s) => s.workspaces[s.mode].workItems);
  const pullRequests = useWorkspaceStore((s) => s.workspaces[s.mode].pullRequests);

  const { jobs } = useAgentCloudJobs();
  return useMemo(() => {
    const jobMap = new Map((jobs ?? []).map(job => [job.workItemId, job]));
    const projectMap = new Map(projects.map((p) => [p.id, p]));
    const prMap = new Map(pullRequests.map((p) => [p.id, p]));

    return workItems.map((workItem) => {
      const pr = workItem.linkedPrId ? prMap.get(workItem.linkedPrId) ?? null : null;
      const matched = jobMap.get(workItem.id);
      const cloudJob = mode === 'live' && !workItem.isDemo && matched?.repoFullName === workItem.repoFullName ? matched : undefined;
      // Actual Cloud observations never supply evidence or alter GitHub-controlled stages.
      const evaluation = evaluateWorkItemReadiness(workItem, pr, mode);
      if (cloudJob && !workItem.linkedPrId && !evaluation.highestBlocker) {
        evaluation.nextDecision = cloudJobLabel(cloudJob.state);
        evaluation.nextActionLabel = 'Inspect Agent Cloud';
      }
      return {
        workItem,
        project: projectMap.get(workItem.projectId),
        pr,
        evaluation,
        cloudJob,
      };
    });
  }, [mode, projects, workItems, pullRequests, jobs]);
}

export function useFilteredBoardColumns() {
  const evaluated = useEvaluatedWorkItems();
  const filters = useWorkspaceStore((s) => s.filters);

  return useMemo(() => {
    const q = filters.search.trim().toLowerCase();

    const filtered = evaluated.filter(({ workItem, pr, evaluation }) => {
      if (filters.projectId !== 'all' && workItem.projectId !== filters.projectId) {
        return false;
      }
      if (filters.priority !== 'all' && workItem.priority !== filters.priority) {
        return false;
      }
      if (filters.onlyBlocked && evaluation.blockers.length === 0) {
        return false;
      }
      if (q) {
        const haystack = [
          workItem.title,
          workItem.displayKey,
          workItem.objective,
          workItem.repoFullName,
          evaluation.nextDecision,
          pr ? `pr #${pr.number} ${pr.title} ${pr.headBranch}` : '',
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    const columns = Object.fromEntries(
      LIFECYCLE_STAGES.map((stage) => [stage, [] as EvaluatedWorkItem[]]),
    ) as Record<LifecycleStage, EvaluatedWorkItem[]>;

    for (const item of filtered) {
      columns[item.evaluation.effectiveStage].push(item);
    }

    for (const stage of LIFECYCLE_STAGES) {
      columns[stage].sort((a, b) => a.workItem.order - b.workItem.order);
    }

    return {
      columns,
      filteredCount: filtered.length,
      totalCount: evaluated.length,
    };
  }, [evaluated, filters]);
}

export function useAttentionItems() {
  const evaluated = useEvaluatedWorkItems();
  return useMemo(() => deriveAttentionItems(evaluated), [evaluated]);
}
