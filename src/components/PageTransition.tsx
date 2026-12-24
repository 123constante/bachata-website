import { motion } from 'framer-motion';
import { ReactNode } from 'react';

interface PageTransitionProps {
  children: ReactNode;
}

const pageVariants = {
  initial: {
    opacity: 0,
    x: 30,
    filter: 'blur(4px)',
  },
  in: {
    opacity: 1,
    x: 0,
    filter: 'blur(0px)',
    // Any filter, even blur(0px), makes the box the containing block of every
    // position:fixed child, so those pin to the page instead of the screen.
    transitionEnd: { filter: 'none' },
  },
  out: {
    opacity: 0,
    x: -30,
    filter: 'blur(4px)',
  },
};

const pageTransition = {
  type: 'tween' as const,
  ease: 'easeInOut' as const,
  duration: 0.25,
};

export const PageTransition = ({ children }: PageTransitionProps) => {
  return (
    <motion.div
      initial="initial"
      animate="in"
      exit="out"
      variants={pageVariants}
      transition={pageTransition}
      // .route-shell (index.css), the same box as the plain wrapper in
      // app/InitialVisiblePageTransition.tsx: the screen between header and nav.
      className="route-shell"
    >
      {children}
    </motion.div>
  );
};
