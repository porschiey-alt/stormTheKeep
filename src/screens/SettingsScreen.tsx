import { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { Trash2, Sparkles, AlertTriangle, Pencil, Check, X, Palette } from 'lucide-react';
import { useGameStore } from '@/stores/gameStore';
import { useConfigStore } from '@/stores/configStore';
import { useTheme } from '@/hooks/useTheme';
import { FeedbackButton } from '@/components/feedback/FeedbackButton';

export default function SettingsScreen() {
  const { player, ui, toggleAnimations, setPlayerName, resetProgress, openDialog, closeDialog } = useGameStore();
  const { config } = useConfigStore();
  const { currentTheme, availableThemes, setTheme, resetTheme } = useTheme();

  const [isEditingName, setIsEditingName] = useState(false);
  const [editName, setEditName] = useState(player.name);
  const nameInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    document.title = 'STK: Settings';
  }, []);

  useEffect(() => {
    if (isEditingName && nameInputRef.current) {
      nameInputRef.current.focus();
      nameInputRef.current.select();
    }
  }, [isEditingName]);

  const handleSaveName = () => {
    const trimmed = editName.trim();
    if (trimmed && trimmed !== player.name) {
      setPlayerName(trimmed);
    }
    setIsEditingName(false);
    setEditName(trimmed || player.name);
  };

  const handleCancelEdit = () => {
    setIsEditingName(false);
    setEditName(player.name);
  };

  const handleReset = () => {
    openDialog({
      type: 'confirmation',
      title: 'Reset Progress?',
      message: 'This will delete all your progress, including completed quests and unlocked party members. This action cannot be undone.',
      actions: [
        {
          label: 'Cancel',
          action: () => closeDialog(),
          variant: 'secondary',
        },
        {
          label: 'Reset Everything',
          action: () => {
            resetProgress();
            closeDialog();
          },
          variant: 'danger',
        },
      ],
    });
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">      
      {/* Header */}
      <div className="text-center">
        <h1 className="font-medieval text-4xl text-arcane-400 mb-2">Settings</h1>
        <p className="text-parchment-500">Customize your adventure experience</p>
      </div>

      {/* Feedback */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="fantasy-panel p-6"
      >
        <h2 className="font-medieval text-xl text-arcane-400 mb-4">Feedback</h2>
        <p className="text-parchment-500 mb-4">
          How has your Storm the Keep experience been so far?
        </p>
        <FeedbackButton context="feature" contextId="overall" contextName="Storm the Keep" />
      </motion.div>

      {/* Theme Selection */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.05 }}
        className="fantasy-panel p-6"
      >
        <h2 className="font-medieval text-xl text-arcane-400 mb-4 flex items-center gap-2">
          <Palette size={20} />
          Theme
        </h2>
        <p className="text-parchment-500 mb-4">
          Choose an adventure style that suits you.
        </p>
        <div className="grid grid-cols-2 gap-3">
          {availableThemes.map((theme) => {
            const isActive = currentTheme.id === theme.id;
            return (
              <button
                key={theme.id}
                onClick={() => setTheme(theme.id)}
                className={`
                  relative p-4 rounded-lg border-2 text-left transition-all duration-200
                  ${isActive
                    ? 'border-arcane-400 bg-arcane-900/30 ring-2 ring-arcane-500/30'
                    : 'border-stone-600/50 bg-stone-800/50 hover:border-arcane-700/50 hover:bg-stone-700/50'
                  }
                `}
              >
                {/* Active indicator */}
                {isActive && (
                  <div className="absolute top-2 right-2">
                    <Check size={16} className="text-arcane-400" />
                  </div>
                )}

                {/* Color preview dots */}
                <div className="flex gap-1.5 mb-2">
                  <div
                    className="w-4 h-4 rounded-full border border-white/20"
                    style={{ backgroundColor: theme.colors.primary[500] }}
                    title="Primary"
                  />
                  <div
                    className="w-4 h-4 rounded-full border border-white/20"
                    style={{ backgroundColor: theme.colors.secondary[500] }}
                    title="Secondary"
                  />
                  <div
                    className="w-4 h-4 rounded-full border border-white/20"
                    style={{ backgroundColor: theme.colors.background[800] }}
                    title="Background"
                  />
                </div>

                <h3 className={`font-medieval text-sm ${isActive ? 'text-arcane-300' : 'text-parchment-200'}`}>
                  {theme.name}
                </h3>
                <p className="text-xs text-parchment-500 mt-1 line-clamp-2">
                  {theme.description}
                </p>
              </button>
            );
          })}
        </div>

        {/* Reset to default */}
        {currentTheme.id !== 'arcane-rpg' && (
          <button
            onClick={resetTheme}
            className="mt-3 text-sm text-parchment-500 hover:text-parchment-300 transition-colors underline"
          >
            Reset to default theme
          </button>
        )}
      </motion.div>

      {/* Preferences */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="fantasy-panel p-6"
      >
        <h2 className="font-medieval text-xl text-arcane-400 mb-4">Preferences</h2>
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <div className="flex items-center gap-3">
              <Sparkles size={20} className={ui.animationsEnabled ? 'text-parchment-400' : 'text-parchment-600'} />
              <div>
                <p className="text-parchment-200">Animations</p>
                <p className="text-sm text-parchment-500">Smooth transitions and effects</p>
              </div>
            </div>
            <button
              onClick={toggleAnimations}
              className={`
                w-12 h-6 rounded-full transition-colors relative
                ${ui.animationsEnabled ? 'bg-royal-600' : 'bg-stone-600'}
              `}
            >
              <div className={`
                absolute top-1 w-4 h-4 rounded-full bg-white transition-transform
                ${ui.animationsEnabled ? 'left-7' : 'left-1'}
              `} />
            </button>
          </div>
        </div>
      </motion.div>

      {/* Player & Repository Info */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
        className="fantasy-panel p-6"
      >
        <h2 className="font-medieval text-xl text-arcane-400 mb-4">Player & Repository Info</h2>
        <div className="space-y-3">
          <div className="flex justify-between items-center">
            <span className="text-parchment-400">Name</span>
            {isEditingName ? (
              <div className="flex items-center gap-2">
                <input
                  ref={nameInputRef}
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleSaveName();
                    if (e.key === 'Escape') handleCancelEdit();
                  }}
                  maxLength={30}
                  className="fantasy-input px-2 py-1 text-sm text-right w-40"
                />
                <button
                  onClick={handleSaveName}
                  className="p-1 text-green-400 hover:text-green-300 transition-colors"
                  title="Save"
                >
                  <Check size={16} />
                </button>
                <button
                  onClick={handleCancelEdit}
                  className="p-1 text-parchment-500 hover:text-parchment-300 transition-colors"
                  title="Cancel"
                >
                  <X size={16} />
                </button>
              </div>
            ) : (
              <button
                onClick={() => setIsEditingName(true)}
                className="flex items-center gap-2 group"
                title="Click to edit name"
              >
                <span className="text-parchment-200 font-medieval">{player.name}</span>
                <Pencil size={14} className="text-parchment-600 group-hover:text-arcane-400 transition-colors" />
              </button>
            )}
          </div>
          <div className="flex justify-between items-center">
            <span className="text-parchment-400">Level</span>
            <span className="text-parchment-200">{player.level}</span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-parchment-400">Total XP</span>
            <span className="text-arcane-400">{player.totalXP} XP</span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-parchment-400">Started</span>
            <span className="text-parchment-200">
              {player.createdAt ? new Date(player.createdAt).toLocaleDateString() : 'Unknown'}
            </span>
          </div>

          <div className="border-t border-stone-700 my-3" />

          <div className="flex justify-between items-center">
            <span className="text-parchment-400">Repository</span>
            <span className="text-parchment-200">{config?.repo.name || 'Unknown'}</span>
          </div>
          {config?.repo.techStack && config.repo.techStack.length > 0 && (
            <div className="flex justify-between items-start">
              <span className="text-parchment-400">Tech Stack</span>
              <div className="flex flex-wrap gap-2 justify-end">
                {config.repo.techStack.map((tech) => (
                  <span
                    key={tech}
                    className="px-2 py-1 bg-stone-700/50 border border-stone-600/50 rounded text-sm text-parchment-400"
                  >
                    {tech}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </motion.div>

      {/* Danger Zone */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3 }}
        className="fantasy-panel p-6 border-red-900/50"
      >
        <h2 className="font-medieval text-xl text-red-400 mb-4 flex items-center gap-2">
          <AlertTriangle size={20} />
          Danger Zone
        </h2>
        <p className="text-parchment-500 mb-4">
          These actions are irreversible. Proceed with caution.
        </p>
        <button
          onClick={handleReset}
          className="fantasy-button bg-gradient-to-b from-red-700 to-red-900 border-red-600/50 hover:from-red-600 hover:to-red-800 flex items-center gap-2"
        >
          <Trash2 size={18} />
          Reset All Progress
        </button>
      </motion.div>

      {/* About */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.4 }}
        className="text-center text-parchment-600 text-sm"
      >
        <p>Storm the Keep v0.1.0</p>
        <p>A gamified developer onboarding experience</p>
      </motion.div>
    </div>
  );
}
