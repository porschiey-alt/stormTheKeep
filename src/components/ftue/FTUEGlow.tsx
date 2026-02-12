import { motion } from 'framer-motion';
import { ReactNode } from 'react';

interface FTUEGlowProps {
  children: ReactNode;
  enabled: boolean;
  className?: string;
}

/**
 * Wrapper component that adds a pulsing glow effect to guide first-time users.
 * When enabled, applies a subtle animated glow with fade in/out effect.
 *
 * The glow is rendered as a sibling overlay AFTER the children so it sits on top
 * in the stacking order. A negative inset (-4px) ensures the glow extends beyond
 * the child bounds and isn't clipped by overflow-hidden on inner elements.
 */
export default function FTUEGlow({ children, enabled, className = '' }: FTUEGlowProps) {
  if (!enabled) {
    return <>{children}</>;
  }

  return (
    <motion.div
      className={`relative ${className}`}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.5 }}
    >
      {children}
      {/* Animated glow effect — rendered AFTER children so it layers on top */}
      <motion.div
        className="absolute -inset-1 rounded-xl pointer-events-none z-10"
        animate={{
          boxShadow: [
            '0 0 4px rgba(59, 130, 246, 0.1)',
            '0 0 20px rgba(59, 130, 246, 0.6)',
            '0 0 30px rgba(59, 130, 246, 0.4)',
            '0 0 20px rgba(59, 130, 246, 0.6)',
            '0 0 4px rgba(59, 130, 246, 0.1)',
          ],
        }}
        transition={{
          duration: 3,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
      />
    </motion.div>
  );
}
