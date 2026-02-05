import { motion } from 'framer-motion';
import { useConfigStore, type LoadingStage } from '@/stores/configStore';

/**
 * Loading stage descriptions for the UI
 */
const STAGE_INFO: Record<LoadingStage, { label: string; progress: number }> = {
  connecting: { label: 'Connecting to server...', progress: 10 },
  config: { label: 'Loading configuration...', progress: 30 },
  quests: { label: 'Loading quests...', progress: 50 },
  copilot: { label: 'Checking GitHub Copilot CLI...', progress: 75 },
  ready: { label: 'Ready!', progress: 100 },
};

export default function LoadingScreen() {
  const loadingStage = useConfigStore((state) => state.loadingStage);
  const stageInfo = STAGE_INFO[loadingStage];

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-stone-900 via-stone-800 to-stone-900">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="text-center max-w-md px-6"
      >
        <motion.div
          animate={{ 
            scale: [1, 1.1, 1],
            rotate: [0, 5, -5, 0],
          }}
          transition={{ 
            repeat: Infinity, 
            duration: 2,
            ease: "easeInOut"
          }}
          className="w-24 h-24 mx-auto mb-6 bg-gradient-to-br from-arcane-400 to-arcane-600 rounded-full flex items-center justify-center shadow-outer-glow"
        >
          <span className="text-5xl">⚔️</span>
        </motion.div>
        
        <h2 className="font-medieval text-2xl text-arcane-400 mb-2">
          Storm the Keep
        </h2>
        
        <motion.p
          key={loadingStage}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-parchment-500 mb-4"
        >
          {stageInfo.label}
        </motion.p>

        {/* Progress bar with actual progress */}
        <div className="mt-6 w-64 h-3 mx-auto bg-stone-700 rounded-full overflow-hidden border border-stone-600">
          <motion.div
            initial={{ width: '0%' }}
            animate={{ width: `${stageInfo.progress}%` }}
            transition={{ duration: 0.5, ease: 'easeOut' }}
            className="h-full bg-gradient-to-r from-arcane-600 to-arcane-400"
          />
        </div>

        {/* Stage indicator dots */}
        <div className="flex justify-center mt-4 gap-2">
          {(['connecting', 'config', 'quests', 'copilot', 'ready'] as LoadingStage[]).map((stage) => {
            const isComplete = STAGE_INFO[stage].progress <= stageInfo.progress;
            const isCurrent = stage === loadingStage;
            
            return (
              <motion.div
                key={stage}
                className={`w-2 h-2 rounded-full ${
                  isCurrent 
                    ? 'bg-arcane-400' 
                    : isComplete 
                      ? 'bg-arcane-600' 
                      : 'bg-stone-600'
                }`}
                animate={isCurrent ? { scale: [1, 1.3, 1] } : {}}
                transition={{ repeat: Infinity, duration: 1 }}
              />
            );
          })}
        </div>

        {/* Copilot check message */}
        {loadingStage === 'copilot' && (
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: [0.5, 1, 0.5] }}
            transition={{ repeat: Infinity, duration: 2 }}
            className="text-sm text-stone-400 mt-4"
          >
            This may take a few seconds...
          </motion.p>
        )}
      </motion.div>
    </div>
  );
}
