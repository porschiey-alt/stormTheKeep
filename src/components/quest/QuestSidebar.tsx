import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, ChevronRight, CheckCircle, Circle, Lock, Scroll, Sparkles, Pin, PinOff } from 'lucide-react';
import { useQuest } from '@/hooks/useQuest';
import { useGameStore } from '@/stores/gameStore';
import { FTUEGlow } from '@/components/ftue';
import type { Quest } from '@/types/quest';
import QuestDetailPanel from './QuestDetailPanel';

interface QuestSidebarProps {
  quests: Quest[];
}

export default function QuestSidebar({ quests }: QuestSidebarProps) {
  const { questState, isQuestAvailable, isQuestCompleted } = useQuest();
  const { ftue, markFirstQuestClicked, ui, toggleQuestDetailPin } = useGameStore();

  const isPinned = ui.questDetailPinned;

  // Find active quest by checking questState.current against this agent's quests
  const activeQuest = questState.current
    ? quests.find(q => q.id === questState.current && !isQuestCompleted(q.id))
    : null;

  // Auto-select the active quest on mount so objectives are immediately visible
  const [selectedQuest, setSelectedQuest] = useState<Quest | null>(() => {
    if (questState.current) {
      const active = quests.find(q => q.id === questState.current && !isQuestCompleted(q.id));
      return active ?? null;
    }
    return null;
  });

  const currentQuestId = questState.current;

  // When active quest changes externally (quest started/completed), update selection
  useEffect(() => {
    if (!currentQuestId) return;

    setSelectedQuest(prev => {
      if (prev) return prev;
      const active = quests.find(q => q.id === currentQuestId && !isQuestCompleted(q.id));
      return active ?? null;
    });
  }, [currentQuestId, quests, isQuestCompleted]);

  // Check if any quest for this agent has been started (has progress)
  const hasStartedAnyQuest = quests.some(q => !!questState.progress[q.id]);

  const handleQuestClick = (quest: Quest, isFirstQuest: boolean) => {
    const available = isQuestAvailable(quest.id);
    const completed = isQuestCompleted(quest.id);
    if (available || completed) {
      setSelectedQuest(quest);
      
      // Mark first quest clicked if this is the first available quest
      if (isFirstQuest && !ftue.hasClickedFirstQuest) {
        markFirstQuestClicked();
      }
    }
  };

  const handleClose = () => {
    setSelectedQuest(null);
    if (isPinned) {
      toggleQuestDetailPin();
    }
  };

  const handlePin = () => {
    toggleQuestDetailPin();
  };

  // Shared panel content
  const renderPanelContent = () => (
    <>
      {/* Header */}
      <div className="sticky top-0 bg-stone-900/95 border-b border-arcane-700/30 p-4 flex items-center justify-between z-10">
        <h2 className="font-medieval text-xl text-arcane-400">
          Quest Details
        </h2>
        <div className="flex items-center gap-1">
          <button
            onClick={handlePin}
            className={`p-2 transition-colors ${isPinned ? 'text-arcane-400 hover:text-arcane-300' : 'text-parchment-400 hover:text-arcane-400'}`}
            title={isPinned ? 'Unpin panel' : 'Pin panel to sidebar'}
          >
            {isPinned ? <PinOff size={18} /> : <Pin size={18} />}
          </button>
          <button
            onClick={handleClose}
            className="p-2 text-parchment-400 hover:text-arcane-400 transition-colors"
            title="Close"
          >
            <X size={20} />
          </button>
        </div>
      </div>

      {/* Quest Content */}
      <div className="p-6">
        {selectedQuest && (
          <QuestDetailPanel 
            quest={selectedQuest}
            isCompleted={isQuestCompleted(selectedQuest.id)}
          />
        )}
      </div>
    </>
  );

  return (
    <>
      {/* Quest Sidebar */}
      <aside className="w-64 fantasy-panel border-r-2 border-arcane-700/30 overflow-y-auto flex-shrink-0">
        <div className="p-4">
          <h3 className="font-medieval text-lg text-arcane-400 mb-4">
            Quest Log
          </h3>

          {/* Active Quest or Prompt */}
          <div className="mb-4">
            {activeQuest ? (
              <>
                <p className="text-xs text-parchment-500 mb-2">Active Quest</p>
                <button
                  onClick={() => handleQuestClick(activeQuest, false)}
                  className="w-full fantasy-panel p-3 hover:bg-stone-700/50 transition-colors text-left"
                >
                  <div className="flex items-start gap-2">
                    <div className="w-8 h-8 rounded-full bg-royal-800/50 flex items-center justify-center flex-shrink-0">
                      <Scroll size={16} className="text-royal-400" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medieval text-sm text-parchment-200 mb-1">
                        {activeQuest.title}
                      </p>
                      <p className="text-xs text-parchment-500 line-clamp-2">
                        {activeQuest.description}
                      </p>
                    </div>
                    <ChevronRight size={16} className="text-parchment-400 flex-shrink-0" />
                  </div>
                </button>
                {/* Inline objectives summary */}
                {activeQuest.objectives && (
                  <div className="mt-2 space-y-1 pl-2">
                    {activeQuest.objectives.map((obj) => {
                      const done = questState.progress[activeQuest.id]?.objectiveProgress[obj.id] || false;
                      return (
                        <div key={obj.id} className="flex items-center gap-2 text-xs">
                          {done ? (
                            <CheckCircle size={12} className="text-green-400 flex-shrink-0" />
                          ) : (
                            <Circle size={12} className="text-parchment-500 flex-shrink-0" />
                          )}
                          <span className={done ? 'text-green-400 line-through' : 'text-parchment-400'}>
                            {obj.description}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            ) : !hasStartedAnyQuest ? (
              <>
                <p className="text-xs text-parchment-500 mb-2">Active Quest</p>
                <div className="w-full fantasy-panel p-3 animate-pulse-glow">
                  <div className="flex items-center gap-2">
                    <Sparkles size={16} className="text-arcane-400" />
                    <p className="font-medieval text-sm text-arcane-400">
                      Select your first quest!
                    </p>
                  </div>
                </div>
              </>
            ) : null}
          </div>

          {/* All Quests */}
          <div>
            <p className="text-xs text-parchment-500 mb-2">
              All Quests ({quests.length})
            </p>
            <div className="space-y-2">
              {quests.map((quest, questIndex) => {
                const isAvailable = isQuestAvailable(quest.id);
                const isCompleted = isQuestCompleted(quest.id);
                const canInteract = isAvailable || isCompleted;
                
                // First available quest should glow
                const isFirstAvailableQuest = questIndex === 0 && isAvailable && !isCompleted;
                const shouldGlow = isFirstAvailableQuest && ftue.hasSeenLorekeeper && !ftue.hasClickedFirstQuest;

                return (
                  <FTUEGlow key={quest.id} enabled={shouldGlow}>
                    <button
                      onClick={() => handleQuestClick(quest, isFirstAvailableQuest)}
                      disabled={!canInteract}
                      className={`
                        w-full flex items-center gap-2 p-2 rounded-lg text-left transition-colors
                        ${isCompleted
                          ? 'bg-green-900/20 border border-green-700/30 hover:bg-green-900/30'
                          : isAvailable
                            ? 'bg-stone-700/30 border border-stone-600/30 hover:bg-stone-700/50'
                            : 'bg-stone-800/20 border border-stone-700/20 opacity-50 cursor-not-allowed'
                        }
                      `}
                    >
                    <div className={`
                      w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0
                      ${isCompleted
                        ? 'bg-green-800/50 text-green-400'
                        : isAvailable
                          ? 'bg-royal-800/50 text-royal-400'
                          : 'bg-stone-700/50 text-stone-500'
                      }
                    `}>
                      {isCompleted ? (
                        <CheckCircle size={14} />
                      ) : isAvailable ? (
                        <Circle size={14} />
                      ) : (
                        <Lock size={12} />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className={`text-xs font-medieval ${
                        isCompleted ? 'text-green-400' : isAvailable ? 'text-parchment-200' : 'text-parchment-600'
                      }`}>
                        {quest.title}
                      </p>
                    </div>
                    {canInteract && (
                      <ChevronRight size={14} className="text-parchment-400 flex-shrink-0" />
                    )}
                  </button>
                  </FTUEGlow>
                );
              })}
            </div>
          </div>
        </div>
      </aside>

      {/* Pinned Detail Panel - inline layout alongside quest sidebar */}
      {isPinned && selectedQuest && (
        <div className="w-[500px] fantasy-panel border-r-2 border-arcane-700/50 overflow-y-auto flex-shrink-0 flex flex-col">
          {renderPanelContent()}
        </div>
      )}

      {/* Floating Detail Panel - overlay (when not pinned) */}
      <AnimatePresence>
        {!isPinned && selectedQuest && (
          <>
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedQuest(null)}
              className="fixed inset-0 bg-black/60 z-40"
            />
            
            {/* Panel */}
            <motion.div
              initial={{ x: -400, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: -400, opacity: 0 }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="fixed left-0 top-0 bottom-0 w-[600px] z-50 fantasy-panel border-r-2 border-arcane-700/50 overflow-y-auto"
            >
              {renderPanelContent()}
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
