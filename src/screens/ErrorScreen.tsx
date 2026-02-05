import { motion } from 'framer-motion';
import { AlertTriangle, RefreshCw, Home } from 'lucide-react';

interface ErrorScreenProps {
  error: string;
}

export default function ErrorScreen({ error }: ErrorScreenProps) {
  const handleReload = () => {
    window.location.reload();
  };

  const handleGoHome = () => {
    window.location.href = '/';
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-stone-900 via-stone-800 to-stone-900 p-4">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="max-w-md w-full text-center"
      >
        <div className="w-20 h-20 mx-auto mb-6 bg-gradient-to-br from-red-600 to-red-800 rounded-full flex items-center justify-center">
          <AlertTriangle size={40} className="text-white" />
        </div>
        
        <h1 className="font-medieval text-3xl text-red-400 mb-4">
          Something Went Wrong
        </h1>
        
        <div className="fantasy-panel p-6 mb-6">
          <p className="text-parchment-400 mb-4">
            The gates to the Keep could not be opened. This might be because:
          </p>
          <ul className="text-left text-parchment-500 space-y-2 mb-4">
            <li>• The configuration file is missing or invalid</li>
            <li>• The backend server is not running</li>
            <li>• There's a network connectivity issue</li>
          </ul>
          <div className="p-3 bg-stone-900/50 rounded-lg border border-stone-700">
            <p className="text-xs text-parchment-600 mb-1">Error details:</p>
            <pre className="text-sm text-red-400 font-mono whitespace-pre-wrap break-words text-left">{error}</pre>
          </div>
        </div>

        <div className="flex justify-center gap-4">
          <button
            onClick={handleReload}
            className="fantasy-button flex items-center gap-2"
          >
            <RefreshCw size={18} />
            Try Again
          </button>
          <button
            onClick={handleGoHome}
            className="fantasy-button-arcane flex items-center gap-2"
          >
            <Home size={18} />
            Go Home
          </button>
        </div>

        <p className="mt-8 text-parchment-600 text-sm">
          If this problem persists, check the console for more details or contact your repository maintainer.
        </p>
      </motion.div>
    </div>
  );
}
