import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Lock, ChevronRight, CheckCircle } from 'lucide-react';
import { useGameStore } from '@/stores/gameStore';
import { useQuest } from '@/hooks/useQuest';
import { useParty } from '@/hooks/useParty';
import { useConfigStore } from '@/stores/configStore';
import { useTheme } from '@/hooks/useTheme';
import { getThemeMainArt, getThemeArtForAgent } from '@/art';
import { AgentPortrait } from '@/components/party';
import { FTUEGlow, CongratulationsModal } from '@/components/ftue';
import type { AgentId } from '@/types/agent';

export default function HubScreen() {
  useEffect(() => { document.title = 'Storm the Keep: Party'; }, []);
  const navigate = useNavigate();
  const { party, ftue, markLorekeeperSeen, markSecondAgentUnlocked, completeFTUE } = useGameStore();
  const { config } = useConfigStore();
  const { getAgentProgress } = useQuest();
  const { allAgents, getAgentLevel } = useParty();
  const { currentTheme } = useTheme();
  
  const [showCongrats, setShowCongrats] = useState(false);
  const [congratsData, setCongratsData] = useState({ title: '', message: '' });

  const handleAgentClick = (agentId: AgentId) => {
    // Mark lorekeeper as seen when first clicked
    if (agentId === 'lorekeeper' && !ftue.hasSeenLorekeeper) {
      markLorekeeperSeen();
    }
    navigate(`/agent/${agentId}`);
  };
  
  // Check if we should show the second agent glow (after unlocking blacksmith or second agent)
  const shouldGlowSecondAgent = ftue.hasUnlockedSecondAgent && !ftue.completedFTUE;
  
  // Determine which agent should glow for FTUE
  const secondAgent = allAgents.find(a => a.id !== 'lorekeeper' && a.isUnlocked);
  
  const handleCloseCongrats = () => {
    setShowCongrats(false);
    completeFTUE();
  };
  
  // Check for newly unlocked agents to show congratulations
  useEffect(() => {
    const unlockedCount = party.unlockedAgents.length;
    
    // Show congrats when second agent is unlocked (blacksmith or any non-lorekeeper)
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
    // Note: allAgents is from useParty() hook and changes based on unlocked state
    // markSecondAgentUnlocked is a stable Zustand action and doesn't need to be in deps
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [party.unlockedAgents.length, ftue.hasUnlockedSecondAgent, ftue.completedFTUE]);

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="text-center">
        <h1 className="font-medieval text-4xl text-arcane-400 mb-2">Your Party</h1>
        <p className="text-parchment-500">
          Select a party member to begin your journey, {party.activeAgent ? 'adventurer' : 'newcomer'}
        </p>
      </div>

      {/* Art Space - Main Banner with mainart.png */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="fantasy-panel p-0 overflow-hidden rounded-xl"
      >
        <div
          className="aspect-[16/9] md:aspect-[3/1] bg-cover bg-center bg-no-repeat relative"
          style={{ backgroundImage: `url(${getThemeMainArt(currentTheme)})` }}
        >
          {/* Gradient overlays for readability */}
          <div className="absolute inset-0 bg-gradient-to-t from-stone-900/90 via-stone-900/30 to-stone-900/50" />
          <div className="absolute inset-0 bg-gradient-to-r from-stone-900/50 via-transparent to-stone-900/50" />
          
          {/* Content */}
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="relative z-10 text-center px-4">
              <motion.h2
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 }}
                className="font-medieval text-3xl md:text-4xl text-arcane-400 mb-2 drop-shadow-lg"
              >
                {config?.repo.name || 'The Keep'}
              </motion.h2>
              <motion.p
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3 }}
                className="text-parchment-300 max-w-lg mx-auto drop-shadow-md"
              >
                {config?.repo.description || 'A vast repository awaits your exploration'}
              </motion.p>
            </div>
          </div>
        </div>
      </motion.div>

      {/* Party Members Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {allAgents.map((agent, index) => {
          const progress = getAgentProgress(agent.id);
          const level = getAgentLevel(agent.id);
          const agentArt = getThemeArtForAgent(currentTheme, agent.id);
          const isComplete = progress.percentage === 100;
          
          // Determine if this agent should glow
          const shouldGlow = 
            (agent.id === 'lorekeeper' && !ftue.hasSeenLorekeeper && agent.isUnlocked) ||
            (shouldGlowSecondAgent && agent.id === secondAgent?.id);

          return (
            <FTUEGlow key={agent.id} enabled={shouldGlow}>
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.1 }}
                whileHover={agent.isUnlocked ? { scale: 1.02, y: -4 } : {}}
                whileTap={agent.isUnlocked ? { scale: 0.98 } : {}}
                onClick={() => agent.isUnlocked && handleAgentClick(agent.id)}
                className={`
                  fantasy-panel p-0 overflow-hidden rounded-xl cursor-pointer
                  transition-all duration-300
                  ${agent.isUnlocked
                    ? 'hover:border-arcane-500/50 hover:shadow-outer-glow'
                    : 'opacity-60 cursor-not-allowed'}
                  ${agent.isActive ? 'ring-2 ring-arcane-400' : ''}
                `}
              >
              {/* Agent Banner */}
              <div
                className="h-24 bg-cover bg-center bg-no-repeat relative"
                style={{ backgroundImage: agent.isUnlocked && agentArt ? `url(${agentArt})` : undefined }}
              >
                <div className="absolute inset-0 bg-gradient-to-t from-stone-900 via-stone-900/60 to-stone-900/30" />
                
                {/* Completion Badge */}
                {isComplete && agent.isUnlocked && (
                  <div className="absolute top-2 right-2 bg-green-800/80 text-green-300 px-2 py-1 rounded-full text-xs flex items-center gap-1">
                    <CheckCircle size={12} />
                    Complete
                  </div>
                )}
                
                {/* Locked Overlay */}
                {!agent.isUnlocked && (
                  <div className="absolute inset-0 flex items-center justify-center bg-stone-900/70">
                    <Lock size={32} className="text-stone-500" />
                  </div>
                )}
              </div>

              {/* Agent Info */}
              <div className="p-4 -mt-8 relative z-10">
                <div className="flex items-end gap-3">
                  <AgentPortrait 
                    agent={agent} 
                    size="lg" 
                    locked={!agent.isUnlocked}
                    glowing={agent.isActive}
                  />
                  <div className="flex-1 pb-1">
                    <h3 className="font-medieval text-xl text-arcane-400">
                      {agent.isUnlocked ? agent.name : '???'}
                    </h3>
                    <p className="text-sm text-parchment-500">
                      {agent.isUnlocked ? agent.title : 'Locked'}
                    </p>
                  </div>
                </div>

                {agent.isUnlocked ? (
                  <div className="mt-4 space-y-3">
                    <p className="text-sm text-parchment-400 line-clamp-2">
                      {agent.description}
                    </p>

                    {/* Progress and Level */}
                    <div className="flex items-center justify-between">
                      <div className="flex-1 mr-4">
                        <div className="flex justify-between text-xs text-parchment-500 mb-1">
                          <span>{progress.completed}/{progress.total} Quests</span>
                          <span>Lv.{level}</span>
                        </div>
                        <div className="h-2 bg-stone-700 rounded-full overflow-hidden">
                          <motion.div
                            className="h-full bg-gradient-to-r from-arcane-500 to-arcane-400"
                            initial={{ width: 0 }}
                            animate={{ width: `${progress.percentage}%` }}
                            transition={{ duration: 0.5, delay: index * 0.1 + 0.3 }}
                          />
                        </div>
                      </div>
                      <ChevronRight size={20} className="text-parchment-500" />
                    </div>
                  </div>
                ) : (
                  <div className="mt-4 text-center py-2">
                    <p className="text-sm text-stone-500">
                      Complete more quests to unlock
                    </p>
                  </div>
                )}
              </div>
            </motion.div>
            </FTUEGlow>
          );
        })}
      </div>

      {/* RPI Legend */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.5 }}
        className="fantasy-panel p-6"
      >
        <h2 className="font-medieval text-xl text-arcane-400 mb-4">The R.P.I. Method</h2>
        <p className="text-parchment-400 mb-4">
          Each party member specializes in different phases of the development workflow:
        </p>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div
            className="relative p-4 rounded-lg border border-stone-600/30 overflow-hidden"
            style={{ backgroundImage: `url(${getThemeArtForAgent(currentTheme, 'lorekeeper')})` }}
          >
            <div className="absolute inset-0 bg-stone-900/80" />
            <div className="relative z-10">
              <h3 className="font-medieval text-royal-400 mb-2">🔍 Research</h3>
              <p className="text-sm text-parchment-500">
                Understand the problem, explore the codebase, and gather requirements.
              </p>
              <p className="text-xs text-parchment-600 mt-2">
                The Lorekeeper, The Wizard
              </p>
            </div>
          </div>
          <div
            className="relative p-4 rounded-lg border border-stone-600/30 overflow-hidden"
            style={{ backgroundImage: `url(${getThemeArtForAgent(currentTheme, 'wizard')})` }}
          >
            <div className="absolute inset-0 bg-stone-900/80" />
            <div className="relative z-10">
              <h3 className="font-medieval text-royal-400 mb-2">📋 Plan</h3>
              <p className="text-sm text-parchment-500">
                Design your solution, break it into tasks, and outline the approach.
              </p>
              <p className="text-xs text-parchment-600 mt-2">
                The Wizard, The Protégé
              </p>
            </div>
          </div>
          <div
            className="relative p-4 rounded-lg border border-stone-600/30 overflow-hidden"
            style={{ backgroundImage: `url(${getThemeArtForAgent(currentTheme, 'blacksmith')})` }}
          >
            <div className="absolute inset-0 bg-stone-900/80" />
            <div className="relative z-10">
              <h3 className="font-medieval text-royal-400 mb-2">⚡ Implement</h3>
              <p className="text-sm text-parchment-500">
                Write code, create tests, and ship your changes.
              </p>
              <p className="text-xs text-parchment-600 mt-2">
                The Blacksmith, The Bored Guy, The Protégé
              </p>
            </div>
          </div>
        </div>
      </motion.div>
      
      {/* Congratulations Modal */}
      <CongratulationsModal
        isOpen={showCongrats}
        onClose={handleCloseCongrats}
        title={congratsData.title}
        message={congratsData.message}
      />
    </div>
  );
}
