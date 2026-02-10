import React, { useState, useEffect } from 'react';
import { telemetry } from '@/services/telemetry';

export const PrivacyBanner: React.FC = () => {
  const [show, setShow] = useState(false);

  useEffect(() => {
    const consent = localStorage.getItem('telemetryConsent');
    // Only show banner if user hasn't made a choice yet
    if (consent === null) {
      setShow(true);
    }
  }, []);

  const handleAccept = () => {
    localStorage.setItem('telemetryConsent', 'true');
    telemetry.enable();
    setShow(false);
  };

  const handleDecline = () => {
    localStorage.setItem('telemetryConsent', 'false');
    telemetry.disable();
    setShow(false);
  };

  if (!show) return null;

  return (
    <div className="fixed bottom-0 left-0 right-0 bg-gray-900 text-white p-4 z-50 shadow-lg">
      <div className="container mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
        <p className="text-sm">
          We use telemetry to improve Storm the Keep. Your data is anonymized and never shared.{' '}
          <a 
            href="https://github.com/gaming-microsoft/stormthekeep/blob/main/research/telemetry-implementation-plan.md" 
            target="_blank"
            rel="noopener noreferrer"
            className="underline hover:text-gray-300"
          >
            Learn more
          </a>
        </p>
        <div className="flex gap-4">
          <button 
            onClick={handleDecline} 
            className="px-4 py-2 bg-gray-700 rounded hover:bg-gray-600 transition-colors text-sm"
          >
            Decline
          </button>
          <button 
            onClick={handleAccept} 
            className="px-4 py-2 bg-blue-600 rounded hover:bg-blue-700 transition-colors text-sm"
          >
            Accept
          </button>
        </div>
      </div>
    </div>
  );
};
