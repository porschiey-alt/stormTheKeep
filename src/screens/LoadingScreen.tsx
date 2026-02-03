import { motion } from 'framer-motion';

export default function LoadingScreen() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-stone-900 via-stone-800 to-stone-900">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="text-center"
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
          animate={{ opacity: [0.5, 1, 0.5] }}
          transition={{ repeat: Infinity, duration: 1.5 }}
          className="text-parchment-500"
        >
          Preparing your adventure...
        </motion.p>

        {/* Loading bar */}
        <div className="mt-6 w-48 h-2 mx-auto bg-stone-700 rounded-full overflow-hidden">
          <motion.div
            initial={{ x: '-100%' }}
            animate={{ x: '100%' }}
            transition={{ repeat: Infinity, duration: 1, ease: 'linear' }}
            className="h-full w-1/2 bg-gradient-to-r from-transparent via-arcane-500 to-transparent"
          />
        </div>
      </motion.div>
    </div>
  );
}
