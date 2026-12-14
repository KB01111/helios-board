import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MotionConfig } from 'motion/react';
import { IconContext } from '@phosphor-icons/react';
import { TooltipProvider } from '@/components/ui/tooltip';
import { Toaster } from '@/components/ui/sonner';
import { AppShell } from '@/components/layout/AppShell';
import { BoardView } from '@/features/board/BoardView';
import { AttentionView } from '@/features/attention/AttentionView';
import { PullRequestsView } from '@/features/pull-requests/PullRequestsView';
import { SettingsView } from '@/features/settings/SettingsView';
import { CommandPalette } from '@/features/command-palette/CommandPalette';
import { NewIdeaDialog } from '@/features/work-items/NewIdeaDialog';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: false,
    },
  },
});

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <MotionConfig reducedMotion="user">
        <IconContext.Provider value={{ size: 16, weight: 'regular', mirrored: false }}>
          <TooltipProvider delayDuration={250}>
          <BrowserRouter>
            <AppShell>
              <Routes>
                <Route path="/" element={<Navigate to="/board" replace />} />
                <Route path="/board" element={<BoardView />} />
                <Route path="/board/item/:workItemId" element={<BoardView />} />
                <Route path="/attention" element={<AttentionView />} />
                <Route path="/pull-requests" element={<PullRequestsView />} />
                <Route path="/settings" element={<SettingsView />} />
                <Route path="*" element={<Navigate to="/board" replace />} />
              </Routes>
            </AppShell>
            <CommandPalette />
            <NewIdeaDialog />
            <Toaster />
          </BrowserRouter>
        </TooltipProvider>
        </IconContext.Provider>
      </MotionConfig>
    </QueryClientProvider>
  );
}
export default App;
