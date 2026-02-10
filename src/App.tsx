
import { Routes, Route } from 'react-router-dom';
import { useGameStore } from '@/stores/gameStore';
import { useConfigLoader } from '@/hooks/useConfigLoader';
import Layout from '@/components/layout/Layout';
import IntroScreen from '@/screens/IntroScreen';
import HubScreen from '@/screens/HubScreen';
import AgentScreen from '@/screens/AgentScreen';
import PartyScreen from '@/screens/PartyScreen';
import SettingsScreen from '@/screens/SettingsScreen';
import LoadingScreen from '@/screens/LoadingScreen';
import ErrorScreen from '@/screens/ErrorScreen';
import { PrivacyBanner } from '@/components/privacy/PrivacyBanner';

function App() {
  const { isLoading, error } = useConfigLoader();
  const playerName = useGameStore((state) => state.player.name);

  if (isLoading) {
    return <LoadingScreen />;
  }

  if (error) {
    return <ErrorScreen error={error} />;
  }

  // If no player name, show intro
  if (!playerName) {
    return <IntroScreen />;
  }

  return (
    <>
      <Layout>
        <Routes>
          <Route path="/" element={<HubScreen />} />
          <Route path="/agent/:agentId" element={<AgentScreen />} />
          <Route path="/party" element={<PartyScreen />} />
          <Route path="/settings" element={<SettingsScreen />} />
        </Routes>
      </Layout>
      <PrivacyBanner />
    </>
  );
}

export default App;
