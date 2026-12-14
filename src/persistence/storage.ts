import { z } from 'zod';
import type { LinkedPullRequest, Project, WorkItem, WorkspaceMode } from '@/domain/types';

export const STORAGE_SCHEMA_VERSION = 1;

const STORAGE_KEYS: Record<WorkspaceMode, string> = {
  demo: `helios-board:v${STORAGE_SCHEMA_VERSION}:demo`,
  live: `helios-board:v${STORAGE_SCHEMA_VERSION}:live`,
};

const PREFS_KEY = `helios-board:v${STORAGE_SCHEMA_VERSION}:prefs`;

export interface PersistedWorkspaceData {
  version: number;
  mode: WorkspaceMode;
  projects: Project[];
  workItems: WorkItem[];
  /**
   * Demo PRs are persisted only in the `demo` namespace.
   * Private live GitHub responses are NEVER persisted in browser storage.
   */
  pullRequests?: LinkedPullRequest[];
  savedAt: string;
}

export interface PersistedPreferences {
  theme: 'dark' | 'light';
  mode: WorkspaceMode;
  sidebarCollapsed: boolean;
  density: 'comfortable' | 'compact';
  showEvidenceSummary: boolean;
}

const persistedEnvelopeSchema = z.object({
  version: z.literal(STORAGE_SCHEMA_VERSION),
  mode: z.enum(['demo', 'live']),
  projects: z.array(z.any()),
  workItems: z.array(z.any()),
  pullRequests: z.array(z.any()).optional(),
  savedAt: z.string(),
});

const prefsSchema = z.object({
  theme: z.enum(['dark', 'light']).default('dark'),
  mode: z.enum(['demo', 'live']).default('demo'),
  sidebarCollapsed: z.boolean().default(false),
  density: z.enum(['comfortable', 'compact']).default('comfortable'),
  showEvidenceSummary: z.boolean().default(true),
});

export function loadWorkspaceSnapshot(mode: WorkspaceMode): PersistedWorkspaceData | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS[mode]);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const result = persistedEnvelopeSchema.safeParse(parsed);
    if (!result.success) return null;

    // Enforce strict namespace & privacy separation:
    // Live mode never hydrates pullRequests or demo artifacts from localStorage.
    if (mode === 'live') {
      return {
        version: STORAGE_SCHEMA_VERSION,
        mode: 'live',
        projects: (result.data.projects as Project[]).filter((p) => !p.isDemo),
        workItems: (result.data.workItems as WorkItem[]).filter((w) => !w.isDemo),
        pullRequests: [],
        savedAt: result.data.savedAt,
      };
    }

    return result.data as PersistedWorkspaceData;
  } catch {
    return null;
  }
}

export function saveWorkspaceSnapshot(
  mode: WorkspaceMode,
  data: {
    projects: Project[];
    workItems: WorkItem[];
    pullRequests?: LinkedPullRequest[];
  },
): { ok: true } | { ok: false; error: string } {
  try {
    const payload: PersistedWorkspaceData =
      mode === 'live'
        ? {
            version: STORAGE_SCHEMA_VERSION,
            mode: 'live',
            // Never persist private live GitHub responses or demo items in live storage
            projects: data.projects.filter((p) => !p.isDemo),
            workItems: data.workItems.filter((w) => !w.isDemo),
            savedAt: new Date().toISOString(),
          }
        : {
            version: STORAGE_SCHEMA_VERSION,
            mode: 'demo',
            projects: data.projects,
            workItems: data.workItems,
            pullRequests: data.pullRequests ?? [],
            savedAt: new Date().toISOString(),
          };

    window.localStorage.setItem(STORAGE_KEYS[mode], JSON.stringify(payload));
    return { ok: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to persist workspace locally.';
    return { ok: false, error: message };
  }
}

export function clearWorkspaceSnapshot(mode: WorkspaceMode): void {
  try {
    window.localStorage.removeItem(STORAGE_KEYS[mode]);
  } catch {
    // ignore storage errors
  }
}

export function loadPreferences(): PersistedPreferences {
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    if (!raw) {
      return {
        theme: 'dark',
        mode: 'demo',
        sidebarCollapsed: false,
        density: 'comfortable',
        showEvidenceSummary: true,
      };
    }
    const parsed = prefsSchema.safeParse(JSON.parse(raw));
    if (!parsed.success) {
      return {
        theme: 'dark',
        mode: 'demo',
        sidebarCollapsed: false,
        density: 'comfortable',
        showEvidenceSummary: true,
      };
    }
    return parsed.data;
  } catch {
    return {
      theme: 'dark',
      mode: 'demo',
      sidebarCollapsed: false,
      density: 'comfortable',
      showEvidenceSummary: true,
    };
  }
}

export function savePreferences(prefs: PersistedPreferences): void {
  try {
    window.localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // ignore storage errors
  }
}
