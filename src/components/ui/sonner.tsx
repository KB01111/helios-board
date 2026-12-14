import { Toaster as Sonner, type ToasterProps } from 'sonner';
import { useWorkspaceStore } from '@/store/useWorkspaceStore';

export function Toaster(props: ToasterProps) {
  const theme = useWorkspaceStore((s) => s.theme);

  return (
    <Sonner
      theme={theme}
      position="bottom-right"
      className="toaster group"
      toastOptions={{
        classNames: {
          toast:
            'group toast bg-[var(--helios-elevated)] text-[var(--helios-text-primary)] border border-[var(--helios-border-strong)] shadow-[var(--shadow-popover)] rounded-2xl text-[13px]',
          description: 'text-[var(--helios-text-secondary)] text-[12px]',
          actionButton:
            'bg-[var(--helios-accent)] text-[var(--helios-accent-foreground)] font-medium',
          cancelButton:
            'bg-[var(--helios-column)] text-[var(--helios-text-secondary)]',
        },
      }}
      {...props}
    />
  );
}
