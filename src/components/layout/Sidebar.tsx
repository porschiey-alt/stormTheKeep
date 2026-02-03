import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Home, Settings } from 'lucide-react';
import { useGameStore } from '@/stores/gameStore';
import { useParty } from '@/hooks/useParty';
import { useQuest } from '@/hooks/useQuest';
import AgentPortrait from '@/components/party/AgentPortrait';
import type { AgentId } from '@/types/agent';

export default function Sidebar() {
  const location = useLocation();
  const navigate = useNavigate();
  const { ui, toggleSidebar } = useGameStore();
  const { allAgents } = useParty();
  const { getAgentProgress } = useQuest();

  // Handle agent selection - navigates to agent page
  const handleAgentSelect = (agentId: AgentId) => {
    navigate(`/agent/${agentId}`);
  };

  const isCollapsed = ui.sidebarCollapsed;

  return (
    <aside
      className={`fantasy-panel border-r-2 border-arcane-700/30 transition-all duration-300 flex flex-col relative ${
        isCollapsed ? 'w-16' : 'w-64'
      }`}
    >
      {/* Toggle Button */}
      <button
        onClick={toggleSidebar}
        className="absolute -right-3 top-1/2 transform -translate-y-1/2 z-10 w-6 h-12 bg-stone-700 border-2 border-arcane-700/50 rounded-r-lg flex items-center justify-center text-parchment-400 hover:text-arcane-400 hover:bg-stone-600 transition-colors"
      >
        {isCollapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
      </button>

      {/* Navigation */}
      <nav className="p-3 border-b border-stone-700">
        <ul className="space-y-1">
          <li>
            <Link
              to="/"
              className={`flex items-center gap-3 px-3 py-2 rounded-lg transition-colors ${
                location.pathname === '/'
                  ? 'bg-royal-800/50 text-arcane-400'
                  : 'text-parchment-400 hover:bg-stone-700/50 hover:text-parchment-200'
              }`}
            >
              <Home size={20} />
              {!isCollapsed && <span className="font-medieval">Party</span>}
            </Link>
          </li>
          <li>
            <Link
              to="/settings"
              className={`flex items-center gap-3 px-3 py-2 rounded-lg transition-colors ${
                location.pathname === '/settings'
                  ? 'bg-royal-800/50 text-arcane-400'
                  : 'text-parchment-400 hover:bg-stone-700/50 hover:text-parchment-200'
              }`}
            >
              <Settings size={20} />
              {!isCollapsed && <span className="font-medieval">Settings</span>}
            </Link>
          </li>
        </ul>
      </nav>

      {/* Party Members */}
      <div className="flex-1 overflow-auto p-3">
        {!isCollapsed && (
          <h3 className="font-medieval text-sm text-parchment-500 mb-3 px-2">Quick Access</h3>
        )}
        <ul className="space-y-2">
          {allAgents.map((agent) => {
            const progress = getAgentProgress(agent.id);
            const isCurrentAgent = location.pathname === `/agent/${agent.id}`;
            
            return (
              <li key={agent.id}>
                <button
                  onClick={() => agent.isUnlocked && handleAgentSelect(agent.id)}
                  disabled={!agent.isUnlocked}
                  className={`w-full flex items-center gap-3 p-2 rounded-lg transition-all ${
                    isCurrentAgent
                      ? 'bg-royal-800/60 ring-2 ring-arcane-500/50'
                      : agent.isUnlocked
                        ? 'hover:bg-stone-700/50'
                        : 'opacity-50 cursor-not-allowed'
                  }`}
                >
                  <AgentPortrait 
                    agent={agent} 
                    size={isCollapsed ? 'sm' : 'md'} 
                    locked={!agent.isUnlocked}
                  />
                  {!isCollapsed && (
                    <div className="flex-1 text-left">
                      <p className={`font-medieval text-sm ${
                        agent.isUnlocked ? 'text-parchment-200' : 'text-parchment-600'
                      }`}>
                        {agent.isUnlocked ? agent.name : '???'}
                      </p>
                      {agent.isUnlocked && (
                        <div className="mt-1">
                          <div className="h-1 bg-stone-700 rounded-full overflow-hidden">
                            <div 
                              className="h-full bg-gradient-to-r from-royal-500 to-royal-400"
                              style={{ width: `${progress.percentage}%` }}
                            />
                          </div>
                          <p className="text-xs text-parchment-500 mt-0.5">
                            {progress.completed}/{progress.total} quests
                          </p>
                        </div>
                      )}
                    </div>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </aside>
  );
}
