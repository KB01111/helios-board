import { create } from 'zustand';
import type {
  ActivityEvent,
  CreateWorkItemInput,
  LifecycleStage,
  LinkedPullRequest,
  PlanningStage,
  Priority,
  Project,
  WorkItem,
  WorkspaceMode,
} from '@/domain/types';
import {
  canManuallyTransitionStage,
  isAsyncResponseFresh,
} from '@/domain/readiness/evaluateReadiness';
import {
  createDefaultEvidenceForLinkedPr,
  createDemoSnapshot,
  createEmptyLiveSnapshot,
  generateStressWorkItems,
} from '@/integrations/demo/demoSeed';
import {
  runDemoSimulation,
  type DemoSimulationAction,
} from '@/integrations/demo/demoSimulator';
import {
  clearWorkspaceSnapshot,
  loadPreferences,
  loadWorkspaceSnapshot,
  savePreferences,
  saveWorkspaceSnapshot,
} from '@/persistence/storage';

export type BoardDensity = 'comfortable' | 'compact';

export interface BoardFilters {
  search: string;
  projectId: string | 'all';
  priority: Priority | 'all';
  onlyBlocked: boolean;
}

interface WorkspaceSlice {
  projects: Project[];
  workItems: WorkItem[];
  pullRequests: LinkedPullRequest[];
  lastSavedAt: string | null;
}

interface WorkspaceStoreState {
  // Preferences & UI Shell
  theme: 'dark' | 'light';
  mode: WorkspaceMode;
  sidebarCollapsed: boolean;
  density: BoardDensity;
  showEvidenceSummary: boolean;
  commandPaletteOpen: boolean;
  newIdeaOpen: boolean;
  newIdeaDefaultStage: 'idea' | 'ready';
  liveAnnouncement: string;
  persistenceError: string | null;
  demoStressActive: boolean;

  // Filters
  filters: BoardFilters;

  // Strictly separated Demo & Live data namespaces
  workspaces: Record<WorkspaceMode, WorkspaceSlice>;

  // Actions — UI & Preferences
  setTheme: (theme: 'dark' | 'light') => void;
  toggleTheme: () => void;
  setMode: (mode: WorkspaceMode) => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  toggleSidebar: () => void;
  setDensity: (density: BoardDensity) => void;
  setShowEvidenceSummary: (show: boolean) => void;
  setCommandPaletteOpen: (open: boolean) => void;
  openNewIdea: (defaultStage?: 'idea' | 'ready') => void;
  setNewIdeaOpen: (open: boolean) => void;
  announce: (message: string) => void;

  // Actions — Filters
  setSearch: (search: string) => void;
  setProjectFilter: (projectId: string | 'all') => void;
  setPriorityFilter: (priority: Priority | 'all') => void;
  setOnlyBlocked: (onlyBlocked: boolean) => void;
  resetFilters: () => void;

  // Actions — Work Items (with optimistic persistence + rollback)
  createWorkItem: (input: CreateWorkItemInput) => { ok: true; item: WorkItem } | { ok: false; error: string };
  updateWorkItem: (
    id: string,
    patch: Partial<Pick<WorkItem, 'title' | 'objective' | 'description' | 'priority' | 'projectId'>>,
  ) => { ok: boolean; error?: string };
  deleteWorkItem: (id: string) => { ok: boolean; error?: string };
  moveWorkItemStage: (
    id: string,
    targetStage: LifecycleStage,
    targetIndex?: number,
  ) => { ok: boolean; reason?: string };
  reorderWithinStage: (id: string, direction: 'up' | 'down') => void;

  // Acceptance Criteria
  addAcceptanceCriterion: (workItemId: string, text: string, requiresHumanDecision?: boolean) => void;
  toggleAcceptanceCriterion: (workItemId: string, criterionId: string) => void;
  updateAcceptanceCriterionText: (workItemId: string, criterionId: string, text: string) => void;
  removeAcceptanceCriterion: (workItemId: string, criterionId: string) => void;

