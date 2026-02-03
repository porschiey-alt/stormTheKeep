import type { Agent, AgentAbility } from '@/types/agent';
import { useParty } from '@/hooks/useParty';
import { useQuest } from '@/hooks/useQuest';
import AgentPortrait from './AgentPortrait';
import { Sparkles, Lock, Star } from 'lucide-react';

interface AgentCardProps {
  agent: Agent & { isUnlocked: boolean; isActive: boolean; xp: number };
  onClick?: () => void;
}

export default function AgentCard({ agent, onClick }: AgentCardProps) {
  const { getAgentLevel, getUnlockedAbilities } = useParty();
  const { getAgentProgress } = useQuest();

  const level = getAgentLevel(agent.id);
  const abilities = getUnlockedAbilities(agent.id);
  const progress = getAgentProgress(agent.id);

  return (
    <div
      onClick={onClick}
      className={`
        fantasy-panel p-4 cursor-pointer transition-all duration-300
        ${agent.isActive ? 'ring-2 ring-arcane-500 shadow-outer-glow' : 'hover:border-arcane-700/70'}
        ${!agent.isUnlocked ? 'opacity-60' : ''}
      `}
    >
      <div className="flex gap-4">
        {/* Portrait */}
        <AgentPortrait 
          agent={agent} 
          size="lg" 
          locked={!agent.isUnlocked}
          glowing={agent.isActive}
        />

        {/* Info */}
        <div className="flex-1">
          <div className="flex items-start justify-between">
            <div>
              <h3 className="font-medieval text-xl text-arcane-400">
                {agent.isUnlocked ? agent.name : '???'}
              </h3>
              <p className="text-sm text-parchment-500">
                {agent.isUnlocked ? agent.title : 'Locked'}
              </p>
            </div>
            {agent.isUnlocked && (
              <div className="flex items-center gap-1 text-arcane-400">
                <Star size={16} fill="currentColor" />
                <span className="font-medieval">Lv.{level}</span>
              </div>
            )}
          </div>

          {agent.isUnlocked ? (
            <>
              <p className="text-sm text-parchment-400 mt-2 line-clamp-2">
                {agent.description}
              </p>

              {/* Progress */}
              <div className="mt-3">
                <div className="flex justify-between text-xs text-parchment-500 mb-1">
                  <span>Quest Progress</span>
                  <span>{progress.completed}/{progress.total}</span>
                </div>
                <div className="h-2 bg-stone-700 rounded-full overflow-hidden">
                  <div 
                    className="h-full bg-gradient-to-r from-royal-500 to-royal-400 transition-all duration-500"
                    style={{ width: `${progress.percentage}%` }}
                  />
                </div>
              </div>

              {/* Abilities */}
              <div className="mt-3">
                <p className="text-xs text-parchment-500 mb-1">Abilities</p>
                <div className="flex gap-2">
                  {agent.abilities.map((ability: AgentAbility) => {
                    const isUnlocked = abilities.some((a: AgentAbility) => a.id === ability.id);
                    return (
                      <div
                        key={ability.id}
                        className={`
                          px-2 py-1 rounded text-xs flex items-center gap-1
                          ${isUnlocked 
                            ? 'bg-royal-800/50 text-royal-300 border border-royal-600/50' 
                            : 'bg-stone-700/50 text-stone-500 border border-stone-600/50'
                          }
                        `}
                        title={ability.description}
                      >
                        {isUnlocked ? (
                          <Sparkles size={12} />
                        ) : (
                          <Lock size={12} />
                        )}
                        {ability.name}
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          ) : (
            <div className="mt-4 flex items-center gap-2 text-stone-500">
              <Lock size={16} />
              <span className="text-sm">Complete more quests to unlock</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
