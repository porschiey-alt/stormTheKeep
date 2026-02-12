import { useState, useCallback } from 'react';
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
} from 'lucide-react';
import { useQuest } from '@/hooks/useQuest';
import { useGameStore } from '@/stores/gameStore';
import { useTheme } from '@/hooks/useTheme';
import { getThemeArtForId } from '@/art';
import { FeedbackButton } from '@/components/feedback/FeedbackButton';
import { FTUEGlow } from '@/components/ftue';
import type { Quest, QuestObjective, ResourceLink, VerificationResult } from '@/types/quest';

const resourceIcons = {
  docs: BookOpen,
  video: Video,
  code: Code,
  external: LinkIcon,
};

interface QuestDetailPanelProps {
  quest: Quest;
  isCompleted: boolean;
}

export default function QuestDetailPanel({ quest, isCompleted }: QuestDetailPanelProps) {
  const { currentTheme } = useTheme();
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

  const progress = questState.progress[quest.id];
  const isStarted = !!progress;
  const isCurrentQuest = questState.current === quest.id;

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

  const { ftue, markFirstQuestStarted } = useGameStore();

  const handleStartQuest = () => {
    startQuest(quest.id);
    // Mark first quest started for FTUE
    if (!ftue.hasStartedFirstQuest) {
      markFirstQuestStarted();
    }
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

  const openDialog = useGameStore((s) => s.openDialog);

  const handleVerifyObjective = useCallback(async (objectiveId: string) => {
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
  }, [quest, completeObjective, openDialog]);

  const hasResources = quest.resources && quest.resources.length > 0;
  const hasHints = quest.hints && quest.hints.length > 0;

  return (
    <div className="space-y-6">
      {/* Feedback - Always shown at top */}
      <div className="flex items-center justify-between p-4 bg-stone-800/30 rounded-lg border border-stone-700/30">
        <span className="text-sm text-parchment-400">
          {isCompleted ? 'How was this quest?' : 'How is this quest?'}
        </span>
        <FeedbackButton 
          key={quest.id} 
          context="quest" 
          contextId={quest.id} 
          contextName={quest.title}
          label=""
        />
      </div>

      {/* Hero Banner */}
      <div
        className="relative rounded-lg overflow-hidden h-48 bg-cover bg-center"
        style={{ backgroundImage: `url(${getThemeArtForId(currentTheme, quest.id)})` }}
      >
        <div className="absolute inset-0 bg-gradient-to-t from-stone-900/95 via-stone-900/60 to-stone-900/30" />
        <div className="absolute inset-0 flex flex-col justify-end p-6">
          <h3 className="font-medieval text-2xl text-arcane-400 mb-2">
            {quest.title}
          </h3>
          <p className="text-parchment-300 text-sm">
            {quest.description}
          </p>
          {quest.storyText && (
            <p className="text-parchment-400 text-sm italic mt-2">
              "{quest.storyText}"
            </p>
          )}
        </div>
      </div>

      {/* Quest Metadata */}
      <div className="flex items-center justify-between p-4 bg-stone-800/30 rounded-lg border border-stone-700/30">
        <div>
          <p className="text-xs text-parchment-500">Reward</p>
          <p className="text-lg text-arcane-400 font-medieval">+{quest.xpReward} XP</p>
        </div>
        <div>
          <p className="text-xs text-parchment-500">Status</p>
          <p className={`text-sm font-medieval ${
            isCompleted ? 'text-green-400' : isCurrentQuest ? 'text-arcane-400' : isStarted ? 'text-royal-400' : 'text-parchment-400'
          }`}>
            {isCompleted ? 'Completed' : isCurrentQuest ? '⚡ Active' : isStarted ? 'In Progress' : 'Not Started'}
          </p>
        </div>
      </div>

      {/* Objectives */}
      <div>
        <h4 className="text-sm font-medieval text-arcane-400 mb-3">Objectives</h4>
        <div className="space-y-2">
          {quest.objectives.map((objective: QuestObjective, index: number) => {
            const objComplete = progress?.objectiveProgress[objective.id] || false;
            
            return (
              <div
                key={objective.id}
                className={`
                  flex items-start gap-3 p-3 rounded
                  ${objComplete 
                    ? 'bg-green-900/20 border border-green-800/30' 
                    : 'bg-stone-800/30 border border-stone-700/30'}
                `}
              >
                <button
                  onClick={() => handleVerifyObjective(objective.id)}
                  disabled={objComplete || isCompleted}
                  className={`
                    w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5
                    ${objComplete 
                      ? 'bg-green-600 text-white' 
                      : 'bg-stone-600 text-stone-400 hover:bg-royal-600 hover:text-white'}
                    transition-colors
                  `}
                >
                  {objComplete ? (
                    <CheckCircle size={14} />
                  ) : (
                    <Circle size={14} />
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

      {/* Resources */}
      {hasResources && (
        <div>
          <h4 className="text-sm font-medieval text-arcane-400 mb-3">Resources</h4>
          <div className="space-y-2">
            {quest.resources!.map((resource: ResourceLink, index: number) => {
              const Icon = resourceIcons[resource.type] || LinkIcon;
              return (
                <a
                  key={index}
                  href={resource.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-3 p-3 rounded bg-stone-800/50 text-parchment-400 hover:text-parchment-200 hover:bg-stone-700 transition-colors"
                >
                  <Icon size={16} className="flex-shrink-0" />
                  <span className="flex-1">{resource.title}</span>
                  <ExternalLink size={14} className="flex-shrink-0" />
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
            onClick={() => setShowHints(!showHints)}
            className="flex items-center gap-2 text-sm text-arcane-400 hover:text-arcane-300 mb-3"
          >
            <Lightbulb size={16} />
            <span className="font-medieval">Hints ({quest.hints!.length})</span>
            {showHints ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
          </button>
          
          {showHints && (
            <div className="space-y-2">
              {quest.hints!.slice(0, currentHint + 1).map((hint: string, index: number) => (
                <p key={index} className="text-sm text-parchment-400 p-3 bg-stone-800/50 rounded">
                  💡 {hint}
                </p>
              ))}
              {currentHint < quest.hints!.length - 1 && (
                <button
                  onClick={() => setCurrentHint(currentHint + 1)}
                  className="text-sm text-royal-400 hover:text-royal-300"
                >
                  Show next hint...
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Actions */}
      {!isCompleted && (
        <div className="flex flex-wrap items-center gap-3 pt-4 border-t border-stone-700">
          {!isStarted ? (
            <FTUEGlow enabled={ftue.hasClickedFirstQuest && !ftue.hasStartedFirstQuest}>
              <button
                onClick={handleStartQuest}
                className="fantasy-button-arcane flex items-center gap-2"
              >
                <Play size={16} />
                Start Quest
              </button>
            </FTUEGlow>
          ) : (
            <>
              <button
                onClick={handleVerifyQuest}
                disabled={verifying || hasIncompleteChatObjectives}
                className="fantasy-button-arcane flex items-center gap-2"
              >
                {verifying ? (
                  <RefreshCw size={16} className="animate-spin" />
                ) : (
                  <CheckCircle size={16} />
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
            className="rounded bg-stone-900/80 border border-stone-700 p-4"
          >
            <div className="flex items-center gap-2 mb-3">
              <Terminal size={16} className="text-arcane-400" />
              <h4 className="text-sm font-medieval text-arcane-400">Verification Log</h4>
              {!verifying && (
                <button
                  onClick={() => setShowVerificationLog(false)}
                  className="ml-auto text-parchment-500 hover:text-parchment-300"
                >
                  <XCircle size={14} />
                </button>
              )}
            </div>
            <div className="space-y-2 font-mono text-xs">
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
                      <RefreshCw size={12} className="text-parchment-400 animate-spin" />
                    )}
                    {log.status === 'success' && (
                      <CheckCircle size={12} className="text-green-400" />
                    )}
                    {log.status === 'error' && (
                      <AlertCircle size={12} className="text-red-400" />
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
                      <p className="text-parchment-500 text-xs mt-1">
                        {log.details}
                      </p>
                    )}
                  </div>
                </motion.div>
              ))}
            </div>
            {!verifying && verificationLog.some(l => l.status === 'error') && (
              <div className="mt-3 pt-3 border-t border-stone-700">
                <p className="text-xs text-red-400 flex items-center gap-1">
                  <AlertCircle size={12} />
                  Some checks failed. Resolve issues and try again.
                </p>
              </div>
            )}
            {!verifying && verificationLog.every(l => l.status === 'success') && (
              <div className="mt-3 pt-3 border-t border-stone-700">
                <p className="text-xs text-green-400 flex items-center gap-1">
                  <CheckCircle size={12} />
                  All checks passed! Quest complete.
                </p>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
