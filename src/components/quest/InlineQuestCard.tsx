import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ChevronDown,
  ChevronRight,
  CheckCircle,
  Circle,
  ExternalLink,
  Lightbulb,
  Play,
  RefreshCw,
  BookOpen,
  Video,
  Code,
  Link as LinkIcon,
  Terminal,
  XCircle,
  AlertCircle,
  Lock,
  Scroll,
} from 'lucide-react';
import { useQuest } from '@/hooks/useQuest';
import { useGameStore } from '@/stores/gameStore';
import { useTheme } from '@/hooks/useTheme';
import { getThemeArtForId } from '@/art';
import { FeedbackButton } from '@/components/feedback/FeedbackButton';
import type { Quest, QuestObjective, ResourceLink, VerificationResult } from '@/types/quest';

const resourceIcons = {
  docs: BookOpen,
  video: Video,
  code: Code,
  external: LinkIcon,
};

interface InlineQuestCardProps {
  quest: Quest;
  isAvailable: boolean;
  isCompleted: boolean;
}

export default function InlineQuestCard({ quest, isAvailable, isCompleted }: InlineQuestCardProps) {
  const { currentTheme } = useTheme();
  const [isExpanded, setIsExpanded] = useState(false);
  const [showHints, setShowHints] = useState(false);
  const [currentHint, setCurrentHint] = useState(0);
  const [verifying, setVerifying] = useState(false);
  const [verificationLog, setVerificationLog] = useState<Array<{
    message: string;
    status: 'pending' | 'success' | 'error';
    details?: string;
  }>>([]);
  const [showVerificationLog, setShowVerificationLog] = useState(false);

  const {
    questState,
    startQuest,
    completeQuest,
    completeObjective,
  } = useQuest();

  const openDialog = useGameStore((s) => s.openDialog);

  const progress = questState.progress[quest.id];
  const isStarted = !!progress;

  // Check if quest has incomplete non-optional chat-type objectives
  const hasIncompleteChatObjectives = quest.objectives.some(obj => {
    if (obj.verification.type !== 'chat') return false;
    if (obj.optional) return false;
    return !progress?.objectiveProgress?.[obj.id];
  });

  // Helper to describe a verification check
  const getVerificationDescription = (verification: { type: string; config: any }): string => {
    switch (verification.type) {
      case 'manual':
        return `Manual confirmation: "${verification.config.confirmationText}"`;
      case 'file':
        return `File check: ${verification.config.path} (${verification.config.condition})`;
      case 'command':
        return `Command: ${verification.config.command}`;
      case 'git':
        return `Git check: ${verification.config.type}${verification.config.name ? ` "${verification.config.name}"` : ''}`;
      case 'env':
        if (verification.config.type === 'node-version') {
          return `Node.js version ≥ ${verification.config.minVersion}`;
        } else if (verification.config.type === 'npm-version') {
          return `npm version ≥ ${verification.config.minVersion}`;
        } else if (verification.config.type === 'command-exists') {
          return `Command exists: ${verification.config.command}`;
        } else if (verification.config.type === 'env-var') {
          return `Environment variable: ${verification.config.varName}`;
        }
        return `Environment check: ${verification.config.type}`;
      case 'chat':
        return `Chat interaction: discuss "${verification.config.topicPattern}" with the agent`;
      case 'composite':
        return `Composite check (${verification.config.operator.toUpperCase()}): ${verification.config.checks.length} checks`;
      default:
        return `Unknown verification: ${verification.type}`;
    }
  };

  const handleStartQuest = () => {
    startQuest(quest.id);
  };

  const handleVerifyQuest = async () => {
    setVerifying(true);
    setShowVerificationLog(true);
    setVerificationLog([]);

    // Build the verification checks to display
    const checks: Array<{ verification: { type: string; config: any }; description: string }> = [];
    
    if (quest.verification.type === 'composite' && quest.verification.config) {
      const config = quest.verification.config as { operator: string; checks: any[] };
      for (const check of config.checks) {
        checks.push({
          verification: check,
          description: getVerificationDescription(check),
        });
      }
    } else {
      checks.push({
        verification: quest.verification,
        description: getVerificationDescription(quest.verification),
      });
    }

    // Initialize log with pending statuses
    setVerificationLog(checks.map(c => ({
      message: c.description,
      status: 'pending' as const,
    })));

    try {
      // Run verification through the API
      const response = await fetch('/api/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          questId: quest.id,
          verification: quest.verification,
        }),
      });

      const result: VerificationResult = await response.json();

      // Update log based on result
      if (result.success) {
        setVerificationLog(checks.map(c => ({
          message: c.description,
          status: 'success' as const,
          details: result.details,
        })));
        
        // Complete the quest
        await completeQuest(quest.id, true);
      } else {
        // Parse the details to show which checks failed
        const details = result.details?.split('\n') || [];
        setVerificationLog(checks.map((c, i) => ({
          message: c.description,
          status: details[i]?.includes('not') || details[i]?.includes('below') ? 'error' as const : 'success' as const,
          details: details[i] || result.message,
        })));
      }
    } catch (error) {
      setVerificationLog(prev => prev.map(log => ({
        ...log,
        status: 'error' as const,
        details: error instanceof Error ? error.message : 'Unknown error',
      })));
    } finally {
      setVerifying(false);
    }
  };

  const handleVerifyObjective = async (objectiveId: string) => {
    const objective = quest.objectives.find((o) => o.id === objectiveId);
    if (!objective) return;

    // Chat-type objectives should auto-complete via conversation — show confirmation if manually clicked
    if (objective.verification.type === 'chat') {
      openDialog({
        type: 'confirmation',
        title: 'Skip Chat Objective?',
        message: 'This objective is designed to complete automatically when you discuss the topic with the agent. Are you sure you want to mark it as done manually?',
        actions: [
          {
            label: 'Yes, mark as done',
            action: () => { completeObjective(quest.id, objectiveId); },
            variant: 'secondary',
          },
          {
            label: 'No, I\'ll chat instead',
            action: () => {},
            variant: 'primary',
          },
        ],
      });
      return;
    }

    await completeObjective(quest.id, objectiveId);
  };

  const canInteract = isAvailable || isCompleted;
  const hasResources = quest.resources && quest.resources.length > 0;
  const hasHints = quest.hints && quest.hints.length > 0;

  return (
    <motion.div
      layout
      className={`
        rounded-lg transition-all overflow-hidden
        ${isCompleted 
          ? 'bg-green-900/20 border border-green-700/30' 
          : isAvailable
            ? 'bg-stone-700/30 border border-stone-600/30 hover:bg-stone-700/50 hover:border-arcane-700/30'
            : 'bg-stone-800/30 border border-stone-700/20 opacity-50'}
      `}
    >
      {/* Collapsed Header */}
      <button
        onClick={() => canInteract && setIsExpanded(!isExpanded)}
        disabled={!canInteract}
        className={`
          w-full flex items-center gap-3 p-3 text-left transition-colors
          ${canInteract ? 'cursor-pointer' : 'cursor-not-allowed'}
        `}
      >
        <div className={`
          w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0
          ${isCompleted 
            ? 'bg-green-800/50 text-green-400' 
            : isAvailable 
              ? 'bg-royal-800/50 text-royal-400' 
              : 'bg-stone-700/50 text-stone-500'}
        `}>
          {isCompleted ? (
            <CheckCircle size={18} />
          ) : isAvailable ? (
            <Scroll size={18} />
          ) : (
            <Lock size={16} />
          )}
        </div>
        <div className="flex-1 min-w-0">
          <p className={`font-medieval ${
            isCompleted ? 'text-green-400' : isAvailable ? 'text-parchment-200' : 'text-parchment-600'
          }`}>
            {quest.title}
          </p>
          <p className="text-xs text-parchment-500 line-clamp-1">
            {quest.description}
          </p>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          <span className="text-xs text-arcane-400">+{quest.xpReward} XP</span>
          {canInteract && (
            isExpanded ? (
              <ChevronDown size={16} className="text-parchment-400" />
            ) : (
              <ChevronRight size={16} className="text-parchment-400" />
            )
          )}
        </div>
      </button>

      {/* Expanded Content */}
      <AnimatePresence>
        {isExpanded && canInteract && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="px-3 pb-3">
              {/* Hero/Story Banner - Taller */}
              <div
                className="relative rounded-lg overflow-hidden h-32 bg-cover bg-center mb-4"
                style={{ backgroundImage: `url(${getThemeArtForId(currentTheme, quest.id)})` }}
              >
                <div className="absolute inset-0 bg-gradient-to-t from-stone-900/95 via-stone-900/60 to-stone-900/30" />
                <div className="absolute inset-0 flex items-end p-4">
                  {quest.storyText && (
                    <p className="text-parchment-300 text-sm italic leading-relaxed">
                      "{quest.storyText}"
                    </p>
                  )}
                </div>
              </div>

              {/* Grid Layout: Objectives Left, Resources/Hints Right */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
                {/* Objectives - Takes 2 columns on md+ */}
                <div className="md:col-span-2">
                  <h4 className="text-sm font-medieval text-arcane-400 mb-2">Objectives</h4>
                  <div className="space-y-2">
                    {quest.objectives.map((objective: QuestObjective, index: number) => {
                      const objComplete = progress?.objectiveProgress[objective.id] || false;
                      
                      return (
                        <div
                          key={objective.id}
                          className={`
                            flex items-start gap-2 p-2 rounded text-sm
                            ${objComplete 
                              ? 'bg-green-900/20 border border-green-800/30' 
                              : 'bg-stone-800/30 border border-stone-700/30'}
                          `}
                        >
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleVerifyObjective(objective.id);
                            }}
                            disabled={objComplete || isCompleted}
                            className={`
                              w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5
                              ${objComplete 
                                ? 'bg-green-600 text-white' 
                                : 'bg-stone-600 text-stone-400 hover:bg-royal-600 hover:text-white'}
                              transition-colors
                            `}
                          >
                            {objComplete ? (
                              <CheckCircle size={12} />
                            ) : (
                              <Circle size={12} />
                            )}
                          </button>
                          <div className="flex-1">
                            <p className={objComplete ? 'text-green-400 line-through' : 'text-parchment-300'}>
                              {index + 1}. {objective.description}
                            </p>
                            {objective.optional && (
                              <span className="text-xs text-parchment-500">(Optional)</span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Resources & Hints - Right Column */}
                {(hasResources || hasHints) && (
                  <div className="space-y-4">
                    {/* Resources */}
                    {hasResources && (
                      <div>
                        <h4 className="text-sm font-medieval text-arcane-400 mb-2">Resources</h4>
                        <div className="space-y-1">
                          {quest.resources!.map((resource: ResourceLink, index: number) => {
                            const Icon = resourceIcons[resource.type] || LinkIcon;
                            return (
                              <a
                                key={index}
                                href={resource.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={(e) => e.stopPropagation()}
                                className="flex items-center gap-2 px-2 py-1.5 rounded bg-stone-800/50 text-parchment-400 hover:text-parchment-200 hover:bg-stone-700 transition-colors text-xs"
                              >
                                <Icon size={12} className="flex-shrink-0" />
                                <span className="flex-1 truncate">{resource.title}</span>
                                <ExternalLink size={10} className="flex-shrink-0" />
                              </a>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Hints */}
                    {hasHints && (
                      <div>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setShowHints(!showHints);
                          }}
                          className="flex items-center gap-1 text-sm text-arcane-400 hover:text-arcane-300 mb-2"
                        >
                          <Lightbulb size={14} />
                          <span>Hints ({quest.hints!.length})</span>
                          {showHints ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
                        </button>
                        
                        {showHints && (
                          <div className="space-y-1">
                            {quest.hints!.slice(0, currentHint + 1).map((hint: string, index: number) => (
                              <p key={index} className="text-xs text-parchment-400 p-2 bg-stone-800/50 rounded">
                                💡 {hint}
                              </p>
                            ))}
                            {currentHint < quest.hints!.length - 1 && (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setCurrentHint(currentHint + 1);
                                }}
                                className="text-xs text-royal-400 hover:text-royal-300"
                              >
                                Show next hint...
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Actions - Bottom, Not Full Width */}
              {!isCompleted && (
                <div className="flex items-center gap-3 pt-3 border-t border-stone-700">
                  {!isStarted ? (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleStartQuest();
                      }}
                      className="fantasy-button-arcane flex items-center gap-2 text-sm"
                    >
                      <Play size={14} />
                      Start Quest
                    </button>
                  ) : (
                    <>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleVerifyQuest();
                        }}
                        disabled={verifying || hasIncompleteChatObjectives}
                        className="fantasy-button-arcane flex items-center gap-2 text-sm"
                      >
                        {verifying ? (
                          <RefreshCw size={14} className="animate-spin" />
                        ) : (
                          <CheckCircle size={14} />
                        )}
                        {hasIncompleteChatObjectives
                          ? '💬 Complete chat objectives first'
                          : verifying
                            ? 'Verifying...'
                            : quest.verification.type === 'manual'
                              ? 'Mark as Done'
                              : quest.verification.type === 'chat'
                                ? 'Auto-completes via chat'
                                : 'Verify & Complete'}
                      </button>
                      {hasIncompleteChatObjectives && (
                        <span className="text-xs text-amber-400 flex items-center gap-1">
                          <span>💬</span>
                          Chat with the agent to complete highlighted objectives
                        </span>
                      )}
                      {!hasIncompleteChatObjectives && quest.verification.type !== 'manual' && quest.verification.type !== 'chat' && (
                        <span className="text-xs text-parchment-500 flex items-center gap-1">
                          <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></span>
                          Auto-verification
                        </span>
                      )}
                    </>
                  )}
                </div>
              )}

              {/* Verification Log */}
              <AnimatePresence>
                {showVerificationLog && verificationLog.length > 0 && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="rounded bg-stone-900/80 border border-stone-700 p-3 mt-4"
                  >
                    <div className="flex items-center gap-2 mb-2">
                      <Terminal size={14} className="text-arcane-400" />
                      <h4 className="text-xs font-medieval text-arcane-400">Verification Log</h4>
                      {!verifying && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setShowVerificationLog(false);
                          }}
                          className="ml-auto text-parchment-500 hover:text-parchment-300"
                        >
                          <XCircle size={12} />
                        </button>
                      )}
                    </div>
                    <div className="space-y-1 font-mono text-xs">
                      {verificationLog.map((log, index) => (
                        <motion.div
                          key={index}
                          initial={{ opacity: 0, x: -10 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: index * 0.1 }}
                          className={`
                            flex items-start gap-2 p-1.5 rounded
                            ${log.status === 'pending' ? 'bg-stone-800/50' : ''}
                            ${log.status === 'success' ? 'bg-green-900/30 border border-green-800/50' : ''}
                            ${log.status === 'error' ? 'bg-red-900/30 border border-red-800/50' : ''}
                          `}
                        >
                          <div className="flex-shrink-0 mt-0.5">
                            {log.status === 'pending' && (
                              <RefreshCw size={10} className="text-parchment-400 animate-spin" />
                            )}
                            {log.status === 'success' && (
                              <CheckCircle size={10} className="text-green-400" />
                            )}
                            {log.status === 'error' && (
                              <AlertCircle size={10} className="text-red-400" />
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className={`
                              ${log.status === 'pending' ? 'text-parchment-400' : ''}
                              ${log.status === 'success' ? 'text-green-300' : ''}
                              ${log.status === 'error' ? 'text-red-300' : ''}
                            `}>
                              {log.message}
                            </p>
                            {log.details && (
                              <p className="text-parchment-500 truncate">
                                {log.details}
                              </p>
                            )}
                          </div>
                        </motion.div>
                      ))}
                    </div>
                    {!verifying && verificationLog.some(l => l.status === 'error') && (
                      <div className="mt-2 pt-2 border-t border-stone-700">
                        <p className="text-xs text-red-400 flex items-center gap-1">
                          <AlertCircle size={10} />
                          Some checks failed. Resolve issues and try again.
                        </p>
                      </div>
                    )}
                    {!verifying && verificationLog.every(l => l.status === 'success') && (
                      <div className="mt-2 pt-2 border-t border-stone-700">
                        <p className="text-xs text-green-400 flex items-center gap-1">
                          <CheckCircle size={10} />
                          All checks passed! Quest complete.
                        </p>
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Feedback for completed quests */}
              {isCompleted && (
                <div className="flex items-center justify-between pt-3 border-t border-stone-700">
                  <span className="text-xs text-parchment-400">How was this quest?</span>
                  <FeedbackButton key={quest.id} context="quest" contextId={quest.id} contextName={quest.title} />
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