  // PR Associations
  linkPullRequest: (workItemId: string, prId: string) => { ok: boolean; reason?: string };
  unlinkPullRequest: (workItemId: string) => void;
  createWorkItemFromPullRequest: (prId: string) => { ok: boolean; workItemId?: string; reason?: string };

  // Live GitHub memory-only ingestion (never writes private PRs to localStorage)
  ingestLiveRepositories: (repos: Project[]) => void;
  ingestLivePullRequests: (prs: LinkedPullRequest[], asyncSequence?: number) => void;
  clearLiveGitHubMemory: () => void;

  // Demo controls (strictly isolated to demo mode)
  triggerDemoSimulation: (workItemId: string, action: DemoSimulationAction) => { ok: boolean; message: string };
  resetDemoWorkspace: () => void;
  toggleDemoStressDataset: () => void;
}

function makeActivity(
  actor: ActivityEvent['actor'],
  kind: ActivityEvent['kind'],
  summary: string,
): ActivityEvent {
  return {
    id: `act_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
    actor,
    kind,
    summary,
  };
}

function hydrateMode(mode: WorkspaceMode): WorkspaceSlice {
  const persisted = loadWorkspaceSnapshot(mode);
  if (persisted) {
    if (mode === 'demo') {
      const seed = createDemoSnapshot();
      return {
        projects: persisted.projects.length > 0 ? persisted.projects : seed.projects,
        workItems: persisted.workItems,
        pullRequests: persisted.pullRequests ?? seed.pullRequests,
        lastSavedAt: persisted.savedAt,
      };
    }
    const emptyLive = createEmptyLiveSnapshot();
    return {
      projects: persisted.projects.length > 0 ? persisted.projects : emptyLive.projects,
      workItems: persisted.workItems,
      pullRequests: [],
      lastSavedAt: persisted.savedAt,
    };
  }

  if (mode === 'demo') {
    const seed = createDemoSnapshot();
    return { ...seed, lastSavedAt: null };
  }
  const live = createEmptyLiveSnapshot();
  return { ...live, lastSavedAt: null };
}

function applyThemeClass(theme: 'dark' | 'light'): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  if (theme === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }
}

const initialPrefs = loadPreferences();
applyThemeClass(initialPrefs.theme);

export const useWorkspaceStore = create<WorkspaceStoreState>((set, get) => {
  const persistCurrentMode = (
    mode: WorkspaceMode,
    nextSlice: WorkspaceSlice,
    previousSlice: WorkspaceSlice,
  ): { ok: true } | { ok: false; error: string } => {
    const result = saveWorkspaceSnapshot(mode, {
      projects: nextSlice.projects,
      workItems: nextSlice.workItems,
      pullRequests: mode === 'demo' ? nextSlice.pullRequests : undefined,
    });

    if (!result.ok) {
      // Rollback optimistic update on persistence failure
      set((state) => ({
        persistenceError: result.error,
        workspaces: {
          ...state.workspaces,
          [mode]: previousSlice,
        },
      }));
      return result;
    }

    set((state) => ({
      persistenceError: null,
      workspaces: {
        ...state.workspaces,
        [mode]: { ...nextSlice, lastSavedAt: new Date().toISOString() },
      },
    }));
    return { ok: true };
  };

  const persistPrefs = (overrides?: Partial<typeof initialPrefs>) => {
    const s = get();
    savePreferences({
      theme: overrides?.theme ?? s.theme,
      mode: overrides?.mode ?? s.mode,
      sidebarCollapsed: overrides?.sidebarCollapsed ?? s.sidebarCollapsed,
      density: overrides?.density ?? s.density,
      showEvidenceSummary: overrides?.showEvidenceSummary ?? s.showEvidenceSummary,
    });
  };

  return {
    theme: initialPrefs.theme,
    mode: initialPrefs.mode,
    sidebarCollapsed: initialPrefs.sidebarCollapsed,
    density: initialPrefs.density,
    showEvidenceSummary: initialPrefs.showEvidenceSummary,
    commandPaletteOpen: false,
    newIdeaOpen: false,
    newIdeaDefaultStage: 'idea',
    liveAnnouncement: '',
    persistenceError: null,
    demoStressActive: false,

    filters: {
      search: '',
      projectId: 'all',
      priority: 'all',
      onlyBlocked: false,
    },

    workspaces: {
      demo: hydrateMode('demo'),
      live: hydrateMode('live'),
    },

    setTheme: (theme) => {
      applyThemeClass(theme);
      set({ theme, liveAnnouncement: `Switched to ${theme} mode.` });
      persistPrefs({ theme });
    },

    toggleTheme: () => {
      const next = get().theme === 'dark' ? 'light' : 'dark';
      get().setTheme(next);
    },

    setMode: (mode) => {
      set((state) => ({
        mode,
        filters: { ...state.filters, projectId: 'all' },
        liveAnnouncement: `Switched workspace to ${mode === 'demo' ? 'Demo' : 'Live'} mode.`,
      }));
      persistPrefs({ mode });
    },

    setSidebarCollapsed: (sidebarCollapsed) => {
      set({ sidebarCollapsed });
      persistPrefs({ sidebarCollapsed });
    },

    toggleSidebar: () => {
      get().setSidebarCollapsed(!get().sidebarCollapsed);
    },

    setDensity: (density) => {
      set({ density });
      persistPrefs({ density });
    },

    setShowEvidenceSummary: (showEvidenceSummary) => {
      set({ showEvidenceSummary });
      persistPrefs({ showEvidenceSummary });
    },

    setCommandPaletteOpen: (commandPaletteOpen) => set({ commandPaletteOpen }),

    openNewIdea: (defaultStage = 'idea') =>
      set({ newIdeaOpen: true, newIdeaDefaultStage: defaultStage }),

    setNewIdeaOpen: (newIdeaOpen) => set({ newIdeaOpen }),

    announce: (liveAnnouncement) => set({ liveAnnouncement }),

    setSearch: (search) => set((state) => ({ filters: { ...state.filters, search } })),
    setProjectFilter: (projectId) =>
      set((state) => ({ filters: { ...state.filters, projectId } })),
    setPriorityFilter: (priority) =>
      set((state) => ({ filters: { ...state.filters, priority } })),
    setOnlyBlocked: (onlyBlocked) =>
      set((state) => ({ filters: { ...state.filters, onlyBlocked } })),
    resetFilters: () =>
      set({
        filters: {
          search: '',
          projectId: 'all',
          priority: 'all',
          onlyBlocked: false,
        },
        liveAnnouncement: 'Cleared all board filters.',
      }),

    createWorkItem: (input) => {
      const { mode, workspaces } = get();
      const prev = workspaces[mode];
      const project = prev.projects.find((p) => p.id === input.projectId) ?? prev.projects[0];
      if (!project) {
        return { ok: false, error: 'No workspace project available.' };
      }

      if (input.linkedPrId) {
        const duplicate = prev.workItems.find((w) => w.linkedPrId === input.linkedPrId);
        if (duplicate) {
          return {
            ok: false,
            error: `Pull request is already linked to ${duplicate.displayKey} (${duplicate.title}).`,
          };
        }
      }

      const now = new Date().toISOString();
      const randomSuffix = Math.random().toString(36).slice(2, 8);
      const nextNum = 200 + prev.workItems.length + 1;
      const linkedPr = input.linkedPrId
        ? prev.pullRequests.find((p) => p.id === input.linkedPrId) ?? null
        : null;

      const newItem: WorkItem = {
        id: `hl_${randomSuffix}`,
        displayKey: `HL-${nextNum}`,
        projectId: project.id,
        repoFullName: project.repoFullName,
        title: input.title.trim(),
        objective: input.objective.trim(),
        description: input.description.trim(),
        priority: input.priority,
        planningStage: linkedPr ? 'verifying' : input.planningStage,
        order: 0,
        agentExecutionState: mode === 'demo' && input.planningStage === 'ready' ? 'queued' : 'idle',
        linkedPrId: linkedPr?.id ?? null,
        acceptanceCriteria: input.acceptanceCriteria.map((text, idx) => ({
          id: `ac_${randomSuffix}_${idx}`,
          text,
          manualChecked: false,
          verificationStatus: 'unverified',
        })),
        evidence: linkedPr ? createDefaultEvidenceForLinkedPr(linkedPr) : [],
        activity: [
          makeActivity(
            'user',
            'created',
            `Created "${input.title.trim()}" as ${input.planningStage === 'ready' ? 'Ready' : 'Idea'}.`,
          ),
        ],
        createdAt: now,
        updatedAt: now,
        lastEvaluatedCommitSha: linkedPr?.headSha ?? null,
        lastAsyncSequence: 1,
        isDemo: mode === 'demo',
      };

      const reindexed = prev.workItems.map((item) =>
        item.planningStage === newItem.planningStage
          ? { ...item, order: item.order + 1 }
          : item,
      );

      const nextSlice: WorkspaceSlice = {
        ...prev,
        workItems: [newItem, ...reindexed],
      };

      // Optimistic update
      set((state) => ({
        workspaces: { ...state.workspaces, [mode]: nextSlice },
        liveAnnouncement: `Created work item ${newItem.displayKey}: ${newItem.title}.`,
      }));

      const saved = persistCurrentMode(mode, nextSlice, prev);
      if (!saved.ok) {
        return { ok: false, error: saved.error };
      }

      return { ok: true, item: newItem };
    },

    updateWorkItem: (id, patch) => {
      const { mode, workspaces } = get();
      const prev = workspaces[mode];
      const existing = prev.workItems.find((w) => w.id === id);
      if (!existing) return { ok: false, error: 'Work item not found.' };

      const targetProject = patch.projectId
        ? prev.projects.find((p) => p.id === patch.projectId)
        : undefined;

      const updated: WorkItem = {
        ...existing,
        ...patch,
        repoFullName: targetProject ? targetProject.repoFullName : existing.repoFullName,
        updatedAt: new Date().toISOString(),
        activity: [
          makeActivity('user', 'details_edited', 'Updated work item details.'),
          ...existing.activity,
        ],
      };

      const nextSlice: WorkspaceSlice = {
        ...prev,
        workItems: prev.workItems.map((w) => (w.id === id ? updated : w)),
      };

      set((state) => ({
        workspaces: { ...state.workspaces, [mode]: nextSlice },
      }));

      const saved = persistCurrentMode(mode, nextSlice, prev);
      return saved.ok ? { ok: true } : { ok: false, error: saved.error };
    },

    deleteWorkItem: (id) => {
      const { mode, workspaces } = get();
      const prev = workspaces[mode];
      const target = prev.workItems.find((w) => w.id === id);
      if (!target) return { ok: false, error: 'Work item not found.' };

      const nextSlice: WorkspaceSlice = {
        ...prev,
        workItems: prev.workItems.filter((w) => w.id !== id),
      };

      set((state) => ({
        workspaces: { ...state.workspaces, [mode]: nextSlice },
        liveAnnouncement: `Deleted work item ${target.displayKey}.`,
      }));

      const saved = persistCurrentMode(mode, nextSlice, prev);
      return saved.ok ? { ok: true } : { ok: false, error: saved.error };
    },

    moveWorkItemStage: (id, targetStage, targetIndex) => {
      const { mode, workspaces } = get();
      const prev = workspaces[mode];
      const item = prev.workItems.find((w) => w.id === id);
      if (!item) return { ok: false, reason: 'Work item not found.' };

      const linkedPr = item.linkedPrId
        ? prev.pullRequests.find((p) => p.id === item.linkedPrId) ?? null
        : null;

      const check = canManuallyTransitionStage(targetStage, mode, linkedPr);
      if (!check.allowed) {
        set({ liveAnnouncement: check.reason ?? 'Stage transition blocked.' });
        return { ok: false, reason: check.reason };
      }

      const validTarget = targetStage as PlanningStage;
      const now = new Date().toISOString();
      const stageChanged = item.planningStage !== validTarget;

      // Recompute order cleanly within target stage
      const others = prev.workItems.filter((w) => w.id !== id);
      const targetStageItems = others
        .filter((w) => w.planningStage === validTarget)
        .sort((a, b) => a.order - b.order);

      const insertAt =
        targetIndex !== undefined
          ? Math.max(0, Math.min(targetIndex, targetStageItems.length))
          : targetStageItems.length;

      const updatedItem: WorkItem = {
        ...item,
        planningStage: validTarget,
        updatedAt: now,
        activity: stageChanged
          ? [
              makeActivity('user', 'stage_changed', `Moved local planning stage to ${validTarget}.`),
              ...item.activity,
            ]
          : item.activity,
      };

      targetStageItems.splice(insertAt, 0, updatedItem);
      const orderMap = new Map<string, number>();
      targetStageItems.forEach((entry, idx) => orderMap.set(entry.id, idx));

      const nextWorkItems = [...others, updatedItem].map((entry) =>
        orderMap.has(entry.id) ? { ...entry, order: orderMap.get(entry.id)! } : entry,
      );

      const nextSlice: WorkspaceSlice = { ...prev, workItems: nextWorkItems };

      set((state) => ({
        workspaces: { ...state.workspaces, [mode]: nextSlice },
        liveAnnouncement: stageChanged
          ? `Moved ${item.displayKey} to ${validTarget}.`
          : `Reordered ${item.displayKey}.`,
      }));

      persistCurrentMode(mode, nextSlice, prev);
      return { ok: true };
    },

    reorderWithinStage: (id, direction) => {
      const { mode, workspaces } = get();
      const prev = workspaces[mode];
      const item = prev.workItems.find((w) => w.id === id);
      if (!item) return;

      const sameStage = prev.workItems
        .filter((w) => w.planningStage === item.planningStage)
        .sort((a, b) => a.order - b.order);

      const index = sameStage.findIndex((w) => w.id === id);
      const swapIndex = direction === 'up' ? index - 1 : index + 1;
      if (index === -1 || swapIndex < 0 || swapIndex >= sameStage.length) return;

      const nextOrdered = [...sameStage];
      const [removed] = nextOrdered.splice(index, 1);
      nextOrdered.splice(swapIndex, 0, removed!);

      const orderMap = new Map(nextOrdered.map((entry, idx) => [entry.id, idx]));
      const nextSlice: WorkspaceSlice = {
        ...prev,
        workItems: prev.workItems.map((w) =>
          orderMap.has(w.id) ? { ...w, order: orderMap.get(w.id)! } : w,
        ),
      };

      set((state) => ({
        workspaces: { ...state.workspaces, [mode]: nextSlice },
        liveAnnouncement: `Moved ${item.displayKey} ${direction} in ${item.planningStage}.`,
      }));
      persistCurrentMode(mode, nextSlice, prev);
    },

    addAcceptanceCriterion: (workItemId, text, requiresHumanDecision = false) => {
      const trimmed = text.trim();
      if (!trimmed) return;
      const { mode, workspaces } = get();
      const prev = workspaces[mode];
      const item = prev.workItems.find((w) => w.id === workItemId);
      if (!item) return;

      const updated: WorkItem = {
        ...item,
        updatedAt: new Date().toISOString(),
        acceptanceCriteria: [
          ...item.acceptanceCriteria,
          {
            id: `ac_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
            text: trimmed,
            manualChecked: false,
            verificationStatus: 'unverified',
            requiresHumanDecision,
          },
        ],
        activity: [
          makeActivity('user', 'criteria_updated', `Added acceptance criterion: "${trimmed}".`),
          ...item.activity,
        ],
      };

      const nextSlice: WorkspaceSlice = {
        ...prev,
        workItems: prev.workItems.map((w) => (w.id === workItemId ? updated : w)),
      };
      set((state) => ({ workspaces: { ...state.workspaces, [mode]: nextSlice } }));
      persistCurrentMode(mode, nextSlice, prev);
    },

    toggleAcceptanceCriterion: (workItemId, criterionId) => {
      const { mode, workspaces } = get();
      const prev = workspaces[mode];
      const item = prev.workItems.find((w) => w.id === workItemId);
      if (!item) return;
      const now = new Date().toISOString();

      const updated: WorkItem = {
        ...item,
        updatedAt: now,
        acceptanceCriteria: item.acceptanceCriteria.map((c) =>
          c.id === criterionId
            ? {
                ...c,
                manualChecked: !c.manualChecked,
                manualCheckedAt: !c.manualChecked ? now : undefined,
              }
            : c,
        ),
        activity: [
          makeActivity('user', 'criteria_updated', 'Updated manual acceptance criterion check.'),
          ...item.activity,
        ],
      };

      const nextSlice: WorkspaceSlice = {
        ...prev,
        workItems: prev.workItems.map((w) => (w.id === workItemId ? updated : w)),
      };
      set((state) => ({ workspaces: { ...state.workspaces, [mode]: nextSlice } }));
      persistCurrentMode(mode, nextSlice, prev);
    },

    updateAcceptanceCriterionText: (workItemId, criterionId, text) => {
      const trimmed = text.trim();
      if (!trimmed) return;
      const { mode, workspaces } = get();
      const prev = workspaces[mode];
      const item = prev.workItems.find((w) => w.id === workItemId);
      if (!item) return;

      const updated: WorkItem = {
        ...item,
        updatedAt: new Date().toISOString(),
        acceptanceCriteria: item.acceptanceCriteria.map((c) =>
          c.id === criterionId ? { ...c, text: trimmed } : c,
        ),
      };

      const nextSlice: WorkspaceSlice = {
        ...prev,
        workItems: prev.workItems.map((w) => (w.id === workItemId ? updated : w)),
      };
      set((state) => ({ workspaces: { ...state.workspaces, [mode]: nextSlice } }));
      persistCurrentMode(mode, nextSlice, prev);
    },

    removeAcceptanceCriterion: (workItemId, criterionId) => {
      const { mode, workspaces } = get();
      const prev = workspaces[mode];
      const item = prev.workItems.find((w) => w.id === workItemId);
      if (!item) return;

      const updated: WorkItem = {
        ...item,
        updatedAt: new Date().toISOString(),
        acceptanceCriteria: item.acceptanceCriteria.filter((c) => c.id !== criterionId),
        activity: [
          makeActivity('user', 'criteria_updated', 'Removed an acceptance criterion.'),
          ...item.activity,
        ],
      };

      const nextSlice: WorkspaceSlice = {
        ...prev,
        workItems: prev.workItems.map((w) => (w.id === workItemId ? updated : w)),
      };
      set((state) => ({ workspaces: { ...state.workspaces, [mode]: nextSlice } }));
      persistCurrentMode(mode, nextSlice, prev);
    },

    linkPullRequest: (workItemId, prId) => {
      const { mode, workspaces } = get();
      const prev = workspaces[mode];
      const pr = prev.pullRequests.find((p) => p.id === prId);
      if (!pr) return { ok: false, reason: 'Pull request not found.' };
      if (mode === 'live' && pr.isDemo) {
        return { ok: false, reason: 'Demo pull requests cannot be linked in Live mode.' };
      }

      const duplicate = prev.workItems.find((w) => w.linkedPrId === prId && w.id !== workItemId);
      if (duplicate) {
        return {
          ok: false,
          reason: `PR #${pr.number} is already linked to ${duplicate.displayKey}.`,
        };
      }

      const item = prev.workItems.find((w) => w.id === workItemId);
      if (!item) return { ok: false, reason: 'Work item not found.' };

      const now = new Date().toISOString();
      const updated: WorkItem = {
        ...item,
        linkedPrId: pr.id,
        repoFullName: pr.repoFullName,
        planningStage: item.planningStage === 'idea' || item.planningStage === 'ready' ? 'verifying' : item.planningStage,
        evidence: item.evidence.length > 0 ? item.evidence : createDefaultEvidenceForLinkedPr(pr),
        lastEvaluatedCommitSha: pr.headSha,
        updatedAt: now,
        activity: [
          makeActivity('user', 'pr_linked', `Linked PR #${pr.number} (${pr.repoFullName}).`),
          ...item.activity,
        ],
      };

      const nextSlice: WorkspaceSlice = {
        ...prev,
        workItems: prev.workItems.map((w) => (w.id === workItemId ? updated : w)),
      };
      set((state) => ({
        workspaces: { ...state.workspaces, [mode]: nextSlice },
        liveAnnouncement: `Linked PR #${pr.number} to ${item.displayKey}.`,
      }));
      persistCurrentMode(mode, nextSlice, prev);
      return { ok: true };
    },

    unlinkPullRequest: (workItemId) => {
      const { mode, workspaces } = get();
      const prev = workspaces[mode];
      const item = prev.workItems.find((w) => w.id === workItemId);
      if (!item || !item.linkedPrId) return;

      const pr = prev.pullRequests.find((p) => p.id === item.linkedPrId);
      const updated: WorkItem = {
        ...item,
        linkedPrId: null,
        updatedAt: new Date().toISOString(),
        activity: [
          makeActivity(
            'user',
            'pr_unlinked',
            `Unlinked ${pr ? `PR #${pr.number}` : 'pull request'} from work item.`,
          ),
          ...item.activity,
        ],
      };

      const nextSlice: WorkspaceSlice = {
        ...prev,
        workItems: prev.workItems.map((w) => (w.id === workItemId ? updated : w)),
      };
      set((state) => ({
        workspaces: { ...state.workspaces, [mode]: nextSlice },
        liveAnnouncement: `Unlinked pull request from ${item.displayKey}.`,
      }));
      persistCurrentMode(mode, nextSlice, prev);
    },

    createWorkItemFromPullRequest: (prId) => {
      const { mode, workspaces } = get();
      const prev = workspaces[mode];
      const pr = prev.pullRequests.find((p) => p.id === prId);
      if (!pr) return { ok: false, reason: 'Pull request not found.' };

      const existing = prev.workItems.find((w) => w.linkedPrId === prId);
      if (existing) {
        return {
          ok: false,
          reason: `PR #${pr.number} is already tracked by ${existing.displayKey}.`,
        };
      }

      const project =
        prev.projects.find((p) => p.repoFullName.toLowerCase() === pr.repoFullName.toLowerCase()) ??
        prev.projects[0];

      if (!project) return { ok: false, reason: 'No matching workspace project found.' };

      const created = get().createWorkItem({
        title: pr.title,
        objective: `Track and verify PR #${pr.number} (${pr.headBranch} -> ${pr.baseBranch}).`,
        description: `Created from GitHub PR #${pr.number} authored by @${pr.author}.`,
        projectId: project.id,
        priority: 'medium',
        planningStage: 'ready',
        acceptanceCriteria: [`Verify required checks and review criteria for PR #${pr.number}`],
        linkedPrId: pr.id,
      });

      if (!created.ok) return { ok: false, reason: created.error };
      return { ok: true, workItemId: created.item.id };
    },

    ingestLiveRepositories: (repos) => {
      set((state) => {
        const live = state.workspaces.live;
        const localDefault = live.projects.find((p) => p.id === 'proj_live_local');
        const safeRepos = repos.filter((r) => !r.isDemo);
        const merged = localDefault ? [localDefault, ...safeRepos] : safeRepos;
        return {
          workspaces: {
            ...state.workspaces,
            live: { ...live, projects: merged },
          },
        };
      });
    },

    ingestLivePullRequests: (prs, asyncSequence = Date.now()) => {
      set((state) => {
        const live = state.workspaces.live;
        const safePrs = prs.filter((p) => !p.isDemo);
        const mergedMap = new Map(live.pullRequests.map((p) => [p.id, p]));
        for (const incoming of safePrs) {
          mergedMap.set(incoming.id, incoming);
        }

        // Prevent older async responses from overwriting fresher workItem state
        const nextItems = live.workItems.map((item) => {
          if (!item.linkedPrId) return item;
          if (!isAsyncResponseFresh(item.lastAsyncSequence, asyncSequence)) {
            return item;
          }
          const matched = mergedMap.get(item.linkedPrId);
          if (!matched) return item;
          return {
            ...item,
            lastAsyncSequence: asyncSequence,
            lastEvaluatedCommitSha: matched.headSha,
          };
        });

        return {
          workspaces: {
            ...state.workspaces,
            live: {
              ...live,
              pullRequests: Array.from(mergedMap.values()),
              workItems: nextItems,
            },
          },
        };
      });
    },

    clearLiveGitHubMemory: () => {
      set((state) => {
        const live = state.workspaces.live;
        const localOnly = live.projects.filter((p) => p.id === 'proj_live_local');
        return {
          workspaces: {
            ...state.workspaces,
            live: {
              ...live,
              projects: localOnly.length > 0 ? localOnly : createEmptyLiveSnapshot().projects,
              pullRequests: [],
            },
          },
          liveAnnouncement: 'Cleared cached live GitHub repository and PR data.',
        };
      });
    },

    triggerDemoSimulation: (workItemId, action) => {
      const { mode, workspaces } = get();
      if (mode !== 'demo') {
        return {
          ok: false,
          message: 'Simulation controls are strictly disabled outside Demo Mode.',
        };
      }

      const prev = workspaces.demo;
      const item = prev.workItems.find((w) => w.id === workItemId);
      if (!item || !item.linkedPrId) {
        return {
          ok: false,
          message: 'Link a demo pull request before running PR verification simulations.',
        };
      }

      const pr = prev.pullRequests.find((p) => p.id === item.linkedPrId);
      if (!pr) {
        return { ok: false, message: 'Linked demo pull request not found.' };
      }

      const result = runDemoSimulation(action, item, pr);
      const nextSlice: WorkspaceSlice = {
        ...prev,
        workItems: prev.workItems.map((w) => (w.id === workItemId ? result.workItem : w)),
        pullRequests: prev.pullRequests.map((p) => (p.id === pr.id ? result.pr : p)),
      };

      set((state) => ({
        workspaces: { ...state.workspaces, demo: nextSlice },
        liveAnnouncement: result.announcement,
      }));
      persistCurrentMode('demo', nextSlice, prev);
      return { ok: true, message: result.announcement };
    },

    resetDemoWorkspace: () => {
      clearWorkspaceSnapshot('demo');
      const fresh = createDemoSnapshot();
      set((state) => ({
        demoStressActive: false,
        workspaces: {
          ...state.workspaces,
          demo: { ...fresh, lastSavedAt: null },
        },
        liveAnnouncement: 'Demo workspace reset to default scenarios.',
      }));
    },

    toggleDemoStressDataset: () => {
      const { mode, demoStressActive, workspaces } = get();
      if (mode !== 'demo') return;
      const prev = workspaces.demo;
      if (demoStressActive) {
        const nextSlice: WorkspaceSlice = {
          ...prev,
          workItems: prev.workItems.filter((w) => !w.id.startsWith('hl_perf_')),
        };
        set((state) => ({
          demoStressActive: false,
          workspaces: { ...state.workspaces, demo: nextSlice },
          liveAnnouncement: 'Removed 200 benchmark items.',
        }));
      } else {
        const extra = generateStressWorkItems(200);
        const nextSlice: WorkspaceSlice = {
          ...prev,
          workItems: [...prev.workItems, ...extra],
        };
        set((state) => ({
          demoStressActive: true,
          workspaces: { ...state.workspaces, demo: nextSlice },
          liveAnnouncement: 'Populated board with 200 additional benchmark items.',
        }));
      }
    },
  };
});
