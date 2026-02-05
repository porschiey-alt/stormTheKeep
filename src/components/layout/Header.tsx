import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Settings, Volume2, VolumeX, Home } from 'lucide-react';
import { useGameStore } from '@/stores/gameStore';
import { useParty } from '@/hooks/useParty';
import AgentPortrait from '@/components/party/AgentPortrait';
import type { AgentId } from '@/types/agent';

interface HeaderProps {
  repoName: string;
}

export default function Header({ repoName }: HeaderProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const { player, ui, toggleSound, clearAgentNotification } = useGameStore();
  const { allAgents } = useParty();

  // Calculate XP progress to next level
  const currentLevelXP = Math.pow(player.level - 1, 2) * 100;
  const nextLevelXP = Math.pow(player.level, 2) * 100;
  const xpProgress = ((player.totalXP - currentLevelXP) / (nextLevelXP - currentLevelXP)) * 100;

  // Get current agent from URL
  const currentAgentMatch = location.pathname.match(/^\/agent\/(.+)$/);
  const currentAgentId = currentAgentMatch ? currentAgentMatch[1] as AgentId : null;

  // Handle agent click
  const handleAgentClick = (agentId: AgentId) => {
    clearAgentNotification(agentId);
    navigate(`/agent/${agentId}`);
  };

  return (
    <header className="fantasy-panel border-b-2 border-arcane-700/30 px-6 py-3">
      <div className="flex items-center justify-between gap-4">
        {/* Logo */}
        <div className="flex items-center gap-3 flex-shrink-0">
          <Link to="/" className="flex items-center gap-3 group">
            <div className="w-10 h-10 bg-gradient-to-br from-arcane-500 to-arcane-700 rounded-lg flex items-center justify-center shadow-lg group-hover:shadow-outer-glow transition-shadow">
              <span className="text-2xl">⚔️</span>
            </div>
            <div>
              <h1 className="font-medieval text-xl text-arcane-400 group-hover:text-arcane-300 transition-colors">
                Storm the Keep
              </h1>
              <p className="text-xs text-parchment-400">{repoName}</p>
            </div>
          </Link>
        </div>

        {/* Center Navigation - Home + Agents */}
        <nav className="flex items-center gap-3 flex-1 justify-center">
          {/* Home/Party Link */}
          <Link
            to="/"
            className={`
              flex items-center justify-center w-10 h-10 rounded-full transition-all
              ${location.pathname === '/' || location.pathname === '/party'
                ? 'bg-royal-800/60 ring-2 ring-arcane-500/50 text-arcane-400'
                : 'bg-stone-700/50 text-parchment-400 hover:bg-stone-700 hover:text-parchment-200'
              }
            `}
            title="Home / Party"
          >
            <Home size={18} />
          </Link>

          {/* Agent Navigation Circles */}
          {allAgents.map((agent) => {
            if (!agent.isUnlocked) return null;
            
            const isActive = currentAgentId === agent.id;
            const hasNotification = ui.agentNotifications?.[agent.id] ?? false;

            return (
              <button
                key={agent.id}
                onClick={() => handleAgentClick(agent.id)}
                className={`
                  relative w-10 h-10 rounded-full transition-all
                  ${isActive
                    ? 'ring-2 ring-arcane-500/50'
                    : 'hover:ring-2 hover:ring-arcane-500/30'
                  }
                `}
                title={agent.name}
              >
                <AgentPortrait agent={agent} size="sm" />
                
                {/* Notification Badge */}
                {hasNotification && !isActive && (
                  <div className="absolute -top-0.5 -right-0.5 w-3 h-3 bg-red-500 rounded-full border-2 border-stone-900 animate-pulse" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Right Side - Player Info & Controls */}
        <div className="flex items-center gap-6 flex-shrink-0">
          {/* XP Bar */}
          <div className="flex items-center gap-3">
            <div className="text-right">
              <p className="text-sm font-medieval text-parchment-300">{player.name}</p>
              <p className="text-xs text-parchment-500">Level {player.level}</p>
            </div>
            <div className="w-32">
              <div className="h-2 bg-stone-700 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-arcane-500 to-arcane-400 transition-all duration-500"
                  style={{ width: `${Math.min(xpProgress, 100)}%` }}
                />
              </div>
              <p className="text-xs text-parchment-500 mt-0.5 text-center">
                {player.totalXP} XP
              </p>
            </div>
          </div>

          {/* Controls */}
          <div className="flex items-center gap-2">
            <button
              onClick={toggleSound}
              className="p-2 text-parchment-400 hover:text-arcane-400 transition-colors"
              title={ui.soundEnabled ? 'Mute sounds' : 'Enable sounds'}
            >
              {ui.soundEnabled ? <Volume2 size={20} /> : <VolumeX size={20} />}
            </button>
            <Link
              to="/settings"
              className="p-2 text-parchment-400 hover:text-arcane-400 transition-colors"
              title="Settings"
            >
              <Settings size={20} />
            </Link>
          </div>
        </div>
      </div>
    </header>
  );
}
