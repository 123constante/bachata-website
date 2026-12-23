// MOCKUP ONLY: stands in for the data file useSuggestedStyles.
import { createContext, useContext } from 'react';
export const Fake = createContext<readonly string[]>([]);
export const useSuggestedStyles = () => useContext(Fake);
