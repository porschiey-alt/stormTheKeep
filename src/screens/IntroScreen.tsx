import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useGameStore } from '@/stores/gameStore';
import { useConfigStore } from '@/stores/configStore';
import { Sword, Shield, Scroll, Compass } from 'lucide-react';
import { questArtCollection, mainart } from '@/art';
import { AGENT_UNLOCK_ORDER } from '@/types/agent';
import { telemetry } from '@/services/telemetry';

export default function IntroScreen() {
  const [step, setStep] = useState<'welcome' | 'name' | 'pathChoice' | 'story'>('welcome');
  const [name, setName] = useState('');
  const { setPlayerName, unlockAgent, setLearningPath, completeFTUE, markLorekeeperSeen, markFirstQuestClicked, markFirstQuestStarted, markSecondAgentUnlocked } = useGameStore();
  const { config } = useConfigStore();
  const navigate = useNavigate();

  const handleStart = () => {
    if (name.trim()) {
      setPlayerName(name.trim());
      setLearningPath('guided');
      unlockAgent('lorekeeper');
      telemetry.trackEvent({
        name: 'LearningPathSelected',
        properties: { path: 'guided', userId: name.trim() },
      });
      navigate('/');
    }
  };

  const handleStartExplorer = () => {
    if (name.trim()) {
      setPlayerName(name.trim());
      setLearningPath('explorer');
      AGENT_UNLOCK_ORDER.forEach(agentId => unlockAgent(agentId));
      // Mark all FTUE flags complete to suppress glow effects and modals
      markLorekeeperSeen();
      markFirstQuestClicked();
      markFirstQuestStarted();
      markSecondAgentUnlocked();
      completeFTUE();
      telemetry.trackEvent({
        name: 'LearningPathSelected',
        properties: { path: 'explorer', userId: name.trim() },
      });
      navigate('/');
    }
  };

  const stepBackgrounds: Record<string, string> = {
    welcome: mainart,
    name: questArtCollection[4], // forest - thoughtful
    pathChoice: questArtCollection[2], // cliffside - crossroads
    story: questArtCollection[5], // keepCamp - beginning of journey
  };

  return (
    <div className="min-h-screen relative overflow-hidden">
      {/* Hero Background Image - Changes per step */}
      <motion.div
        key={step}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.5 }}
        className="absolute inset-0 bg-cover bg-center bg-no-repeat"
        style={{ backgroundImage: `url(${stepBackgrounds[step]})` }}
      >
        {/* Dark overlay for readability */}
        <div className="absolute inset-0 bg-gradient-to-b from-stone-900/70 via-stone-900/50 to-stone-900/90" />
      </motion.div>

      {/* Content */}
      <div className="relative z-10 min-h-screen flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="max-w-2xl w-full"
        >
          {step === 'welcome' && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="text-center"
            >
              {/* Logo */}
              <div className="mb-8">
                <motion.div
                  animate={{ y: [0, -10, 0] }}
                  transition={{ repeat: Infinity, duration: 3 }}
                  className="inline-flex items-center justify-center w-32 h-32 bg-gradient-to-br from-arcane-400 to-arcane-600 rounded-full shadow-outer-glow mb-6"
                >
                  <span className="text-6xl">⚔️</span>
                </motion.div>
                <h1 className="font-medieval text-5xl md:text-6xl text-arcane-400 text-shadow-glow mb-2 drop-shadow-lg">
                  Storm the Keep
                </h1>
                <p className="text-parchment-300 text-lg drop-shadow-md">
                  A Developer's Onboarding Adventure
                </p>
              </div>

              {/* Welcome message */}
              <div className="fantasy-panel p-8 mb-8 backdrop-blur-sm bg-stone-900/80">
                <p className="text-parchment-200 text-lg leading-relaxed mb-6">
                  {config?.repo.welcomeMessage || 'Welcome, brave developer! Your journey through this codebase begins here.'}
                </p>
                <div className="flex items-center justify-center gap-8 text-parchment-400">
                  <div className="flex items-center gap-2">
                    <Sword size={20} className="text-arcane-400" />
                    <span>Learn</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Shield size={20} className="text-arcane-400" />
                    <span>Build</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Scroll size={20} className="text-arcane-400" />
                    <span>Conquer</span>
                  </div>
                </div>
              </div>

              <motion.button
                onClick={() => setStep('name')}
                className="fantasy-button-arcane text-lg px-8 py-3 shadow-lg"
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.98 }}
              >
                Begin Your Journey
              </motion.button>
            </motion.div>
          )}

          {step === 'name' && (
            <motion.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              className="text-center"
            >
              <h2 className="font-medieval text-3xl text-arcane-400 mb-6 drop-shadow-lg">
                What shall we call you, adventurer?
              </h2>

              <div className="fantasy-panel p-8 mb-8 backdrop-blur-sm bg-stone-900/80">
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter your name..."
                  className="fantasy-input w-full text-center text-xl mb-6"
                  maxLength={30}
                  autoFocus
                  onKeyDown={(e) => e.key === 'Enter' && name.trim() && setStep('pathChoice')}
                />
                <p className="text-parchment-400 text-sm">
                  This name will be remembered throughout your journey.
                </p>
              </div>

              <div className="flex justify-center gap-4">
                <motion.button
                  onClick={() => setStep('welcome')}
                  className="fantasy-button"
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.98 }}
                >
                  Back
                </motion.button>
                <motion.button
                  onClick={() => setStep('pathChoice')}
                  disabled={!name.trim()}
                  className="fantasy-button-arcane disabled:opacity-50 disabled:cursor-not-allowed"
                  whileHover={{ scale: name.trim() ? 1.05 : 1 }}
                  whileTap={{ scale: name.trim() ? 0.98 : 1 }}
                >
                  Continue
                </motion.button>
              </div>
            </motion.div>
          )}

          {step === 'pathChoice' && (
            <motion.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              className="text-center"
            >
              <h2 className="font-medieval text-3xl text-arcane-400 mb-6 drop-shadow-lg">
                Choose Your Path
              </h2>

              <div className="fantasy-panel p-8 mb-8 backdrop-blur-sm bg-stone-900/80">
                <p className="text-parchment-200 text-lg mb-8">
                  How would you like to explore {config?.repo.name || 'the Keep'}?
                </p>

                <div className="space-y-4">
                  <motion.button
                    onClick={() => { setLearningPath('guided'); setStep('story'); }}
                    className="w-full text-left fantasy-panel p-6 border-2 border-stone-600 hover:border-arcane-400 transition-colors group"
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                  >
                    <div className="flex items-start gap-4">
                      <div className="flex-shrink-0 w-12 h-12 rounded-full bg-gradient-to-br from-arcane-400 to-arcane-600 flex items-center justify-center">
                        <Scroll size={24} className="text-white" />
                      </div>
                      <div>
                        <h3 className="font-medieval text-xl text-arcane-400 group-hover:text-arcane-300 mb-1">
                          "I'm new to the Repo"
                        </h3>
                        <p className="text-parchment-400 text-sm">
                          Start from the beginning with a guided journey. The Lorekeeper will teach you the ways of the codebase, one quest at a time.
                        </p>
                      </div>
                    </div>
                  </motion.button>

                  <motion.button
                    onClick={handleStartExplorer}
                    className="w-full text-left fantasy-panel p-6 border-2 border-stone-600 hover:border-royal-400 transition-colors group"
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                  >
                    <div className="flex items-start gap-4">
                      <div className="flex-shrink-0 w-12 h-12 rounded-full bg-gradient-to-br from-royal-400 to-royal-600 flex items-center justify-center">
                        <Compass size={24} className="text-white" />
                      </div>
                      <div>
                        <h3 className="font-medieval text-xl text-royal-400 group-hover:text-royal-300 mb-1">
                          "I need to learn something specific"
                        </h3>
                        <p className="text-parchment-400 text-sm">
                          Unlock all agents immediately and pick any quest you want. No XP is awarded — explore at your own pace.
                        </p>
                      </div>
                    </div>
                  </motion.button>
                </div>
              </div>

              <motion.button
                onClick={() => setStep('name')}
                className="fantasy-button"
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.98 }}
              >
                Back
              </motion.button>
            </motion.div>
          )}

          {step === 'story' && (
            <motion.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              className="text-center"
            >
              <h2 className="font-medieval text-3xl text-arcane-400 mb-6 drop-shadow-lg">
                The Story Begins...
              </h2>

              <div className="fantasy-panel p-8 mb-8 backdrop-blur-sm bg-stone-900/80">
                <div className="flex justify-center mb-6">
                  <motion.div
                    className="w-20 h-20 rounded-full bg-gradient-to-br from-royal-600 to-royal-800 border-4 border-arcane-500 flex items-center justify-center shadow-outer-glow overflow-hidden"
                    animate={{ boxShadow: ['0 0 20px rgba(59, 130, 246, 0.3)', '0 0 30px rgba(59, 130, 246, 0.6)', '0 0 20px rgba(59, 130, 246, 0.3)'] }}
                    transition={{ repeat: Infinity, duration: 2 }}
                  >
                    <span className="text-4xl">📚</span>
                  </motion.div>
                </div>

                <p className="text-parchment-200 text-lg leading-relaxed mb-4">
                  Welcome, <span className="text-arcane-400 font-medieval">{name}</span>.
                </p>
                <p className="text-parchment-300 leading-relaxed mb-4">
                  You stand before the gates of <span className="text-royal-400 font-semibold">{config?.repo.name || 'the Keep'}</span>, 
                  a vast repository of knowledge and code. Many have tried to master its secrets, 
                  but few have truly understood its depths.
                </p>
                <p className="text-parchment-300 leading-relaxed mb-4">
                  Fear not, for you shall not journey alone. The <span className="text-arcane-400 font-medieval">Lorekeeper</span> awaits
                  to guide your first steps. He holds the ancient knowledge of this realm and will teach you 
                  the sacred art of <span className="text-royal-400 font-semibold">R.P.I.</span> — Research, Plan, Implement.
                </p>
                <p className="text-parchment-300 leading-relaxed">
                  As you grow stronger, more allies will join your party. Each brings unique skills 
                  to aid your quest. Are you ready to begin?
                </p>
              </div>

              <div className="flex justify-center gap-4">
                <motion.button
                  onClick={() => setStep('pathChoice')}
                  className="fantasy-button"
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.98 }}
                >
                  Back
                </motion.button>
                <motion.button
                  onClick={handleStart}
                  className="fantasy-button-arcane"
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.98 }}
                >
                  Enter the Keep
                </motion.button>
              </div>
            </motion.div>
          )}

          {/* Tech stack badges */}
          {config?.repo.techStack && config.repo.techStack.length > 0 && step === 'welcome' && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.5 }}
              className="mt-8 flex justify-center gap-2 flex-wrap"
            >
              {config.repo.techStack.map((tech) => (
                <span
                  key={tech}
                  className="px-3 py-1 bg-stone-900/70 backdrop-blur-sm border border-stone-700/50 rounded-full text-sm text-parchment-400"
                >
                  {tech}
                </span>
              ))}
            </motion.div>
          )}
        </motion.div>
      </div>
    </div>
  );
}
