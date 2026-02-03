import { Lock } from 'lucide-react';
import type { Agent, AgentId } from '@/types/agent';

interface AgentPortraitProps {
  agent: Agent;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  locked?: boolean;
  showName?: boolean;
  glowing?: boolean;
}

const sizeClasses = {
  sm: 'w-10 h-10',
  md: 'w-14 h-14',
  lg: 'w-24 h-24',
  xl: 'w-32 h-32',
};

// Map agent IDs to their portrait images
const agentPortraits: Record<AgentId, string> = {
  lorekeeper: '/assets/wizard.png', // Using wizard for lorekeeper until we have a proper one
  blacksmith: '/assets/blacksmith.png',
  boredguy: '/assets/boredguy.png',
  protege: '/assets/trainee.png',
  wizard: '/assets/wizard.png',
};

export default function AgentPortrait({ 
  agent, 
  size = 'md', 
  locked = false,
  showName = false,
  glowing = false,
}: AgentPortraitProps) {
  return (
    <div className="flex flex-col items-center gap-1">
      <div 
        className={`
          ${sizeClasses[size]} 
          rounded-full 
          flex items-center justify-center 
          relative overflow-hidden
          transition-all duration-300
          ${locked
            ? 'bg-stone-700 border-2 border-stone-600'
            : 'bg-gradient-to-br from-royal-600 to-royal-800 border-2 border-arcane-500/50'
          }
          ${glowing ? 'shadow-outer-glow animate-pulse-glow' : 'shadow-lg'}
        `}
      >
        {locked ? (
          <Lock className="text-stone-500" size={size === 'sm' ? 16 : size === 'md' ? 20 : size === 'lg' ? 32 : 40} />
        ) : (
          <img 
            src={agentPortraits[agent.id]} 
            alt={agent.name}
            className="w-full h-full object-cover"
            onError={(e) => {
              // Fallback: hide image and show nothing (the bg gradient will show through)
              e.currentTarget.style.display = 'none';
            }}
          />
        )}
      </div>
      {showName && (
        <span className={`font-medieval text-center ${
          locked ? 'text-stone-500' : 'text-parchment-300'
        } ${size === 'sm' ? 'text-xs' : 'text-sm'}`}>
          {locked ? '???' : agent.name}
        </span>
      )}
    </div>
  );
}
