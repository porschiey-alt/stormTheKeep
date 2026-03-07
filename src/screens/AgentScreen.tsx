import { useEffect } from 'react';
import { useParams, Navigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Star } from 'lucide-react';
import { useConfigStore } from '@/stores/configStore';
import { useGameStore } from '@/stores/gameStore';
import { useParty } from '@/hooks/useParty';
import { useQuest } from '@/hooks/useQuest';
import { useTheme } from '@/hooks/useTheme';
import { EmbeddedTerminal } from '@/components/cli';
import { QuestSidebar } from '@/components/quest';
import { AgentPortrait } from '@/components/party';
import { FeedbackButton } from '@/components/feedback/FeedbackButton';
import { getThemeArtForAgent } from '@/art';
import type { AgentId } from '@/types/agent';
import type { Quest } from '@/types/quest';

export default function AgentScreen() {
  const { agentId } = useParams<{ agentId: string }>();
  const { agents, quests } = useConfigStore();
  const { allAgents, getAgentLevel } = useParty();
  const { getAgentProgress } = useQuest();
  const { currentTheme } = useTheme();
  const { ui } = useGameStore();

  const shouldShiftContent = ui.questDetailPinned && ui.questPanelOpen;

  const typedAgentId = agentId as AgentId;
  const agent = allAgents.find(a => a.id === typedAgentId);

  useEffect(() => {
    if (agent?.isUnlocked) {
      document.title = `STK: ${agent.name}`;
    }
  }, [agent?.name, agent?.isUnlocked]);

  // Validate agent ID - check if it exists in the configured agents
  const validAgentIds = Object.keys(agents);
  if (!agentId || !validAgentIds.includes(agentId)) {
    return <Navigate to="/" replace />;
  }

  // agentConfig available if needed for future customization from AGENTS.md
  void agents[typedAgentId];

  // If agent is not unlocked, redirect to home
  if (!agent?.isUnlocked) {
    return <Navigate to="/" replace />;
  }

  const level = getAgentLevel(typedAgentId);
  const progress = getAgentProgress(typedAgentId);
  
  // Get quests for this agent, sorted by order
  const agentQuests = quests
    .filter((q: Quest) => q.agent === typedAgentId)
    .sort((a: Quest, b: Quest) => a.order - b.order);

  // Get agent-specific banner art from current theme
  const bannerArt = getThemeArtForAgent(currentTheme, typedAgentId);

  return (
    <div className="flex h-full gap-6">
      {/* Quest Sidebar */}
      <QuestSidebar quests={agentQuests} />

      {/* Main Content */}
      <div className={`flex-1 space-y-6 overflow-y-auto transition-[margin] duration-300 ease-in-out ${shouldShiftContent ? 'ml-[340px]' : ''}`}>
        {/* Agent Header with Banner */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="fantasy-panel p-0 overflow-hidden rounded-xl"
        >
          {/* Banner Art */}
          {bannerArt && (
            <div
              className="h-32 bg-cover bg-center bg-no-repeat relative"
              style={{ backgroundImage: `url(${bannerArt})` }}
            >
              <div className="absolute inset-0 bg-gradient-to-r from-stone-900/80 via-stone-900/50 to-stone-900/80" />
              <div className="absolute inset-0 bg-gradient-to-t from-stone-900 via-transparent to-stone-900/30" />
            </div>
          )}

          {/* Agent Info */}
          <div className="p-6 -mt-12 relative z-10">
            <div className="flex items-end gap-4">
              <AgentPortrait
                agent={agent}
                size="xl"
                glowing={true}
              />
              <div className="flex-1 pb-2">
                <div className="flex items-center gap-2">
                  <h1 className="font-medieval text-3xl text-arcane-400">{agent.name}</h1>
                  <div className="flex items-center gap-1 text-arcane-400 bg-stone-800/80 px-2 py-1 rounded">
                    <Star size={14} fill="currentColor" />
                    <span className="text-sm font-medieval">Lv.{level}</span>
                  </div>
                </div>
                <p className="text-parchment-500">{agent.title}</p>
                <p className="text-parchment-400 text-sm mt-2 max-w-xl">{agent.description}</p>
              </div>
              
              {/* Feedback & Quest Count */}
              <div className="flex flex-col items-end gap-2 pb-2">
                <p className="text-sm text-parchment-400">
                  {progress.completed}/{progress.total} Quests Complete
                </p>
                <FeedbackButton key={typedAgentId} context="agent" contextId={typedAgentId} contextName={agent.name} label="Was your agent helpful today?" />
              </div>
            </div>
          </div>

          {/* Progress Bar - Bottom Border */}
          <div className="h-3 bg-stone-700/50">
            <motion.div
              className="h-full bg-gradient-to-r from-arcane-500 to-arcane-400"
              initial={{ width: 0 }}
              animate={{ width: `${progress.percentage}%` }}
              transition={{ duration: 0.5 }}
            />
          </div>
        </motion.div>

        {/* Terminal - Full Width */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
        >
          <h2 className="font-medieval text-xl text-arcane-400 mb-3">Chat</h2>
          <EmbeddedTerminal
            agentId={typedAgentId}
            defaultHeight={500}
            minHeight={300}
            maxHeight={800}
          />
        </motion.div>
      </div>
    </div>
  );
}
