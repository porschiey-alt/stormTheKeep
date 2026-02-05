import { useParams, Link, Navigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, Star } from 'lucide-react';
import { useConfigStore } from '@/stores/configStore';
import { useParty } from '@/hooks/useParty';
import { useQuest } from '@/hooks/useQuest';
import { EmbeddedTerminal } from '@/components/cli';
import { InlineQuestCard } from '@/components/quest';
import { AgentPortrait } from '@/components/party';
import { questArtByAgent } from '@/art';
import type { AgentId } from '@/types/agent';
import type { Quest } from '@/types/quest';

export default function AgentScreen() {
  const { agentId } = useParams<{ agentId: string }>();
  const { agents, quests } = useConfigStore();
  const { allAgents, getAgentLevel } = useParty();
  const { isQuestAvailable, isQuestCompleted, getAgentProgress } = useQuest();

  // Validate agent ID - check if it exists in the configured agents
  const validAgentIds = Object.keys(agents);
  if (!agentId || !validAgentIds.includes(agentId)) {
    return <Navigate to="/" replace />;
  }

  const typedAgentId = agentId as AgentId;
  const agent = allAgents.find(a => a.id === typedAgentId);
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

  // Get agent-specific banner art
  const bannerArt = questArtByAgent[typedAgentId as keyof typeof questArtByAgent];

  return (
    <div className="space-y-6">
      {/* Back Navigation */}
      <Link 
        to="/"
        className="inline-flex items-center gap-2 text-parchment-500 hover:text-parchment-300 transition-colors"
      >
        <ArrowLeft size={18} />
        <span>Back to Party</span>
      </Link>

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
            
            {/* Progress */}
            <div className="text-right pb-2">
              <p className="text-sm text-parchment-400">
                {progress.completed}/{progress.total} Quests Complete
              </p>
              <div className="w-32 h-2 bg-stone-700 rounded-full overflow-hidden mt-1">
                <motion.div
                  className="h-full bg-gradient-to-r from-arcane-500 to-arcane-400"
                  initial={{ width: 0 }}
                  animate={{ width: `${progress.percentage}%` }}
                  transition={{ duration: 0.5 }}
                />
              </div>
            </div>
          </div>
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
          defaultHeight={400}
          minHeight={200}
          maxHeight={800}
        />
      </motion.div>

      {/* Quests - Full Width Below Terminal */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
      >
        <h2 className="font-medieval text-xl text-arcane-400 mb-3">
          Quests ({agentQuests.length})
        </h2>
        
        {agentQuests.length > 0 ? (
          <div className="space-y-3">
            {agentQuests.map((quest: Quest) => (
              <InlineQuestCard
                key={quest.id}
                quest={quest}
                isAvailable={isQuestAvailable(quest.id)}
                isCompleted={isQuestCompleted(quest.id)}
              />
            ))}
          </div>
        ) : (
          <div className="fantasy-panel p-8 text-center">
            <p className="text-parchment-500">
              No quests available for {agent.name} yet.
            </p>
            <p className="text-parchment-600 text-sm mt-2">
              Check back later or explore other party members.
            </p>
          </div>
        )}
      </motion.div>
    </div>
  );
}
