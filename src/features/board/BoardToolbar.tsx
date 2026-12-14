import {
  Command,
  Filter,
  Plus,
  RefreshCw,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { useWorkspaceStore } from '@/store/useWorkspaceStore';
import { useActiveWorkspace } from '@/hooks/useEvaluatedBoard';
import { useGitHubIntegration } from '@/hooks/useGitHubIntegration';
import { PRIORITIES, PRIORITY_LABELS, type Priority } from '@/domain/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { cn } from '@/lib/utils';

interface BoardToolbarProps {
  filteredCount: number;
  totalCount: number;
}

export function BoardToolbar({ filteredCount, totalCount }: BoardToolbarProps) {
  const mode = useWorkspaceStore((s) => s.mode);
  const filters = useWorkspaceStore((s) => s.filters);
  const density = useWorkspaceStore((s) => s.density);
  const showEvidenceSummary = useWorkspaceStore((s) => s.showEvidenceSummary);
  const setSearch = useWorkspaceStore((s) => s.setSearch);
  const setProjectFilter = useWorkspaceStore((s) => s.setProjectFilter);
  const setPriorityFilter = useWorkspaceStore((s) => s.setPriorityFilter);
  const setOnlyBlocked = useWorkspaceStore((s) => s.setOnlyBlocked);
  const resetFilters = useWorkspaceStore((s) => s.resetFilters);
  const setDensity = useWorkspaceStore((s) => s.setDensity);
  const setShowEvidenceSummary = useWorkspaceStore((s) => s.setShowEvidenceSummary);
  const setCommandPaletteOpen = useWorkspaceStore((s) => s.setCommandPaletteOpen);
  const openNewIdea = useWorkspaceStore((s) => s.openNewIdea);

  const { projects } = useActiveWorkspace();
  const { status: githubStatus, syncing, refreshLiveGitHub } = useGitHubIntegration();

  const activeProject =
    filters.projectId === 'all'
      ? null
      : projects.find((p) => p.id === filters.projectId) ?? null;

  const activeFilterCount =
    (filters.projectId !== 'all' ? 1 : 0) +
    (filters.priority !== 'all' ? 1 : 0) +
    (filters.onlyBlocked ? 1 : 0);

  return (
    <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--helios-border)] bg-[var(--helios-canvas)] px-3 py-2.5 md:h-[52px] md:flex-nowrap md:px-4 md:py-0">
      {/* Left: Workspace & Project Title */}
      <div className="flex min-w-0 items-center gap-2.5">
        <div className="flex min-w-0 items-center gap-2">
          <h1 className="truncate text-[15px] font-semibold tracking-[-0.015em] text-[var(--helios-text-primary)]">
            {activeProject ? activeProject.name : 'All Projects'}
          </h1>
          <span className="rounded bg-[var(--helios-column)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--helios-text-muted)]">
            {filteredCount === totalCount ? totalCount : `${filteredCount}/${totalCount}`}
          </span>
          {mode === 'demo' && (
            <span className="hidden rounded border border-[var(--helios-border)] bg-[var(--helios-accent-muted)] px-1.5 py-0.5 font-mono text-[10px] font-medium tracking-wide text-[var(--helios-accent)] lg:inline-flex">
              DEMO
            </span>
          )}
        </div>
      </div>

      {/* Right: Search, Filters, Display, Sync, Command Palette, New Idea */}
      <div className="flex w-full shrink-0 items-center gap-1.5 md:w-auto">
        {/* Global Search */}
        <div className="relative min-w-0 flex-1 md:w-40 md:flex-none lg:w-52 xl:w-64">
          <Search
            className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[var(--helios-text-muted)]"
            aria-hidden="true"
          />
          <Input
            type="search"
            value={filters.search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter work items, PRs..."
            aria-label="Filter work items and pull requests"
            className="h-8 border-[var(--helios-border)] bg-[var(--helios-surface)] pr-7 pl-8 text-[12.5px] placeholder:text-[var(--helios-text-muted)]"
          />
          {filters.search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Clear search"
              className="absolute top-1/2 right-2 -translate-y-1/2 text-[var(--helios-text-muted)] hover:text-[var(--helios-text-primary)]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Compact Filters Popover */}
        <Popover>
          <PopoverTrigger asChild>
            <Button
              variant="outline"
              size="sm"
              className={cn(
                'h-8 gap-1.5 border-[var(--helios-border)] bg-[var(--helios-surface)] px-2.5 text-[12.5px] font-normal text-[var(--helios-text-secondary)] hover:bg-[var(--helios-surface-hover)] hover:text-[var(--helios-text-primary)]',
                activeFilterCount > 0 &&
                  'border-[var(--helios-accent)] text-[var(--helios-text-primary)]',
              )}
            >
              <Filter className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Filter</span>
              {activeFilterCount > 0 && (
                <span className="rounded bg-[var(--helios-accent-muted)] px-1 font-mono text-[10.5px] font-medium text-[var(--helios-accent)]">
                  {activeFilterCount}
                </span>
              )}
            </Button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-72 border-[var(--helios-border-strong)] bg-[var(--helios-elevated)] p-3.5">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-[12.5px] font-semibold">Board Filters</span>
              {activeFilterCount > 0 && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="text-[11.5px] text-[var(--helios-accent)] hover:underline"
                >
                  Reset all
                </button>
              )}
            </div>

            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="filter-project" className="text-[11.5px] text-[var(--helios-text-secondary)]">
                  Project / Repository
                </Label>
                <Select value={filters.projectId} onValueChange={setProjectFilter}>
                  <SelectTrigger id="filter-project" className="h-8 w-full text-[12.5px]">
                    <SelectValue placeholder="All projects" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All projects</SelectItem>
                    {projects.map((project) => (
                      <SelectItem key={project.id} value={project.id}>
                        {project.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="filter-priority" className="text-[11.5px] text-[var(--helios-text-secondary)]">
                  Priority
                </Label>
                <Select
                  value={filters.priority}
                  onValueChange={(v) => setPriorityFilter(v as Priority | 'all')}
                >
                  <SelectTrigger id="filter-priority" className="h-8 w-full text-[12.5px]">
                    <SelectValue placeholder="Any priority" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Any priority</SelectItem>
                    {PRIORITIES.map((p) => (
                      <SelectItem key={p} value={p}>
                        {PRIORITY_LABELS[p]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <Separator className="bg-[var(--helios-border)]" />

              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="filter-blocked" className="text-[12px] text-[var(--helios-text-secondary)]">
                  Only items with blockers
                </Label>
                <Switch
                  id="filter-blocked"
                  checked={filters.onlyBlocked}
                  onCheckedChange={setOnlyBlocked}
                />
              </div>
            </div>
          </PopoverContent>
        </Popover>

        {/* Display Controls Popover */}
        <Popover>
          <PopoverTrigger asChild>
            <Button
              variant="outline"
              size="sm"
              aria-label="Board display options"
              className="hidden h-8 gap-1.5 border-[var(--helios-border)] bg-[var(--helios-surface)] px-2.5 text-[12.5px] font-normal text-[var(--helios-text-secondary)] hover:bg-[var(--helios-surface-hover)] hover:text-[var(--helios-text-primary)] sm:inline-flex"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span className="hidden lg:inline">Display</span>
            </Button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-64 border-[var(--helios-border-strong)] bg-[var(--helios-elevated)] p-3.5">
            <div className="mb-3 text-[12.5px] font-semibold">Board Display</div>
            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label className="text-[11.5px] text-[var(--helios-text-secondary)]">
                  Card density
                </Label>
                <div className="grid grid-cols-2 gap-1 rounded-md border border-[var(--helios-border)] bg-[var(--helios-column)] p-0.5">
                  {(['comfortable', 'compact'] as const).map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setDensity(opt)}
                      className={cn(
                        'rounded py-1 text-[12px] capitalize transition-colors',
                        density === opt
                          ? 'bg-[var(--helios-surface)] font-medium text-[var(--helios-text-primary)] shadow-xs'
                          : 'text-[var(--helios-text-muted)] hover:text-[var(--helios-text-primary)]',
                      )}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="display-evidence" className="text-[12px] text-[var(--helios-text-secondary)]">
                  Show verification counts
                </Label>
                <Switch
                  id="display-evidence"
                  checked={showEvidenceSummary}
                  onCheckedChange={setShowEvidenceSummary}
                />
              </div>
            </div>
          </PopoverContent>
        </Popover>

        {/* GitHub Sync Status */}
        <Button
          variant="outline"
          size="sm"
          onClick={refreshLiveGitHub}
          disabled={syncing}
          title={
            mode === 'demo'
              ? 'Demo workspace (local deterministic state)'
              : githubStatus?.authenticated
                ? 'Refresh authorized read-only GitHub PRs'
                : 'Live GitHub adapter unconfigured'
          }
          className="hidden h-8 gap-1.5 border-[var(--helios-border)] bg-[var(--helios-surface)] px-2.5 text-[12px] font-normal text-[var(--helios-text-secondary)] hover:bg-[var(--helios-surface-hover)] hover:text-[var(--helios-text-primary)] lg:inline-flex"
        >
          <RefreshCw className={cn('h-3.5 w-3.5', syncing && 'animate-spin')} />
          <span>
            {mode === 'demo'
              ? 'Demo Sync'
              : githubStatus?.authenticated
                ? 'Sync GitHub'
                : 'GitHub Offline'}
          </span>
        </Button>

        {/* Command Palette Trigger */}
        <Button
          variant="outline"
          size="sm"
          onClick={() => setCommandPaletteOpen(true)}
          aria-label="Open command palette"
          className="hidden h-8 gap-1.5 border-[var(--helios-border)] bg-[var(--helios-surface)] px-2 text-[12px] font-normal text-[var(--helios-text-muted)] hover:bg-[var(--helios-surface-hover)] hover:text-[var(--helios-text-primary)] md:inline-flex"
        >
          <Command className="h-3.5 w-3.5" />
          <kbd className="hidden font-mono text-[10.5px] xl:inline">Ctrl K</kbd>
        </Button>

        {/* Refined New Idea Primary CTA */}
        <Button
          size="sm"
          onClick={() => openNewIdea('idea')}
          className="hidden h-8 gap-1.5 rounded-md bg-[var(--helios-accent)] px-3 text-[12.5px] font-medium text-[var(--helios-accent-foreground)] hover:bg-[var(--helios-accent-hover)] md:inline-flex"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>New Idea</span>
        </Button>
      </div>
    </div>
  );
}
