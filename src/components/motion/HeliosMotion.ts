import type { Transition } from 'motion/react';

export const HELIOS_SPRING: Transition = {
  type: 'spring',
  stiffness: 440,
  damping: 36,
  mass: 0.85,
};

export const HELIOS_FAST_EASE: Transition = {
  duration: 0.16,
  ease: [0.2, 0, 0, 1],
};

export const HELIOS_PANEL_EASE: Transition = {
  duration: 0.21,
  ease: [0.16, 1, 0.3, 1],
};
