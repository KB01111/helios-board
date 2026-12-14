import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowsClockwise,
  ArrowUpRight,
  CheckCircle,
  Clock,
  GitMerge,
  GitPullRequest,
  LinkSimple,
  MagnifyingGlass,
  Plus,
  XCircle,
} from '@phosphor-icons/react';
import { toast } from 'sonner';
import type { LinkedPullRequest, PullRequestState } from '@/domain/types';
import { useActiveWorkspace } from '@/hooks/useEvaluatedBoard';
import { useWorkspaceStore } from '@/store/useWorkspaceStore';
import { useGitHubIntegration } from '@/hooks/useGitHubIntegration';
import { shortRepoName } from '@/features/board/StageVisuals';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { cn } from '@/lib/utils';

type PrFilterState = 'all' | PullRequestState;
type LinkFilter = 'all' | 'linked' | 'unlinked';

function PrStateBadge({ pr }: { pr: LinkedPullRequest }) {
  if (pr.state === 'merged') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--helios-merged-bg)] px-2.5 py-0.5 text-[11.5px] font-medium text-[var(--helios-merged)]">
        <GitMerge weight="duotone" className="h-3.5 w-3.5" />
        Merged
      </span>
    );
  }
  if (pr.state === 'closed') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--helios-danger-bg)] px-2.5 py-0.5 text-[11.5px] font-medium text-[var(--helios-danger)]">
        <XCircle weight="fill" className="h-3.5 w-3.5" />
        Closed
      </span>
    );
  }
  if (pr.isDraft || pr.state === 'draft') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--helios-unknown-bg)] px-2.5 py-0.5 text-[11.5px] font-medium text-[var(--helios-unknown)]">
        <GitPullRequest className="h-3.5 w-3.5" />
        Draft
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--helios-success-bg)] px-2.5 py-0.5 text-[11.5px] font-medium text-[var(--helios-success)]">
      <GitPullRequest weight="duotone" className="h-3.5 w-3.5" />
      Open
    </span>
  );
}

