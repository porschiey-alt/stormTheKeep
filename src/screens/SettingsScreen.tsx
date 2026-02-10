import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, Trash2, Volume2, VolumeX, Sparkles, AlertTriangle } from 'lucide-react';
import { useGameStore } from '@/stores/gameStore';
import { useConfigStore } from '@/stores/configStore';
import { FeedbackButton } from '@/components/feedback/FeedbackButton';

export default function SettingsScreen() {
  const { player, ui, toggleSound, toggleAnimations, resetProgress, openDialog, closeDialog } = useGameStore();
  const { config } = useConfigStore();
  // Reserved for future reset confirmation UI
  const [_showResetConfirm, _setShowResetConfirm] = useState(false);

  useEffect(() => {
    document.title = 'STK: Settings';
  }, []);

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
      {/* Back Navigation */}
      <Link 
        to="/"
        className="inline-flex items-center gap-2 text-parchment-500 hover:text-parchment-300 transition-colors"
      >
        <ArrowLeft size={18} />
        <span>Back to Quest Board</span>
      </Link>

      {/* Header */}
      <div className="text-center">
        <h1 className="font-medieval text-4xl text-arcane-400 mb-2">Settings</h1>
        <p className="text-parchment-500">Customize your adventure experience</p>
      </div>

      {/* Player Info */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="fantasy-panel p-6"
      >
        <h2 className="font-medieval text-xl text-arcane-400 mb-4">Player Info</h2>
        <div className="space-y-3">
          <div className="flex justify-between items-center">
            <span className="text-parchment-400">Name</span>
            <span className="text-parchment-200 font-medieval">{player.name}</span>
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
        </div>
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
              {ui.soundEnabled ? <Volume2 size={20} className="text-parchment-400" /> : <VolumeX size={20} className="text-parchment-600" />}
              <div>
                <p className="text-parchment-200">Sound Effects</p>
                <p className="text-sm text-parchment-500">Quest completion sounds and more</p>
              </div>
            </div>
            <button
              onClick={toggleSound}
              className={`
                w-12 h-6 rounded-full transition-colors relative
                ${ui.soundEnabled ? 'bg-royal-600' : 'bg-stone-600'}
              `}
            >
              <div className={`
                absolute top-1 w-4 h-4 rounded-full bg-white transition-transform
                ${ui.soundEnabled ? 'left-7' : 'left-1'}
              `} />
            </button>
          </div>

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

      {/* Repository Info */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
        className="fantasy-panel p-6"
      >
        <h2 className="font-medieval text-xl text-arcane-400 mb-4">Repository</h2>
        <div className="space-y-3">
          <div className="flex justify-between items-center">
            <span className="text-parchment-400">Name</span>
            <span className="text-parchment-200">{config?.repo.name || 'Unknown'}</span>
          </div>
          {config?.repo.techStack && config.repo.techStack.length > 0 && (
            <div>
              <span className="text-parchment-400 block mb-2">Tech Stack</span>
              <div className="flex flex-wrap gap-2">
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

      {/* Feedback */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.4 }}
        className="fantasy-panel p-6"
      >
        <h2 className="font-medieval text-xl text-arcane-400 mb-4">Feedback</h2>
        <p className="text-parchment-500 mb-4">
          How has your Storm the Keep experience been so far?
        </p>
        <FeedbackButton context="feature" contextId="overall" contextName="Storm the Keep" />
      </motion.div>

      {/* About */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.5 }}
        className="text-center text-parchment-600 text-sm"
      >
        <p>Storm the Keep v0.1.0</p>
        <p>A gamified developer onboarding experience</p>
      </motion.div>
    </div>
  );
}
