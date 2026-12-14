import { useState, type ReactNode } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  AlertCircle,
  Columns3,
  FolderGit2,
  GitPullRequest,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
  Settings,
  Sun,
} from 'lucide-react';
import { HeliosMark } from '@/components/layout/HeliosMark';
import { HELIOS_FAST_EASE } from '@/components/motion/HeliosMotion';
import { useWorkspaceStore } from '@/store/useWorkspaceStore';
import { useActiveWorkspace, useAttentionItems } from '@/hooks/useEvaluatedBoard';
import { useGitHubIntegration } from '@/hooks/useGitHubIntegration';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { Separator } from '@/components/ui/separator';
import { cn } from '@/lib/utils';

interface AppShellProps {
  children: ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const theme = useWorkspaceStore((s) => s.theme);
  const toggleTheme = useWorkspaceStore((s) => s.toggleTheme);
  const mode = useWorkspaceStore((s) => s.mode);
  const setMode = useWorkspaceStore((s) => s.setMode);
  const sidebarCollapsed = useWorkspaceStore((s) => s.sidebarCollapsed);
  const toggleSidebar = useWorkspaceStore((s) => s.toggleSidebar);
  const projectFilter = useWorkspaceStore((s) => s.filters.projectId);
  const setProjectFilter = useWorkspaceStore((s) => s.setProjectFilter);
  const setCommandPaletteOpen = useWorkspaceStore((s) => s.setCommandPaletteOpen);
  const openNewIdea = useWorkspaceStore((s) => s.openNewIdea);
  const liveAnnouncement = useWorkspaceStore((s) => s.liveAnnouncement);

  const { projects, pullRequests } = useActiveWorkspace();
  const attentionItems = useAttentionItems();
  const { status: githubStatus } = useGitHubIntegration();
  const isLargeDesktop = useMediaQuery('(min-width: 1024px)');
  const effectiveSidebarCollapsed = sidebarCollapsed || !isLargeDesktop;

  const criticalAttentionCount = attentionItems.filter(
    (item) => item.urgencyGroup === 'blocking',
  ).length;
  const openPrCount = pullRequests.filter(
    (pr) => pr.state === 'open' || pr.state === 'draft',
  ).length;

  const navItems = [
    {
      to: '/board',
      label: 'Board',
      icon: Columns3,
      badge: null as number | null,
      critical: false,
    },
    {
      to: '/attention',
      label: 'Needs Attention',
      icon: AlertCircle,
      badge: attentionItems.length > 0 ? attentionItems.length : null,
      critical: criticalAttentionCount > 0,
    },
    {
      to: '/pull-requests',
      label: 'Pull Requests',
      icon: GitPullRequest,
      badge: openPrCount > 0 ? openPrCount : null,
      critical: false,
    },
    {
      to: '/settings',
      label: 'Settings',
      icon: Settings,
      badge: null as number | null,
      critical: false,
    },
  ];

  const handleProjectClick = (projectId: string | 'all') => {
    setProjectFilter(projectId);
    if (!location.pathname.startsWith('/board')) {
      navigate('/board');
    }
    setMobileNavOpen(false);
  };

