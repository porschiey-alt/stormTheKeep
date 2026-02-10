import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useParty } from '@/hooks/useParty';
import { AgentCard } from '@/components/party';
import { questArtByAgent, questArtCollection } from '@/art';
import type { AgentId } from '@/types/agent';

// Map agent IDs to their portrait images
const agentPortraits: Record<AgentId, string> = {
  lorekeeper: '/assets/wizard.png',
  blacksmith: '/assets/blacksmith.png',
  boredguy: '/assets/boredguy.png',
  protege: '/assets/trainee.png',
  wizard: '/assets/wizard.png',
};

export default function PartyScreen() {
  const navigate = useNavigate();
  const { allAgents } = useParty();

  const handleAgentClick = (agentId: AgentId) => {
    navigate(`/agent/${agentId}`);
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="text-center">
        <h1 className="font-medieval text-4xl text-arcane-400 mb-2">Your Party</h1>
        <p className="text-parchment-500">
          Your collection of AI agents ready to assist your development journey
        </p>
      </div>

      {/* Art Space - Hero Banner with themed art */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="fantasy-panel p-0 overflow-hidden rounded-xl"
      >
        <div
          className="aspect-[3/1] bg-cover bg-center bg-no-repeat relative"
          style={{ backgroundImage: `url(${questArtCollection[2]})` }}
        >
          <div className="absolute inset-0 bg-gradient-to-t from-stone-900/95 via-stone-900/50 to-stone-900/30" />
          
          {/* Party Portraits */}
          <div className="absolute inset-0 flex items-end justify-center pb-6">
            <div className="relative z-10 flex items-end justify-center gap-4 md:gap-6">
              {allAgents.map((agent, index) => (
                <motion.div
                  key={agent.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.1 }}
                  whileHover={{ scale: agent.isUnlocked ? 1.1 : 1, y: agent.isUnlocked ? -5 : 0 }}
                  className={`
                    flex flex-col items-center transition-transform duration-300 cursor-pointer
                    ${agent.isActive ? 'scale-110' : 'scale-100'}
                    ${!agent.isUnlocked ? 'opacity-40 grayscale' : ''}
                  `}
                  onClick={() => agent.isUnlocked && handleAgentClick(agent.id)}
                >
                  <div 
                    className={`
                      w-16 h-16 md:w-20 md:h-20 rounded-full flex items-center justify-center overflow-hidden
                      ${agent.isUnlocked 
                        ? 'bg-gradient-to-br from-royal-600 to-royal-800' 
                        : 'bg-stone-700'}
                      ${agent.isActive ? 'ring-4 ring-arcane-400 shadow-outer-glow' : 'border-2 border-arcane-700/50'}
                    `}
                  >
                    {agent.isUnlocked ? (
                      <img 
                        src={agentPortraits[agent.id]} 
                        alt={agent.name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="text-2xl text-stone-500">?</span>
                    )}
                  </div>
                  <span className={`
                    mt-2 text-xs font-medieval
                    ${agent.isActive ? 'text-arcane-400' : agent.isUnlocked ? 'text-parchment-400' : 'text-stone-500'}
                  `}>
                    {agent.isUnlocked ? agent.name.split(' ').pop() : '???'}
                  </span>
                </motion.div>
              ))}
            </div>
          </div>
        </div>
      </motion.div>

      {/* Party Members Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {allAgents.map((agent, index) => (
          <motion.div
            key={agent.id}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.1 }}
          >
            <AgentCard
              agent={agent}
              onClick={() => agent.isUnlocked && handleAgentClick(agent.id)}
            />
          </motion.div>
        ))}
      </div>

      {/* RPI Legend - With scenic art backgrounds */}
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
            style={{ backgroundImage: `url(${questArtByAgent.lorekeeper})` }}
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
            style={{ backgroundImage: `url(${questArtByAgent.wizard})` }}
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
            style={{ backgroundImage: `url(${questArtByAgent.blacksmith})` }}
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
    </div>
  );
}
