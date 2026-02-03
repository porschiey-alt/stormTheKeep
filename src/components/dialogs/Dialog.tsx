import { X } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import type { DialogContent } from '@/types/game';
import { useConfigStore } from '@/stores/configStore';

interface DialogProps {
  dialog: DialogContent;
  onClose: () => void;
}

export default function Dialog({ dialog, onClose }: DialogProps) {
  const { agents } = useConfigStore();
  const agent = dialog.agentId ? agents[dialog.agentId] : null;

  const handleAction = (action: () => void) => {
    action();
    onClose();
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
        onClick={onClose}
      >
        <motion.div
          initial={{ scale: 0.9, opacity: 0, y: 20 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.9, opacity: 0, y: 20 }}
          transition={{ type: 'spring', damping: 25, stiffness: 300 }}
          className="fantasy-panel max-w-lg w-full p-6 relative"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Close button */}
          <button
            onClick={onClose}
            className="absolute top-4 right-4 text-parchment-500 hover:text-parchment-300 transition-colors"
          >
            <X size={20} />
          </button>

          {/* Agent portrait for agent dialogs */}
          {agent && dialog.type === 'agent' && (
            <div className="flex justify-center mb-4">
              <div className="w-24 h-24 rounded-full bg-gradient-to-br from-royal-600 to-royal-800 border-4 border-arcane-500 shadow-outer-glow flex items-center justify-center overflow-hidden">
                <img 
                  src={agent.portrait} 
                  alt={agent.name}
                  className="w-full h-full object-cover"
                  onError={(e) => {
                    e.currentTarget.src = '';
                    e.currentTarget.className = 'hidden';
                  }}
                />
                <span className="text-4xl">
                  {agent.id === 'lorekeeper' && '📚'}
                  {agent.id === 'blacksmith' && '🔨'}
                  {agent.id === 'boredguy' && '😴'}
                  {agent.id === 'protege' && '🌟'}
                  {agent.id === 'wizard' && '🧙'}
                </span>
              </div>
            </div>
          )}

          {/* Quest complete icon */}
          {dialog.type === 'quest' && (
            <div className="flex justify-center mb-4">
              <div className="w-16 h-16 rounded-full bg-gradient-to-br from-arcane-400 to-arcane-600 flex items-center justify-center animate-pulse-glow">
                <span className="text-3xl">✨</span>
              </div>
            </div>
          )}

          {/* Error icon */}
          {dialog.type === 'error' && (
            <div className="flex justify-center mb-4">
              <div className="w-16 h-16 rounded-full bg-gradient-to-br from-red-500 to-red-700 flex items-center justify-center">
                <span className="text-3xl">⚠️</span>
              </div>
            </div>
          )}

          {/* Title */}
          <h2 className="font-medieval text-2xl text-arcane-400 text-center mb-4">
            {dialog.title}
          </h2>

          {/* Message */}
          <p className="text-parchment-300 text-center leading-relaxed mb-6">
            {dialog.message}
          </p>

          {/* Actions */}
          {dialog.actions && dialog.actions.length > 0 && (
            <div className="flex justify-center gap-3">
              {dialog.actions.map((action, index) => (
                <button
                  key={index}
                  onClick={() => handleAction(action.action)}
                  className={
                    action.variant === 'primary'
                      ? 'fantasy-button-arcane'
                      : action.variant === 'danger'
                        ? 'fantasy-button bg-gradient-to-b from-red-600 to-red-800 border-red-500/50 hover:from-red-500 hover:to-red-700'
                        : 'fantasy-button'
                  }
                >
                  {action.label}
                </button>
              ))}
            </div>
          )}
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