  const renderSidebarBody = (collapsed: boolean, isMobile = false) => (
    <div className="flex h-full flex-col bg-[var(--helios-sidebar)] text-[var(--helios-text-primary)]">
      {/* Brand & Workspace Selector */}
      <div
        className={cn(
          'flex h-[52px] shrink-0 items-center border-b border-[var(--helios-border)]',
          collapsed ? 'justify-center px-2' : 'justify-between px-3',
        )}
      >
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              aria-label="Switch workspace mode"
              className={cn(
                'flex items-center gap-2.5 rounded-md px-1.5 py-1 text-left transition-colors duration-150 hover:bg-[var(--sidebar-accent)]',
                collapsed ? 'justify-center' : 'min-w-0 flex-1',
              )}
            >
              <HeliosMark />
              {!collapsed && (
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-[13.5px] font-semibold tracking-[-0.015em]">
                      Helios Board
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 text-[11px] text-[var(--helios-text-muted)]">
                    <span
                      className={cn(
                        'inline-block h-1.5 w-1.5 rounded-full',
                        mode === 'demo'
                          ? 'bg-[var(--helios-accent)]'
                          : githubStatus?.authenticated
                            ? 'bg-[var(--helios-success)]'
                            : 'bg-[var(--helios-unknown)]',
                      )}
                    />
                    <span className="truncate">
                      {mode === 'demo' ? 'Demo Workspace' : 'Live Workspace'}
                    </span>
                  </div>
                </div>
              )}
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-60">
            <DropdownMenuLabel className="text-[11px] font-medium uppercase tracking-wider text-[var(--helios-text-muted)]">
              Workspace Environment
            </DropdownMenuLabel>
            <DropdownMenuItem
              onClick={() => setMode('demo')}
              className="flex flex-col items-start gap-0.5 py-2"
            >
              <div className="flex w-full items-center justify-between text-[13px] font-medium">
                <span>Demo Workspace</span>
                {mode === 'demo' && (
                  <span className="font-mono text-[10px] text-[var(--helios-accent)]">ACTIVE</span>
                )}
              </div>
              <span className="text-[11.5px] text-[var(--helios-text-muted)]">
                Interactive scenarios, local storage & simulation controls
              </span>
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => setMode('live')}
              className="flex flex-col items-start gap-0.5 py-2"
            >
              <div className="flex w-full items-center justify-between text-[13px] font-medium">
                <span>Live Workspace</span>
                {mode === 'live' && (
                  <span className="font-mono text-[10px] text-[var(--helios-success)]">ACTIVE</span>
                )}
              </div>
              <span className="text-[11.5px] text-[var(--helios-text-muted)]">
                Isolated local tasks & authorized read-only GitHub sync
              </span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        {!isMobile && !collapsed && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                onClick={toggleSidebar}
                aria-label="Collapse sidebar"
                className="h-7 w-7 shrink-0 text-[var(--helios-text-muted)] hover:text-[var(--helios-text-primary)]"
              >
                <PanelLeftClose className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right">Collapse sidebar</TooltipContent>
          </Tooltip>
        )}
      </div>

      {/* Primary Navigation */}
      <nav aria-label="Primary navigation" className="flex flex-col gap-0.5 p-2">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive =
            item.to === '/board'
              ? location.pathname === '/' || location.pathname.startsWith('/board')
              : location.pathname.startsWith(item.to);

          const linkEl = (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => setMobileNavOpen(false)}
              className={cn(
                'group flex items-center gap-2.5 rounded-md px-2.5 py-2 text-[13px] font-medium transition-colors duration-150',
                collapsed && 'justify-center px-0',
                isActive
                  ? 'bg-[var(--sidebar-accent)] text-[var(--helios-text-primary)]'
                  : 'text-[var(--helios-text-secondary)] hover:bg-[var(--sidebar-accent)] hover:text-[var(--helios-text-primary)]',
              )}
            >
              <Icon
                className={cn(
                  'h-4 w-4 shrink-0',
                  isActive
                    ? 'text-[var(--helios-accent)]'
                    : item.critical
                      ? 'text-[var(--helios-danger)]'
                      : 'text-[var(--helios-text-muted)] group-hover:text-[var(--helios-text-secondary)]',
                )}
              />
              {!collapsed && <span className="min-w-0 flex-1 truncate">{item.label}</span>}
              {!collapsed && item.badge !== null && (
                <span
                  className={cn(
                    'rounded px-1.5 py-0.5 font-mono text-[11px] font-medium leading-none',
                    item.critical
                      ? 'bg-[var(--helios-danger-bg)] text-[var(--helios-danger)]'
                      : 'bg-[var(--helios-column)] text-[var(--helios-text-secondary)]',
                  )}
                >
                  {item.badge}
                </span>
              )}
            </NavLink>
          );

          if (collapsed) {
            return (
              <Tooltip key={item.to}>
                <TooltipTrigger asChild>{linkEl}</TooltipTrigger>
                <TooltipContent side="right">
                  {item.label}
                  {item.badge !== null ? ` (${item.badge})` : ''}
                </TooltipContent>
              </Tooltip>
            );
          }

          return linkEl;
        })}
      </nav>

      <Separator className="mx-2 w-auto bg-[var(--helios-border)]" />

      {/* Projects & Repositories */}
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-2 py-2.5">
        {!collapsed && (
          <div className="mb-1.5 flex items-center justify-between px-2">
            <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--helios-text-muted)]">
              Projects
            </span>
            {projectFilter !== 'all' && (
              <button
                type="button"
                onClick={() => handleProjectClick('all')}
                className="text-[11px] text-[var(--helios-accent)] hover:underline"
              >
                All
              </button>
            )}
          </div>
        )}

        <div className="flex flex-col gap-0.5" role="list" aria-label="Projects">
          {!collapsed && (
            <button
              type="button"
              onClick={() => handleProjectClick('all')}
              className={cn(
                'flex items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-[12.5px] transition-colors duration-150',
                projectFilter === 'all' && location.pathname.startsWith('/board')
                  ? 'bg-[var(--sidebar-accent)] font-medium text-[var(--helios-text-primary)]'
                  : 'text-[var(--helios-text-secondary)] hover:bg-[var(--sidebar-accent)] hover:text-[var(--helios-text-primary)]',
              )}
            >
              <FolderGit2 className="h-3.5 w-3.5 shrink-0 text-[var(--helios-text-muted)]" />
              <span className="truncate">All Projects</span>
            </button>
          )}

          {projects.map((project) => {
            const active = projectFilter === project.id && location.pathname.startsWith('/board');
            const btn = (
              <button
                key={project.id}
                type="button"
                onClick={() => handleProjectClick(project.id)}
                className={cn(
                  'flex items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-[12.5px] transition-colors duration-150',
                  collapsed && 'justify-center px-0',
                  active
                    ? 'bg-[var(--sidebar-accent)] font-medium text-[var(--helios-text-primary)]'
                    : 'text-[var(--helios-text-secondary)] hover:bg-[var(--sidebar-accent)] hover:text-[var(--helios-text-primary)]',
                )}
              >
                <span
                  className={cn(
                    'h-2 w-2 shrink-0 rounded-full',
                    active ? 'bg-[var(--helios-accent)]' : 'bg-[var(--helios-border-strong)]',
                  )}
                />
                {!collapsed && <span className="truncate">{project.name}</span>}
              </button>
            );

            if (collapsed) {
              return (
                <Tooltip key={project.id}>
                  <TooltipTrigger asChild>{btn}</TooltipTrigger>
                  <TooltipContent side="right">{project.name}</TooltipContent>
                </Tooltip>
              );
            }

            return btn;
          })}
        </div>
      </div>

      {/* Footer: Integration Status & Theme */}
      <div className="shrink-0 border-t border-[var(--helios-border)] p-2">
        {!collapsed ? (
          <div className="mb-2 rounded-md border border-[var(--helios-border)] bg-[var(--helios-surface)] px-2.5 py-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium text-[var(--helios-text-secondary)]">
                {mode === 'demo' ? 'Demo Mode' : 'GitHub Read-Only'}
              </span>
              <span
                className={cn(
                  'rounded px-1.5 py-0.5 font-mono text-[10px] font-medium',
                  mode === 'demo'
                    ? 'bg-[var(--helios-accent-muted)] text-[var(--helios-accent)]'
                    : githubStatus?.authenticated
                      ? 'bg-[var(--helios-success-bg)] text-[var(--helios-success)]'
                      : 'bg-[var(--helios-unknown-bg)] text-[var(--helios-unknown)]',
                )}
              >
                {mode === 'demo'
                  ? 'LOCAL'
                  : githubStatus?.authenticated
                    ? 'SYNCED'
                    : 'OFFLINE'}
              </span>
            </div>
            <p className="mt-1 text-[11px] leading-[15px] text-[var(--helios-text-muted)]">
              {mode === 'demo'
                ? 'Stored in this browser. No external credentials needed.'
                : githubStatus?.authenticated
                  ? `${githubStatus.allowedRepos.length} authorized repo(s)`
                  : 'Configure adapter in Settings for live PRs.'}
            </p>
          </div>
        ) : null}

        <div
          className={cn(
            'flex items-center gap-1',
            collapsed ? 'flex-col' : 'justify-between',
          )}
        >
          {collapsed && !isMobile && (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={toggleSidebar}
                  aria-label="Expand sidebar"
                  className="h-8 w-8 text-[var(--helios-text-muted)] hover:text-[var(--helios-text-primary)]"
                >
                  <PanelLeftOpen className="h-4 w-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="right">Expand sidebar</TooltipContent>
            </Tooltip>
          )}

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size={collapsed ? 'icon' : 'sm'}
                onClick={toggleTheme}
                aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
                className={cn(
                  'text-[var(--helios-text-secondary)] hover:text-[var(--helios-text-primary)]',
                  collapsed ? 'h-8 w-8' : 'h-8 flex-1 justify-start gap-2 px-2 text-[12.5px]',
                )}
              >
                {theme === 'dark' ? (
                  <Sun className="h-3.5 w-3.5 shrink-0" />
                ) : (
                  <Moon className="h-3.5 w-3.5 shrink-0" />
                )}
                {!collapsed && <span>{theme === 'dark' ? 'Light theme' : 'Dark theme'}</span>}
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right">
              Switch to {theme === 'dark' ? 'light' : 'dark'} theme
            </TooltipContent>
          </Tooltip>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-[var(--helios-canvas)] text-[var(--helios-text-primary)]">
      {/* Skip to main content link for keyboard accessibility */}
      <a
        href="#helios-main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-[var(--helios-accent)] focus:px-3 focus:py-2 focus:text-xs focus:font-semibold focus:text-[var(--helios-accent-foreground)]"
      >
        Skip to main content
      </a>

      {/* Accessible screen-reader live region */}
      <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {liveAnnouncement}
      </div>

      {/* Desktop Collapsible Sidebar */}
      <motion.aside
        initial={false}
        animate={{ width: effectiveSidebarCollapsed ? 60 : 216 }}
        transition={HELIOS_FAST_EASE}
        className="hidden h-full shrink-0 overflow-hidden border-r border-[var(--helios-border)] md:block"
      >
        {renderSidebarBody(effectiveSidebarCollapsed)}
      </motion.aside>

      {/* Mobile Slide-Out Navigation Sheet */}
      <Sheet open={mobileNavOpen} onOpenChange={setMobileNavOpen}>
        <SheetContent
          side="left"
          className="w-[272px] border-r border-[var(--helios-border)] bg-[var(--helios-sidebar)] p-0"
        >
          <SheetHeader className="sr-only">
            <SheetTitle>Helios Board Navigation</SheetTitle>
            <SheetDescription>Switch views, workspace mode, and project filters.</SheetDescription>
          </SheetHeader>
          {renderSidebarBody(false, true)}
        </SheetContent>
      </Sheet>

      {/* Main Content Region */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* Mobile Compact Top Header (< md) */}
        <header className="flex h-[52px] shrink-0 items-center justify-between gap-2 border-b border-[var(--helios-border)] bg-[var(--helios-sidebar)] px-3 md:hidden">
          <div className="flex min-w-0 items-center gap-2">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation menu"
              className="h-10 w-10 shrink-0 text-[var(--helios-text-primary)]"
            >
              <Menu className="h-5 w-5" />
            </Button>
            <HeliosMark className="h-5 w-5" />
            <span className="truncate text-[14px] font-semibold tracking-[-0.015em]">
              Helios Board
            </span>
            {mode === 'demo' && (
              <span className="rounded bg-[var(--helios-accent-muted)] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[var(--helios-accent)]">
                DEMO
              </span>
            )}
          </div>

          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setCommandPaletteOpen(true)}
              aria-label="Open command palette"
              className="h-10 w-10 text-[var(--helios-text-secondary)]"
            >
              <Search className="h-4 w-4" />
            </Button>
            <Button
              size="sm"
              onClick={() => openNewIdea('idea')}
              className="h-9 gap-1 rounded-md bg-[var(--helios-accent)] px-2.5 text-[12.5px] font-medium text-[var(--helios-accent-foreground)] hover:bg-[var(--helios-accent-hover)]"
            >
              <Plus className="h-4 w-4" />
              <span>Idea</span>
            </Button>
          </div>
        </header>

        <main id="helios-main-content" className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
          {children}
        </main>
      </div>
    </div>
  );
}
