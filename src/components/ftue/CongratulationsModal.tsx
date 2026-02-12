import { motion, AnimatePresence } from 'framer-motion';
import { Sparkles, PartyPopper } from 'lucide-react';
import { useEffect, useState } from 'react';

interface CongratulationsModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  message: string;
}

/**
 * Modal that shows congratulations with a celebratory animation.
 * Used to celebrate first-time milestones like unlocking new agents.
 */
export default function CongratulationsModal({
  isOpen,
  onClose,
  title,
  message,
}: CongratulationsModalProps) {
  const [confetti, setConfetti] = useState<Array<{ id: number; x: number; delay: number; duration: number }>>([]);

  useEffect(() => {
    if (isOpen) {
      // Generate confetti particles
      const particles = Array.from({ length: 30 }, (_, i) => ({
        id: i,
        x: Math.random() * 100 - 50,
        delay: Math.random() * 0.5,
        duration: 2 + Math.random() * 1,
      }));
      setConfetti(particles);
    }
  }, [isOpen]);

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center"
            onClick={onClose}
          />

          {/* Modal */}
          <motion.div
            initial={{ opacity: 0, scale: 0.8, y: 50 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.8, y: 50 }}
            transition={{ type: 'spring', damping: 20, stiffness: 300 }}
            className="fixed inset-0 z-50 flex items-center justify-center pointer-events-none"
          >
            <div
              className="fantasy-panel p-8 max-w-md w-full mx-4 text-center pointer-events-auto relative overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Confetti */}
              <div className="absolute inset-0 pointer-events-none overflow-hidden">
                {confetti.map((particle) => (
                  <motion.div
                    key={particle.id}
                    className="absolute top-0 left-1/2"
                    initial={{ y: -20, x: 0, rotate: 0, opacity: 1 }}
                    animate={{
                      y: 400,
                      x: particle.x,
                      rotate: 360 * (particle.x > 0 ? 1 : -1),
                      opacity: 0,
                    }}
                    transition={{
                      duration: particle.duration,
                      delay: particle.delay,
                      ease: 'easeOut',
                    }}
                  >
                    <Sparkles
                      size={16}
                      className={['text-arcane-400', 'text-royal-400', 'text-green-400'][particle.id % 3]}
                    />
                  </motion.div>
                ))}
              </div>

              {/* Icon */}
              <motion.div
                initial={{ scale: 0, rotate: -180 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ delay: 0.2, type: 'spring', damping: 15 }}
                className="mb-4 flex justify-center"
              >
                <div className="w-20 h-20 rounded-full bg-gradient-to-br from-arcane-500 to-royal-600 flex items-center justify-center shadow-outer-glow">
                  <PartyPopper size={40} className="text-white" />
                </div>
              </motion.div>

              {/* Title */}
              <motion.h2
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3 }}
                className="font-medieval text-3xl text-arcane-400 mb-3"
              >
                {title}
              </motion.h2>

              {/* Message */}
              <motion.p
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.4 }}
                className="text-parchment-300 mb-6"
              >
                {message}
              </motion.p>

              {/* Button */}
              <motion.button
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.5 }}
                onClick={onClose}
                className="fantasy-button-arcane w-full"
              >
                Continue Your Journey
              </motion.button>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
