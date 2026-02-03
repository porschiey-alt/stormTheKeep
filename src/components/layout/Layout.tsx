import { ReactNode } from 'react';
import { useGameStore } from '@/stores/gameStore';
import { useConfigStore } from '@/stores/configStore';
import { useQuest } from '@/hooks/useQuest';
import Header from './Header';
import Sidebar from './Sidebar';
import Dialog from '@/components/dialogs/Dialog';

interface LayoutProps {
  children: ReactNode;
}

export default function Layout({ children }: LayoutProps) {
  const { ui, closeDialog } = useGameStore();
  const { config } = useConfigStore();
  
  // This hook includes a useEffect that syncs agent unlocks on mount
  // to fix any missing unlocks from before bug fixes
  useQuest();

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-br from-stone-900 via-stone-800 to-stone-900">
      <Header repoName={config?.repo.name || 'Storm the Keep'} />
      
      <div className="flex flex-1 overflow-hidden">
        <Sidebar />
        
        <main className="flex-1 overflow-auto p-6">
          <div className="max-w-6xl mx-auto">
            {children}
          </div>
        </main>
      </div>

      {ui.dialogOpen && ui.currentDialog && (
        <Dialog
          dialog={ui.currentDialog}
          onClose={closeDialog}
        />
      )}
    </div>
  );
}
