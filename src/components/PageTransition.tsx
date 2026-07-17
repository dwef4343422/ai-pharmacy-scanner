import { motion } from 'motion/react';
import React from 'react';

export function PageTransition({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.98 }}
      transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
      className={`h-full w-full overflow-y-auto pb-24 ${className || ''}`}
    >
      {children}
    </motion.div>
  );
}
