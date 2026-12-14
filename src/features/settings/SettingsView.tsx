import { useState } from 'react';
import {
  Database,
  FlaskConical,
  GitBranch,
  LogOut,
  Moon,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import { toast } from 'sonner';
import { useWorkspaceStore } from '@/store/useWorkspaceStore';
import { useGitHubIntegration } from '@/hooks/useGitHubIntegration';
import { githubClientAdapter } from '@/integrations/github/clientAdapter';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';

export function SettingsView() {
  const theme = useWorkspaceStore((s) => s.theme);
  const setTheme = useWorkspaceStore((s) => s.setTheme);
  const mode = useWorkspaceStore((s) => s.mode);
  const setMode = useWorkspaceStore((s) => s.setMode);
  const density = useWorkspaceStore((s) => s.density);
  const setDensity = useWorkspaceStore((s) => s.setDensity);
  const showEvidenceSummary = useWorkspaceStore((s) => s.showEvidenceSummary);
  const setShowEvidenceSummary = useWorkspaceStore((s) => s.setShowEvidenceSummary);
  const demoStressActive = useWorkspaceStore((s) => s.demoStressActive);
  const resetDemoWorkspace = useWorkspaceStore((s) => s.resetDemoWorkspace);
  const toggleDemoStressDataset = useWorkspaceStore((s) => s.toggleDemoStressDataset);

  const { status: githubStatus, syncing, refreshLiveGitHub, disconnectAndClear } =
    useGitHubIntegration();
  const [sessionTokenInput, setSessionTokenInput] = useState('');

  const handleApplySessionToken = async () => {
    githubClientAdapter.setInMemorySessionToken(sessionTokenInput);
    setSessionTokenInput('');
    toast.info('Session token kept in memory only (never stored in browser storage).');
    await refreshLiveGitHub();
  };

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col overflow-hidden">
      <div className="flex h-[52px] shrink-0 items-center justify-between border-b border-[var(--helios-border)] bg-[var(--helios-canvas)] px-4">
        <h1 className="text-[15px] font-semibold tracking-[-0.015em]">Settings</h1>
        <span className="font-mono text-[11px] text-[var(--helios-text-muted)]">
          Helios Board v0.1
        </span>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-6">
        <div className="mx-auto max-w-[780px] space-y-6">
          {/* Appearance & Display */}
          <section className="rounded-xl border border-[var(--helios-border)] bg-[var(--helios-surface)] p-5">
            <h2 className="text-[14px] font-semibold text-[var(--helios-text-primary)]">
              Appearance & Workspace Density
            </h2>
            <p className="mt-0.5 text-[12.5px] text-[var(--helios-text-secondary)]">
              Both dark graphite and light alabaster themes are engineered for WCAG 2.2 AA contrast.
            </p>

            <div className="mt-4 space-y-4">
              <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                <div>
                  <div className="text-[13px] font-medium">Theme</div>
                  <div className="text-[12px] text-[var(--helios-text-muted)]">
                    Switch between dark and light visual tokens.
                  </div>
                </div>
                <div className="inline-flex rounded-lg border border-[var(--helios-border)] bg-[var(--helios-column)] p-0.5">
                  <button
                    type="button"
                    onClick={() => setTheme('dark')}
                    className={cn(
                      'inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-[12.5px] transition-colors',
                      theme === 'dark'
                        ? 'bg-[var(--helios-surface)] font-medium text-[var(--helios-text-primary)] shadow-xs'
                        : 'text-[var(--helios-text-muted)]',
                    )}
                  >
                    <Moon className="h-3.5 w-3.5" />
                    Dark
                  </button>
                  <button
                    type="button"
                    onClick={() => setTheme('light')}
                    className={cn(
                      'inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-[12.5px] transition-colors',
                      theme === 'light'
                        ? 'bg-[var(--helios-surface)] font-medium text-[var(--helios-text-primary)] shadow-xs'
                        : 'text-[var(--helios-text-muted)]',
                    )}
                  >
                    <Sun className="h-3.5 w-3.5" />
                    Light
                  </button>
                </div>
              </div>

              <div className="flex flex-col justify-between gap-2 border-t border-[var(--helios-border)] pt-4 sm:flex-row sm:items-center">
                <div>
                  <div className="text-[13px] font-medium">Card Density</div>
                  <div className="text-[12px] text-[var(--helios-text-muted)]">
                    Adjust vertical padding across Kanban columns.
                  </div>
                </div>
                <div className="inline-flex rounded-lg border border-[var(--helios-border)] bg-[var(--helios-column)] p-0.5">
                  {(['comfortable', 'compact'] as const).map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setDensity(opt)}
                      className={cn(
                        'h-8 rounded-md px-3 text-[12.5px] capitalize transition-colors',
                        density === opt
                          ? 'bg-[var(--helios-surface)] font-medium text-[var(--helios-text-primary)] shadow-xs'
                          : 'text-[var(--helios-text-muted)]',
                      )}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between gap-4 border-t border-[var(--helios-border)] pt-4">
                <div>
                  <Label htmlFor="settings-evidence-summary" className="text-[13px] font-medium">
                    Show Verification Counts on Board Cards
                  </Label>
                  <p className="text-[12px] text-[var(--helios-text-muted)]">
                    Display compact passed/failed/stale evidence tallies on Kanban cards.
                  </p>
                </div>
                <Switch
                  id="settings-evidence-summary"
                  checked={showEvidenceSummary}
                  onCheckedChange={setShowEvidenceSummary}
                />
              </div>
            </div>
          </section>

          {/* Workspace Mode & Local Persistence */}
          <section className="rounded-xl border border-[var(--helios-border)] bg-[var(--helios-surface)] p-5">
            <div className="flex items-center gap-2">
              <Database className="h-4 w-4 text-[var(--helios-accent)]" />
              <h2 className="text-[14px] font-semibold">Workspace Namespace & Demo Environment</h2>
            </div>
            <p className="mt-1 text-[12.5px] text-[var(--helios-text-secondary)]">
              Demo and Live workspaces use completely isolated local persistence namespaces. Locally
              authored ideas and acceptance criteria are stored only in this browser.
            </p>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setMode('demo')}
                className={cn(
                  'rounded-lg border p-3.5 text-left transition-colors',
                  mode === 'demo'
                    ? 'border-[var(--helios-accent)] bg-[var(--helios-accent-muted)]'
                    : 'border-[var(--helios-border)] bg-[var(--helios-column)] hover:border-[var(--helios-border-strong)]',
                )}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[13px] font-semibold">Demo Workspace</span>
                  {mode === 'demo' && (
                    <span className="font-mono text-[10px] font-medium text-[var(--helios-accent)]">
                      ACTIVE
                    </span>
                  )}
                </div>
                <p className="mt-1 text-[12px] text-[var(--helios-text-secondary)]">
                  Explore realistic Helios projects, deterministic simulations, and sample visual evidence without credentials.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setMode('live')}
                className={cn(
                  'rounded-lg border p-3.5 text-left transition-colors',
                  mode === 'live'
                    ? 'border-[var(--helios-accent)] bg-[var(--helios-accent-muted)]'
                    : 'border-[var(--helios-border)] bg-[var(--helios-column)] hover:border-[var(--helios-border-strong)]',
                )}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[13px] font-semibold">Live Workspace</span>
                  {mode === 'live' && (
                    <span className="font-mono text-[10px] font-medium text-[var(--helios-accent)]">
                      ACTIVE
                    </span>
                  )}
                </div>
                <p className="mt-1 text-[12px] text-[var(--helios-text-secondary)]">
                  Clean workspace for local planning and authorized read-only GitHub PR sync. Zero demo data contamination.
                </p>
              </button>
            </div>

            {mode === 'demo' && (
              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[var(--helios-border)] pt-4">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    resetDemoWorkspace();
                    toast.success('Demo workspace restored to initial scenarios.');
                  }}
                  className="h-8 gap-1.5 text-[12px]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset Demo Workspace
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={toggleDemoStressDataset}
                  className="h-8 gap-1.5 text-[12px]"
                >
                  <FlaskConical className="h-3.5 w-3.5 text-[var(--helios-accent)]" />
                  {demoStressActive
                    ? 'Remove 200 Benchmark Items'
                    : 'Populate +200 Benchmark Items'}
                </Button>
              </div>
            )}
          </section>

          {/* Minimal Read-Only GitHub Integration */}
          <section className="rounded-xl border border-[var(--helios-border)] bg-[var(--helios-surface)] p-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <GitBranch className="h-4 w-4 text-[var(--helios-accent)]" />
                <h2 className="text-[14px] font-semibold">Read-Only GitHub Integration</h2>
              </div>
              <span
                className={cn(
                  'rounded px-2 py-0.5 font-mono text-[10.5px] font-medium',
                  githubStatus?.authenticated
                    ? 'bg-[var(--helios-success-bg)] text-[var(--helios-success)]'
                    : 'bg-[var(--helios-unknown-bg)] text-[var(--helios-unknown)]',
                )}
              >
                {githubStatus?.authenticated
                  ? 'AUTHENTICATED (READ-ONLY)'
                  : githubStatus?.configured
                    ? 'AUTH REQUIRED'
                    : 'UNCONFIGURED'}
              </span>
            </div>

            <p className="mt-1.5 text-[12.5px] leading-[18px] text-[var(--helios-text-secondary)]">
              All GitHub credentials stay strictly server-side (<code className="font-mono text-[11.5px]">GITHUB_TOKEN</code>).
              No write or merge operations exist. Private GitHub responses are kept in memory only and never persisted to browser storage.
            </p>

            {githubStatus?.errorMessage && (
              <div className="mt-3 rounded-lg border border-[var(--helios-border)] bg-[var(--helios-column)] px-3 py-2 text-[12px] text-[var(--helios-text-secondary)]">
                {githubStatus.errorMessage}
              </div>
            )}

            <div className="mt-4 space-y-2">
              <Label htmlFor="adapter-bearer" className="text-[12px] text-[var(--helios-text-secondary)]">
                Local Adapter Session Token (in-memory only, matches server <code className="font-mono text-[11px]">HELIOS_API_AUTH_TOKEN</code>)
              </Label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <Input
                  id="adapter-bearer"
                  type="password"
                  value={sessionTokenInput}
                  onChange={(e) => setSessionTokenInput(e.target.value)}
                  placeholder="Enter local session token for /api/github/*"
                  className="h-9 flex-1 bg-[var(--helios-canvas)] font-mono text-[12px]"
                />
                <Button
                  type="button"
                  size="sm"
                  disabled={!sessionTokenInput.trim()}
                  onClick={handleApplySessionToken}
                  className="h-9 bg-[var(--helios-accent)] text-[var(--helios-accent-foreground)]"
                >
                  Authenticate
                </Button>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[var(--helios-border)] pt-4">
              <Button
                variant="outline"
                size="sm"
                onClick={refreshLiveGitHub}
                disabled={syncing || mode !== 'live'}
                className="h-8 gap-1.5 text-[12px]"
              >
                <RefreshCw className={cn('h-3.5 w-3.5', syncing && 'animate-spin')} />
                Sync Authorized Repositories
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={disconnectAndClear}
                className="h-8 gap-1.5 text-[12px] text-[var(--helios-danger)] hover:bg-[var(--helios-danger-bg)] hover:text-[var(--helios-danger)]"
              >
                <LogOut className="h-3.5 w-3.5" />
                Disconnect & Clear Cache
              </Button>
            </div>
          </section>

          {/* Future Architecture & Capabilities */}
          <section className="rounded-xl border border-[var(--helios-border)] bg-[var(--helios-surface)] p-5">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[var(--helios-accent)]" />
              <h2 className="text-[14px] font-semibold">Platform Capability Boundaries</h2>
            </div>
            <p className="mt-1 text-[12.5px] text-[var(--helios-text-secondary)]">
              Narrow TypeScript contracts are prepared in <code className="font-mono text-[11.5px]">src/integrations/contracts/</code> for
              future orchestration and independent verification without coupling the frontend to any execution runtime.
            </p>

            <div className="mt-3 divide-y divide-[var(--helios-border)] overflow-hidden rounded-lg border border-[var(--helios-border)]">
              {[
                {
                  name: 'Helios Board Control Plane',
                  detail: 'Intent capture, criteria, lifecycle UI, human decision inbox, local persistence',
                  state: 'Active',
                },
                {
                  name: 'GitHub Read-Only Integration',
                  detail: 'Server-side authenticated adapter with repo allowlist & PR/check observation',
                  state: githubStatus?.authenticated ? 'Connected' : 'Ready (Unconfigured)',
                },
                {
                  name: 'Helios Agent Cloud (OpenAI Symphony)',
                  detail: 'Scheduling, workspace leases, retries, multi-agent orchestration',
                  state: 'Contract Prepared · Not Connected',
                },
                {
                  name: 'Helios PR Agent (Independent Verification)',
                  detail: 'Automated review, finding validation, live visual regression & Windows runtime runs',
                  state: 'Contract Prepared · Demo Samples Only',
                },
              ].map((row) => (
                <div
                  key={row.name}
                  className="flex flex-col justify-between gap-1 bg-[var(--helios-column)] px-3.5 py-2.5 sm:flex-row sm:items-center"
                >
                  <div>
                    <div className="text-[12.5px] font-medium text-[var(--helios-text-primary)]">
                      {row.name}
                    </div>
                    <div className="text-[11.5px] text-[var(--helios-text-muted)]">
                      {row.detail}
                    </div>
                  </div>
                  <span className="shrink-0 font-mono text-[10.5px] text-[var(--helios-text-secondary)]">
                    {row.state}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
