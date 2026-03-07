import { ReactNode, useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useGameStore } from '@/stores/gameStore';
import { useConfigStore } from '@/stores/configStore';
import { useQuest } from '@/hooks/useQuest';
import { useParty } from '@/hooks/useParty';
import Header from './Header';
import Dialog from '@/components/dialogs/Dialog';
import { CongratulationsModal } from '@/components/ftue';

interface LayoutProps {
  children: ReactNode;
}

export default function Layout({ children }: LayoutProps) {
  const { ui, party, ftue, closeDialog, markSecondAgentUnlocked, completeFTUE } = useGameStore();
  const { config } = useConfigStore();
  const { allAgents } = useParty();
  const navigate = useNavigate();
  const location = useLocation();
  const isFluidLayout = location.pathname.startsWith('/agent/');
  
  // This hook includes a useEffect that syncs agent unlocks on mount
  // to fix any missing unlocks from before bug fixes
  useQuest();

  // --- Congratulations Modal (global, fires on any page) ---
  const [showCongrats, setShowCongrats] = useState(false);
  const [congratsData, setCongratsData] = useState({ title: '', message: '' });

  const handleCloseCongrats = () => {
    setShowCongrats(false);
    completeFTUE();
    // Navigate to hub so the user can see the new agent with FTUE glow
    navigate('/');
  };

  // Detect newly unlocked second agent and show the CongratulationsModal immediately
  useEffect(() => {
    const unlockedCount = party.unlockedAgents.length;

    if (unlockedCount >= 2 && !ftue.hasUnlockedSecondAgent && !ftue.completedFTUE) {
      const newAgent = allAgents.find(a => a.id !== 'lorekeeper' && a.isUnlocked);
      if (newAgent) {
        markSecondAgentUnlocked();
        setCongratsData({
          title: 'New Agent Unlocked!',
          message: `Congratulations! ${newAgent.name} has joined your party. They're ready to help you on your journey!`,
        });
        setShowCongrats(true);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [party.unlockedAgents.length, ftue.hasUnlockedSecondAgent, ftue.completedFTUE]);

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-br from-stone-900 via-stone-800 to-stone-900">
      <Header repoName={config?.repo.name || 'Storm the Keep'} />
      
      <main className="flex-1 overflow-auto p-6">
        <div className={isFluidLayout ? '' : 'max-w-7xl mx-auto'}>
          {children}
        </div>
      </main>

      {ui.dialogOpen && ui.currentDialog && (
        <Dialog
          dialog={ui.currentDialog}
          onClose={closeDialog}
        />
      )}

      <CongratulationsModal
        isOpen={showCongrats}
        onClose={handleCloseCongrats}
        title={congratsData.title}
        message={congratsData.message}
      />
    </div>
  );
}
