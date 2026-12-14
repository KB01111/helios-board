import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  GitMerge,
  GitPullRequest,
  Link2,
  Plus,
  RefreshCw,
  Search,
  XCircle,
} from 'lucide-react';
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
      <span className="inline-flex items-center gap-1 rounded bg-[var(--helios-merged-bg)] px-1.5 py-0.5 font-mono text-[10.5px] font-medium text-[var(--helios-merged)]">
        <GitMerge className="h-3 w-3" />
        Merged
      </span>
    );
  }
  if (pr.state === 'closed') {
    return (
      <span className="inline-flex items-center gap-1 rounded bg-[var(--helios-danger-bg)] px-1.5 py-0.5 font-mono text-[10.5px] font-medium text-[var(--helios-danger)]">
        <XCircle className="h-3 w-3" />
        Closed
      </span>
    );
  }
  if (pr.isDraft || pr.state === 'draft') {
    return (
      <span className="inline-flex items-center gap-1 rounded bg-[var(--helios-unknown-bg)] px-1.5 py-0.5 font-mono text-[10.5px] font-medium text-[var(--helios-unknown)]">
        <GitPullRequest className="h-3 w-3" />
        Draft
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded bg-[var(--helios-success-bg)] px-1.5 py-0.5 font-mono text-[10.5px] font-medium text-[var(--helios-success)]">
      <GitPullRequest className="h-3 w-3" />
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
      {/* Toolbar */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--helios-border)] bg-[var(--helios-canvas)] px-4 py-2.5 md:h-[52px] md:py-0">
        <div className="flex items-center gap-2">
          <h1 className="text-[15px] font-semibold tracking-[-0.015em]">Pull Requests</h1>
          <span className="rounded bg-[var(--helios-column)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--helios-text-muted)]">
            {filteredPrs.length}
          </span>
          {mode === 'demo' && (
            <span className="rounded bg-[var(--helios-accent-muted)] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[var(--helios-accent)]">
              DEMO INBOX
            </span>
          )}
        </div>

        <div className="flex w-full flex-wrap items-center gap-2 md:w-auto">
          <div className="relative min-w-0 flex-1 md:w-56 md:flex-none">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[var(--helios-text-muted)]" />
            <Input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search PRs, branches, authors..."
              aria-label="Search pull requests"
              className="h-8 bg-[var(--helios-surface)] pl-8 text-[12.5px]"
            />
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={refreshLiveGitHub}
            disabled={syncing}
            className="h-8 gap-1.5 text-[12px]"
          >
            <RefreshCw className={cn('h-3.5 w-3.5', syncing && 'animate-spin')} />
            <span>{mode === 'demo' ? 'Demo Fixtures' : 'Refresh GitHub'}</span>
          </Button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--helios-border)] bg-[var(--helios-sidebar)] px-4 py-2">
        <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Filter PR state">
          {(['all', 'open', 'draft', 'merged', 'closed'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStateFilter(st)}
              className={cn(
                'rounded-md px-2.5 py-1 text-[12px] capitalize transition-colors',
                stateFilter === st
                  ? 'bg-[var(--helios-surface)] font-medium text-[var(--helios-text-primary)] shadow-xs'
                  : 'text-[var(--helios-text-secondary)] hover:text-[var(--helios-text-primary)]',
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
                'rounded-md px-2 py-1 text-[12px] capitalize transition-colors',
                linkFilter === lf
                  ? 'bg-[var(--helios-accent-muted)] font-medium text-[var(--helios-accent)]'
                  : 'text-[var(--helios-text-muted)] hover:text-[var(--helios-text-primary)]',
              )}
            >
              {lf}
            </button>
          ))}
        </div>
      </div>

      {/* Content */}
      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        {mode === 'live' && !githubStatus?.authenticated && pullRequests.length === 0 ? (
          <div className="mx-auto mt-8 max-w-lg rounded-xl border border-[var(--helios-border)] bg-[var(--helios-surface)] p-6 text-center">
            <GitPullRequest className="mx-auto h-7 w-7 text-[var(--helios-text-muted)]" />
            <h2 className="mt-3 text-[15px] font-semibold">Live GitHub integration not connected</h2>
            <p className="mt-1.5 text-[13px] leading-[19px] text-[var(--helios-text-secondary)]">
              {githubStatus?.errorMessage ??
                'Configure the minimal read-only server adapter in Settings to discover pull requests from authorized repositories.'}
            </p>
            <Button
              size="sm"
              onClick={() => navigate('/settings')}
              className="mt-4 bg-[var(--helios-accent)] text-[var(--helios-accent-foreground)]"
            >
              Open Settings
            </Button>
          </div>
        ) : filteredPrs.length === 0 ? (
          <div className="mx-auto mt-8 max-w-md rounded-xl border border-dashed border-[var(--helios-border)] bg-[var(--helios-surface)] p-8 text-center">
            <p className="text-[13.5px] font-medium">No pull requests match your filters</p>
            <p className="mt-1 text-[12.5px] text-[var(--helios-text-muted)]">
              Try switching state or link filters above.
            </p>
          </div>
        ) : (
          <div className="mx-auto max-w-[1160px]">
            {/* Desktop Table */}
            <div className="hidden overflow-hidden rounded-xl border border-[var(--helios-border)] bg-[var(--helios-surface)] md:block">
              <Table>
                <TableHeader>
                  <TableRow className="border-b border-[var(--helios-border)] bg-[var(--helios-column)] hover:bg-[var(--helios-column)]">
                    <TableHead className="text-[11.5px] font-semibold uppercase tracking-wider text-[var(--helios-text-muted)]">
                      Pull Request
                    </TableHead>
                    <TableHead className="text-[11.5px] font-semibold uppercase tracking-wider text-[var(--helios-text-muted)]">
                      State
                    </TableHead>
                    <TableHead className="text-[11.5px] font-semibold uppercase tracking-wider text-[var(--helios-text-muted)]">
                      Checks
                    </TableHead>
                    <TableHead className="text-[11.5px] font-semibold uppercase tracking-wider text-[var(--helios-text-muted)]">
                      Work Item
                    </TableHead>
                    <TableHead className="text-right text-[11.5px] font-semibold uppercase tracking-wider text-[var(--helios-text-muted)]">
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
                        className="border-b border-[var(--helios-border)] hover:bg-[var(--helios-surface-hover)]"
                      >
                        <TableCell className="max-w-[380px] py-3">
                          <div className="font-medium text-[var(--helios-text-primary)]">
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
                            <span className="inline-flex items-center gap-1 text-[12px] text-[var(--helios-success)]">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Visible green
                            </span>
                          ) : pr.state === 'closed' ? (
                            <span className="inline-flex items-center gap-1 text-[12px] text-[var(--helios-text-muted)]">
                              <XCircle className="h-3.5 w-3.5" />
                              Cancelled
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[12px] text-[var(--helios-warning)]">
                              <Clock className="h-3.5 w-3.5" />
                              Pending / Failing
                            </span>
                          )}
                        </TableCell>
                        <TableCell>
                          {linkedItem ? (
                            <button
                              type="button"
                              onClick={() => navigate(`/board/item/${linkedItem.id}`)}
                              className="inline-flex items-center gap-1.5 rounded border border-[var(--helios-border)] bg-[var(--helios-column)] px-2 py-1 font-mono text-[11.5px] text-[var(--helios-text-primary)] hover:border-[var(--helios-accent)]"
                            >
                              {linkedItem.displayKey}
                            </button>
                          ) : (
                            <span className="text-[12px] text-[var(--helios-text-muted)]">
                              Unlinked
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            {!linkedItem && (
                              <>
                                <Popover>
                                  <PopoverTrigger asChild>
                                    <Button
                                      variant="outline"
                                      size="sm"
                                      disabled={unlinkedWorkItems.length === 0}
                                      className="h-7 gap-1 px-2 text-[11.5px]"
                                    >
                                      <Link2 className="h-3 w-3" />
                                      Link
                                    </Button>
                                  </PopoverTrigger>
                                  <PopoverContent align="end" className="w-64 p-2">
                                    <div className="mb-1.5 px-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--helios-text-muted)]">
                                      Link to work item
                                    </div>
                                    <div className="max-h-48 space-y-0.5 overflow-y-auto">
                                      {unlinkedWorkItems.map((wi) => (
                                        <button
                                          key={wi.id}
                                          type="button"
                                          onClick={() => handleLinkToItem(wi.id, pr)}
                                          className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-[12px] hover:bg-[var(--helios-column)]"
                                        >
                                          <span className="font-mono text-[10.5px] text-[var(--helios-text-muted)]">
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
                                  className="h-7 gap-1 px-2 text-[11.5px]"
                                >
                                  <Plus className="h-3 w-3" />
                                  Track
                                </Button>
                              </>
                            )}
                            <Button asChild variant="ghost" size="icon" className="h-7 w-7">
                              <a
                                href={pr.url}
                                target="_blank"
                                rel="noreferrer"
                                aria-label={`Open PR #${pr.number} on GitHub`}
                              >
                                <ExternalLink className="h-3.5 w-3.5" />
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
                    className="rounded-xl border border-[var(--helios-border)] bg-[var(--helios-surface)] p-3.5"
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

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--helios-border)] pt-2.5">
                      {linkedItem ? (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => navigate(`/board/item/${linkedItem.id}`)}
                          className="h-8 font-mono text-[11.5px]"
                        >
                          Open {linkedItem.displayKey}
                        </Button>
                      ) : (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleCreateFromPr(pr)}
                          className="h-8 gap-1 text-[12px]"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Create Work Item
                        </Button>
                      )}
                      <Button asChild variant="ghost" size="sm" className="h-8 gap-1 text-[12px]">
                        <a href={pr.url} target="_blank" rel="noreferrer">
                          <ExternalLink className="h-3.5 w-3.5" />
                          GitHub
                        </a>
                      </Button>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