export function PullRequestsView() {
  const navigate = useNavigate();
  const mode = useWorkspaceStore((s) => s.mode);
  const linkPullRequest = useWorkspaceStore((s) => s.linkPullRequest);
  const createWorkItemFromPullRequest = useWorkspaceStore(
    (s) => s.createWorkItemFromPullRequest,
  );

  const { pullRequests, workItems } = useActiveWorkspace();
  const { status: githubStatus, syncing, refreshLiveGitHub } = useGitHubIntegration();

  const [search, setSearch] = useState('');
  const [stateFilter, setStateFilter] = useState<PrFilterState>('all');
  const [linkFilter, setLinkFilter] = useState<LinkFilter>('all');

  const workItemByPrId = useMemo(() => {
    const map = new Map<string, (typeof workItems)[number]>();
    for (const item of workItems) {
      if (item.linkedPrId) {
        map.set(item.linkedPrId, item);
      }
    }
    return map;
  }, [workItems]);

  const unlinkedWorkItems = useMemo(
    () => workItems.filter((w) => !w.linkedPrId),
    [workItems],
  );

  const filteredPrs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return pullRequests.filter((pr) => {
      if (stateFilter !== 'all' && pr.state !== stateFilter) return false;
      const isLinked = workItemByPrId.has(pr.id);
      if (linkFilter === 'linked' && !isLinked) return false;
      if (linkFilter === 'unlinked' && isLinked) return false;
      if (q) {
        const hay = `${pr.number} ${pr.title} ${pr.repoFullName} ${pr.headBranch} ${pr.author}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [pullRequests, stateFilter, linkFilter, search, workItemByPrId]);

  const handleCreateFromPr = (pr: LinkedPullRequest) => {
    const res = createWorkItemFromPullRequest(pr.id);
    if (!res.ok) {
      toast.warning(res.reason ?? 'Could not create work item.');
      return;
    }
    toast.success(`Created work item from PR #${pr.number}.`);
    if (res.workItemId) {
      navigate(`/board/item/${res.workItemId}`);
    }
  };

  const handleLinkToItem = (workItemId: string, pr: LinkedPullRequest) => {
    const res = linkPullRequest(workItemId, pr.id);
    if (!res.ok) {
      toast.warning(res.reason ?? 'Unable to link pull request.');
      return;
    }
    toast.success(`Linked PR #${pr.number} to work item.`);
  };

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col overflow-hidden">
      {/* Single Distilled Header */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 px-5 py-2.5 md:h-[56px] md:py-0">
        <div className="flex items-baseline gap-2.5">
          <h1 className="text-[16px] font-semibold tracking-[-0.02em]">Pull Requests</h1>
          <span className="font-mono text-[12px] text-[var(--helios-text-muted)]">
            {filteredPrs.length}
          </span>
        </div>

        <div className="flex w-full flex-wrap items-center gap-2 md:w-auto">
          <div className="relative min-w-0 flex-1 md:w-60 md:flex-none">
            <MagnifyingGlass className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[var(--helios-text-muted)]" />
            <Input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search PRs, branches, authors..."
              aria-label="Search pull requests"
              className="h-8.5 rounded-full border-[var(--helios-border)] bg-[var(--helios-surface)] pl-8.5 text-[13px] shadow-none"
            />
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
      </div>

      {/* Content */}
      <div className="min-h-0 flex-1 overflow-y-auto px-5 pt-1 pb-10">
        <div className="mx-auto max-w-[1080px] space-y-4">
          {/* Calm Inline Filter Pills */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-1">
            <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Filter PR state">
              {(['all', 'open', 'draft', 'merged', 'closed'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStateFilter(st)}
                  className={cn(
                    'rounded-full px-3 py-1 text-[12.5px] capitalize transition-colors',
                    stateFilter === st
                      ? 'bg-[var(--helios-surface)] font-medium text-[var(--helios-text-primary)]'
                      : 'text-[var(--helios-text-muted)] hover:text-[var(--helios-text-primary)]',
                  )}
                >
                  {st}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1" role="group" aria-label="Filter link status">
              {(['all', 'linked', 'unlinked'] as const).map((lf) => (
                <button
                  key={lf}
                  type="button"
                  onClick={() => setLinkFilter(lf)}
                  className={cn(
                    'rounded-full px-2.5 py-1 text-[12px] capitalize transition-colors',
                    linkFilter === lf
                      ? 'bg-[var(--helios-accent-muted)] font-medium text-[var(--helios-accent-ink)]'
                      : 'text-[var(--helios-text-muted)] hover:text-[var(--helios-text-primary)]',
                  )}
                >
                  {lf}
                </button>
              ))}
            </div>
          </div>

          {mode === 'live' && !githubStatus?.authenticated && pullRequests.length === 0 ? (
            <div className="mx-auto mt-8 max-w-lg rounded-2xl border border-[var(--helios-border)] bg-[var(--helios-surface)] p-7 text-center">
              <GitPullRequest weight="duotone" className="mx-auto h-7 w-7 text-[var(--helios-text-muted)]" />
              <h2 className="mt-3 text-[15px] font-semibold">Live GitHub integration not connected</h2>
              <p className="mt-1.5 text-[13px] leading-[19px] text-[var(--helios-text-secondary)]">
                {githubStatus?.errorMessage ??
                  'Configure the read-only server adapter in Settings to observe pull requests.'}
              </p>
              <Button
                size="sm"
                onClick={() => navigate('/settings')}
                className="mt-5 h-9 rounded-full bg-[var(--helios-accent)] px-4 text-[var(--helios-accent-foreground)] hover:bg-[var(--helios-accent-hover)]"
              >
                Open Settings
              </Button>
            </div>
          ) : filteredPrs.length === 0 ? (
            <div className="mx-auto mt-8 max-w-md rounded-2xl border border-dashed border-[var(--helios-border-strong)] p-8 text-center">
              <p className="text-[14px] font-medium">No pull requests match your filters</p>
              <p className="mt-1 text-[12.5px] text-[var(--helios-text-muted)]">
                Switch state or link filters above to view more pull requests.
              </p>
            </div>
          ) : (
            <>
              {/* Desktop Clean Hairline Table (no boxed outer frame) */}
              <div className="hidden border-t border-[var(--helios-border)] md:block">
                <Table>
                  <TableHeader>
                    <TableRow className="border-b border-[var(--helios-border)] hover:bg-transparent">
                      <TableHead className="pl-0 text-[12px] font-medium text-[var(--helios-text-muted)]">
                        Pull request
                      </TableHead>
                      <TableHead className="text-[12px] font-medium text-[var(--helios-text-muted)]">
                        State
                      </TableHead>
                      <TableHead className="text-[12px] font-medium text-[var(--helios-text-muted)]">
                        Checks
                      </TableHead>
                      <TableHead className="text-[12px] font-medium text-[var(--helios-text-muted)]">
                        Work item
                      </TableHead>
                      <TableHead className="pr-0 text-right text-[12px] font-medium text-[var(--helios-text-muted)]">
                        Actions
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredPrs.map((pr) => {
                      const linkedItem = workItemByPrId.get(pr.id);
                      return (
                        <TableRow
                          key={pr.id}
                          className="border-b border-[var(--helios-border)] hover:bg-[var(--helios-surface)]/50"
                        >
                          <TableCell className="max-w-[400px] py-3.5 pl-0">
                            <div className="text-[13.5px] font-medium text-[var(--helios-text-primary)]">
                              {pr.title}
                            </div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 font-mono text-[11px] text-[var(--helios-text-muted)]">
                              <span>{shortRepoName(pr.repoFullName)}</span>
                              <span>·</span>
                              <span>#{pr.number}</span>
                              <span>·</span>
                              <span>{pr.headSha.slice(0, 7)}</span>
                              <span>·</span>
                              <span>@{pr.author}</span>
                            </div>
                          </TableCell>
                          <TableCell>
                            <PrStateBadge pr={pr} />
                          </TableCell>
                          <TableCell>
                            {pr.visibleChecksGreen ? (
                              <span className="inline-flex items-center gap-1.5 text-[12.5px] text-[var(--helios-success)]">
                                <CheckCircle weight="fill" className="h-3.5 w-3.5" />
                                Visible green
                              </span>
                            ) : pr.state === 'closed' ? (
                              <span className="inline-flex items-center gap-1.5 text-[12.5px] text-[var(--helios-text-muted)]">
                                <XCircle className="h-3.5 w-3.5" />
                                Cancelled
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 text-[12.5px] text-[var(--helios-warning)]">
                                <Clock weight="duotone" className="h-3.5 w-3.5" />
                                Pending / Failing
                              </span>
                            )}
                          </TableCell>
                          <TableCell>
                            {linkedItem ? (
                              <button
                                type="button"
                                onClick={() => navigate(`/board/item/${linkedItem.id}`)}
                                className="font-mono text-[12px] font-medium text-[var(--helios-accent-ink)] hover:underline"
                              >
                                {linkedItem.displayKey}
                              </button>
                            ) : (
                              <span className="text-[12px] text-[var(--helios-text-muted)]">
                                Unlinked
                              </span>
                            )}
                          </TableCell>
                          <TableCell className="pr-0 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              {!linkedItem && (
                                <>
                                  <Popover>
                                    <PopoverTrigger asChild>
                                      <Button
                                        variant="ghost"
                                        size="sm"
                                        disabled={unlinkedWorkItems.length === 0}
                                        className="h-7.5 gap-1 rounded-full px-2.5 text-[12px] text-[var(--helios-text-secondary)] hover:bg-[var(--helios-surface)] hover:text-[var(--helios-text-primary)]"
                                      >
                                        <LinkSimple className="h-3.5 w-3.5" />
                                        Link
                                      </Button>
                                    </PopoverTrigger>
                                    <PopoverContent align="end" className="w-64 rounded-2xl p-2">
                                      <div className="mb-1.5 px-2 text-[11.5px] font-medium text-[var(--helios-text-muted)]">
                                        Link to work item
                                      </div>
                                      <div className="max-h-48 space-y-0.5 overflow-y-auto">
                                        {unlinkedWorkItems.map((wi) => (
                                          <button
                                            key={wi.id}
                                            type="button"
                                            onClick={() => handleLinkToItem(wi.id, pr)}
                                            className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[12.5px] hover:bg-[var(--helios-column)]"
                                          >
                                            <span className="font-mono text-[11px] text-[var(--helios-text-muted)]">
                                              {wi.displayKey}
                                            </span>
                                            <span className="truncate">{wi.title}</span>
                                          </button>
                                        ))}
                                      </div>
                                    </PopoverContent>
                                  </Popover>
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => handleCreateFromPr(pr)}
                                    className="h-7.5 gap-1 rounded-full px-2.5 text-[12px]"
                                  >
                                    <Plus weight="bold" className="h-3 w-3" />
                                    Track
                                  </Button>
                                </>
                              )}
                              <Button asChild variant="ghost" size="icon" className="h-8 w-8 rounded-full text-[var(--helios-text-muted)] hover:bg-[var(--helios-surface)] hover:text-[var(--helios-text-primary)]">
                                <a
                                  href={pr.url}
                                  target="_blank"
                                  rel="noreferrer"
                                  aria-label={`Open PR #${pr.number} on GitHub`}
                                >
                                  <ArrowUpRight className="h-4 w-4" />
                                </a>
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>

              {/* Mobile Stacked Cards */}
              <div className="space-y-2.5 md:hidden">
                {filteredPrs.map((pr) => {
                  const linkedItem = workItemByPrId.get(pr.id);
                  return (
                    <article
                      key={pr.id}
                      className="rounded-2xl border border-[var(--helios-border)] bg-[var(--helios-surface)] p-4"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-[13.5px] font-medium text-[var(--helios-text-primary)]">
                            {pr.title}
                          </div>
                          <div className="mt-1 font-mono text-[11px] text-[var(--helios-text-muted)]">
                            {shortRepoName(pr.repoFullName)} · #{pr.number} · {pr.headSha.slice(0, 7)}
                          </div>
                        </div>
                        <PrStateBadge pr={pr} />
                      </div>

                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                        {linkedItem ? (
                          <button
                            type="button"
                            onClick={() => navigate(`/board/item/${linkedItem.id}`)}
                            className="font-mono text-[12px] font-medium text-[var(--helios-accent-ink)]"
                          >
                            Open {linkedItem.displayKey}
                          </button>
                        ) : (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleCreateFromPr(pr)}
                            className="h-8 gap-1 rounded-full text-[12px]"
                          >
                            <Plus weight="bold" className="h-3 w-3" />
                            Create Work Item
                          </Button>
                        )}
                        <Button asChild variant="ghost" size="sm" className="h-8 gap-1 rounded-full text-[12px]">
                          <a href={pr.url} target="_blank" rel="noreferrer">
                            GitHub
                            <ArrowUpRight className="h-3.5 w-3.5" />
                          </a>
                        </Button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
