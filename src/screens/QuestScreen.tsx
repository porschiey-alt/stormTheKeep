import { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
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
  AlertCircle
} from 'lucide-react';
import { useConfigStore } from '@/stores/configStore';
import { useGameStore } from '@/stores/gameStore';
import { useQuest } from '@/hooks/useQuest';
import { getArtForId } from '@/art';
import { FeedbackButton } from '@/components/feedback/FeedbackButton';
import { FTUEGlow } from '@/components/ftue';
import type { QuestObjective, ResourceLink, VerificationResult } from '@/types/quest';

const resourceIcons = {
  docs: BookOpen,
  video: Video,
  code: Code,
  external: LinkIcon,
};

export default function QuestScreen() {
  const { questId } = useParams<{ questId: string }>();
  const { getQuestById, agents } = useConfigStore();
  const {
    questState,
    startQuest,
    completeQuest,
    completeObjective,
    isQuestCompleted
  } = useQuest();

  const { ftue, markFirstQuestStarted, openDialog } = useGameStore();

  const [showHints, setShowHints] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [currentHint, setCurrentHint] = useState(0);
  const [verificationLog, setVerificationLog] = useState<Array<{
    message: string;
    status: 'pending' | 'success' | 'error';
    details?: string;
  }>>([]);
  const [showVerificationLog, setShowVerificationLog] = useState(false);

  const quest = questId ? getQuestById(questId) : null;
  const agent = quest ? agents[quest.agent] : null;
  const progress = questId ? questState.progress[questId] : null;
  const completed = questId ? isQuestCompleted(questId) : false;

  // Check if quest has incomplete non-optional chat-type objectives
  const hasIncompleteChatObjectives = quest ? quest.objectives.some(obj => {
    if (obj.verification.type !== 'chat') return false;
    if (obj.optional) return false;
    return !progress?.objectiveProgress?.[obj.id];
  }) : false;

  if (!quest || !agent) {
    return (
      <div className="text-center py-16">
        <h2 className="font-medieval text-2xl text-parchment-400 mb-4">Quest Not Found</h2>
        <Link to="/" className="fantasy-button">Return to Quest Board</Link>
      </div>
    );
  }

  const handleStartQuest = () => {
    if (questId) {
      startQuest(questId);
      
      // Mark first quest started for FTUE
      if (!ftue.hasStartedFirstQuest) {
        markFirstQuestStarted();
      }
    }
  };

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

  const handleVerifyQuest = async () => {
    if (!questId || !quest) return;
    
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
          questId,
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
        await completeQuest(questId, true);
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
    if (!questId || !quest) return;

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
            action: () => { completeObjective(questId, objectiveId); },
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

    await completeObjective(questId, objectiveId);
  };


  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Quest Header */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="fantasy-panel p-6"
      >
        <div className="flex items-start gap-4">
          {/* Agent Portrait */}
          <div className="w-16 h-16 rounded-full bg-gradient-to-br from-royal-600 to-royal-800 border-2 border-arcane-500/50 flex items-center justify-center flex-shrink-0">
            <span className="text-3xl">
              {agent.id === 'lorekeeper' && '📚'}
              {agent.id === 'blacksmith' && '🔨'}
              {agent.id === 'boredguy' && '😴'}
              {agent.id === 'protege' && '🌟'}
              {agent.id === 'wizard' && '🧙'}
            </span>
          </div>

          {/* Quest Info */}
          <div className="flex-1">
            <div className="flex items-center gap-2 text-parchment-500 text-sm mb-1">
              <span>{agent.name}</span>
              <span>•</span>
              <span className="text-arcane-400">+{quest.xpReward} XP</span>
            </div>
            <h1 className="font-medieval text-3xl text-arcane-400 mb-2">
              {quest.title}
            </h1>
            <p className="text-parchment-400">
              {quest.description}
            </p>
          </div>

          {/* Status Badge */}
          {completed && (
            <div className="flex items-center gap-2 px-3 py-1 bg-green-900/30 border border-green-700/50 rounded-full text-green-400">
              <CheckCircle size={16} />
              <span className="text-sm font-medieval">Complete</span>
            </div>
          )}
        </div>
      </motion.div>

      {/* Art Space - Now with quest-specific artwork */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="fantasy-panel p-0 overflow-hidden rounded-xl"
      >
        <div
          className="aspect-[2/1] bg-cover bg-center bg-no-repeat flex items-center justify-center relative"
          style={{ backgroundImage: `url(${getArtForId(quest.id)})` }}
        >
          {/* Gradient overlays for readability */}
          <div className="absolute inset-0 bg-gradient-to-t from-stone-900/95 via-stone-900/40 to-stone-900/30" />
          <div className="absolute inset-0 bg-gradient-to-r from-stone-900/30 via-transparent to-stone-900/30" />
          
          <div className="relative z-10 text-center p-8">
            {quest.storyText ? (
              <p className="text-parchment-200 text-lg italic max-w-2xl leading-relaxed drop-shadow-lg">
                "{quest.storyText}"
              </p>
            ) : (
              <p className="text-parchment-400 drop-shadow-md">
                Your adventure awaits...
              </p>
            )}
          </div>
        </div>
      </motion.div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Content */}
        <div className="lg:col-span-2 space-y-6">
          {/* Objectives */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="fantasy-panel p-6"
          >
            <h2 className="font-medieval text-xl text-arcane-400 mb-4">Objectives</h2>
            <div className="space-y-3">
              {quest.objectives.map((objective: QuestObjective, index: number) => {
                const isComplete = progress?.objectiveProgress[objective.id] || false;
                
                return (
                  <div
                    key={objective.id}
                    className={`
                      flex items-start gap-3 p-3 rounded-lg
                      ${isComplete 
                        ? 'bg-green-900/20 border border-green-700/30' 
                        : 'bg-stone-700/30 border border-stone-600/30'}
                    `}
                  >
                    <button
                      onClick={() => handleVerifyObjective(objective.id)}
                      disabled={isComplete || completed}
                      className={`
                        w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5
                        ${isComplete 
                          ? 'bg-green-600 text-white' 
                          : 'bg-stone-600 text-stone-400 hover:bg-royal-600 hover:text-white'}
                        transition-colors
                      `}
                    >
                      {isComplete ? (
                        <CheckCircle size={14} />
                      ) : (
                        <Circle size={14} />
                      )}
                    </button>
                    <div className="flex-1">
                      <p className={`${
                        isComplete ? 'text-green-400 line-through' : 'text-parchment-200'
                      }`}>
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
          </motion.div>

          {/* Actions */}
          {!completed && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 }}
              className="flex flex-col gap-4"
            >
              {!progress ? (
                <FTUEGlow enabled={ftue.hasClickedFirstQuest && !ftue.hasStartedFirstQuest}>
                  <button
                    onClick={handleStartQuest}
                    className="fantasy-button-arcane flex items-center gap-2"
                  >
                    <Play size={18} />
                    Start Quest
                  </button>
                </FTUEGlow>
              ) : (
                <>
                  <div className="flex gap-4">
                    <button
                      onClick={handleVerifyQuest}
                      disabled={verifying || hasIncompleteChatObjectives}
                      className="fantasy-button-arcane flex items-center gap-2"
                    >
                      {verifying ? (
                        <RefreshCw size={18} className="animate-spin" />
                      ) : (
                        <CheckCircle size={18} />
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
                  </div>
                  {hasIncompleteChatObjectives && (
                    <p className="text-sm text-amber-400 flex items-center gap-2">
                      <span>💬</span>
                      Chat with the agent to complete highlighted objectives
                    </p>
                  )}
                  {!hasIncompleteChatObjectives && quest.verification.type !== 'manual' && quest.verification.type !== 'chat' && (
                    <p className="text-sm text-parchment-500 flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></span>
                      This quest has automatic verification - click to check your progress!
                    </p>
                  )}
                </>
              )}
            </motion.div>
          )}

          {/* Verification Log Panel */}
          <AnimatePresence>
            {showVerificationLog && verificationLog.length > 0 && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="fantasy-panel p-4 bg-stone-900/80 border border-stone-700"
              >
                <div className="flex items-center gap-2 mb-3">
                  <Terminal size={18} className="text-arcane-400" />
                  <h3 className="font-medieval text-arcane-400">Verification Log</h3>
                  {!verifying && (
                    <button
                      onClick={() => setShowVerificationLog(false)}
                      className="ml-auto text-parchment-500 hover:text-parchment-300"
                    >
                      <XCircle size={16} />
                    </button>
                  )}
                </div>
                <div className="space-y-2 font-mono text-sm">
                  {verificationLog.map((log, index) => (
                    <motion.div
                      key={index}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: index * 0.1 }}
                      className={`
                        flex items-start gap-2 p-2 rounded
                        ${log.status === 'pending' ? 'bg-stone-800/50' : ''}
                        ${log.status === 'success' ? 'bg-green-900/30 border border-green-800/50' : ''}
                        ${log.status === 'error' ? 'bg-red-900/30 border border-red-800/50' : ''}
                      `}
                    >
                      <div className="flex-shrink-0 mt-0.5">
                        {log.status === 'pending' && (
                          <RefreshCw size={14} className="text-parchment-400 animate-spin" />
                        )}
                        {log.status === 'success' && (
                          <CheckCircle size={14} className="text-green-400" />
                        )}
                        {log.status === 'error' && (
                          <AlertCircle size={14} className="text-red-400" />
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
                          <p className="text-xs text-parchment-500 mt-1 truncate">
                            {log.details}
                          </p>
                        )}
                      </div>
                    </motion.div>
                  ))}
                </div>
                {!verifying && verificationLog.some(l => l.status === 'error') && (
                  <div className="mt-3 pt-3 border-t border-stone-700">
                    <p className="text-sm text-red-400 flex items-center gap-2">
                      <AlertCircle size={14} />
                      Some checks failed. Please resolve the issues and try again.
                    </p>
                  </div>
                )}
                {!verifying && verificationLog.every(l => l.status === 'success') && (
                  <div className="mt-3 pt-3 border-t border-stone-700">
                    <p className="text-sm text-green-400 flex items-center gap-2">
                      <CheckCircle size={14} />
                      All checks passed! Quest complete.
                    </p>
                    <div className="mt-3">
                      <FeedbackButton context="quest" contextId={questId!} contextName={quest.title} />
                    </div>
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>

          {/* Feedback for completed quests */}
          {completed && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 }}
              className="fantasy-panel p-4 flex items-center justify-between"
            >
              <span className="text-sm text-parchment-400">How was this quest?</span>
              <FeedbackButton key={questId} context="quest" contextId={questId!} contextName={quest.title} />
            </motion.div>
          )}
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Hints */}
          {quest.hints && quest.hints.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.4 }}
              className="fantasy-panel p-4"
            >
              <button
                onClick={() => setShowHints(!showHints)}
                className="w-full flex items-center gap-2 text-arcane-400 font-medieval"
              >
                <Lightbulb size={18} />
                <span>Hints ({quest.hints.length})</span>
              </button>
              
              {showHints && (
                <div className="mt-4 space-y-2">
                  {quest.hints.slice(0, currentHint + 1).map((hint: string, index: number) => (
                    <p key={index} className="text-sm text-parchment-400 p-2 bg-stone-700/30 rounded">
                      💡 {hint}
                    </p>
                  ))}
                  {currentHint < quest.hints.length - 1 && (
                    <button
                      onClick={() => setCurrentHint(currentHint + 1)}
                      className="text-sm text-royal-400 hover:text-royal-300"
                    >
                      Show next hint...
                    </button>
                  )}
                </div>
              )}
            </motion.div>
          )}

          {/* Resources */}
          {quest.resources && quest.resources.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.5 }}
              className="fantasy-panel p-4"
            >
              <h3 className="font-medieval text-arcane-400 mb-3">Resources</h3>
              <div className="space-y-2">
                {quest.resources.map((resource: ResourceLink, index: number) => {
                  const Icon = resourceIcons[resource.type] || LinkIcon;
                  return (
                    <a
                      key={index}
                      href={resource.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-2 p-2 rounded bg-stone-700/30 text-parchment-400 hover:text-parchment-200 hover:bg-stone-700/50 transition-colors"
                    >
                      <Icon size={16} />
                      <span className="flex-1 text-sm">{resource.title}</span>
                      <ExternalLink size={14} />
                    </a>
                  );
                })}
              </div>
            </motion.div>
          )}
        </div>
      </div>
    </div>
  );
}
