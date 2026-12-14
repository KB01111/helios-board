import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowsClockwise,
  BellRinging,
  FolderSimple,
  GearSix,
  GitPullRequest,
  Kanban,
  MoonStars,
  Plus,
  SunDim,
} from '@phosphor-icons/react';
import { toast } from 'sonner';
import { PLANNING_STAGES, STAGE_METADATA } from '@/domain/types';
import { useWorkspaceStore } from '@/store/useWorkspaceStore';
import { useActiveWorkspace, useEvaluatedWorkItems } from '@/hooks/useEvaluatedBoard';
import { useGitHubIntegration } from '@/hooks/useGitHubIntegration';
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from '@/components/ui/command';
import { StageIcon, shortRepoName } from '@/features/board/StageVisuals';

export function CommandPalette() {
  const navigate = useNavigate();
  const location = useLocation();

  const open = useWorkspaceStore((s) => s.commandPaletteOpen);
  const setOpen = useWorkspaceStore((s) => s.setCommandPaletteOpen);
  const theme = useWorkspaceStore((s) => s.theme);
  const toggleTheme = useWorkspaceStore((s) => s.toggleTheme);
  const openNewIdea = useWorkspaceStore((s) => s.openNewIdea);
  const setProjectFilter = useWorkspaceStore((s) => s.setProjectFilter);
  const moveWorkItemStage = useWorkspaceStore((s) => s.moveWorkItemStage);

  const { projects, pullRequests } = useActiveWorkspace();
  const evaluatedItems = useEvaluatedWorkItems();
  const { refreshLiveGitHub } = useGitHubIntegration();

  const activeItemMatch = location.pathname.match(/^\/board\/item\/([^/]+)$/);
  const activeItemId = activeItemMatch?.[1] ?? null;
  const activeEntry = activeItemId
    ? evaluatedItems.find((e) => e.workItem.id === activeItemId) ?? null
    : null;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen(!open);
        return;
      }

      const tag = (e.target as HTMLElement | null)?.tagName;
      const isEditing =
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        (e.target as HTMLElement | null)?.isContentEditable;

      if (!open && !isEditing && !e.metaKey && !e.ctrlKey && !e.altKey && e.key === 'c') {
        e.preventDefault();
        openNewIdea('idea');
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, setOpen, openNewIdea]);

  const runAndClose = (fn: () => void) => {
    setOpen(false);
    fn();
  };

  return (
    <CommandDialog
      open={open}
      onOpenChange={setOpen}
      title="Helios Command Palette"
      description="Search work items, pull requests, projects, and workspace actions."
    >
      <CommandInput placeholder="Search work items, PRs, projects, or actions..." />
      <CommandList className="max-h-[420px]">
        <CommandEmpty>No matching work items or commands.</CommandEmpty>

        {/* Contextual stage movement when a work item is open */}
        {activeEntry && activeEntry.pr?.state !== 'merged' && (
          <>
            <CommandGroup heading={`Move ${activeEntry.workItem.displayKey}`}>
              {PLANNING_STAGES.map((stage) => (
                <CommandItem
                  key={`move-${stage}`}
                  onSelect={() =>
                    runAndClose(() => {
                      const res = moveWorkItemStage(activeEntry.workItem.id, stage);
                      if (!res.ok && res.reason) toast.warning(res.reason);
                    })
                  }
                >
                  <StageIcon stage={stage} className="mr-2" />
                  <span>Move to {STAGE_METADATA[stage].label}</span>
                </CommandItem>
              ))}
            </CommandGroup>
            <CommandSeparator />
          </>
        )}

        {/* Quick Actions */}
        <CommandGroup heading="Actions">
          <CommandItem onSelect={() => runAndClose(() => openNewIdea('idea'))}>
            <Plus weight="bold" className="mr-2 h-4 w-4 text-[var(--helios-accent-ink)]" />
            <span>Create New Idea</span>
            <CommandShortcut>C</CommandShortcut>
          </CommandItem>
          <CommandItem onSelect={() => runAndClose(() => toggleTheme())}>
            {theme === 'dark' ? (
              <SunDim weight="duotone" className="mr-2 h-4 w-4" />
            ) : (
              <MoonStars weight="duotone" className="mr-2 h-4 w-4" />
            )}
            <span>Switch to {theme === 'dark' ? 'Light' : 'Dark'} Theme</span>
          </CommandItem>
          <CommandItem onSelect={() => runAndClose(() => void refreshLiveGitHub())}>
            <ArrowsClockwise className="mr-2 h-4 w-4" />
            <span>Refresh GitHub Information</span>
          </CommandItem>
        </CommandGroup>

        <CommandSeparator />

        {/* Navigation */}
        <CommandGroup heading="Navigation">
          <CommandItem onSelect={() => runAndClose(() => navigate('/board'))}>
            <Kanban weight="duotone" className="mr-2 h-4 w-4" />
            <span>Go to Board</span>
          </CommandItem>
          <CommandItem onSelect={() => runAndClose(() => navigate('/attention'))}>
            <BellRinging weight="duotone" className="mr-2 h-4 w-4" />
            <span>Go to Needs Attention</span>
          </CommandItem>
          <CommandItem onSelect={() => runAndClose(() => navigate('/pull-requests'))}>
            <GitPullRequest weight="duotone" className="mr-2 h-4 w-4" />
            <span>Go to Pull Requests</span>
          </CommandItem>
          <CommandItem onSelect={() => runAndClose(() => navigate('/settings'))}>
            <GearSix weight="duotone" className="mr-2 h-4 w-4" />
            <span>Go to Settings</span>
          </CommandItem>
        </CommandGroup>

        <CommandSeparator />

        {/* Projects */}
        <CommandGroup heading="Filter by Project">
          <CommandItem
            onSelect={() =>
              runAndClose(() => {
                setProjectFilter('all');
                navigate('/board');
              })
            }
          >
            <FolderSimple weight="duotone" className="mr-2 h-4 w-4" />
            <span>All Projects</span>
          </CommandItem>
          {projects.map((project) => (
            <CommandItem
              key={project.id}
              onSelect={() =>
                runAndClose(() => {
                  setProjectFilter(project.id);
                  navigate('/board');
                })
              }
            >
              <FolderSimple className="mr-2 h-4 w-4 text-[var(--helios-text-muted)]" />
              <span>{project.name}</span>
              <span className="ml-auto font-mono text-[11px] text-[var(--helios-text-muted)]">
                {shortRepoName(project.repoFullName)}
              </span>
            </CommandItem>
          ))}
        </CommandGroup>

        <CommandSeparator />

        {/* Work Items */}
        <CommandGroup heading="Work Items">
          {evaluatedItems.slice(0, 30).map(({ workItem, evaluation }) => (
            <CommandItem
              key={workItem.id}
              value={`${workItem.displayKey} ${workItem.title} ${workItem.repoFullName}`}
              onSelect={() => runAndClose(() => navigate(`/board/item/${workItem.id}`))}
            >
              <StageIcon stage={evaluation.effectiveStage} className="mr-2" />
              <span className="mr-2 font-mono text-[11px] text-[var(--helios-text-muted)]">
                {workItem.displayKey}
              </span>
              <span className="truncate">{workItem.title}</span>
            </CommandItem>
          ))}
        </CommandGroup>

        {/* Pull Requests */}
        {pullRequests.length > 0 && (
          <>
            <CommandSeparator />
            <CommandGroup heading="Pull Requests">
              {pullRequests.map((pr) => (
                <CommandItem
                  key={pr.id}
                  value={`PR #${pr.number} ${pr.title} ${pr.repoFullName}`}
                  onSelect={() =>
                    runAndClose(() => {
                      const linked = evaluatedItems.find((e) => e.workItem.linkedPrId === pr.id);
                      if (linked) {
                        navigate(`/board/item/${linked.workItem.id}`);
                      } else {
                        navigate('/pull-requests');
                      }
                    })
                  }
                >
                  <GitPullRequest className="mr-2 h-4 w-4 text-[var(--helios-text-muted)]" />
                  <span className="mr-2 font-mono text-[11px] text-[var(--helios-text-muted)]">
                    #{pr.number}
                  </span>
                  <span className="truncate">{pr.title}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </>
        )}
      </CommandList>
    </CommandDialog>
  );
}
