import {
  ArrowsClockwise,
  FunnelSimple,
  MagnifyingGlass,
  Plus,
  SlidersHorizontal,
  X,
} from '@phosphor-icons/react';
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
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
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
    <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 px-4 py-2.5 md:h-[56px] md:flex-nowrap md:px-5 md:py-0">
      {/* Left: Quiet Scope Title + Plain Count */}
      <div className="flex min-w-0 items-baseline gap-2.5">
        <h1 className="truncate text-[16px] font-semibold tracking-[-0.02em] text-[var(--helios-text-primary)]">
          {activeProject ? activeProject.name : 'All Projects'}
        </h1>
        <span className="font-mono text-[12px] text-[var(--helios-text-muted)]">
          {filteredCount === totalCount ? totalCount : `${filteredCount}/${totalCount}`}
        </span>
      </div>

      {/* Right: Unified Search/Command Pill, Filter, Display, Optional Live Sync, One Primary CTA */}
      <div className="flex w-full shrink-0 items-center gap-2 md:w-auto">
        {/* Search Pill with integrated Ctrl K command trigger */}
        <div className="relative min-w-0 flex-1 md:w-56 md:flex-none lg:w-64">
          <MagnifyingGlass
            className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[var(--helios-text-muted)]"
            aria-hidden="true"
          />
          <Input
            type="search"
            value={filters.search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search items or PRs..."
            aria-label="Filter work items and pull requests"
            className="h-8.5 rounded-full border-[var(--helios-border)] bg-[var(--helios-surface)] pr-14 pl-8.5 text-[13px] shadow-none placeholder:text-[var(--helios-text-muted)] focus-visible:border-[var(--helios-accent-border)] focus-visible:ring-0"
          />
          {filters.search ? (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Clear search"
              className="absolute top-1/2 right-3 -translate-y-1/2 text-[var(--helios-text-muted)] hover:text-[var(--helios-text-primary)]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setCommandPaletteOpen(true)}
              aria-label="Open command palette"
              className="absolute top-1/2 right-2 hidden -translate-y-1/2 rounded-full bg-[var(--helios-column)] px-2 py-0.5 font-mono text-[10.5px] text-[var(--helios-text-muted)] transition-colors hover:text-[var(--helios-text-primary)] md:inline-flex"
            >
              Ctrl K
            </button>
          )}
        </div>

        {/* Filters Popover */}
        <Popover>
          <PopoverTrigger asChild>
            <Button
              variant="ghost"
              size="sm"
              className={cn(
                'h-8.5 gap-1.5 rounded-full border border-transparent px-3 text-[13px] font-normal text-[var(--helios-text-secondary)] hover:bg-[var(--helios-surface)] hover:text-[var(--helios-text-primary)]',
                activeFilterCount > 0 &&
                  'border-[var(--helios-accent-border)] bg-[var(--helios-accent-muted)] text-[var(--helios-accent-ink)]',
              )}
            >
              <FunnelSimple className="h-4 w-4" />
              <span className="hidden sm:inline">Filter</span>
              {activeFilterCount > 0 && (
                <span className="font-mono text-[11px] font-semibold">
                  {activeFilterCount}
                </span>
              )}
            </Button>
          </PopoverTrigger>
          <PopoverContent
            align="end"
            className="w-72 rounded-2xl border-[var(--helios-border-strong)] bg-[var(--helios-elevated)] p-4 shadow-[var(--shadow-popover)]"
          >
            <div className="mb-3 flex items-center justify-between">
              <span className="text-[13px] font-semibold">Board filters</span>
              {activeFilterCount > 0 && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="text-[12px] font-medium text-[var(--helios-accent-ink)] hover:underline"
                >
                  Reset all
                </button>
              )}
            </div>

            <div className="space-y-3.5">
              <div className="space-y-1.5">
                <Label htmlFor="filter-project" className="text-[12px] text-[var(--helios-text-secondary)]">
                  Project / Repository
                </Label>
                <Select value={filters.projectId} onValueChange={setProjectFilter}>
                  <SelectTrigger id="filter-project" className="h-9 w-full text-[13px]">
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
                <Label htmlFor="filter-priority" className="text-[12px] text-[var(--helios-text-secondary)]">
                  Priority
                </Label>
                <Select
                  value={filters.priority}
                  onValueChange={(v) => setPriorityFilter(v as Priority | 'all')}
                >
                  <SelectTrigger id="filter-priority" className="h-9 w-full text-[13px]">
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
                <Label htmlFor="filter-blocked" className="text-[12.5px] text-[var(--helios-text-secondary)]">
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

        {/* Compact Display Icon Trigger */}
        <Popover>
          <Tooltip>
            <TooltipTrigger asChild>
              <PopoverTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Board display options"
                  className="hidden h-8.5 w-8.5 rounded-full text-[var(--helios-text-secondary)] hover:bg-[var(--helios-surface)] hover:text-[var(--helios-text-primary)] sm:inline-flex"
                >
                  <SlidersHorizontal className="h-4 w-4" />
                </Button>
              </PopoverTrigger>
            </TooltipTrigger>
            <TooltipContent side="bottom">Display options</TooltipContent>
          </Tooltip>
          <PopoverContent
            align="end"
            className="w-64 rounded-2xl border-[var(--helios-border-strong)] bg-[var(--helios-elevated)] p-4 shadow-[var(--shadow-popover)]"
          >
            <div className="mb-3 text-[13px] font-semibold">Board display</div>
            <div className="space-y-3.5">
              <div className="space-y-1.5">
                <Label className="text-[12px] text-[var(--helios-text-secondary)]">
                  Card density
                </Label>
                <div className="grid grid-cols-2 gap-1 rounded-xl bg-[var(--helios-column)] p-1">
                  {(['comfortable', 'compact'] as const).map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setDensity(opt)}
                      className={cn(
                        'rounded-lg py-1.5 text-[12.5px] capitalize transition-colors',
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
                <Label htmlFor="display-evidence" className="text-[12.5px] text-[var(--helios-text-secondary)]">
                  Verification bar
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

        {/* Live GitHub Sync (shown only when actually in Live mode) */}
        {mode === 'live' && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                onClick={refreshLiveGitHub}
                disabled={syncing}
                aria-label={
                  githubStatus?.authenticated
                    ? 'Sync authorized GitHub pull requests'
                    : 'GitHub adapter offline'
                }
                className="hidden h-8.5 w-8.5 rounded-full text-[var(--helios-text-secondary)] hover:bg-[var(--helios-surface)] hover:text-[var(--helios-text-primary)] md:inline-flex"
              >
                <ArrowsClockwise className={cn('h-4 w-4', syncing && 'animate-spin')} />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="bottom">
              {githubStatus?.authenticated ? 'Sync GitHub' : 'GitHub offline'}
            </TooltipContent>
          </Tooltip>
        )}

        {/* Single Clear Deep-Blue Primary Action */}
        <Button
          size="sm"
          onClick={() => openNewIdea('idea')}
          className="hidden h-8.5 gap-1.5 rounded-full bg-[var(--helios-accent)] px-3.5 text-[13px] font-medium text-[var(--helios-accent-foreground)] shadow-xs transition-colors hover:bg-[var(--helios-accent-hover)] md:inline-flex"
        >
          <Plus weight="bold" className="h-3.5 w-3.5" />
          <span>New Idea</span>
        </Button>
      </div>
    </div>
  );
}
