
import { useState, useEffect } from 'react';
import { Routes, Route } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { useGameStore } from '@/stores/gameStore';
import { useConfigLoader } from '@/hooks/useConfigLoader';
import { useConfigStore } from '@/stores/configStore';
import { useFeedbackPrompts } from '@/hooks/useFeedbackPrompts';
import { ThemeProvider } from '@/contexts/ThemeContext';
import Layout from '@/components/layout/Layout';
import IntroScreen from '@/screens/IntroScreen';
import HubScreen from '@/screens/HubScreen';
import AgentScreen from '@/screens/AgentScreen';
import PartyScreen from '@/screens/PartyScreen';
import SettingsScreen from '@/screens/SettingsScreen';
import LoadingScreen from '@/screens/LoadingScreen';
import ErrorScreen from '@/screens/ErrorScreen';
import { PrivacyBanner } from '@/components/privacy/PrivacyBanner';
import { FeedbackModal } from '@/components/feedback/FeedbackModal';

function AppContent() {
  const { isLoading, error } = useConfigLoader();
  const playerName = useGameStore((state) => state.player.name);
  const animationsEnabled = useGameStore((state) => state.ui.animationsEnabled);
  const { pendingFeedback, clearPendingFeedback } = useFeedbackPrompts();

  // Track Zustand persist hydration separately so we never flash the IntroScreen
  // before the server-backed game store has finished loading saved progress.
  const [hasHydrated, setHasHydrated] = useState(useGameStore.persist.hasHydrated());
  useEffect(() => {
    if (hasHydrated) return;
    const unsub = useGameStore.persist.onFinishHydration(() => setHasHydrated(true));
    // In case hydration already finished between the initial useState and this effect
    if (useGameStore.persist.hasHydrated()) setHasHydrated(true);
    return unsub;
  }, [hasHydrated]);

  if (isLoading || !hasHydrated) {
    return <LoadingScreen />;
  }

  if (error) {
    return <ErrorScreen error={error} />;
  }

  // If no player name, show intro
  if (!playerName) {
    return (
      <MotionConfig
        reducedMotion={animationsEnabled ? 'never' : 'always'}
        transition={animationsEnabled ? undefined : { duration: 0 }}
      >
        <IntroScreen />
      </MotionConfig>
    );
  }

  return (
    <MotionConfig
      reducedMotion={animationsEnabled ? 'never' : 'always'}
      transition={animationsEnabled ? undefined : { duration: 0 }}
    >
      <Layout>
        <Routes>
          <Route path="/" element={<HubScreen />} />
          <Route path="/agent/:agentId" element={<AgentScreen />} />
          <Route path="/party" element={<PartyScreen />} />
          <Route path="/settings" element={<SettingsScreen />} />
        </Routes>
      </Layout>
      <PrivacyBanner />
      
      {/* Feedback prompt modal */}
      {pendingFeedback && (
        <FeedbackModal
          context={pendingFeedback.context}
          contextId={pendingFeedback.contextId}
          contextName={pendingFeedback.contextName}
          promptText={pendingFeedback.promptText}
          onClose={clearPendingFeedback}
          onFeedbackSubmitted={clearPendingFeedback}
        />
      )}
    </MotionConfig>
  );
}

function App() {
  const config = useConfigStore((state) => state.config);

  // Read theme settings from config if available
  const defaultThemeId = config?.theme?.default ?? 'arcane-rpg';
  const allowUserOverride = config?.theme?.allowUserOverride ?? true;

  return (
    <ThemeProvider defaultThemeId={defaultThemeId} allowUserOverride={allowUserOverride}>
      <AppContent />
    </ThemeProvider>
  );
}

export default App;
