import { useState } from 'react';
import {
  ArrowCounterClockwise,
  ArrowsClockwise,
  Check,
  Flask,
  MoonStars,
  SignOut,
  SunDim,
} from '@phosphor-icons/react';
import { toast } from 'sonner';
import { useWorkspaceStore } from '@/store/useWorkspaceStore';
import { useGitHubIntegration } from '@/hooks/useGitHubIntegration';
import { githubClientAdapter } from '@/integrations/github/clientAdapter';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';
import { AgentCloudSettings } from '@/features/agent-cloud/AgentCloudPanel';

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
      <div className="flex h-[56px] shrink-0 items-center justify-between px-5">
        <h1 className="text-[16px] font-semibold tracking-[-0.02em]">Settings</h1>
        <span className="font-mono text-[11.5px] text-[var(--helios-text-muted)]">v0.1</span>
      </div>

      {/* ChatGPT-grade clean single-column settings directly on matte canvas */}
      <div className="min-h-0 flex-1 overflow-y-auto px-5 pt-2 pb-12">
        <div className="mx-auto max-w-[680px] divide-y divide-[var(--helios-border)]">
          {/* Appearance & Display */}
          <section className="space-y-5 pb-8">
            <div>
              <h2 className="text-[14.5px] font-semibold text-[var(--helios-text-primary)]">
                Appearance
              </h2>
              <p className="mt-0.5 text-[13px] text-[var(--helios-text-secondary)]">
                Neutral charcoal dark and studio light themes with deep cobalt accents.
              </p>
            </div>

            <div className="space-y-4">
              <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                <div>
                  <div className="text-[13.5px] font-medium">Theme</div>
                  <div className="text-[12.5px] text-[var(--helios-text-muted)]">
                    Switch between dark charcoal and light surfaces.
                  </div>
                </div>
                <div className="inline-flex rounded-xl bg-[var(--helios-column)] p-1">
                  <button
                    type="button"
                    onClick={() => setTheme('dark')}
                    className={cn(
                      'inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-[12.5px] transition-colors',
                      theme === 'dark'
                        ? 'bg-[var(--helios-surface)] font-medium text-[var(--helios-text-primary)] shadow-xs'
                        : 'text-[var(--helios-text-muted)] hover:text-[var(--helios-text-primary)]',
                    )}
                  >
                    <MoonStars weight="duotone" className="h-3.5 w-3.5" />
                    Dark
                  </button>
                  <button
                    type="button"
                    onClick={() => setTheme('light')}
                    className={cn(
                      'inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-[12.5px] transition-colors',
                      theme === 'light'
                        ? 'bg-[var(--helios-surface)] font-medium text-[var(--helios-text-primary)] shadow-xs'
                        : 'text-[var(--helios-text-muted)] hover:text-[var(--helios-text-primary)]',
                    )}
                  >
                    <SunDim weight="duotone" className="h-3.5 w-3.5" />
                    Light
                  </button>
                </div>
              </div>

              <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                <div>
                  <div className="text-[13.5px] font-medium">Card density</div>
                  <div className="text-[12.5px] text-[var(--helios-text-muted)]">
                    Adjust vertical breathing room across board columns.
                  </div>
                </div>
                <div className="inline-flex rounded-xl bg-[var(--helios-column)] p-1">
                  {(['comfortable', 'compact'] as const).map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setDensity(opt)}
                      className={cn(
                        'h-8 rounded-lg px-3 text-[12.5px] capitalize transition-colors',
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

              <div className="flex items-center justify-between gap-4">
                <div>
                  <Label htmlFor="settings-evidence-summary" className="text-[13.5px] font-medium">
                    Verification bar on cards
                  </Label>
                  <p className="text-[12.5px] text-[var(--helios-text-muted)]">
                    Show segmented evidence progress on board cards.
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

          {/* Workspace Environment */}
          <section className="space-y-4 py-8">
            <div>
              <h2 className="text-[14.5px] font-semibold">Workspace environment</h2>
              <p className="mt-0.5 text-[13px] text-[var(--helios-text-secondary)]">
                Demo and Live namespaces stay strictly isolated in browser storage.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setMode('demo')}
                className={cn(
                  'rounded-2xl border p-4 text-left transition-colors',
                  mode === 'demo'
                    ? 'border-[var(--helios-accent-border)] bg-[var(--helios-accent-muted)]'
                    : 'border-[var(--helios-border)] bg-[var(--helios-surface)] hover:border-[var(--helios-border-strong)]',
                )}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[13.5px] font-semibold">Demo workspace</span>
                  {mode === 'demo' && (
                    <Check weight="bold" className="h-4 w-4 text-[var(--helios-accent-ink)]" />
                  )}
                </div>
                <p className="mt-1 text-[12.5px] leading-[18px] text-[var(--helios-text-secondary)]">
                  Realistic projects, deterministic simulations, and sample visual diffs.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setMode('live')}
                className={cn(
                  'rounded-2xl border p-4 text-left transition-colors',
                  mode === 'live'
                    ? 'border-[var(--helios-accent-border)] bg-[var(--helios-accent-muted)]'
                    : 'border-[var(--helios-border)] bg-[var(--helios-surface)] hover:border-[var(--helios-border-strong)]',
                )}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[13.5px] font-semibold">Live workspace</span>
                  {mode === 'live' && (
                    <Check weight="bold" className="h-4 w-4 text-[var(--helios-accent-ink)]" />
                  )}
                </div>
                <p className="mt-1 text-[12.5px] leading-[18px] text-[var(--helios-text-secondary)]">
                  Clean local planning plus authorized read-only GitHub PR sync.
                </p>
              </button>
            </div>

            {mode === 'demo' && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    resetDemoWorkspace();
                    toast.success('Demo workspace restored to initial scenarios.');
                  }}
                  className="h-8.5 gap-1.5 rounded-full px-3.5 text-[12.5px]"
                >
                  <ArrowCounterClockwise className="h-3.5 w-3.5" />
                  Reset Demo Workspace
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={toggleDemoStressDataset}
                  className="h-8.5 gap-1.5 rounded-full px-3.5 text-[12.5px]"
                >
                  <Flask weight="duotone" className="h-3.5 w-3.5 text-[var(--helios-accent-ink)]" />
                  {demoStressActive
                    ? 'Remove 200 Benchmark Items'
                    : 'Populate +200 Benchmark Items'}
                </Button>
              </div>
            )}
          </section>

          {/* Read-Only GitHub Integration */}
          <section className="space-y-4 py-8">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[14.5px] font-semibold">Read-only GitHub integration</h2>
              <span
                className={cn(
                  'rounded-full px-2.5 py-0.5 text-[11px] font-medium',
                  githubStatus?.authenticated
                    ? 'bg-[var(--helios-success-bg)] text-[var(--helios-success)]'
                    : 'bg-[var(--helios-unknown-bg)] text-[var(--helios-unknown)]',
                )}
              >
                {githubStatus?.authenticated
                  ? 'Authenticated'
                  : githubStatus?.configured
                    ? 'Auth required'
                    : 'Unconfigured'}
              </span>
            </div>

            <p className="text-[13px] leading-[19px] text-[var(--helios-text-secondary)]">
              GitHub credentials stay server-side (<code className="font-mono text-[12px]">GITHUB_TOKEN</code>).
              No write or merge operations exist, and private responses never persist in browser storage.
            </p>

            {githubStatus?.errorMessage && (
              <div className="rounded-xl border border-[var(--helios-border)] bg-[var(--helios-surface)] px-3.5 py-2.5 text-[12.5px] text-[var(--helios-text-secondary)]">
                {githubStatus.errorMessage}
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="adapter-bearer" className="text-[12.5px] text-[var(--helios-text-secondary)]">
                Local adapter session token (in-memory only)
              </Label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <Input
                  id="adapter-bearer"
                  type="password"
                  value={sessionTokenInput}
                  onChange={(e) => setSessionTokenInput(e.target.value)}
                  placeholder="Matches server HELIOS_API_AUTH_TOKEN"
                  className="h-9.5 flex-1 rounded-xl border-[var(--helios-border)] bg-[var(--helios-surface)] font-mono text-[12.5px] shadow-none"
                />
                <Button
                  type="button"
                  size="sm"
                  disabled={!sessionTokenInput.trim()}
                  onClick={handleApplySessionToken}
                  className="h-9.5 rounded-full bg-[var(--helios-accent)] px-4 text-[13px] text-[var(--helios-accent-foreground)] hover:bg-[var(--helios-accent-hover)]"
                >
                  Authenticate
                </Button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <Button
                variant="outline"
                size="sm"
                onClick={refreshLiveGitHub}
                disabled={syncing || mode !== 'live'}
                className="h-8.5 gap-1.5 rounded-full px-3.5 text-[12.5px]"
              >
                <ArrowsClockwise className={cn('h-3.5 w-3.5', syncing && 'animate-spin')} />
                Sync repositories
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={disconnectAndClear}
                className="h-8.5 gap-1.5 rounded-full px-3 text-[12.5px] text-[var(--helios-danger)] hover:bg-[var(--helios-danger-bg)] hover:text-[var(--helios-danger)]"
              >
                <SignOut className="h-3.5 w-3.5" />
                Disconnect & clear cache
              </Button>
            </div>
          </section>

          <AgentCloudSettings />

          {/* Platform Capability Boundaries */}
          <section className="space-y-4 pt-8">
            <div>
              <h2 className="text-[14.5px] font-semibold">Platform boundaries</h2>
              <p className="mt-0.5 text-[13px] text-[var(--helios-text-secondary)]">
                Typed contracts live in <code className="font-mono text-[12px]">src/integrations/contracts/</code> for future runtimes.
              </p>
            </div>

            <div className="divide-y divide-[var(--helios-border)] border-t border-b border-[var(--helios-border)]">
              {[
                {
                  name: 'Helios Board Control Plane',
                  detail: 'Intent capture, criteria, lifecycle board, human decision inbox',
                  state: 'Active',
                },
                {
                  name: 'GitHub Read-Only Integration',
                  detail: 'Server-side authenticated adapter with repo allowlist',
                  state: githubStatus?.authenticated ? 'Connected' : 'Unconfigured',
                },
                {
                  name: 'Helios Agent Cloud',
                  detail: 'Opt-in durable coding queue via Agent Cloud, with one Board-owned slot',
                  state: 'Optional',
                },
                {
                  name: 'Helios PR Agent',
                  detail: 'Automated review, finding validation, visual regression',
                  state: 'Demo samples only',
                },
              ].map((row) => (
                <div
                  key={row.name}
                  className="flex flex-col justify-between gap-1 py-3 sm:flex-row sm:items-center"
                >
                  <div>
                    <div className="text-[13px] font-medium text-[var(--helios-text-primary)]">
                      {row.name}
                    </div>
                    <div className="text-[12px] text-[var(--helios-text-muted)]">
                      {row.detail}
                    </div>
                  </div>
                  <span className="shrink-0 font-mono text-[11px] text-[var(--helios-text-secondary)]">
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
