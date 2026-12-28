// MOCKUP ONLY. Carries "For X" from the create route down to the step frame.
import { createContext } from 'react';
import type { ForPage } from './WhoIsItFor';

export const ForContext = createContext<ForPage | null>(null);
