import { Link } from 'react-router-dom';
import { Settings, Volume2, VolumeX } from 'lucide-react';
import { useGameStore } from '@/stores/gameStore';

interface HeaderProps {
  repoName: string;
}

export default function Header({ repoName }: HeaderProps) {
  const { player, ui, toggleSound } = useGameStore();

  // Calculate XP progress to next level
  const currentLevelXP = Math.pow(player.level - 1, 2) * 100;
  const nextLevelXP = Math.pow(player.level, 2) * 100;
  const xpProgress = ((player.totalXP - currentLevelXP) / (nextLevelXP - currentLevelXP)) * 100;

  return (
    <header className="fantasy-panel border-b-2 border-arcane-700/30 px-6 py-3">
      <div className="flex items-center justify-between">
        {/* Logo and Repo Name */}
        <div className="flex items-center gap-4">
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

        {/* Player Info */}
        <div className="flex items-center gap-6">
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
